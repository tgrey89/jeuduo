/* Mesures du terrain, hasard et petits calculs partagés. */
const P = { HW: 22.5, HL: 35, GW: 6, GH: 2.1, R: 0.11, G: 9.81, PAW: 13, PAD: 13 };

const BOTERR = 2.1; // écart-type angulaire des tirs des bots (degrés)

const KS = 5.0,
  KR = 0.53; // gardien : vitesse de plongeon (m/s), envergure utile (m)

const HOLD = [1.5, 2.0]; // temps de conduite visé par les bots (s) : minimum, part aléatoire

const D2R = Math.PI / 180,
  ATT = [-1, 1];

// 2-3-2 : [poste, ligne, u latéral, v profondeur depuis son but]
const FORM = [
  ['G', 'G', 0, 1.5],
  ['DG', 'D', -8, 15],
  ['DD', 'D', 8, 15],
  ['MG', 'M', -15, 30],
  ['MC', 'M', 0, 27],
  ['MD', 'M', 15, 30],
  ['AG', 'A', -6, 44],
  ['AD', 'A', 6, 44],
];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const zOf = (T, v) => ATT[T] * (v - P.HL),
  vOf = (T, z) => z * ATT[T] + P.HL,
  xOf = (T, u) => (ATT[T] < 0 ? u : -u);

function setDir(w) {
  ATT[0] = w.dir;
  ATT[1] = -w.dir;
} // l'équipe 0 attaque vers dir ; inversé à la mi-temps

function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(w) {
  return (w.rnd() + w.rnd() + w.rnd() + w.rnd() - 2) * 1.732;
}

function ev(w, type, extra) {
  const e = extra || {};
  e.type = type;
  w.events.push(e);
}

function rot(dx, dz, a) {
  const c = Math.cos(a),
    s = Math.sin(a);
  return [dx * c - dz * s, dx * s + dz * c];
}

function segDist(px, pz, x0, z0, x1, z1) {
  const dx = x1 - x0,
    dz = z1 - z0,
    l = dx * dx + dz * dz;
  let t = l > 0 ? ((px - x0) * dx + (pz - z0) * dz) / l : 0;
  t = clamp(t, 0, 1);
  return Math.hypot(px - x0 - dx * t, pz - z0 - dz * t);
}

function segDist2(w, T, x0, z0, x1, z1) {
  let m = 99;
  for (const q of w.teams[1 - T]) {
    const d = segDist(q.x, q.z, x0, z0, x1, z1);
    if (d < m) m = d;
  }
  return m;
}

export { ATT, BOTERR, D2R, FORM, HOLD, KR, P, clamp, ev, gauss, rng, rot, segDist, segDist2, setDir, vOf, xOf, zOf };
