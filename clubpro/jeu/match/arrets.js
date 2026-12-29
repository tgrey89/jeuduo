/* Arrêts de jeu, buts, sorties, fautes et hors-jeu. */
import { heurte, stagger } from './duels.js';
import { ATT, P, clamp, ev, vOf, xOf, zOf } from './base.js';
import { place } from './match.js';
import { filetDehors, montants, stepBall } from './ballon.js';
import { inArea, move, separate } from './deplacement.js';
import { corpsBallon } from './possession.js';

/* ---------- Arrêts de jeu ---------- */
/* Élan : gagné par le jeu (passes enchaînées, récupérations, gestes, tirs cadrés, arrêts), affiché, et valable pour les deux équipes.
 Plein, il donne dix secondes « en feu » : meilleurs duels, passes plus justes, moins de fatigue. */
function elan(w, T, x) {
  if (w.train || w.so || w.feu[T] > 0) return;
  w.mom[T] = clamp(w.mom[T] + x * 2.1 * (1 - 0.25 * (w.feu[1 - T] > 0 ? 1 : 0)), 0, 1);
  w.mom[1 - T] = Math.max(0, w.mom[1 - T] - x * 0.6);
  if (w.mom[T] >= 1) {
    w.mom[T] = 0;
    w.feu[T] = 10;
    ev(w, 'feu', { team: T });
  }
}

function stepElan(w, dt) {
  for (let T = 0; T < 2; T++) {
    w.mom[T] = Math.max(0, w.mom[T] - 0.007 * dt);
    if (w.feu[T] > 0 && (w.feu[T] -= dt) <= 0) ev(w, 'feufin', { team: T });
    w.q[T] = w.q0[T] + (w.feu[T] > 0 ? 0.45 : 0);
  }
}

function setMode(w, m, T) {
  w.mode = m;
  w.modeT = T || 0;
}

function clearPlay(w) {
  for (const p of w.players) {
    p.run = null;
    p.gg = 0;
    p.sx = null;
  }
  w.owner = null;
  w.passTarget = null;
  w.passFrom = null;
  w.cmd = null;
  w.callT = 0;
  w.shotLive = false;
  for (const p of w.players) {
    p.commitT = 0;
    p.recoverT = 0;
    p.intent = null;
    p.hands = false;
    p.saving = false;
    p.lean = 0;
    p.wind = null;
  }
}

function setRestart(w, type, team, x, z) {
  w.retro = -1;
  clearPlay(w);
  const b = w.ball;
  b.x = x;
  b.z = z;
  b.y = P.R;
  b.vx = b.vy = b.vz = 0;
  b.spin = 0;
  w.inGoal = 0;
  let taker = null;
  if (type === '6m') taker = w.keepers[team];
  else if (type === 'penalty')
    taker = w.human && w.human.team === team && w.human.line !== 'G' ? w.human : w.teams[team][6];
  else if (
    type === 'cf' &&
    w.human &&
    w.human.line !== 'G' &&
    w.human.team === team &&
    Math.hypot(w.human.x - x, w.human.z - z) < 14
  )
    taker = w.human;
  else if (type === 'kickoff') taker = w.teams[team][4].isHuman ? w.teams[team][6] : w.teams[team][4];
  else {
    let bd = 1e9;
    for (const p of w.teams[team]) {
      if (p.line === 'G') continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) {
        bd = d;
        taker = p;
      }
    }
  }
  w.restart = { type, team, x, z, t: 0, taker, kickId: w.kickId };
  w.possTeam = team;
  w.lastTouchTeam = team;
  if (type === 'cf' && Math.hypot(x, z - ATT[team] * P.HL) < 27) {
    const g = ATT[team] * P.HL - z,
      l = Math.hypot(x, g) || 1,
      wx = x - (x / l) * 6.4,
      wz = z + (g / l) * 6.4;
    w.restart.wall = w.teams[1 - team]
      .filter((p) => p.line !== 'G' && !p.isHuman)
      .sort((a, b) => Math.hypot(a.x - wx, a.z - wz) - Math.hypot(b.x - wx, b.z - wz))
      .slice(0, 3);
  }
  setMode(w, 'restart');
  ev(w, 'restart', { rtype: type, team, human: taker === w.human });
}

