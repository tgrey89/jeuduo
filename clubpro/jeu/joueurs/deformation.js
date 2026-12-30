/* Déformation d'un corps par un champ : chaque point va où le champ l'envoie, les normales suivent.
   La peau et la tenue passent par le même champ, donc rien ne perce le maillot. */
import { CORPS_DEFORMATION } from '../reglages/corps.js';
import { D } from './donnees.js';

const { PETIT } = CORPS_DEFORMATION;
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* Agrandit autour du segment A-B ; k(t) : agrandissement selon la place sur le segment. Rend le déplacement. */
export function autour(p, A, B, k, dedans) {
  const d = [0, 1, 2].map((i) => B[i] - A[i]),
    L2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2,
    t = ((p[0] - A[0]) * d[0] + (p[1] - A[1]) * d[1] + (p[2] - A[2]) * d[2]) / L2,
    r = [0, 1, 2].map((i) => p[i] - A[i] - d[i] * t),
    e = k(t);
  /* côté intérieur des cuisses : presque pas, elles se traverseraient */
  const s = Math.min(1, Math.max(0, (-r[0] * (dedans || 0) + 0.02) / 0.07));
  const f = dedans ? 1 - 0.75 * s * s * (3 - 2 * s) : 1;
  return [r[0] * e * f, r[1] * e, r[2] * e];
}

/* champ(p, b, m) : nouvelle place du point p ; b : part de bras, m : part de main. Rend places et normales. */
export function deformer(at, champ) {
  const P = at.position.array,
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
      r = champ(p, b, m),
      [dx, dy, dz] = [0, 1, 2].map((k) => {
        const x = [...p];
        x[k] += PETIT;
        return champ(x, b, m).map((v, j) => v - r[j]);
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
  return { p2, n2 };
}
