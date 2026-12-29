/* Cuisses, genoux, chaussettes et chaussures. */
import * as THREE from 'three';
import { BI, D } from './donnees.js';
import { lisse } from './calculs.js';
import { leger } from './corps.js';

/* Chaussettes et crampons : construits ici, sections par sections, à la place des modèles d'origine (chaussures de ville). */
const inter = (T, x) => {
  let i = 1;
  while (i < T.length - 1 && x > T[i][0]) i++;
  const a = T[i - 1],
    b = T[i],
    f = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))),
    t = f * f * (3 - 2 * f);
  return a.map((v, k) => (k ? v + (b[k] - v) * (0.5 * f + 0.5 * t) : 0));
};

/* Jambe sculptée. h : 0 hanche, 1 genou, 2 cheville. an : 0 devant, +90 côté extérieur, 180 derrière. Rayons d'un athlète (cuisse 56 cm de tour, mollet 40, cheville 22), puis chaque muscle en relief. */
const TOUR = [
  [0.36, 0.09, 0.094, 0.006],
  [0.55, 0.089, 0.093, 0.01],
  [0.68, 0.082, 0.087, 0.01],
  [0.8, 0.072, 0.077, 0.007],
  [0.9, 0.0625, 0.067, 0.003],
  [1, 0.0575, 0.061, -0.001],
  [1.08, 0.0545, 0.056, -0.006],
  [1.18, 0.0565, 0.061, -0.013],
  [1.27, 0.058, 0.0635, -0.017],
  [1.36, 0.0555, 0.06, -0.016],
  [1.47, 0.048, 0.052, -0.011],
  [1.6, 0.0395, 0.043, -0.005],
  [1.75, 0.0325, 0.0365, -0.001],
  [1.88, 0.031, 0.037, 0],
  [2.03, 0.0325, 0.04, 0.004],
];

const MUSC = [
  [58, 0.68, 34, 0.12, 0.011],
  [-46, 0.835, 25, 0.06, 0.0135],
  [4, 0.68, 17, 0.13, 0.006],
  [22, 0.82, 13, 0.1, -0.0065],
  [-14, 0.8, 12, 0.1, -0.0055],
  [140, 0.64, 30, 0.15, 0.0075],
  [-140, 0.64, 30, 0.15, 0.0075],
  [180, 0.72, 14, 0.18, -0.0065],
  [142, 0.94, 17, 0.07, 0.0045],
  [-142, 0.94, 17, 0.07, 0.005],
  [180, 1.0, 26, 0.055, -0.0055],
  [0, 0.995, 25, 0.034, 0.0115],
  [52, 0.99, 18, 0.045, -0.0055],
  [-52, 0.99, 18, 0.045, -0.005],
  [0, 0.925, 30, 0.022, -0.0035],
  [0, 1.105, 15, 0.028, 0.005],
  [-62, 1.03, 20, 0.04, 0.0035],
  [-146, 1.275, 34, 0.08, 0.013],
  [146, 1.235, 30, 0.075, 0.0095],
  [180, 1.27, 11, 0.09, -0.0045],
  [-100, 1.42, 28, 0.05, -0.0025],
  [98, 1.36, 24, 0.12, 0.003],
  [0, 1.45, 46, 0.2, 0.0025],
  [90, 1.76, 30, 0.1, -0.002],
  [-90, 1.76, 30, 0.1, -0.002],
  [180, 1.8, 18, 0.12, 0.0025],
  [96, 1.975, 20, 0.03, 0.0035],
  [-92, 1.965, 20, 0.03, 0.0045],
];

function forme(h, an) {
  const b = inter(TOUR, h);
  let m = 0;
  for (const [a, c, sa, sh, e] of MUSC) {
    const z = (h - c) / sh;
    if (z > 3 || z < -3) continue;
    const d = (((an - a + 540) % 360) - 180) / sa;
    if (d > 3 || d < -3) continue;
    m += e * Math.exp(-(d * d + z * z) * 0.5 * 1.4);
  }
  const A = an / 57.2958,
    sn = Math.sin(A),
    cs = Math.cos(A),
    R = 1 / Math.hypot(sn / b[1], cs / b[2]) + m;
  return [sn * R, cs * R + b[3], m];
}

