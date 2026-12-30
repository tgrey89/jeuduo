/* Conduite du ballon. */
import { P, clamp } from './base.js';
import { FOUL } from './arrets.js';
import { VIF } from './dribbles.js';
import { distance, maitrise, virage } from './maitrise.js';

const SUIVI = 30; // par seconde : vitesse à laquelle le ballon rejoint sa place devant le pied

const DTB = 1 / 120;

function foulee(v) {
  if (v <= FOUL[0][0]) return FOUL[0][1];
  for (let i = 1; i < FOUL.length; i++)
    if (v < FOUL[i][0]) {
      const a = FOUL[i - 1],
        b = FOUL[i];
      return a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0]);
    }
  return FOUL[4][1];
}

function closeControl(w, p, dx, dz, dt) {
  const b = w.ball,
    rx = b.x - p.x,
    rz = b.z - p.z,
    d = Math.hypot(rx, rz);
  if (b.y > 0.6 || d > 1.7 || p.hands) return false;
  const m = Math.hypot(dx, dz),
    sp = Math.hypot(p.vx, p.vz),
    run = p.sprinting && !(p.isHuman && w.cmd),
    k = maitrise(w, p);
  let ux = p.fx,
    uz = p.fz;
  if (m > 0.15) {
    ux = dx / m;
    uz = dz / m;
  }
  if (p.bdx == null || p.holdT < 0.03) {
    const l = d || 1;
    p.bdx = d > 0.1 ? rx / l : ux;
    p.bdz = d > 0.1 ? rz / l : uz;
  }
  /* changement de direction : une touche qui coupe la trajectoire (le ballon file en ligne droite vers sa nouvelle place, il ne tourne pas autour du joueur) */
  const rate = virage(k, run) * p.mv.turn * (p.sk && VIF.test(p.sk.kind) ? 2.4 : 1),
    cx = ux - p.bdx,
    cz = uz - p.bdz,
    c = Math.hypot(cx, cz);
  p.cutT = Math.max(0, (p.cutT || 0) - dt);
  if (c > 0.02) {
    if (!p.cut && c > 0.3) {
      p.cutS = p.bdx * uz - p.bdz * ux >= 0 ? 1 : -1;
      p.cutT = 0.17;
    }
    const st = Math.min(c, rate * 0.8 * dt);
    p.bdx += (cx / c) * st;
    p.bdz += (cz / c) * st;
  } else {
    p.bdx = ux;
    p.bdz = uz;
  }
  p.cut = c > 0.3 ? 1 : 0;
  p.dph = p.gph !== undefined ? p.gph : (p.dph || 0) + (dt * sp) / foulee(sp); // une touche par foulée complète, calée sur la cadence de course : le pied arrive sur le ballon en l'air, pas en appui
  const n = Math.floor(p.dph),
    hz = Math.abs(Math.sin(n * 12.9898 + p.slot * 7.3 + p.team) * 43758.5453) % 1; // chaque touche est un peu différente
  const mv = Math.min(1, sp / 3),
    avance = p.dph + sp / foulee(sp) / SUIVI, // rattrape le retard du suivi : le ballon revient au pied quand le pied le touche
    reach = distance(k, p, run, avance - Math.floor(avance), hz, mv);
  const bl = Math.hypot(p.bdx, p.bdz),
    sv = 0.05 * mv + (p.cutS || 1) * Math.max(0, 0.55 - bl) * 0.45,
    px = -uz,
    pz = ux; // un pied puis l'autre ; en demi-tour le ballon passe à côté des appuis
  let X = p.x + p.bdx * reach + px * sv,
    Z = p.z + p.bdz * reach + pz * sv;
  if (!p.isHuman) {
    X = clamp(X, -P.HW + 0.3, P.HW - 0.3);
    Z = clamp(Z, -P.HL + 0.3, P.HL - 0.3);
  } // un bot garde le ballon du bon côté de la ligne
  let ex = (X - b.x) * SUIVI,
    ez = (Z - b.z) * SUIVI;
  const e = Math.hypot(ex, ez),
    cap = 7;
  if (e > cap) {
    ex *= cap / e;
    ez *= cap / e;
  }
  b.vx = p.vx + ex;
  b.vz = p.vz + ez;
  if (b.y <= P.R + 0.02) b.vy = 0;
  b.spin = 0;
  w.lastTouchTeam = p.team;
  return true;
}

function dribble(w, p, dx, dz) {
  const b = w.ball;
  if (p.touchCd > 0 || b.y > 0.5 || p.hands) return;
  const rx = b.x - p.x,
    rz = b.z - p.z;
  if (Math.hypot(rx, rz) > 0.85) return;
  const m = Math.hypot(dx, dz),
    bs = Math.hypot(b.vx, b.vz);
  if (m < 0.15) {
    if (bs > 0.4) {
      b.vx = p.vx * 0.5;
      b.vz = p.vz * 0.5;
      p.touchCd = 0.2;
    }
    return;
  } // arrêt du ballon
  const ux = dx / m,
    uz = dz / m,
    ahead = rx * ux + rz * uz,
    along = b.vx * ux + b.vz * uz;
  const pv = Math.max(0, p.vx * ux + p.vz * uz),
    align = bs > 0.3 ? along / bs : -1;
  if (ahead < 0.35 || align < 0.94 || (ahead < 0.6 && along < pv * 0.98)) {
    const ps = Math.hypot(p.vx, p.vz),
      sv = p.vx * ux + p.vz * uz,
      lat = Math.sqrt(Math.max(0, ps * ps - sv * sv)); // crochet : touche plus ferme
    const wait = p.isHuman && w.cmd;
    const push = (p.sprinting && !wait ? pv * 1.13 + 1.15 : pv * 1.04 + (wait ? 0.7 : 1.1)) + 0.5 * lat;
    if (sv < 1) {
      b.vx = p.vx + ux * 1.6;
      b.vz = p.vz + uz * 1.6;
    } // demi-tour : le ballon reste avec le joueur
    else {
      b.vx = ux * push + (p.vx - ux * sv) * 0.45;
      b.vz = uz * push + (p.vz - uz * sv) * 0.45;
    }
    b.spin = 0;
    p.touchCd = p.sprinting ? 0.34 : 0.26;
    w.lastTouchTeam = p.team;
  }
}

export { DTB, closeControl, dribble };
