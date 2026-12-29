/* Petites mathématiques du scan : caméra, rotations, systèmes d'équations. */
import { borne } from './calculs.js';
export function resoudre(A, B, n) {
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r * n + i]) > Math.abs(A[p * n + i])) p = r;
    if (p !== i) {
      for (let c = i; c < n; c++) {
        const t = A[i * n + c];
        A[i * n + c] = A[p * n + c];
        A[p * n + c] = t;
      }
      const t = B[i];
      B[i] = B[p];
      B[p] = t;
    }
    const d = 1 / A[i * n + i];
    for (let r = i + 1; r < n; r++) {
      const f = A[r * n + i] * d;
      if (!f) continue;
      for (let c = i + 1; c < n; c++) A[r * n + c] -= f * A[i * n + c];
      B[r] -= f * B[i];
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    let v = B[i];
    for (let k = i + 1; k < n; k++) v -= A[i * n + k] * B[k];
    B[i] = v / A[i * n + i];
  }
  return B;
}
export const mul = (A, B) => {
  const o = new Array(9).fill(0);
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) o[r * 3 + c] += A[r * 3 + k] * B[k * 3 + c];
  return o;
};
export const rotv = (x, y, z) => {
  const a = Math.hypot(x, y, z);
  if (a < 1e-9) return [1, -z, y, z, 1, -x, -y, x, 1];
  const s = Math.sin(a) / a,
    k = (1 - Math.cos(a)) / (a * a);
  return [
    1 - k * (y * y + z * z),
    k * x * y - s * z,
    k * x * z + s * y,
    k * x * y + s * z,
    1 - k * (x * x + z * z),
    k * y * z - s * x,
    k * x * z - s * y,
    k * y * z + s * x,
    1 - k * (x * x + y * y),
  ];
};
/* centre du visage (cm) : la tête tourne autour, la distance se compte depuis ce point */
export const O = [0, 1, 6];
/* projection : perspective vraie, s = pixels par cm à la distance D du centre */
export function projeter(k, x, y, z, o) {
  const R = k.R,
    X = x - O[0],
    Y = y - O[1],
    Z = z - O[2],
    a = R[0] * X + R[1] * Y + R[2] * Z,
    b = R[3] * X + R[4] * Y + R[5] * Z,
    c = R[6] * X + R[7] * Y + R[8] * Z,
    q = (k.s * k.D) / (k.D - c);
  o[0] = q * a + k.x;
  o[1] = -q * b + k.y;
  o[2] = c;
  return o;
}

/* Recale une caméra sur des points connus ; pts : [X, x, y, poids]. Un peu retenue par sa valeur de départ. */
export function recaler(q, pts) {
  const c = { ...q };
  for (let tour = 0; tour < 6; tour++) {
    const H = new Float64Array(49);
    const G = new Float64Array(7);
    for (const [X, x, y, poids] of pts) {
      const P = X.map((v, k) => v - O[k]);
      const [a, b, z] = [0, 3, 6].map((l) => c.R[l] * P[0] + c.R[l + 1] * P[1] + c.R[l + 2] * P[2]);
      const f = c.D / (c.D - z);
      const g = 1 / (c.D - z);
      const r = [(x - c.x) / c.s - f * a, -(y - c.y) / c.s - f * b];
      const w = poids / (1 + (r[0] ** 2 + r[1] ** 2) / 0.12 ** 2);
      /* colonnes : rotation autour de x, y, z ; échelle ; place en x, y ; distance */
      const J = [
        [f * a * b * g, f * (z - a * a * g), -f * b, f * a, 1, 0, -f * a * z * g],
        [f * (b * b * g - z), -f * a * b * g, f * a, f * b, 0, 1, -f * b * z * g],
      ];
      for (let l = 0; l < 2; l++)
        for (let i = 0; i < 7; i++) {
          G[i] += w * J[l][i] * r[l];
          for (let k = 0; k < 7; k++) H[i * 7 + k] += w * J[l][i] * J[l][k];
        }
    }
    for (let i = 0; i < 6; i++) H[i * 8] += 1e-3 * H[i * 8] + 1e-6;
    H[48] += H[48] + 0.02 * pts.length; // la distance se lit mal : on la laisse peu bouger
    const d = resoudre(H, G, 7);
    c.R = mul(rotv(d[0], d[1], d[2]), c.R);
    c.x += d[4] * c.s;
    c.y -= d[5] * c.s;
    c.s *= Math.exp(borne(d[3], -0.1, 0.1));
    c.D = borne(c.D * Math.exp(borne(d[6], -0.1, 0.1)), 24, 200);
  }
  return c;
}
