/* Prise et perte du ballon, têtes, rebonds sur les corps. */
import { ATT, D2R, HOLD, P, clamp, ev, gauss, rot, vOf } from './base.js';
import { elan, isOffside } from './arrets.js';
import { inArea } from './deplacement.js';
import { bestPass, doKick, pickMate, shotAt } from './passes.js';
import { KICK } from './frappes.js';
import { DTB } from './conduite.js';
import { allonge, sursis } from './maitrise.js';
import { stagger } from './duels.js';
import { TW } from './equipes.js';
import { controleRate, regarde } from './variete.js';

/* Passe en retrait : un ballon donné du pied (ou à la touche) par un partenaire se joue au pied, jamais à la main, tant que personne d'autre ne l'a touché. */
const retrait = (w, k) => w.retro === k.team;

/* Le ballon est-il à l'équipe T ? Tenu par elle ou, s'il est libre, touché par elle en dernier.
   Un ballon que le gardien adverse relâche sur notre attaque reste à nous : on peut le reprendre. */
function ballonPour(w, T) {
  if (w.owner) return w.owner.team === T;
  if (w.lastTouchTeam === T) return true;
  return w.possTeam === T && !!w.lastKicker && w.lastKicker.line === 'G';
}

function setOwner(w, q, steal) {
  if (isOffside(w, q)) return;
  const from = w.passFrom,
    prev = w.owner;
  if (from && from.team === q.team && from !== q) {
    const n = ++w.chaine[q.team];
    w.chaine[1 - q.team] = 0;
    elan(w, q.team, n < 2 ? 0.02 : Math.min(0.09, 0.02 + 0.012 * n));
    if (n >= 3) ev(w, 'chaine', { team: q.team, n });
    q.fedBy = from;
    if (from === w.human) {
      w.hs.passOk++;
      ev(w, 'passOk');
    }
  } else {
    q.fedBy = null;
    if (from && from.team !== q.team && q === w.human) w.hs.inter++;
  }
  if (steal && prev) {
    elan(w, q.team, q.isHuman ? 0.15 : 0.1);
    if (!prev.isHuman) prev.recoverT = Math.max(prev.recoverT, TW.vol);
    if (q === w.human) {
      w.hs.tackles++;
    }
    if (prev === w.human) w.hs.losses++;
    ev(w, 'tacle', { human: q === w.human, lost: prev === w.human });
  } else if (from && from === w.human && from.team !== q.team) w.hs.losses++;
  if (w.aimedAt) {
    if (q === w.aimedAt) w.hs.hit++;
    w.aimedAt = null;
  }
  if (prev) prev.wind = null;
  if (!steal) q.ctlT = 0.26;
  if (from && from.team !== q.team) w.chaine[from.team] = 0;
  if (steal && prev) w.chaine[prev.team] = 0;
  if (w.possTeam !== q.team || w.lastTeam !== q.team) {
    if (w.lastTeam === 1 - q.team) w.perte[1 - q.team] = w.t;
    w.lastTeam = q.team;
  }
  if (w.retro >= 0 && !(q.line === 'G' && retrait(w, q))) w.retro = -1;
  else if (w.retro === q.team && q.isHuman === false && w.human && w.human.team === q.team) ev(w, 'retrait', { q });
  w.owner = q;
  q.holdT = 0;
  q.holdMax = HOLD[0] + w.rnd() * HOLD[1];
  q.thinkT = 0.12;
  if (prev !== q && !q.isHuman && q.line !== 'G') regarde(w, q);
  w.courtes[1 - q.team] = 0;
  q.intent = null;
  w.passTarget = null;
  w.passFrom = null;
  w.shotLive = false;
  w.lastTouchTeam = q.team;
  w.possTeam = q.team;
  if (q.line === 'G' && inArea(q.team, q.x, q.z) && !retrait(w, q)) q.hands = true;
}

