/* Course, appuis et placement des joueurs. */
import { elanDepart, reprise } from './endurance.js';
import { plafond } from './allure.js';
import { P, clamp, vOf, xOf, zOf } from './base.js';
import { VIF } from './dribbles.js';
import { charge, contact } from './duels.js';
import { TW } from './equipes.js';
import { biais } from './lecture.js';

/* ---------- Déplacement ---------- */
/* Style de déplacement et gabarit par profil. acc/turn : adhérence au démarrage et en virage ; top : écart de vitesse de pointe (m/s) ;
 touch : longueur des touches de balle ; duel : impact au tacle. build, cad, arm, lean ne servent qu'à l'affichage.
 Compensation voulue : qui est vif est plus léger au duel, qui est lourd gagne ses duels. */
const MV = {
  finisseur: { acc: 1.12, turn: 1.02, top: 0.15, touch: 1.0, duel: 1.0, build: 's', cad: 1.0, arm: 1.05, lean: 0.04 },
  ailier: { acc: 1.18, turn: 1.14, top: 0.35, touch: 1.18, duel: 0.86, build: 'v', cad: 0.89, arm: 1.2, lean: 0.05 },
  meneur: {
    acc: 1.0,
    turn: 1.2,
    top: -0.1,
    touch: 0.8,
    ct: 0.68,
    duel: 0.92,
    build: 'v',
    cad: 0.96,
    arm: 0.85,
    lean: -0.03,
  },
  recuperateur: {
    acc: 1.03,
    turn: 1.02,
    top: 0,
    touch: 0.95,
    duel: 1.12,
    build: 's',
    cad: 1.0,
    arm: 1.1,
    lean: 0.08,
  },
  central: {
    acc: 0.88,
    turn: 0.82,
    top: -0.1,
    touch: 1.08,
    duel: 1.2,
    build: 'p',
    cad: 1.08,
    arm: 0.95,
    lean: -0.01,
  },
  lateral: { acc: 1.09, turn: 1.04, top: 0.25, touch: 1.1, duel: 0.98, build: 's', cad: 0.95, arm: 1.12, lean: 0.04 },
  gardien: { acc: 0.96, turn: 0.95, top: -0.2, touch: 1.0, duel: 1.05, build: 'p', cad: 1.04, arm: 0.95, lean: 0.02 },
};

const BOTMV = ['gardien', 'central', 'central', 'ailier', 'recuperateur', 'ailier', 'finisseur', 'meneur'];

/* Bots : mêmes styles, écarts réduits, sinon les attaquants vifs débordent sans cesse les centraux. */
const BMV = {};

for (const k in MV) {
  const m = MV[k],
    d = /ailier|finisseur/.test(k) ? 0.15 : 0.4,
    o = (BMV[k] = { ...m });
  for (const q of ['acc', 'turn', 'touch', 'duel']) o[q] = 1 + (m[q] - 1) * d;
  o.top = m.top * d;
  if (k === 'central') {
    o.acc = 1;
    o.turn = 0.97;
    o.top = 0;
  }
}

let _B = null; // ballon du match en cours, pour l'orientation des joueurs