/* Coup de sifflet : le jeu s'arrête mais on voit la suite (chute, ballon qui file) pendant T secondes, puis la remise en jeu se met en place. */
function siffle(w, T, ...a) {
  if (w.train || w.so) {
    setRestart(w, ...a);
    return;
  }
  w.owner = null;
  w.cmd = null;
  w.passTarget = null;
  w.passFrom = null;
  w.shotLive = false;
  for (const p of w.players) {
    p.wind = null;
    p.commitT = 0;
    p.hands = false;
    p.saving = false;
    p.intent = null;
    p.chg = 0;
  }
  w.arret = a;
  setMode(w, 'arret', T);
}

function stepArret(w, dt) {
  const b = w.ball;
  w.modeT -= dt;
  for (const p of w.players) {
    const v = Math.hypot(p.vx, p.vz),
      k = p.fallT > 0 ? 0 : Math.min(1, v / 6) * 0.55;
    move(p, v > 0.3 ? (p.vx / v) * k : 0, v > 0.3 ? (p.vz / v) * k : 0, 4, dt);
  }
  separate(w);
  stepBall(b, dt);
  if (!montants(w)) filetDehors(w);
  corpsBallon(w, dt);
  const X = P.HW + 2.4,
    Z = P.HL + 2.4;
  if (Math.abs(b.x) > X) {
    b.x = Math.sign(b.x) * X;
    b.vx *= -0.35;
  }
  if (Math.abs(b.z) > Z) {
    b.z = Math.sign(b.z) * Z;
    b.vz *= -0.35;
  }
  if (w.modeT <= 0) {
    const a = w.arret;
    w.arret = null;
    setRestart(w, ...a);
  }
}

/* Au coup d'envoi, tout le monde sort du rond central sauf le tireur et son partenaire : sans correction, deux joueurs
   d'axe finiraient collés au même endroit. On les écarte en largeur, chacun hors du rond et dans sa moitié. */
const ROND_M = 6;
const ECART_ENVOI_M = 5;
const PARTENAIRE_M = 4; // côté où se tient le partenaire du tireur
const PASSES_ENVOI = 40; // allers-retours pour satisfaire les deux règles
function ecarteEnvoi(joueurs, fixe) {
  for (let n = 0; n < PASSES_ENVOI; n++) {
    for (const p of joueurs) {
      const d = Math.hypot(p.x, p.z);
      if (p === fixe || d >= ROND_M) continue;
      p.x *= ROND_M / (d || 1);
      p.z *= ROND_M / (d || 1);
    }
    for (const p of joueurs) {
      for (const q of joueurs) {
        const manque = ECART_ENVOI_M - Math.hypot(p.x - q.x, p.z - q.z);
        if (p.slot >= q.slot || manque <= 0) continue;
        const sens = p.x === q.x ? 1 : Math.sign(p.x - q.x);
        p.x += p === fixe ? 0 : sens * manque * (q === fixe ? 1 : 0.5);
        q.x -= q === fixe ? 0 : sens * manque * (p === fixe ? 1 : 0.5);
      }
    }
  }
}

function kickoff(w, team) {
  for (const p of w.players) {
    const T = p.team;
    let v = Math.min(p.bv, T === team ? 33 : 28),
      u = p.bu;
    place(p, xOf(T, u), zOf(T, v));
  }
  setRestart(w, 'kickoff', team, 0, 0);
  const tk = w.restart.taker;
  place(tk, 0.2, -ATT[team] * 0.7);
  const mate = w.teams[team][tk.slot === 6 ? 7 : 6];
  place(mate, xOf(team, (mate.bu < 0 ? -1 : 1) * PARTENAIRE_M), -ATT[team] * 0.8);
  w.restart.partenaire = mate;
  for (const equipe of w.teams) {
    ecarteEnvoi(
      equipe.filter((p) => p !== tk && p.line !== 'G'),
      mate,
    );
  }
  w.pbx = 0;
  w.pby = P.R;
  w.pbz = 0;
}