function header(w, q) {
  if (isOffside(w, q)) return true;
  const b = w.ball,
    T = q.team,
    att = ATT[T],
    dg = Math.hypot(b.x, b.z - att * P.HL),
    own = vOf(T, b.z);
  let kind = null;
  if (q.isHuman) {
    if (!w.cmd || !(KICK[w.cmd.type] || w.cmd.type === 'poke')) return false;
    kind = w.cmd.type === 'poke' ? 'clear' : w.cmd.type;
    w.cmd = null;
    w.cmdStat.done++;
  } else if (dg < 13) kind = 'shoot';
  else if (own < 22 && w.lastTouchTeam !== T) kind = 'clear';
  else if (w.passTarget === q && (b.y < 1.7 || w.leve)) return false;
  else kind = own < 30 ? 'clear' : 'pass';
  if (kind === 'shoot' && dg < 22) {
    const k = w.keepers[1 - T],
      lv = T === 1 ? [1.3, 1, 0.8][w.lv] : 1;
    shotAt(
      w,
      q,
      (k.x > 0 ? -1 : 1) * (P.GW / 2 - 0.7),
      0.3 + w.rnd() * 1.3,
      13.5 + w.rnd() * 3,
      3.8 * (q.isHuman ? 0.8 : lv),
      0,
      false,
    );
    ev(w, 'tete', { human: q.isHuman });
    return true;
  }
  if (kind !== 'clear') {
    const m = q.isHuman ? pickMate(w, q.fx, q.fz, 0) : bestPass(w, q, false);
    if (m && Math.hypot(m.x - q.x, m.z - q.z) < 16) {
      const l = Math.hypot(m.x - b.x, m.z - b.z) || 1,
        r = rot((m.x - b.x) / l, (m.z - b.z) / l, gauss(w) * 4 * D2R);
      doKick(w, q, r[0], r[1], clamp(6 + l * 0.45, 7, 13), 2 * D2R, 0, 'pass');
      w.retro = -1;
      w.passTarget = m;
      w.passFrom = q;
      return true;
    }
  }
  const r = rot(q.x > 0 ? 0.4 : -0.4, att, gauss(w) * 12 * D2R),
    l = Math.hypot(r[0], r[1]);
  doKick(w, q, r[0] / l, r[1] / l, 12 + w.rnd() * 3, 28 * D2R, 0, 'clear');
  w.passFrom = null;
  w.passTarget = null;
  return true;
}

function anticipateJump(w) {
  // saut déclenché juste avant l'arrivée du ballon
  const b = w.ball,
    t = 0.2;
  if (w.owner || b.y < 1.3 || Math.hypot(b.vx, b.vz) > 17) return;
  const y = b.y + b.vy * t - 0.5 * P.G * t * t;
  if (y < 1.6 || y > 2.75) return;
  const x = b.x + b.vx * t,
    z = b.z + b.vz * t;
  for (const p of w.players)
    if (
      p.line !== 'G' &&
      !p.acro &&
      p.jumpT <= 0 &&
      y >= 1.75 + p.saut &&
      y <= 2.55 + p.saut &&
      p !== w.lastKicker &&
      !(w.leve && p === w.passTarget && !p.isHuman && vOf(p.team, p.z) < 57) &&
      !p.throwing &&
      Math.hypot(x - p.x - p.vx * t, z - p.z - p.vz * t) < 0.75 &&
      (!p.isHuman || w.cmd)
    )
      p.jumpT = 0.5;
}

/* Au contact, un adversaire ne prend pas le ballon du joueur humain d'un simple effleurement : il doit rester à portée
   un court instant. Ce sursis s'allonge pendant que la jauge se remplit (inp.appui) et pendant l'élan de la frappe. */
const SURSIS = [0.4, 0.28, 0.16]; // secondes de contact, par niveau
const SURSIS_APPUI = 0.4; // en plus pendant l'appui sur un bouton de frappe ou l'élan
const APPUI_MAX = 1; // au-delà, garder le bouton enfoncé ne protège plus
const OUBLI = 0.12; // contact rompu depuis ce temps : l'adversaire repart de zéro
const SURSIS_GARDIEN = 0.4; // part du sursis face au gardien, et à un tacle engagé
function tientBon(w, o, q) {
  if (w.t - (q.priseV || -9) > OUBLI) q.priseD = w.t;
  q.priseV = w.t;
  const arme = o.wind || (w.appuiT > 0 && w.appuiT < APPUI_MAX);
  const engage = q.line === 'G' || q.commitT > 0;
  const reaction = SURSIS[w.lv] * sursis(w, o) + (arme ? SURSIS_APPUI : 0);
  return w.t - q.priseD < reaction * (engage ? SURSIS_GARDIEN : 1);
}

