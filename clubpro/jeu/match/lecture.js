/* Lecture du jeu par les bots : valeur des passes, marquage, appels. */
import { ATT, P, clamp, segDist, vOf, xOf, zOf } from './base.js';
import { offsideLine } from './arrets.js';
import { nearestOppDist } from './deplacement.js';
import { passSpeed } from './passes.js';
import { TW, VEDETTE } from './equipes.js';
import { chanceLevee, dureeVol, enContre, essaisLeves, humeur, surprendDefenseur, temper } from './variete.js';
import { coutRecul } from './appel.js';

const JIT = [0.045, 0.014, 0.006]; // erreur de jugement selon le niveau de l'adversaire

function xgAt(T, x, z) {
  const dx = Math.abs(x),
    dz = Math.max(0.3, P.HL - z * ATT[T]),
    a = Math.atan2(P.GW * dz, dx * dx + dz * dz - (P.GW * P.GW) / 4);
  return clamp(1.1 * Math.pow(Math.max(0, a), 1.9), 0, 0.75);
}

function worth(T, x, z) {
  const v = clamp(vOf(T, z), 0, 70) / 70;
  return 0.008 + TW.prog * Math.pow(v, 1.6) + 0.8 * xgAt(T, x, z) * (v > 0.55 ? 1 : 0.5);
}

/* Chance qu'une passe au sol arrive : chaque adversaire court-il au point de passage avant le ballon ? */
function passP(w, T, x0, z0, x1, z1, m, speed) {
  const dx = x1 - x0,
    dz = z1 - z0,
    d = Math.hypot(dx, dz) || 1,
    v = (speed || passSpeed(d)) * 0.86,
    lob = d > 24;
  let mg = 9;
  for (const q of w.teams[1 - T]) {
    if (q.recoverT > 0.3 || q === w.nonVu) continue;
    const qx = q.x + q.vx * 0.18,
      qz = q.z + q.vz * 0.18,
      r = q.line === 'G' ? 0.5 : 0.75;
    for (let i = lob ? 4 : 1; i <= 5; i++) {
      const f = i / 5,
        t = (d * f) / v + (lob ? 0.35 : 0),
        e = (Math.hypot(x0 + dx * f - qx, z0 + dz * f - qz) - r) / (q.vmax * 0.8) + (q.line === 'G' ? 0.6 : 0.2) - t;
      if (e < mg) mg = e;
    }
  }
  if (m) {
    const e = d / v + 0.3 - (Math.hypot(x1 - m.x, z1 - m.z) - 0.8) / m.vmax;
    mg = Math.min(mg, e + 0.15);
  } // le partenaire y sera-t-il ?
  return (0.97 / (1 + Math.exp(-(mg - 0.02) / 0.13))) * (lob ? 0.8 : 1);
}

const spaceAt = (w, T, x, z) => {
  let d = 9;
  for (const q of w.teams[1 - T]) {
    const e = Math.hypot(q.x + q.vx * 0.3 - x, q.z + q.vz * 0.3 - z);
    if (e < d) d = e;
  }
  return d;
};

/* Le coup d'après : une fois le ballon en (x,z), que peut faire le receveur ? Avancer, ou trouver un troisième joueur déjà lancé. */
function suite(w, T, x, z, m) {
  const att = ATT[T];
  let best = 0,
    c = 9;
  for (const q of w.teams[1 - T])
    if (q.line !== 'G') {
      const e = segDist(q.x + q.vx * 0.6, q.z + q.vz * 0.6, x, z, x, z + att * 8);
      if (e < c) c = e;
    }
  best = clamp(0.25 + 0.16 * c, 0.2, 0.92) * worth(T, x, clamp(z + att * Math.min(8, 2 + c), -P.HL + 2, P.HL - 2));
  for (const n of w.teams[T]) {
    if (n === m || n.line === 'G') continue;
    let nx = n.x + n.vx * 0.9,
      nz = n.z + n.vz * 0.9;
    if (n.run) {
      nx = nx * 0.4 + n.run.x * 0.6;
      nz = nz * 0.4 + n.run.z * 0.6;
    }
    const d = Math.hypot(nx - x, nz - z);
    if (d < 5 || d > 24) continue;
    const g = worth(T, nx, nz);
    if (g * 0.9 <= best) continue;
    let l = 9,
      sp = 9;
    for (const q of w.teams[1 - T]) {
      const qx = q.x + q.vx * 0.7,
        qz = q.z + q.vz * 0.7,
        e = segDist(qx, qz, x, z, nx, nz),
        f = Math.hypot(qx - nx, qz - nz);
      if (e < l) l = e;
      if (f < sp) sp = f;
    }
    const s = clamp((l - 0.7) / 2.4, 0, 0.88) * g * (0.5 + 0.5 * Math.min(1, sp / 4));
    if (s > best) best = s;
  }
  return best;
}

