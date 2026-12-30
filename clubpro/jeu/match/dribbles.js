/* Gestes techniques. */
import { clamp, ev, rot } from './base.js';
import { elan } from './arrets.js';
import { depense, souffleDe } from './endurance.js';
import { nearestOpp } from './deplacement.js';

/* ---------- Dribbles ----------
 Un geste ne passe pas tout seul : il faut le faire près du défenseur, quand il arrive vite, et ne pas répéter le même.
 Entrée : skill(w,joueur,dx,dz) avec la direction du joystick (0,0 : feinte de frappe). */
const SK = {
  crochet: { T: 0.32, d: 2.7, p: 0.42, b: 0.46 },
  retour: { T: 0.38, d: 2.4, p: 0.34, b: 0.42 },
  pont: { T: 0.7, d: 2.6, p: 0.36, b: 0.42 },
  passement: { T: 0.42, d: 3.1, p: 0.33, b: 0.4 },
  feinte: { T: 0.36, d: 3.6, p: 0.38, b: 0.42 },
  /* gestes en combinaison ; r : risque de le rater sans dribble */
  elastico: { T: 0.42, d: 2.8, p: 0.52, b: 0.72, r: 0.34 },
  roulette: { T: 0.6, d: 2.9, p: 0.5, b: 0.72, r: 0.2 },
  talonnade: { T: 0.4, d: 2.8, p: 0.44, b: 0.44, r: 0.12 },
  foulard: { T: 0.72, d: 2.6, p: 0.56, b: 0.66, r: 0.42 },
  double: { T: 0.56, d: 2.9, p: 0.5, b: 0.72, r: 0.16 },
};

const VIF = /crochet|retour|elastico|roulette|double/;

const strength = (w, p) =>
  p.mv.duel *
  w.tw[p.team].force *
  (p.isHuman ? 1 + 0.025 * (w.attr.def - 3) : (p.team === 1 ? [0.9, 1, 1.08][w.lv] : 1) * (1 + 0.05 * w.q[p.team])) *
  (p.shield ? 1.2 : 1) *
  (p.stag > 0 ? 0.55 : 1) *
  (0.85 + 0.15 * souffleDe(p));

function skillKind(p, dx, dz) {
  const m = Math.hypot(dx, dz);
  if (m < 0.3) return 'feinte';
  const c = (dx * p.fx + dz * p.fz) / m;
  return c > 0.8
    ? p.sprinting || Math.hypot(p.vx, p.vz) > 5.6
      ? 'pont'
      : 'passement'
    : c < -0.5
      ? 'retour'
      : 'crochet';
}