function ownership(w) {
  const b = w.ball;
  let o = w.owner;
  if (o && o.hands) return;
  if (o && (Math.hypot(b.x - o.x, b.z - o.z) > 2.4 || b.y > 1.2)) {
    o = w.owner = null;
  }
  for (const q of w.players) {
    if (q === o || q.kickCd > 0 || q.acro || (!o && q.beat > 0)) continue;
    const d = Math.hypot(b.x - q.x, b.z - q.z);
    const hr = !q.isHuman
      ? 0.85
      : !o && w.passTarget && w.passTarget.team !== q.team
        ? [1.3, TW.hi, TW.hi - 0.1][w.lv]
        : 1.3;
    if (d > hr) continue;
    if (!o && q.isHuman && w.cmd && KICK[w.cmd.type] && b.y < 1.3) continue; // reprise en une touche
    if (o) {
      if (q.team === o.team || q.recoverT > 0 || q.beat > 0 || q.stag > 0) continue;
      if (
        (o.shield || (o.sk && o.sk.kind === 'roulette')) &&
        q.line !== 'G' &&
        (q.x - o.x) * (b.x - o.x) + (q.z - o.z) * (b.z - o.z) < 0.12 * d
      )
        continue; // ballon protégé : il faut le contourner
      const lim =
        q.line === 'G'
          ? 0.8
          : q.commitT > 0
            ? q.isHuman
              ? 0.66 + 0.03 * w.attr.def
              : o.isHuman
                ? 0.495 - 0.015 * w.attr.drib - (o.mv.duel - 1) * 0.2
                : 0.75 * q.mv.duel
            : q.isHuman
              ? TW.hs
              : o.isHuman &&
                  !o.sk &&
                  !(o.burst > 0) &&
                  q.line !== 'G' &&
                  Math.hypot(o.vx, o.vz) > 3 &&
                  (q.x - o.x) * o.vx + (q.z - o.z) * o.vz >
                    0.6 * Math.hypot(q.x - o.x, q.z - o.z) * Math.hypot(o.vx, o.vz)
                ? [0.3, TW.mur, TW.mur + 0.06][w.lv] - 0.02 * (w.attr.drib - 3)
                : 0.5;
      const portee = lim + (o.isHuman ? allonge(w, o) : 0);
      if (d > portee * (1 + 0.45 * (w.q[q.team] - (o.isHuman ? 0 : w.q[o.team])))) continue;
      if (q.commitT > 0 && (q.x - o.x) * o.fx + (q.z - o.z) * o.fz < -0.1 && d > 0.36) continue; // dans le dos : l'adversaire fait écran, c'est la faute qui guette
      if (o.holdT < (q.isHuman ? (q.commitT > 0 ? 0.15 : 0.4) : o.isHuman ? 0.7 : TW.gr)) continue; // le temps d'un contrôle
      if (b.y < 0.6 && d < Math.hypot(b.x - o.x, b.z - o.z) + (o.isHuman ? -0.05 : 0.04)) {
        if (o.isHuman && !o.shield && tientBon(w, o, q)) continue;
        const gl = q.commitT > 0.05;
        b.vx = q.vx * 0.6;
        b.vz = q.vz * 0.6;
        q.touchCd = 0.2;
        q.commitT = 0;
        q.tapT = 0.14;
        setOwner(w, q, true);
        if (gl && !o.isHuman && w.rnd() < 0.4) {
          o.fallT = 2.2;
          o.recoverT = 2;
        }
        return;
      } // tacle réussi
    } else {
      if (q.line === 'G' && inArea(q.team, b.x, b.z) && !retrait(w, q)) continue; // le gardien joue à la main
      /* le ballon va au bout de sa course : rien ne se passe avant que le pied, la jambe ou le corps ne le touche vraiment */
      const rx = b.x - q.x,
        rz = b.z - q.z,
        rvx = b.vx - q.vx,
        rvz = b.vz - q.vz,
        rel = Math.hypot(rvx, rvz, b.vy),
        v2 = rvx * rvx + rvz * rvz,
        tca = v2 > 0.2 ? Math.max(0, -(rx * rvx + rz * rvz) / v2) : 0,
        dm = Math.hypot(rx + rvx * tca, rz + rvz * tca),
        mine = w.passTarget === q || q.isHuman;
      const ici = tca <= DTB || d < 0.36,
        ya = b.y > P.R + 0.05 ? b.y + b.vy * tca - 4.9 * tca * tca : b.y;
      const ctl = d < (q.isHuman ? hr : 0.8) && b.y < (q.isHuman ? 0.9 : 0.6) && rel <= (mine ? 22 : 17),
        bas = b.y < 0.6 && rel > 5 && q !== w.lastKicker;
      if ((ctl || bas) && dm < 0.8 && tca < 0.13 && q.fallT <= 0) q.tapT = 0.09; // la jambe sort à la rencontre du ballon
      if (ctl) {
        if (!ici && ya < (q.isHuman ? 0.9 : 0.6)) {
          if (dm > 0.42 && d < 1.4) {
            const st = Math.min(dm - 0.4, (mine ? 3.2 : 1.6) * DTB),
              ux = (rx + rvx * tca) / dm,
              uz = (rz + rvz * tca) / dm;
            q.x += ux * st;
            q.z += uz * st;
          }
          continue;
        } // pas d'ajustement vers la trajectoire
        if (!q.isHuman && rel > 6 && controleRate(w, q, rel)) return;
        const k = q.isHuman ? 0.05 : rel > 18 ? 0.38 : rel > 12 ? 0.2 : 0.07;
        b.vx = q.vx + rvx * k;
        b.vz = q.vz + rvz * k;
        b.vy = Math.min(0, b.vy) * 0.2;
        b.spin = 0;
        b.top = 0;
        q.touchCd = 0.15;
        q.tapT = 0.12;
        setOwner(w, q, false);
        return;
      }
      if (q.chestT > 0) continue;
      if (
        b.y >= 1.25 &&
        b.y < 2.45 + q.saut &&
        d < 0.8 &&
        q !== w.lastKicker &&
        (q.jumpT > 0 || b.y < 1.95 + q.saut) &&
        Math.hypot(b.vx, b.vz) < 17
      ) {
        if (!ici && ya >= 1.3 && ya < 2.4) continue;
        if (header(w, q)) return;
      }
      if (d < 0.55 && b.y >= 0.6 && b.y < 1.7 && rel <= (mine ? 18 : 13) && q !== w.lastKicker) {
        // amorti poitrine : le ballon retombe devant
        if (!ici && d > 0.3 && ya > 0.6 && ya < 1.7) continue;
        b.vx = q.vx * 0.85 + q.fx * 0.5 + rvx * 0.08;
        b.vz = q.vz * 0.85 + q.fz * 0.5 + rvz * 0.08;
        b.vy = -1;
        b.spin = 0;
        b.top = 0;
        w.lastTouchTeam = q.team;
        q.chestT = 0.6;
        continue;
      }
      if (q === w.lastKicker || rel <= 5) continue;
      if (b.y < 0.6 && d < 0.8 && dm >= 0.3) {
        // contre : il tend la jambe, le ballon repart selon l'endroit du pied touché
        if (!ici) continue;
        if (q.fallT > 0 || w.rnd() < clamp((dm - 0.62) * 3, 0, 0.5)) {
          q.kickCd = 0.12;
          continue;
        }
        const u = clamp(gauss(w) * 0.5, -0.97, 0.97),
          l = Math.sqrt(v2) || 1,
          ix = -rvx / l,
          iz = -rvz / l,
          c = Math.sqrt(1 - u * u);
        devie(w, q, ix * c - iz * u, iz * c + ix * u, rel, 0.42);
        return;
      }
    }
  }
  corpsBallon(w, DTB);
}