const plie = (d) => lisse(d, -0.075, 0.075); // part du tibia autour du genou, d en mètres sous l'articulation

const PIED = [
  [0, 0.016, 0.062, 0.02],
  [0.04, 0.027, 0.08, 0.016],
  [0.12, 0.0345, 0.088, 0.013],
  [0.25, 0.0345, 0.086, 0.013],
  [0.38, 0.034, 0.076, 0.014],
  [0.52, 0.039, 0.064, 0.013],
  [0.66, 0.0455, 0.054, 0.012],
  [0.78, 0.0455, 0.047, 0.013],
  [0.88, 0.039, 0.04, 0.016],
  [0.95, 0.028, 0.034, 0.02],
  [1, 0.012, 0.027, 0.025],
];

/* Atelier : ajoute des surfaces à un maillage existant (sommets, normales calculées, poids), en deux niveaux de détail. */
function atelier(g, garde, lo0) {
  const at = g.attributes,
    P = [...at.position.array],
    N = [...at.normal.array],
    U = [...at.uv.array],
    O = [...at.ao.array],
    I = [...at.skinIndex.array],
    W = [...at.skinWeight.array],
    n0 = P.length / 3,
    tri = (a) => {
      const o = [];
      for (let t = 0; t < a.length; t += 3)
        if (garde(a[t], U, I) || garde(a[t + 1], U, I) || garde(a[t + 2], U, I)) o.push(a[t], a[t + 1], a[t + 2]);
      return o;
    },
    hi = tri(g.index.array),
    lo = lo0 ? tri(lo0) : null;
  const v = (p, n, u, ao, j) => {
    P.push(...p);
    N.push(...n);
    U.push(...u);
    O.push(ao);
    const q = [0, 0, 0, 0],
      w = [0, 0, 0, 0];
    j.forEach(([b, x], z) => {
      q[z] = b;
      w[z] = Math.round(x * 255);
    });
    I.push(...q);
    W.push(...w);
    return P.length / 3 - 1;
  };
  const nappe = (R, C, f, flip) => {
    const b = P.length / 3,
      Q = [];
    for (let i = 0; i < R; i++) for (let j = 0; j <= C; j++) Q.push(f(i, j / C));
    const at_ = (i, j) => Q[Math.min(R - 1, Math.max(0, i)) * (C + 1) + j].p;
    for (let i = 0; i < R; i++)
      for (let j = 0; j <= C; j++) {
        const a = at_(i - 1, j),
          d = at_(i + 1, j),
          e = at_(i, j === 0 ? C - 1 : j - 1),
          h = at_(i, j === C ? 1 : j + 1),
          x = [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
          y = [h[0] - e[0], h[1] - e[1], h[2] - e[2]],
          m = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]],
          l = (Math.hypot(...m) || 1) * (flip ? -1 : 1),
          z = Q[i * (C + 1) + j];
        v(z.p, z.n || m.map((t) => t / l), z.u, z.ao, z.w);
      }
    const idx = (o, pi, pj) => {
      for (let i = 0; i < R - 1; i += pi)
        for (let j = 0; j < C; j += pj) {
          const i2 = Math.min(R - 1, i + pi),
            A = b + i * (C + 1) + j,
            B = A + pj,
            E = b + i2 * (C + 1) + j,
            F = E + pj;
          flip ? o.push(A, B, E, B, F, E) : o.push(A, E, B, B, E, F);
        }
    };
    idx(hi, 1, 1);
    if (lo) idx(lo, 2, 2);
  };
  const fin = () => {
    const f = (n, A, T, k, z) => g.setAttribute(n, new THREE.BufferAttribute(new T(A), k, !!z));
    f('position', P, Float32Array, 3);
    f('normal', N, Float32Array, 3);
    f('uv', U, Float32Array, 2);
    f('ao', O, Uint8Array, 1, 1);
    f('skinIndex', I, Uint8Array, 4);
    f('skinWeight', W, Uint8Array, 4, 1);
    g.setIndex(hi);
    if (lo) g.userData.idx0 = new Uint16Array(lo);
  };
  return { P, v, nappe, hi, lo, fin };
}