/* Lecture de l'adversaire : par où il attaque, et ce que fait le joueur humain quand on le presse. Le bloc et le pressing s'y adaptent, avec un temps de retard. */
function lecture(w, dt) {
  const o = w.owner;
  if (!o || o.hands) return;
  const T = o.team,
    L = w.lec.c[T],
    v = vOf(T, o.z);
  if (v > 36) {
    const u = xOf(T, o.x),
      i = u < -7 ? 0 : u > 7 ? 2 : 1;
    for (let k = 0; k < 3; k++) L[k] *= 1 - dt / 55;
    L[i] += dt;
  }
}

const biais = (w, T) => {
  const L = w.lec.c[T],
    n = L[0] + L[1] + L[2];
  return n < 2.5 ? 0 : clamp((L[2] - L[0]) / n, -1, 1) * Math.min(1, n / 10);
};

const part = (w, k) => {
  const h = w.lec.h;
  return h[k] / (h.pas + h.dri + h.tir);
};

/* Marquage collectif : on classe les menaces (qui est servi facilement, et à quel endroit dangereux), puis chacune reçoit le défenseur le mieux placé. */
function marquage(w, T) {
  const A = 1 - T,
    b = w.ball,
    o = w.owner,
    L = [];
  for (const a of w.teams[A]) {
    if (a === o || a.line === 'G') continue;
    const x = a.x + a.vx * 0.5,
      z = clamp(a.z + a.vz * 0.5, -P.HL + 1, P.HL - 1);
    L.push([
      worth(A, x, z) * (0.35 + 0.65 * passP(w, A, b.x, b.z, x, z, null)) + (a.run && a.run.kind === 'dos' ? 0.03 : 0),
      a,
    ]);
  }
  L.sort((p, q) => q[0] - p[0]);
  w.menace[T] = L.length ? L[0][1] : null;
  const D = w.teams[T].filter((p) => p.line !== 'G' && !p.isHuman && p !== w.presser[T] && p !== w.cover[T]),
    av = new Map(D.map((p) => [p, p.mk]));
  for (const p of D) p.mk = null;
  for (const [t, a] of L) {
    const h = w.human;
    if (h && h.team === T && h.line !== 'G' && Math.hypot(h.x - a.x, h.z - a.z) < 2.6) continue;
    let m = null,
      bc = 15;
    for (const p of D) {
      if (p.mk) continue;
      const gz = zOf(T, 0),
        l = Math.hypot(a.x, gz - a.z) || 1,
        x = a.x - (a.x / l) * 1.5,
        z = a.z + ((gz - a.z) / l) * 1.5,
        c =
          Math.hypot(p.x - x, p.z - z) +
          Math.abs(vOf(T, a.z) - p.bv) * (p.line === 'A' ? 0.28 : 0.1) -
          (av.get(p) === a ? 2.4 : 0);
      if (c < bc) {
        bc = c;
        m = p;
      }
    }
    if (m) {
      m.mk = a;
      m.thr = t;
    }
  }
}

/* Troisième homme : pendant que le ballon voyage vers un partenaire, un autre part déjà dans l'espace qui va s'ouvrir. */
function tiersHomme(w) {
  const m = w.passTarget;
  if (!m || w.owner || w.k3 === w.kickId) return;
  w.k3 = w.kickId;
  const T = m.team,
    att = ATT[T];
  if (!w.ia[T] || w.rnd() > w.tw[T].tiers || vOf(T, m.z) < 28) return;
  const OL = w.offside ? offsideLine(w, T) : 64;
  let b = null,
    bs = 0.0;
  for (const p of w.teams[T]) {
    if (p === m || (p === w.lastKicker && false) || p.isHuman || p.line === 'G' || p.line === 'D' || p.run) continue;
    const d = Math.hypot(p.x - m.x, p.z - m.z),
      v = vOf(T, p.z);
    if (d < 5 || d > 19 || v > OL - 1.5) continue;
    const x = clamp(p.x + (p.x - m.x > 0 ? 1 : -1) * 1.5, -18, 18),
      z = zOf(T, Math.min(63, Math.max(v, vOf(T, m.z)) + 9)),
      s = worth(T, x, z) * Math.min(1, spaceAt(w, T, x, z) / 4);
    if (s > bs) {
      bs = s;
      b = [p, x, z];
    }
  }
  if (b) startRun(w, b[0], 'une-deux', b[1], b[2], 1.7);
}