/* Le ballon repart d'un contact : la part qui arrive de face est amortie, la part qui glisse est gardée. (nx, nz) va du corps vers le ballon. */
function devie(w, q, nx, nz, rel, e) {
  const b = w.ball,
    rvx = b.vx - q.vx,
    rvz = b.vz - q.vz,
    vn = rvx * nx + rvz * nz,
    tx = rvx - vn * nx,
    tz = rvz - vn * nz,
    G = w.shotLive && w.shotTeam !== q.team,
    bz = b.vz,
    v0 = Math.hypot(b.vx, b.vz);
  b.vx = q.vx * 0.8 - vn * e * nx + tx * 0.74;
  b.vz = q.vz * 0.8 - vn * e * nz + tz * 0.74;
  b.vy = Math.abs(b.vy) * 0.35 + Math.min(4.2, -Math.min(0, vn) * (0.05 + 0.17 * w.rnd()));
  b.spin = 0;
  b.top = 0;
  w.lastKicker = q;
  w.lastTouchTeam = q.team;
  w.retro = -1;
  q.kickCd = 0.3;
  q.tapT = 0.1;
  w.passTarget = null;
  if (G && b.vz * bz > 0 && Math.abs(b.vz) > 8 && Math.hypot(b.vx, b.vz) > 0.55 * v0) {
    const k = w.keepers[q.team];
    if (!k.dv) k.reactT = Math.max(k.reactT, 0.1) + 0.09;
  } else w.shotLive = false; // tir dévié : le gardien est pris à contre-pied
  ev(w, 'block', { p: q });
}