/* Cuisse, genou et haut du mollet, à la place du tube d'origine (quatre anneaux de huit points). */
function cuisses(k, g) {
  const c = D.h.chars[k],
    A = atelier(
      g,
      (i, U, I) =>
        !(/UpLeg|Leg$/.test(D.h.bones[I[i * 4]]) && U[i * 2] < 0.64 && U[i * 2 + 1] < 0.375 && U[i * 2 + 1] > 0.215),
      g.userData.idx0,
    ),
    kb = { v: 0.95, s: 1, p: 1.07 }[k[2]] || 1;
  for (const S of ['Left', 'Right']) {
    const q = S === 'Left' ? 1 : -1,
      UL = BI(S + 'UpLeg'),
      G = BI(S + 'Leg'),
      u = c.joints[UL],
      e = c.joints[G],
      f = c.joints[BI(S + 'Foot')],
      L = u[1] - e[1],
      M = e[1] - f[1],
      K = (M / 0.441) * kb,
      H = [
        0.4, 0.48, 0.55, 0.61, 0.66, 0.71, 0.755, 0.8, 0.84, 0.875, 0.91, 0.94, 0.965, 0.99, 1.015, 1.04, 1.07, 1.1,
        1.14, 1.18,
      ];
    A.nappe(
      20,
      28,
      (i, a) => {
        const h = H[i],
          F = forme(h, a * 360),
          t = Math.min(1, h),
          w = Math.max(0, h - 1),
          r = h < 0.5 ? 0.86 : h < 0.56 ? 0.93 : h > 1.09 ? 0.94 : 1,
          d = h < 1 ? (h - 1) * L : w * M,
          j = plie(d),
          x = u[0] + (e[0] - u[0]) * t + (f[0] - e[0]) * w,
          z = u[2] + (e[2] - u[2]) * t + (f[2] - e[2]) * w,
          m = Math.abs(a * 2 - 1);
        return {
          p: [x + q * F[0] * K * r, e[1] - d, z + F[1] * K * r],
          u: [0.5 + 0.095 * m, 0.42 - (0.19 * (h - 0.4)) / 0.78],
          ao: Math.round(Math.max(150, Math.min(250, 224 + F[2] * 6500))),
          w: [
            [UL, 1 - j],
            [G, j],
          ],
        };
      },
      q < 0,
    );
  }
  A.fin();
}