/* Analyse affichée à la mi-temps : ce que chaque équipe a compris de l'autre. */
function analyse(w) {
  const f = (T) => {
    const b = biais(w, T);
    return Math.abs(b) < 0.22 ? '' : b > 0 ? 'droite' : 'gauche';
  };
  return {
    eux: f(0),
    nous: f(1),
    moi: part(w, 'dri') > 0.5 ? 'dribble' : part(w, 'tir') > 0.42 ? 'tir' : part(w, 'pas') > 0.7 ? 'passe' : '',
  };
}

/* Meilleure passe : dans les pieds, dans la course ou en profondeur. */
const LEADS = [0, 2.5, 5, 8];

/* Goût du club pour cette passe : vers l'avant, vers les côtés, vers sa vedette. Zéro pour une équipe sans consigne. */
const AVANT_M = 18; // au-delà, avancer davantage n'attire pas plus
const COTE_M = 11; // on est sur l'aile à partir d'ici
function goutClub(w, p, m, x, z) {
  const T = p.team;
  const g = w.tw[T];
  const avance = clamp(((z - p.z) * ATT[T]) / AVANT_M, -1, 1);
  const elan = g.vert + (enContre(w, T) ? g.jaillit : 0);
  return elan * avance + (Math.abs(x) > COTE_M ? g.aile * 0.014 : 0) + (m.vedette ? VEDETTE.cherche : 0);
}