/* Course avec inertie : on démarre fort puis l'accélération s'éteint, on freine et on tourne avec une adhérence limitée. */
function move(p, dx, dz, vmax, dt) {
  if (p.acro) return; // en l'air ou au sol : le geste se termine d'abord
  vmax = Math.min(vmax, plafond(p));
  const f = 1 - Math.exp(-(p.isHuman ? 24 : 10) * dt);
  p.ix += (dx * vmax - p.ix) * f;
  p.iz += (dz * vmax - p.iz) * f;
  const sp = Math.hypot(p.vx, p.vz),
    g0 =
      (p.isHuman ? 1.08 : 1) *
      (p.beat > 0 ? 0.3 : 1) *
      (p.stag > 0 ? 0.4 : 1) *
      (p.burst > 0 ? 1.3 : 1) *
      elanDepart(p),
    g = g0 * p.mv.acc * (p.sk && p.sk.kind !== 'feinte' ? 1.7 : 1),
    gt = g0 * p.mv.turn * (p.sk && VIF.test(p.sk.kind) ? 2.6 : 1);
  let ax = p.ix - p.vx,
    az = p.iz - p.vz;
  if (sp > 0.6) {
    const ux = p.vx / sp,
      uz = p.vz / sp;
    let al = ax * ux + az * uz,
      lt = ax * -uz + az * ux;
    if (sp > 3 && !p.sk && !(p.burst > 0) && !(p.skT > 0)) {
      const dem = Math.abs(lt) / (9.2 * gt * dt),
        d0 = p.isHuman ? 1.5 : TW.turn;
      if (dem > d0) al = Math.min(al, -Math.min(1, (dem - d0) / 3) * 5.5 * g * dt);
    } // virage serré : on freine pour tourner court, au lieu de glisser sur un grand arc
    al = clamp(al, -8.8 * g * dt, Math.max(1.2, 8.6 * (1 - 0.085 * sp)) * g * reprise(p) * dt);
    lt = clamp(lt, -9.2 * gt * dt, 9.2 * gt * dt);
    ax = ux * al - uz * lt;
    az = uz * al + ux * lt;
  } else {
    const d = Math.hypot(ax, az),
      l = 8.6 * g * reprise(p) * dt;
    if (d > l) {
      ax *= l / d;
      az *= l / d;
    }
  }
  p.vx += ax;
  p.vz += az;
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  p.x = clamp(p.x, -P.HW - 2.5, P.HW + 2.5);
  p.z = clamp(p.z, -P.HL - 1.2, P.HL + 1.2);
  const s2 = Math.hypot(p.vx, p.vz),
    m = Math.hypot(dx, dz);
  let tx = p.fx,
    tz = p.fz,
    k = 9;
  if (p.lk && _B && s2 < (p.line === 'G' ? 9 : 3.4)) {
    tx = _B.x - p.x;
    tz = _B.z - p.z;
    const l = Math.hypot(tx, tz);
    if (l > 0.4) {
      tx /= l;
      tz /= l;
    } else {
      tx = p.fx;
      tz = p.fz;
    }
    k = 6;
  } // allure modérée : on garde le ballon à l'oeil
  else if (s2 > 0.6) {
    tx = p.vx / s2;
    tz = p.vz / s2;
  } else if (m > 0.2) {
    tx = dx / m;
    tz = dz / m;
  }
  k = Math.min(1, k * dt);
  let fx = p.fx + (tx - p.fx) * k,
    fz = p.fz + (tz - p.fz) * k;
  const fl = Math.hypot(fx, fz);
  if (fl < 1e-3) {
    fx = -p.fz;
    fz = p.fx;
  } else {
    fx /= fl;
    fz /= fl;
  }
  p.fx = fx;
  p.fz = fz;
  p.phase += s2 * dt * 2.6;
}

function goTo(p, tx, tz, vmax, dt, arrive) {
  let dx = tx - p.x,
    dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  if (arrive && !p.isHuman) {
    const out = p.line === 'G' ? p.tol || 0.4 : 0.95;
    if (d < 0.25) p.still = 1;
    else if (d > out) p.still = 0;
    if (p.still) {
      move(p, 0, 0, vmax, dt);
      p.ddx = p.ddz = 0;
      return;
    }
  } // en place : on s'arrête vraiment, sans micro-corrections
  if (d < 0.05) {
    move(p, 0, 0, vmax, dt);
    p.ddx = p.ddz = 0;
    return;
  }
  const s = arrive ? Math.min(1, d / 1.5) : 1;
  dx = (dx / d) * s;
  dz = (dz / d) * s;
  p.ddx = dx;
  p.ddz = dz;
  move(p, dx, dz, vmax, dt);
}

function face(p, tx, tz, dt) {
  if (p.acro) return;
  let dx = tx - p.x,
    dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.1) return;
  dx /= d;
  dz /= d;
  const k = Math.min(1, 8 * dt);
  let fx = p.fx + (dx - p.fx) * k,
    fz = p.fz + (dz - p.fz) * k;
  const fl = Math.hypot(fx, fz) || 1;
  p.fx = fx / fl;
  p.fz = fz / fl;
}