function skill(w, p, dx, dz, force) {
  const b = w.ball,
    ench = !!force && p.isHuman && p.skK !== force && w.t - (p.skE || -9) < 1.1;
  if (
    w.owner !== p ||
    p.hands ||
    p.wind ||
    (p.skT > 0 && !(ench && (!p.sk || p.sk.t < 0.06))) ||
    p.stag > 0 ||
    b.y > 0.5 ||
    Math.hypot(b.x - p.x, b.z - p.z) > 1.25
  )
    return false;
  const kind = force || skillKind(p, dx, dz),
    K = SK[kind],
    m = Math.hypot(dx, dz) || 1;
  let ux = dx / m,
    uz = dz / m;
  const side = p.fx * dz - p.fz * dx > 0 ? 1 : -1;
  p.sk = {
    kind,
    t: K.T,
    T: K.T,
    ux,
    uz,
    side: kind === 'passement' || kind === 'feinte' ? (w.rnd() < 0.5 ? 1 : -1) : side,
    f0x: p.fx,
    f0z: p.fz,
  };
  p.skT = p.isHuman ? Math.max(0.9, K.T + 0.3) : 2.6 + w.rnd() * 2;
  p.combo = ench ? Math.min(3, (p.combo || 1) + 1) : 1;
  p.skK = kind;
  p.skE = w.t + K.T;
  p.flash = Math.max(0, (p.flash || 0) - (w.t - (p.flashT || 0)) / 7) + (ench ? 0.35 : 1);
  p.flashT = w.t;
  depense(p, 0.025);
  depense(p, 0.02 * p.flash); // flash : gestes enchaînés, de plus en plus lisibles et fatigants

  let won = 0;
  const adresse = p.isHuman ? w.attr.drib : p.team === 1 ? [1.6, 2.4, 3.2][w.lv] : 2.4;
  if (K.r && w.rnd() < Math.max(0.03, K.r - 0.075 * adresse - (souffleDe(p) < 0.2 ? -0.15 : 0))) {
    // raté : le ballon s'échappe
    p.sk = null;
    p.skT = 0.7;
    b.vx = p.vx * 0.6 + ux * 2.4 + (w.rnd() - 0.5) * 2;
    b.vz = p.vz * 0.6 + uz * 2.4 + (w.rnd() - 0.5) * 2;
    b.vy = 0;
    w.owner = null;
    w.lastKicker = p;
    w.lastTouchTeam = p.team;
    w.passFrom = null;
    w.passTarget = null;
    p.kickCd = 0.32;
    if (p.isHuman) w.hs.skills++;
    ev(w, 'geste', { p, kind, won: 0, rate: true, side: 1 });
    return true;
  }
  for (const q of w.teams[1 - p.team]) {
    if (q.isHuman || q.beat > 0 || (q.line === 'G' && kind !== 'feinte')) continue;
    const rx = q.x - p.x,
      rz = q.z - p.z,
      d = Math.hypot(rx, rz) || 1;
    if (d > K.d * (q.line === 'G' ? 2.6 : 1) || (rx * p.fx + rz * p.fz) / d < -0.35) continue;
    const cl = -((q.vx - p.vx) * rx + (q.vz - p.vz) * rz) / d,
      same = q.seenK === kind && w.t - q.seenT < 9;
    let P =
      K.p +
      0.055 * clamp(cl, -1, 5) +
      (q.commitT > 0 ? 0.4 : 0) +
      (p.isHuman ? 0.06 * (w.attr.drib - 3) : 0) +
      (q.team === 1 ? [0.15, 0, -0.1][w.lv] : 0) -
      (d < 0.75 ? 0.12 : 0) -
      (q.mv.turn - 1) * 0.5;
    if (same) P *= 0.45;
    P *= Math.pow(0.78, p.flash - 1);
    if (souffleDe(p) < 0.2) P *= 0.6;
    P += 0.09 * ((p.combo || 1) - 1);
    q.seenK = kind;
    q.seenT = w.t;
    if (w.rnd() < clamp(P, 0.05, 0.92)) {
      q.beat = (K.b * (q.line === 'G' ? 0.7 : 1) + w.rnd() * 0.16) * (p.isHuman ? 1 : w.tw[p.team].elim);
      const s = p.sk.side,
        k = /crochet|elastico|double/.test(kind) ? 1.5 : 1;
      q.vx += -p.fz * -s * k * -1;
      q.vz += p.fx * -s * k * -1;
      won++;
    }
  }
  if (kind === 'pont') {
    const q = nearestOpp(w, p);
    if (q && p._nd < 4 && (won || w.rnd() < 0.35)) {
      const c = ux * (q.z - p.z) - uz * (q.x - p.x),
        r = rot(ux, uz, (c > 0 ? -1 : 1) * (p._nd < 2 ? 0.3 : 0.18));
      p.sk.ux = ux = r[0];
      p.sk.uz = uz = r[1];
    } // réussi : le ballon passe à côté ; raté : il tape dans le défenseur
    const v = Math.hypot(p.vx, p.vz) + 3.9;
    b.vx = ux * v;
    b.vz = uz * v;
    b.vy = 0;
    b.spin = 0;
    w.owner = null;
    w.lastKicker = p;
    w.lastTouchTeam = p.team;
    w.passFrom = null;
    w.passTarget = p;
    p.kickCd = 0.3;
  }
  if (kind === 'foulard') {
    const v = Math.max(3.6, Math.hypot(p.vx, p.vz)) + 1.5;
    b.vx = p.fx * v;
    b.vz = p.fz * v;
    b.y = Math.max(b.y, 0.25);
    b.vy = 5.6;
    b.spin = 0;
    w.owner = null;
    w.lastKicker = p;
    w.lastTouchTeam = p.team;
    w.passFrom = null;
    w.passTarget = p;
    p.kickCd = 0.55;
    p.sk.ux = p.fx;
    p.sk.uz = p.fz;
  }
  if (kind === 'talonnade') {
    p.burst = 0.5;
    p.vx += p.fx * 1.6;
    p.vz += p.fz * 1.6;
  }
  if (p === w.human) {
    const h = w.lec.h;
    for (const q in h) h[q] = 0.3 + (h[q] - 0.3) * 0.93;
    h.dri += 1;
  }
  if (won) p.burst = force ? 0.95 : 0.65;
  if (p.isHuman) {
    w.hs.skills++;
    if (won) w.hs.beat++;
  }
  if (won) elan(w, p.team, p.isHuman ? 0.17 : 0.1);
  ev(w, 'geste', { p, kind, won, side: p.sk.side, combo: p.combo });
  return true;
}

export { SK, VIF, skill, skillKind, strength };