function choosePass(w, p) {
  const T = p.team,
    b = w.ball,
    att = ATT[T],
    OL = w.offside ? offsideLine(w, T) : 99,
    jit = T === 1 ? JIT[w.lv] : 0.014,
    press = nearestOppDist(w, p);
  let best = null,
    bs = -9,
    bl = 0,
    bp = 0,
    haut = null;
  const hum = humeur(w, T);
  // la même petite passe finit par lasser
  const lasse = w.tw[T].rep * hum.rep * Math.min(5, Math.max(0, w.courtes[T] - 1));
  const envieLob = w.tw[T].lob * hum.lob * temper(p).lob + (enContre(w, T) ? 0.012 : 0);
  // APPEL et APPEL PROF. : voir appel.js
  const demande = w.callT > 0 && (w.callKind === 'cross' || w.callKind === 'shoot');
  w.nonVu = p.nonVu;
  for (const m of w.teams[T]) {
    if (
      m === p ||
      vOf(T, m.z) >
        OL +
          (m.run && !m.run.seen
            ? ((m.run.seen = 1), (m.run.late = w.rnd() < w.tw[T].off ? 0.9 : 0.05))
            : m.run
              ? m.run.late
              : 0.05)
    )
      continue;
    const d0 = Math.hypot(m.x - p.x, m.z - p.z);
    if (d0 < 4 || d0 > 36) continue;
    const go = m.vz * att,
      run = (m.run && m.run.kind !== 'court') || (m.isHuman && go > 4.5);
    if (m.line === 'G' && press > 4) continue;
    const back = (p.fx * (m.x - p.x) + p.fz * (m.z - p.z)) / d0;
    const recul = coutRecul(w, p, m);
    let auSol = 0; // meilleure chance au sol vers ce partenaire
    for (const L of LEADS) {
      if (L && !run) break;
      const tt = d0 / (passSpeed(d0) * 0.8);
      const x = clamp(m.x + m.vx * tt * (L ? 1.1 : 0.9), -P.HW + 1.5, P.HW - 1.5),
        z = clamp(m.z + m.vz * tt * (L ? 1.1 : 0.9) + att * L, -P.HL + 3, P.HL - 3);
      const ia = w.ia[T],
        pr =
          passP(w, T, b.x, b.z, x, z, m, L ? passSpeed(Math.hypot(x - b.x, z - b.z)) * w.tw[T].thr : 0) *
          (back < -0.3 ? 0.88 : 1) *
          (m.line === 'G' ? 0.97 : 1),
        sp = spaceAt(w, T, x, z);
      auSol = Math.max(auSol, pr);
      if (pr < (m.isHuman && demande ? 0.36 : L ? w.tw[T].risk : 0.5) && press > 1.6) continue;
      let val = worth(T, x, z) * (0.55 + 0.45 * Math.min(1, sp / 4));
      if (ia) {
        const G = w.tw[T].vue;
        val = (1 - G) * val + G * Math.max(val, suite(w, T, x, z, m));
      }
      let s = pr * (val + 0.011 * Math.min(1, sp / 5)) - (1 - pr) * (0.022 + 0.5 * worth(1 - T, x, z));
      if (m === p.fedBy && m.gg > 0) s += 0.02 * pr; // une-deux
      if (m === p.fedBy && !(m.gg > 0)) s -= w.tw[T].ret; // ne pas se renvoyer le ballon sans avancer
      if (d0 > 16 && press > 1.8 && pr > 0.6)
        s += w.tw[T].long * Math.min(1, (sp - 3) / 4) * Math.min(1, (d0 - 16) / 8 + 0.4); // renversement vers un partenaire seul
      if (m.isHuman) s += 0.026 * (w.ent[p.slot] || 0) * pr + 0.014 * pr + (demande ? w.tw[T].call * pr : 0);
      if (m.line === 'G') s -= 0.012;
      if (!L && d0 < 15 && (m.z - p.z) * att < 7) s -= lasse;
      s -= recul;
      s += pr * goutClub(w, p, m, x, z);
      s += (w.rnd() + w.rnd() - 1) * jit;
      if (s > bs) {
        bs = s;
        best = m;
        bl = L;
        bp = pr;
        haut = null;
        p.pxg = pr * xgAt(T, x, z) * Math.min(1, 0.35 + sp / 4);
      }
    }
    for (const e of essaisLeves(w, p, m, OL, auSol)) {
      const D = Math.hypot(e.x - b.x, e.z - b.z);
      const pr = chanceLevee(w, T, b.x, b.z, e.x, e.z, m, dureeVol(D)) * (back < -0.1 ? 0.75 : 1);
      if (pr < 0.34) continue;
      const sp = spaceAt(w, T, e.x, e.z);
      const val = worth(T, e.x, e.z) * (0.6 + 0.4 * Math.min(1, sp / 4));
      let s = pr * (val + 0.011 * Math.min(1, sp / 5) + envieLob) - (1 - pr) * (0.016 + 0.3 * worth(1 - T, e.x, e.z));
      if (m.isHuman) s += 0.014 * pr + (demande ? w.tw[T].call * pr : 0);
      s += pr * goutClub(w, p, m, e.x, e.z);
      s += (w.rnd() + w.rnd() - 1) * jit;
      if (s > bs) {
        bs = s;
        best = m;
        bl = 0;
        bp = pr;
        haut = { lob: e.k, x: e.x, z: e.z, dx: e.x - m.x - m.vx * 0.1, dz: e.z - m.z - m.vz * 0.1, el: e.el };
        p.pxg = pr * xgAt(T, e.x, e.z) * Math.min(1, 0.35 + sp / 4);
      }
    }
  }
  w.nonVu = null;
  return best ? { m: best, s: bs, lead: bl, pr: bp, haut } : null;
}

function blocked(w, p) {
  // corps entre le ballon et le but
  const g = ATT[p.team] * P.HL,
    b = w.ball;
  let k = 1;
  for (const q of w.teams[1 - p.team])
    if (q.line !== 'G' && (q.z - b.z) * ATT[p.team] > 0 && segDist(q.x, q.z, b.x, b.z, 0, g) < 0.75) k *= 0.5;
  return k;
}

/* Appels : un seul appel en profondeur à la fois par équipe, plus un soutien ; chacun a un début, une durée et une raison. */
function startRun(w, p, kind, x, z, T) {
  p.run = { kind, x, z, t: T };
  p.runT = (kind === 'court' ? 2.5 : 1) + w.rnd() * 1.6;
  p.still = 0;
  if (kind === 'dos' || kind === 'débordement' || kind === 'surface') surprendDefenseur(w, p);
}