function home(w, p, o) {
  const T = p.team,
    b = w.ball,
    vb = clamp(vOf(T, b.z), 0, 70),
    poss = w.possTeam === T ? 1 : -1;
  let v;
  if (p.line === 'D')
    v = poss > 0 ? clamp(p.bv + 6 + (vb - 35) * 0.6, 7, 45) : clamp(p.bv + w.tw[T].line + (vb - 35) * 0.72, 5.5, 42);
  else if (p.line === 'M') v = clamp(p.bv + (vb - 35) * 0.65 + poss * 5, 13, 58);
  else v = clamp(p.bv + (vb - 35) * 0.6 + poss * 5, 22, 64);
  v += w.elan[T] * (p.line === 'D' ? 3.2 : 4.2) * (vb > 14 ? 1 : 0.3); // fin de match : mené, on monte ; devant, on recule
  if (p.line === 'M' && Math.abs(p.bu) < 9 && poss > 0) {
    for (const m of w.teams[T])
      if (m.line === 'D' && m !== p && vOf(T, m.z) > vb + 3 && vOf(T, m.z) > 30) {
        v = Math.min(v, m.bv + 8);
        break;
      }
  } // un défenseur est monté : le milieu axial couvre
  const u = clamp(
    p.bu * (poss > 0 ? 1 : 0.8) + xOf(T, b.x) * 0.35 - (poss < 0 && w.ia[T] ? biais(w, 1 - T) * w.tw[T].lec : 0),
    -20,
    20,
  ); // le bloc glisse vers le côté que l'adversaire préfère
  o.x = xOf(T, u);
  o.z = zOf(T, v);
  return o;
}

function nearestOpp(w, p) {
  let d = 1e9,
    r = null;
  for (const q of w.teams[1 - p.team]) {
    const dd = Math.hypot(q.x - p.x, q.z - p.z);
    if (dd < d) {
      d = dd;
      r = q;
    }
  }
  p._nd = d;
  return r;
}

function nearestOppDist(w, p) {
  nearestOpp(w, p);
  return p._nd;
}

function inArea(T, x, z) {
  return Math.abs(x) < P.PAW && vOf(T, z) < P.PAD && vOf(T, z) > -0.5;
}

function separate(w) {
  const ps = w.players,
    o = w.owner,
    jeu = w.mode === 'play';
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i];
    for (let j = i + 1; j < ps.length; j++) {
      const c = ps[j],
        dx = c.x - a.x,
        dz = c.z - a.z,
        d2 = dx * dx + dz * dz;
      if (d2 > 6.3 || d2 < 1e-6) continue;
      const d = Math.sqrt(d2);
      if (d < 0.8) {
        if (jeu && !w.so && (a.chg > 0 || c.chg > 0) && a.team !== c.team && d < 0.88) {
          for (const p of [a, c])
            if (p.chg > 0) {
              charge(w, p, p === a ? c : a);
              p.chg = 0;
            }
        }
        contact(w, a, c, dx / d, dz / d, d);
        continue;
      }
      /* on s'évite avant de se rentrer dedans, sauf quand le ballon est en jeu entre les deux */
      if (a === o || c === o || a.dv || c.dv || a.commitT > 0 || c.commitT > 0 || (a.fallT > 0 && c.fallT > 0))
        continue;
      if (!o && a.team !== c.team && Math.hypot(w.ball.x - a.x, w.ball.z - a.z) < 3) continue;
      const vx = c.vx - a.vx,
        vz = c.vz - a.vz,
        v2 = vx * vx + vz * vz;
      if (v2 < 1.5) continue;
      const t = -(dx * vx + dz * vz) / v2;
      if (t <= 0 || t > 0.55) continue;
      let mx = dx + vx * t,
        mz = dz + vz * t,
        m = Math.hypot(mx, mz);
      if (m > 0.72) continue;
      if (m < 0.05) {
        mx = -vz;
        mz = vx;
        m = Math.hypot(mx, mz);
      }
      const g = (5.5 * (1 - t / 0.6)) / 120 / m;
      if (!a.isHuman && !(a.fallT > 0)) {
        a.vx -= mx * g;
        a.vz -= mz * g;
      }
      if (!c.isHuman && !(c.fallT > 0)) {
        c.vx += mx * g;
        c.vz += mz * g;
      }
    }
  }
}

export function suisBallon(valeur) {
  _B = valeur;
}

export { BMV, BOTMV, MV, face, goTo, home, inArea, move, nearestOpp, nearestOppDist, separate };