function chausser(k, g) {
  const c = D.h.chars[k],
    A = atelier(
      g,
      (i, U) => {
        const x = U[i * 2],
          y = U[i * 2 + 1];
        return !((y < 0.31 && x > 0.69) || (x > 0.8 && y < 0.585));
      },
      g.userData.low && g.userData.low.index.array,
    ),
    { P, v, nappe, hi } = A,
    kb = { v: 0.96, s: 1, p: 1.05 }[k[2]] || 1;
  for (const S of ['Left', 'Right']) {
    const q = S === 'Left' ? 1 : -1,
      G = BI(S + 'Leg'),
      F = BI(S + 'Foot'),
      T = BI(S + 'ToeBase'),
      UL = BI(S + 'UpLeg'),
      e = c.joints[G],
      f = c.joints[F],
      t = c.joints[T],
      M = e[1] - f[1],
      K = (M / 0.441) * kb;
    /* chaussette : bord replié, mollet, cheville */
    const RW = [
      0.08, 0.06, 0.068, 0.1, 0.14, 0.18, 0.22, 0.26, 0.3, 0.345, 0.39, 0.44, 0.5, 0.57, 0.65, 0.73, 0.81, 0.89, 0.96,
      1.03,
    ];
    nappe(
      20,
      24,
      (i, a) => {
        const w = RW[i],
          Q = forme(1 + w, a * 360),
          ep = (i === 0 ? -0.003 : i < 3 ? 0.0032 : 0.0022) + 0.0012 * Math.sin(w * 95) * lisse(w, 0.74, 0.88),
          sn = Math.sin(a * 6.28318),
          cs = Math.cos(a * 6.28318),
          kj = ({ v: 0.95, s: 1, p: 1.07 }[k[2]] * M) / 0.441,
          x = e[0] + (f[0] - e[0]) * w,
          z = e[2] + (f[2] - e[2]) * w,
          wk = plie(w * M),
          wf = lisse(w, 0.84, 1.06);
        return {
          p: [x + q * (Q[0] * kj + sn * ep), e[1] - w * M, z + Q[1] * kj + cs * ep],
          u: [0.82 + 0.08 * a, 0.555 - 0.19 * Math.max(0, Math.min(1, (w - 0.057) / 0.97))],
          ao: i === 0 ? 90 : Math.round(Math.min(250, 226 + Q[2] * 2600 - 55 * lisse(w, 0.85, 1.03))),
          w: [
            [G, wk * (1 - wf)],
            [UL, (1 - wk) * (1 - wf)],
            [F, wf],
          ],
        };
      },
      q < 0,
    );
    /* chaussure : du talon à la pointe */
    const dx = t[0] - f[0],
      dz = t[2] - f[2],
      dl = Math.hypot(dx, dz) || 1,
      ax = dx / dl,
      az = dz / dl,
      Lg = ((0.283 * K) / kb) * (0.5 + 0.5 * kb),
      z0 = (-0.068 * K) / kb,
      St = [0, 0.02, 0.05, 0.1, 0.17, 0.25, 0.33, 0.42, 0.52, 0.61, 0.7, 0.78, 0.85, 0.91, 0.96, 0.985, 1],
      at2 = (s0, x) => [f[0] + ax * (z0 + s0 * Lg) + az * x, f[2] + az * (z0 + s0 * Lg) - ax * x];
    nappe(
      17,
      18,
      (i, a) => {
        const s0 = St[i],
          b = inter(PIED, s0),
          bo = i === 0 || i === 16 ? 0.25 : 1,
          an = a * 6.28318,
          cs = Math.cos(an),
          sn = Math.sin(an),
          arc = 0.0055 * Math.sin(Math.PI * Math.min(1, s0 * 1.5)) * q,
          ha = b[2] * (K * 0.5 + 0.5),
          ba = b[3],
          mi = ba + (ha - ba) * 0.36,
          x = Math.sign(sn) * Math.pow(Math.abs(sn), 0.82) * b[1] * bo * (0.6 + 0.4 * kb) - arc,
          yy =
            cs > 0
              ? mi + (ha - mi) * Math.pow(cs, 0.85) * (bo < 1 ? 0.6 : 1)
              : mi + (mi - ba) * -Math.pow(-cs, 0.45) * (bo < 1 ? 0.7 : 1),
          [X0, Z0] = at2(s0, x),
          wt = lisse((s0 * Lg + z0) / dl, 0.72, 1.2);
        return {
          p: [X0, yy, Z0],
          u: [0.7 + 0.28 * s0, 0.02 + 0.28 * a],
          ao: cs < -0.3 ? 120 : Math.round(236 - 70 * Math.max(0, cs) * lisse(s0, 0.42, 0.2)),
          w: [
            [F, 1 - wt],
            [T, wt],
          ],
        };
      },
      true,
    );
    /* crampons */
    for (const [s0, x] of [
      [0.1, 0.018],
      [0.1, -0.018],
      [0.22, 0.018],
      [0.22, -0.018],
      [0.6, 0.032],
      [0.6, -0.032],
      [0.72, 0.033],
      [0.72, -0.033],
      [0.72, 0],
      [0.86, 0.022],
      [0.86, -0.022],
    ]) {
      const h = inter(PIED, s0)[3] + 0.004,
        b = P.length / 3,
        [X0, Z0] = at2(s0, x),
        wt = lisse((s0 * Lg + z0) / dl, 0.72, 1.2);
      for (let z = 0; z < 6; z++) {
        const an = z * 1.0472,
          cs = Math.cos(an),
          sn = Math.sin(an);
        for (const [y, rr] of [
          [h, 0.0065],
          [0, 0.0045],
        ])
          v([X0 + cs * rr, y, Z0 + sn * rr], [cs, 0, sn], [0.715, 0.16], 110, [
            [F, 1 - wt],
            [T, wt],
          ]);
      }
      for (let z = 0; z < 6; z++) {
        const A = b + z * 2,
          B = b + ((z + 1) % 6) * 2;
        hi.push(A, A + 1, B, B, A + 1, B + 1);
      }
      for (let z = 1; z < 5; z++) hi.push(b + 1, b + 1 + z * 2, b + 3 + z * 2);
    }
  }
  A.fin();
  if (A.lo) leger(g);
}

export { TOUR, chausser, cuisses, forme, inter };
