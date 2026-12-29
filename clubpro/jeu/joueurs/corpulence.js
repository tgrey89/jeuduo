/* Corpulence : épaissit ou affine un corps déjà modelé, puis le visage. poids et rondeur vont de -1 (fin) à 1 (fort). */
import * as THREE from 'three';
import { BI, D } from './donnees.js';
import { lisse } from './calculs.js';

const CRANS = 5; // crans par unité de poids : un corps gardé en mémoire par cran
const MINCE = 0.45; // un corps fin s'écarte moins du corps moyen qu'un corps fort
const ECART = 0.02; // m : bras écartés du buste au poids le plus fort
const VISAGE = 0.35; // part du poids qui se voit aussi sur le visage
/* Épaississement : [hauteur entre hanche (0) et cou (1), étendue, largeur, devant, derrière], en part du rayon */
const BUSTE = [
  [0, 0.17, 0.18, 0.16, 0.2],
  [0.27, 0.2, 0.33, 0.88, 0.16],
  [0.64, 0.17, 0.1, 0.24, 0.1],
];
const CUISSE = 0.2;
const MOLLET = 0.1;
const BRAS = 0.24;
const AVANT_BRAS = 0.15;
const cloche = (x) => Math.exp(-x * x);
const force = (w) => (w < 0 ? w * MINCE : w);

/* Corps `bk` au poids voulu : rend sa clé, « a_s » ou « a_s@3 ». */
export function gabarit(bk, poids, geo) {
  const n = Math.round(Math.max(-1, Math.min(1, +poids || 0)) * CRANS);
  if (!n) return bk;
  const cle = bk + '@' + n;
  if (D.h.chars[cle]) return cle;
  geo(bk, 'skin');
  const c = D.h.chars[bk],
    joints = c.joints.map((j) => [...j]);
  joints.paume = c.joints.paume;
  const w = force(n / CRANS);
  for (const S of ['Left', 'Right'])
    for (const b of ['Shoulder', 'Arm', 'ForeArm', 'Hand']) {
      const j = joints[BI(S + b)];
      j[0] += Math.sign(j[0]) * ECART * w * (b === 'Shoulder' ? lisse(Math.abs(j[0]), 0.05, c.car.jx) : 1);
    }
  D.h.chars[cle] = { ...c, joints, base: bk, poids: w };
  return cle;
}

/* Agrandit autour du segment A-B ; k(t) : agrandissement selon la place sur le segment. Rend le déplacement. */
function autour(p, A, B, k, dedans) {
  const d = [0, 1, 2].map((i) => B[i] - A[i]),
    L2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2,
    t = ((p[0] - A[0]) * d[0] + (p[1] - A[1]) * d[1] + (p[2] - A[2]) * d[2]) / L2,
    r = [0, 1, 2].map((i) => p[i] - A[i] - d[i] * t),
    e = k(t);
  /* côté intérieur des cuisses : presque pas, elles se traverseraient */
  const f = dedans ? 1 - 0.75 * lisse(-r[0] * dedans, -0.02, 0.05) : 1;
  return [r[0] * e * f, r[1] * e, r[2] * e];
}

function reperes(c) {
  const J = c.joints,
    cote = (q) => {
      const S = q > 0 ? 'Left' : 'Right';
      return Object.fromEntries(['Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot'].map((b) => [b, J[BI(S + b)]]));
    };
  return { g: cote(1), d: cote(-1), h: J[BI('LeftUpLeg')][1], n: J[BI('Neck')][1], z: J[BI('Spine1')][2], car: c.car };
}

/* Déplacement d'un point. b : part de bras, m : part de main. */
function champ(p, b, m, R, w) {
  const q = p[0] > 0 ? 1 : -1,
    C = q > 0 ? R.g : R.d,
    u = (p[1] - R.h) / (R.n - R.h),
    o = [0, 0, 0];
  if (b < 1) {
    const av = lisse(p[2] - R.z, -0.05, 0.07),
      jambe = 1 - lisse(u, -0.16, 0.04),
      v = [0, 0, 0];
    let l = 0,
      dv = 0,
      dr = 0;
    for (const [y, e, x, a, r] of BUSTE) {
      const c = cloche((u - y) / e);
      l += x * c;
      dv += a * c;
      dr += r * c;
    }
    const cou = 0.16 * cloche((u - 1) / 0.12);
    v[0] = p[0] * (l + cou);
    v[2] = (p[2] - R.z) * ((dv * av + dr * (1 - av)) * (1 - 0.35 * lisse(Math.abs(p[0]), 0.05, 0.2)) + cou * 0.6);
    if (jambe > 0) {
      const bas = p[1] < C.Leg[1],
        s = bas
          ? autour(p, C.Leg, C.Foot, (t) => MOLLET + 0.03 * (1 - t) - (MOLLET + 0.03) * lisse(t, 0.55, 0.95), q)
          : autour(p, C.UpLeg, C.Leg, (t) => CUISSE - (CUISSE - MOLLET - 0.03) * lisse(t, 0.2, 1), q);
      for (let i = 0; i < 3; i++) v[i] += (s[i] - v[i]) * jambe;
    }
    const haut = lisse(Math.abs(p[0]), 0.05, R.car.jx) * lisse(p[1], R.car.y0, R.car.y1);
    v[0] += q * ECART * haut * (1 - lisse(u, 0.95, 1.1));
    for (let i = 0; i < 3; i++) o[i] += v[i] * (1 - b);
  }
  if (b > 0) {
    const d = [C.ForeArm, C.Hand, C.Arm],
      f = d[1].map((x, i) => x - d[0][i]),
      bas = f.reduce((s, x, i) => s + x * (p[i] - d[0][i]), 0) > 0,
      s = bas
        ? autour(p, d[0], d[1], (t) => AVANT_BRAS * (1 - lisse(t, 0.45, 0.95)))
        : autour(p, d[2], d[0], (t) => BRAS - (BRAS - AVANT_BRAS) * lisse(t, 0.4, 1));
    for (let i = 0; i < 3; i++) o[i] += b * (s[i] * (1 - m) + (i ? 0 : q * ECART));
  }
  return o.map((x, i) => p[i] + x * w);
}