/* Corps solides : un ballon libre ne traverse personne, il rebondit sur ce qu'il touche (jambes, buste, tête). */
function corpsBallon(w, dt) {
  const b = w.ball;
  if (w.owner || w.inGoal) return;
  for (const q of w.players) {
    if (q.dv || q.acro || (q.kickCd > 0 && q === w.lastKicker) || (q.beat > 0 && b.y < 0.6)) continue; // défenseur éliminé jambes ouvertes : le petit pont passe
    const sol = q.fallT > 0.5 && q.fallT < 2,
      H = sol ? 0.35 : 1.82 + q.saut + (q.jumpT > 0 ? 0.3 : 0);
    if (
      b.y > H + 0.05 ||
      (q === w.passTarget && b.y < 0.9) ||
      (q.line === 'G' && w.mode === 'play' && inArea(q.team, b.x, b.z) && !retrait(w, q))
    )
      continue;
    const R = (sol ? 0.3 : b.y < 0.85 ? 0.13 : b.y < 1.5 ? 0.2 : 0.11) + P.R,
      rx = b.x - q.x,
      rz = b.z - q.z,
      rvx = b.vx - q.vx,
      rvz = b.vz - q.vz,
      A = rvx * rvx + rvz * rvz,
      B = rx * rvx + rz * rvz,
      C = rx * rx + rz * rz - R * R;
    if (B >= 0 || A < 0.25 || C > A * dt * dt * 2 + 1) continue;
    let t = 0;
    if (C > 0) {
      const D = B * B - A * C;
      if (D < 0) continue;
      t = (-B - Math.sqrt(D)) / A;
      if (t > dt) continue;
    }
    const px = rx + rvx * t,
      pz = rz + rvz * t,
      l = Math.hypot(px, pz) || 1,
      nx = px / l,
      nz = pz / l;
    b.x += b.vx * t;
    b.z += b.vz * t;
    if (w.mode === 'play') {
      devie(w, q, nx, nz, Math.sqrt(A), b.y < 0.85 ? 0.4 : b.y < 1.5 ? 0.26 : 0.5);
      if (b.y > 0.85 && Math.sqrt(A) > 13) stagger(q, -nx, -nz, 0.16);
      return;
    }
    const vn = rvx * nx + rvz * nz;
    b.vx -= 1.35 * vn * nx;
    b.vz -= 1.35 * vn * nz;
    return;
  }
}

export { anticipateJump, ballonPour, corpsBallon, ownership, retrait, setOwner };