const JOIE = 5.2; // secondes de fête après un but
const JOIE_SEANCE = 2.2; // à l'entraînement, on enchaîne
function checkBall(w) {
  const b = w.ball;
  if (w.inGoal) {
    const s = w.inGoal,
      zl = s * P.HL; // filet
    /* filet souple : il se tend, retient le ballon, puis le laisse retomber */
    const F = 1 / 120,
      pz = (b.z - zl) * s - 1.35,
      px = Math.abs(b.x) - (P.GW / 2 - 0.16),
      py = b.y - (P.GH - 0.2);
    if (pz > 0) {
      b.vz -= (s * pz * 260 + b.vz * 16) * F;
      b.vx *= 1 - 7 * F;
      b.vy *= 1 - 5 * F;
      if (pz > 0.5) {
        b.z = zl + s * 1.85;
        if (b.vz * s > 0) b.vz = 0;
      }
    }
    if (px > 0) {
      const q = Math.sign(b.x);
      b.vx -= (q * px * 300 + b.vx * 18) * F;
      b.vz *= 1 - 5 * F;
      if (px > 0.22) {
        b.x = q * (P.GW / 2 + 0.06);
        if (b.vx * q > 0) b.vx = 0;
      }
    }
    if (py > 0) {
      b.vy -= (py * 300 + b.vy * 16) * F;
      if (py > 0.15) {
        b.y = P.GH - 0.05;
        if (b.vy > 0) b.vy = 0;
      }
    }
    if ((b.z - zl) * s < 0.2 && b.vz * s < 0) b.vz = 0;
    return;
  }
  if (montants(w)) return;
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1,
      zl = s * P.HL;
    const deja = (w.pbz - zl) * s > 0; // déjà derrière la ligne (ricochet sur l'arrière du poteau) : compté dès que le ballon l'a franchie en entier
    if ((b.z - zl) * s > (deja ? P.R + 0.07 : 0)) {
      const t = deja ? 1 : (zl - w.pbz) / (b.z - w.pbz),
        cx = w.pbx + (b.x - w.pbx) * t,
        cy = w.pby + (b.y - w.pby) * t;
      if (Math.abs(cx) < P.GW / 2 && cy < P.GH) {
        const T = ATT[0] === s ? 0 : 1;
        w.inGoal = s;
        w.score[T]++;
        const sc = w.shotLive && w.shotTeam === T ? w.shotBy : null,
          as = sc ? w.shotAssist : null;
        if (w.shotLive && w.shotTeam === T) {
          w.onTarget[T]++;
          if (sc === w.human) w.hs.onTarget++;
        }
        if (w.human && T !== w.human.team && w.human.line === 'G') w.hs.conceded++;
        if (sc === w.human) w.hs.goals++;
        if (as === w.human) w.hs.assists++;
        w.scoredBy = T;
        w.owner = null;
        w.cmd = null;
        w.shotBy = sc;
        setMode(w, 'goal', w.train ? JOIE_SEANCE : JOIE);
        ev(w, 'but', { team: T, human: sc === w.human, assist: as === w.human, num: sc ? sc.num : 0 });
      } else {
        const D = ATT[0] === s ? 1 : 0,
          sx = b.x >= 0 ? 1 : -1; // D défend ce but
        if (w.lastTouchTeam === D) siffle(w, 0.9, 'corner', 1 - D, sx * (P.HW - 0.4), zl - s * 0.4);
        else {
          ev(w, 'sortie', { haut: cy >= P.GH && Math.abs(cx) < P.GW / 2, team: 1 - D });
          siffle(w, 0.9, '6m', D, sx * 3, zl - s * 4.5);
        }
      }
      return;
    }
  }
  if (Math.abs(b.x) > P.HW + 0.1) {
    const sx = b.x > 0 ? 1 : -1;
    siffle(w, 0.6, 'touche', 1 - w.lastTouchTeam, sx * (P.HW - 0.15), clamp(b.z, -P.HL + 1, P.HL - 1));
  }
}