const PETIT = 0.001; // m : pas de dérivée, pour les normales
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* Copie de la géométrie `g` du corps de base, au poids du gabarit `cle`. Seuls places et normales changent. */
export function epaissir(cle, g) {
  const c = D.h.chars[cle],
    R = reperes(D.h.chars[c.base]),
    at = g.attributes,
    P = at.position.array,
    N = at.normal.array,
    I = at.skinIndex.array,
    W = at.skinWeight.array,
    p2 = new Float32Array(P.length),
    n2 = new Float32Array(N.length),
    main = new Set(),
    bras = new Set();
  D.h.bones.forEach((n, i) => {
    if (/Hand/.test(n)) main.add(i);
    if (/Arm$|Hand/.test(n)) bras.add(i);
  });
  for (let i = 0; i < P.length / 3; i++) {
    let b = 0,
      m = 0;
    for (let k = 0; k < 4; k++) {
      const x = W[i * 4 + k] / 255;
      if (bras.has(I[i * 4 + k])) b += x;
      if (main.has(I[i * 4 + k])) m += x;
    }
    b = Math.min(1, b);
    const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]],
      en = (x) => champ(x, b, m, R, c.poids),
      r = en(p),
      [dx, dy, dz] = [0, 1, 2].map((k) => {
        const x = [...p];
        x[k] += PETIT;
        return en(x).map((v, j) => v - r[j]);
      }),
      A = [croix(dy, dz), croix(dz, dx), croix(dx, dy)],
      n = [0, 1, 2].map((k) => A[0][k] * N[i * 3] + A[1][k] * N[i * 3 + 1] + A[2][k] * N[i * 3 + 2]),
      l = Math.hypot(...n) || 1;
    p2.set(r, i * 3);
    n2.set(
      n.map((v) => v / l),
      i * 3,
    );
  }
  const copie = (src) => {
    const o = new THREE.BufferGeometry();
    for (const a in at) o.setAttribute(a, at[a]);
    o.setAttribute('position', pos);
    o.setAttribute('normal', nor);
    o.setIndex(src.index);
    o.boundingSphere = src.boundingSphere;
    return o;
  };
  const pos = new THREE.BufferAttribute(p2, 3),
    nor = new THREE.BufferAttribute(n2, 3),
    o = copie(g);
  o.userData = { ...g.userData };
  if (g.userData.low) o.userData.low = copie(g.userData.low);
  return o;
}

/* Visage : [x, y, z du centre, rayon, vers le dehors, vers le bas, vers l'avant] en cm, tête de référence. */
const RONDEURS = [
  [5.2, -1.9, 7, 3, 0.75, 0.1, 0.35],
  [5.3, -5.2, 5.2, 3.2, 1.3, 0.5, 0.2],
  [2.4, -8.2, 7.2, 3, 0.4, 1.2, 0.4],
];
const COU = { part: 0.15, z: 1 }; // élargissement du cou, et place de son axe (cm)
export const rondeurDe = (f) => force(Math.max(-1, Math.min(1, (+f.rondeur || 0) + VISAGE * (+f.poids || 0))));

/* P : positions de la tête (cm), modifiées sur place ; ref : tête de référence, qui dit où est la joue. */
export function arrondir(P, ref, w) {
  if (!w) return P;
  for (let i = 0; i < P.length / 3; i++) {
    const x = ref[i * 3],
      y = ref[i * 3 + 1],
      z = ref[i * 3 + 2],
      a = Math.abs(x),
      cote = x / (a + 0.8),
      cou = w * COU.part * (1 - lisse(y + 0.3 * Math.max(0, z), -8, -4));
    P[i * 3] += P[i * 3] * cou;
    P[i * 3 + 2] += (P[i * 3 + 2] - COU.z) * cou * 0.7;
    for (const [cx, cy, cz, r, dehors, bas, avant] of RONDEURS) {
      const k = w * cloche(Math.hypot(a - cx, y - cy, z - cz) / r);
      if (Math.abs(k) < 1e-4) continue;
      P[i * 3] += k * dehors * cote;
      P[i * 3 + 1] -= k * bas;
      P[i * 3 + 2] += k * avant;
    }
  }
  return P;
}