/* Porteur sur un côté près du but : premier poteau, second poteau, point de penalty. Le poste vide le plus proche
   est pris. */
const POSTES = [
  [2.2, 5.5],
  [-3.4, 6.5],
  [0.5, 11],
];

function appelSurface(w, T, m, cote) {
  const pris = w.teams[T].filter((q) => q.run && q.run.kind === 'surface').map((q) => q.run.poste);
  let mieux = -1;
  let bd = 24;
  POSTES.forEach((f, i) => {
    const d = Math.hypot(m.x - f[0] * cote, m.z - zOf(T, P.HL * 2 - f[1]));
    if (!pris.includes(i) && d < bd) {
      bd = d;
      mieux = i;
    }
  });
  if (mieux < 0) return false;
  startRun(w, m, 'surface', POSTES[mieux][0] * cote, zOf(T, P.HL * 2 - POSTES[mieux][1]), 2.2);
  m.run.poste = mieux;
  return true;
}

function planRuns(w, T) {
  const o = w.owner,
    att = ATT[T];
  if (!o || o.team !== T || o.hands) return;
  const free = nearestOppDist(w, o),
    vo = vOf(T, o.z),
    OL = w.offside ? offsideLine(w, T) : P.HL * 2 - 8,
    ahead = o.fz * att > 0.1;
  const contre = enContre(w, T),
    maxi = contre ? 3 : 2,
    centre = vo > 45 && Math.abs(o.x) > 8;
  let deep = 0,
    sup = 0;
  for (const m of w.teams[T])
    if (m.run) {
      if (m.run.kind === 'court') sup++;
      else deep++;
    }
  for (const m of w.teams[T]) {
    if (m === o || m.isHuman || m.line === 'G' || m.run || m.runT > 0) continue;
    const v = vOf(T, m.z),
      d = Math.hypot(m.x - o.x, m.z - o.z);
    if (m.gg > 0 && deep < 2 && v > 30) {
      startRun(w, m, 'une-deux', m.x * 0.85, zOf(T, Math.min(62, v + 11)), 1.5);
      deep++;
      continue;
    }
    if (centre && m.line !== 'D' && v > 34 && appelSurface(w, T, m, Math.sign(o.x))) continue;
    if (
      deep < maxi &&
      free > 1.5 &&
      (ahead || free > 4) &&
      d < 29 &&
      (m.line === 'A' || w.rnd() < (contre ? 0.7 : 0.3)) &&
      m.line !== 'D' &&
      v > vo - 5 &&
      OL < 61 &&
      OL - v < 11 &&
      OL - v > 1.6
    ) {
      // dans le dos : entre deux défenseurs
      let bx = m.x,
        bg = -1;
      for (let k = -2; k <= 2; k++) {
        const x = clamp(m.x + k * 3.5, -17, 17);
        let g = 9;
        for (const q of w.teams[1 - T])
          if (q.line !== 'G' && vOf(T, q.z) > v - 2)
            g = Math.min(g, Math.abs(q.x - x) + Math.max(0, vOf(T, q.z) - OL) * 0.5);
        g -= Math.abs(k) * 0.4;
        if (g > bg) {
          bg = g;
          bx = x;
        }
      }
      if (bg > 1.6) {
        startRun(w, m, 'dos', bx, zOf(T, Math.min(63, OL + 13)), 2.1);
        deep++;
        continue;
      }
    }
    if (
      m.line === 'D' &&
      deep < 1 &&
      vo > 34 &&
      Math.abs(o.x) > 9 &&
      m.x * o.x > 0 &&
      v < vo &&
      d < 20 &&
      w.rnd() < 0.3
    ) {
      startRun(w, m, 'débordement', Math.sign(o.x) * (P.HW - 2.2), zOf(T, Math.min(60, vo + 11)), 2.6);
      deep++;
      continue;
    }
    if (sup < 1 && free < 2.6 && w.rnd() < 0.5 && d > 9 && d < 24 && m.line !== 'D') {
      const k = 7.5 / d;
      startRun(w, m, 'court', o.x + (m.x - o.x) * k, o.z + (m.z - o.z) * k, 1.1);
      sup++;
    }
  }
}

export {
  JIT,
  analyse,
  biais,
  blocked,
  choosePass,
  lecture,
  marquage,
  part,
  passP,
  planRuns,
  spaceAt,
  suite,
  tiersHomme,
  worth,
  xgAt,
};