/* ---------- Fautes et hors-jeu ---------- */
/* leger : poussée dans le dos, il perd l'équilibre sans tomber */
function foul(w, p, q, behind, leger) {
  const T = q.team,
    D = p.team;
  w.fouls[D]++;
  let card = false;
  if (w.rnd() < (behind ? 0.45 : 0.12)) {
    card = true;
    p.yellow++;
    w.cards[D]++;
  }
  if (p === w.human) w.hs.fouls = (w.hs.fouls || 0) + 1;
  const pen = inArea(D, q.x, q.z);
  ev(w, 'faute', { by: p, on: q, card, pen, team: D });
  if (pen) siffle(w, 2, 'penalty', T, 0, ATT[T] * (P.HL - 9));
  else siffle(w, 1.7, 'cf', T, clamp(q.x, -P.HW + 1, P.HW - 1), clamp(q.z, -P.HL + 1.5, P.HL - 1.5));
  p.recoverT = 1;
  const d = Math.hypot(q.x - p.x, q.z - p.z) || 1;
  if (leger) stagger(q, (q.x - p.x) / d, (q.z - p.z) / d, 0.5);
  else q.fallT = 2.3;
  q.recoverT = 1.1;
}

const FAUTE_PROTEGE = 0.2; // il tourne le dos exprès : le contact n'est une faute que parfois
/* Un joueur qui se jette et prend l'homme sans toucher le ballon : faute, surtout par derrière. */
function checkFouls(w, dt) {
  const o = w.owner;
  if (o) ((w.lastOwn = o), (w.lastOwnT = w.t));
  const v = o || (w.t - w.lastOwnT < 0.35 ? w.lastOwn : null);
  if (!v || v.hands) return;
  for (const p of w.players) {
    if (p.commitT <= 0) {
      p.hitChk = false;
      continue;
    }
    if (p.team === v.team || p.hitChk) continue;
    const dx = p.x - v.x,
      dz = p.z - v.z,
      d = Math.hypot(dx, dz);
    if (d > 0.72) continue;
    p.hitChk = true;
    const behind = (dx * v.fx + dz * v.fz) / (d || 1) < -0.25;
    if (v.shield && w.rnd() > FAUTE_PROTEGE) {
      heurte(w, p, v);
      return;
    }
    if (v.shield || w.rnd() < (behind ? 0.8 : 0.3)) {
      foul(w, p, v, behind);
      return;
    }
  }
}

function offsideLine(w, T) {
  // en profondeur vue de l'équipe T : avant-dernier adversaire, ballon et milieu de terrain
  let a = -1,
    c = -1;
  for (const q of w.teams[1 - T]) {
    const v = vOf(T, q.z);
    if (v > a) {
      c = a;
      a = v;
    } else if (v > c) c = v;
  }
  return Math.max(c, vOf(T, w.ball.z), P.HL);
}

/* ---------- Possession et conduite ---------- */
function isOffside(w, q) {
  // sifflé seulement si le joueur en position joue le ballon
  if (!w.offside || q.offK !== w.kickId || !w.passFrom || w.passFrom.team !== q.team) return false;
  ev(w, 'horsjeu', { team: q.team, human: q === w.human });
  siffle(w, 1, 'cf', 1 - q.team, clamp(q.x, -P.HW + 1, P.HW - 1), clamp(q.z, -P.HL + 3, P.HL - 3));
  return true;
}

/* Conduite du joueur humain : le ballon suit un point devant le pied, qui avance et recule au rythme des touches.
 Il tourne autour du joueur à vitesse limitée : un crochet reste un geste, pas une téléportation. */
/* Longueur d'une foulée complète (deux pas) selon l'allure : mêmes repères que les animations. */
const FOUL = [
  [1.315, 1.491],
  [3.2, 2.352],
  [4.7, 3.126],
  [6.3, 3.622],
  [8, 3.856],
];

export {
  FOUL,
  checkBall,
  checkFouls,
  clearPlay,
  elan,
  foul,
  isOffside,
  kickoff,
  offsideLine,
  setMode,
  setRestart,
  stepArret,
  stepElan,
};
