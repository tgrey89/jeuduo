/* Petits calculs et vecteurs de travail partagés. */
import * as THREE from 'three';

/* Carrure : les épaules sont ramenées à une largeur d'athlète (environ 50 cm), le bras suit d'un bloc. Manches ajustées et plus longues, bras dessinés. */
const _mz = new THREE.Vector3(),
  lisse = (x, a, b) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  },
  OURLET = 0.7;

const lisi = (x, a, b, p, q) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return p + (q - p) * t * t * (3 - 2 * t);
  },
  bord = (c) => {
    const f = Math.atan2(Math.abs(c[0]), c[2]) * 57.2958;
    return f < 34
      ? lisi(f, 0, 34, 1.1, 1.12)
      : f < 54
        ? lisi(f, 34, 54, 1.12, 0.98)
        : f < 70
          ? lisi(f, 54, 70, 0.98, 0.86)
          : f < 80
            ? lisi(f, 70, 80, 0.86, 0.52)
            : f < 100
              ? 0.52
              : f < 135
                ? lisi(f, 100, 135, 0.52, 0.22)
                : 0.22;
  };

/* ----- Figure animée ----- */
const Q = THREE.Quaternion,
  _q = new Q(),
  _q2 = new Q(),
  _e = new THREE.Euler(),
  X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  Z = new THREE.Vector3(0, 0, 1);

const V3 = () => new THREE.Vector3(),
  _p0 = V3(),
  _hp = V3(),
  _h = V3(),
  _k = V3(),
  _a0 = V3(),
  _t = V3(),
  _u = V3(),
  _v2 = V3(),
  _n = V3(),
  _w = V3(),
  _q1 = new Q(),
  _q2b = new Q(),
  _q3 = new Q(),
  _hq = new Q(),
  _uq = new Q(),
  _lq = new Q(),
  _fq = new Q(),
  _d1 = new Q(),
  _d2 = new Q(),
  _i = new Q(),
  _fr = new Q(),
  _pt = V3(),
  _ph = V3(),
  _z0 = V3();

const _v = new THREE.Vector3(),
  _a = new Q(),
  _b = new Q(),
  PRO = 1.15;

const _qa = new Q(),
  _qb = new Q(),
  _va = V3(),
  _vb = V3(),
  _vc = V3(),
  _vd = V3();

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export {
  OURLET,
  PRO,
  Q,
  X,
  Y,
  Z,
  _a,
  _a0,
  _b,
  _d1,
  _d2,
  _e,
  _fq,
  _fr,
  _h,
  _hp,
  _hq,
  _i,
  _k,
  _lq,
  _mz,
  _n,
  _p0,
  _ph,
  _pt,
  _q,
  _q1,
  _q2b,
  _q3,
  _qa,
  _qb,
  _t,
  _u,
  _uq,
  _v,
  _v2,
  _va,
  _vb,
  _vc,
  _vd,
  _w,
  _z0,
  bord,
  clamp,
  damp,
  lisi,
  lisse,
};
