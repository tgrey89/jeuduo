/* Cheveux en mèches : petites lames portant plusieurs brins, plantées sur le crâne selon une densité et un sens de coiffage.
   Repère `tc` : tête normalisée (0 au menton, 1 au front, x vers sa gauche, z vers l'avant), une unité = 18,5 cm. */
import { recoitOmbre } from './ombre_tribune.js';
import { MODERNES } from './coupes.js';
const cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  ss = (a, b, x) => {
    x = cl((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  },
  U = 18.5;
const alea = (s) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const h3 = (a, b, c) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/* longueurs et largeurs en cm ; n : nombre de mèches ; seg : segments ; dir(tc, haut) -> [normale, x, y, z] */
/* longs : repères en cm */
export const LONGS = {
  l: { long: 36, n: 1150, vol: 1.0 },
  q: { n: 980, vol: 0.35, queue: 29 },
  h: { n: 980, vol: 0.35, chignon: 3.6 },
  z: { n: 980, vol: 0.35, queue: 31, fa: 0.72 },
  x: { long: 25, n: 1150, vol: 2.6, onde: 0.8, pas: 1.35, seg: 24 },
  r: { long: 16.5, n: 1050, vol: 1.4 },
  w: { long: 33, n: 1100, vol: 1.9, onde: 0.75 },
  e: { n: 980, vol: 0.35, queue: 31, natte: 1 },
  m: { n: 620, vol: 0.3, chignon: 2.3, fa: 0.8, masque: (p) => ss(0.8, 0.9, p[1]) },
  y: { long: 19, n: 190, vol: 1.6, dread: 0.95 },
};
/* Coupes proposées, par sexe */
export const COUPES_NOMS = {
  m: {
    c: 'Dégradé',
    B: 'Brosse avant',
    f: 'Crop',
    p: 'Volume',
    k: 'Raie rasée',
    o: 'Bouclé',
    v: 'Vanilles',
    j: 'Crête douce',
    a: 'Mèches',
    d: 'Arrière',
    s: 'Brosse',
    u: 'Côté',
    n: 'Frange',
    i: 'Iroquois',
    t: 'Plaquées',
    y: 'Dreads',
    g: 'Afro court',
    b: 'Afro',
    m: 'Catogan',
    '': 'Rasé',
  },
  f: {
    q: 'Queue',
    z: 'Queue haute',
    h: 'Chignon',
    e: 'Natte',
    l: 'Longs',
    w: 'Ondulés',
    x: 'Bouclés',
    r: 'Carré',
    n: 'Courts',
    o: 'Courts bouclés',
    t: 'Plaquées',
    y: 'Dreads',
    g: 'Afro court',
    b: 'Afro',
    '': 'Rasé',
  },
};
export const STYLES = {
  ...MODERNES,
  /* touffes frisées : lames larges, orientées dans tous les sens */
  b: {
    frise: true,
    n: 5200,
    seg: 2,
    lar: 1.5,
    haut: 4.3,
    bas: 2.3,
    mil: 3.7,
    jit: 0.8,
    gr: 0,
    dir: (p, h) => [1, p[0] * 0.3, 0.1 * h, 0],
  },
  g: {
    frise: true,
    n: 9500,
    seg: 1,
    lar: 0.9,
    haut: 1.15,
    bas: 0.5,
    mil: 0.85,
    jit: 0.7,
    gr: 0,
    dir: () => [1, 0, 0, 0],
  },
  /* souple : part du balancement par cm de mèche */
  a: {
    souple: 0.035,
    n: 5200,
    seg: 4,
    lar: 0.52,
    haut: 4.4,
    bas: 1.1,
    mil: 2.6,
    jit: 0.3,
    gr: 0.55,
    dir: (p, h) => [0.22 + 0.5 * h, (0.5 + 0.25 * ss(-0.1, 0.2, p[0])) * h, -0.75 * (1 - h), 0.62 * h - 0.1 * (1 - h)],
  },
  d: {
    souple: 0.02,
    n: 5200,
    seg: 4,
    lar: 0.52,
    haut: 5.2,
    bas: 1.0,
    mil: 3.0,
    jit: 0.16,
    gr: 0.25,
    dir: (p, h) => [0.22 + 0.36 * h, p[0] * 0.25, -0.42 * (1 - h), -0.85],
  },
  s: {
    n: 7600,
    seg: 2,
    lar: 0.34,
    haut: 3.1,
    bas: 0.35,
    mil: 0.9,
    jit: 0.44,
    gr: 0,
    dir: (p, h) => [0.3 + 0.95 * h, p[0] * 0.3 * h, -0.62 * (1 - h), 0.16 * h - 0.15 * (1 - h)],
  },
  u: {
    souple: 0.03,
    n: 5600,
    seg: 3,
    lar: 0.44,
    haut: 4.6,
    bas: 0.16,
    mil: 0.34,
    jit: 0.17,
    gr: 0.45,
    dir: (p, h) => [0.2 + 0.42 * h, -0.85 * h, -0.7 * (1 - h), 0.18 * h],
  },
  n: {
    souple: 0.035,
    n: 5600,
    seg: 3,
    lar: 0.44,
    haut: 4.0,
    bas: 0.9,
    mil: 1.9,
    jit: 0.18,
    gr: 0.75,
    dir: (p, h) => [0.16 + 0.2 * h, p[0] * 0.5 * h, -0.75 * (1 - h), 0.95 * h + 0.25 * (1 - h)],
  },
  i: {
    n: 6400,
    seg: 3,
    lar: 0.4,
    haut: 4.4,
    bas: 0.14,
    mil: 0.25,
    jit: 0.2,
    gr: 0,
    masque: (p) => 0.12 + 0.88 * (1 - ss(0.085, 0.15, Math.abs(p[0]))),
    dir: (p, h) => [0.8, -p[0] * 1.2, 0.55 * h, -0.12],
  },
  t: {
    n: 17000,
    seg: 2,
    lar: 0.3,
    haut: 1.05,
    bas: 0.8,
    mil: 0.95,
    jit: 0.05,
    gr: 0,
    /* rangs du front vers la nuque ; derrière, ils descendent */
    masque: (p) =>
      ss(0.2, 0.32, 0.5 - Math.abs(((Math.atan2(p[0], Math.max(0.3, p[1] - 0.62)) * 4.4 + 50.5) % 1) - 0.5)),
    dir: (p) => {
      const bas = ss(0.05, -0.35, p[2]);
      return [0.3, 0, -0.9 * bas, -0.9 * (1 - bas)];
    },
  },
};
/* o : {pos, nor, tc, idx, dens(i) 0-1} ; ech : cm -> unité du maillage. Rend {pos,nor,tan,uv,h,v,src,idx} */
export function meches(o, S, ech, part = 1) {
  const { pos, nor, tc, idx, dens, fondu } = o,
    maille = S.maille || 0.075,
    R = alea(11),
    T = [],
    A = [];
  let tot = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]],
      d = (dens(a) + dens(b) + dens(c)) / 3;
    if (d < 0.02) continue;
    const u = [0, 1, 2].map((k) => pos[b * 3 + k] - pos[a * 3 + k]),
      v = [0, 1, 2].map((k) => pos[c * 3 + k] - pos[a * 3 + k]),
      s = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
    tot += s;
    T.push(t);
    A.push(tot);
  }
  const n = Math.round(S.n * part),
    seg = part < 0.5 ? Math.max(1, S.seg >> 1) : S.seg,
    nv = (seg + 1) * 2,
    P = [],
    N = [],
    G = [],
    UV = [],
    H = [],
    V = [],
    B = [],
    Q = [],
    I = [],
    lar = S.lar * (part < 0.2 ? 2.5 : part < 0.5 ? 1.9 : part < 1 ? 1.25 : 1);
  for (let q = 0; q < n && tot; q++) {
    const r = ((q + R()) / n) * tot;
    let lo = 0,
      hi = A.length - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (A[m] < r) lo = m + 1;
      else hi = m;
    }
    const t = T[lo],
      ix = [idx[t], idx[t + 1], idx[t + 2]];
    let a = R(),
      b = R();
    if (a + b > 1) {
      a = 1 - a;
      b = 1 - b;
    }
    const w = [1 - a - b, a, b],
      mix = (X, k, m) => w[0] * X[ix[0] * m + k] + w[1] * X[ix[1] * m + k] + w[2] * X[ix[2] * m + k];
    const d = w[0] * dens(ix[0]) + w[1] * dens(ix[1]) + w[2] * dens(ix[2]);
    if (R() > ss(0.12, 0.75, d)) continue;
    const p = [0, 1, 2].map((k) => mix(tc, k, 4));
    if (S.masque && R() > S.masque(p)) continue;
    const plein = fondu ? w[0] * fondu[ix[0]] + w[1] * fondu[ix[1]] + w[2] * fondu[ix[2]] : 1;
    if (R() > ss(0.2, 0.8, plein)) continue;
    const c = [0, 1, 2].map((k) => mix(pos, k, 3)),
      m = [0, 1, 2].map((k) => mix(nor, k, 3));
    {
      const l = Math.hypot(...m) || 1;
      for (let k = 0; k < 3; k++) m[k] /= l;
    }
    const h = ss(0.84, 1.1, p[1] - 0.3 * Math.abs(p[0])),
      hy = ss(0.42, 0.98, p[1]),
      g = [Math.floor(p[0] * 13 + 40), Math.floor(p[1] * 13), Math.floor(p[2] * 13 + 40)],
      j = (k) => (h3(g[0] + k * 7, g[1], g[2]) - 0.5) * S.jit * 1.3 + (R() - 0.5) * S.jit,
      D = S.dir(p, h),
      e = [m[0] * D[0] + D[1] + j(1), m[1] * D[0] + D[2] + j(2), m[2] * D[0] + D[3] + j(3)];
    if (S.touffe) {
      /* les pointes d'une même case se rejoignent */
      const q = p.map((v) => Math.floor(v / maille));
      for (let k = 0; k < 3; k++) {
        const but = (q[k] + 0.5 + 0.7 * (h3(q[0] + 11 * k, q[1], q[2]) - 0.5)) * maille;
        e[k] += ((but - p[k]) / maille) * S.touffe;
      }
    }
    {
      const l = Math.hypot(...e) || 1;
      for (let k = 0; k < 3; k++) e[k] /= l;
      const s = e[0] * m[0] + e[1] * m[1] + e[2] * m[2];
      if (s < 0.16) {
        for (let k = 0; k < 3; k++) e[k] += m[k] * (0.16 - s);
      }
    }
    const L =
      (S.bas + (S.mil - S.bas) * hy * hy + (S.haut - S.mil) * h) *
      ((S.bord || 0.22) + (1 - (S.bord || 0.22)) * ss(0.25, 0.98, d)) *
      (0.72 + 0.42 * R()) *
      (0.14 + 0.86 * plein) *
      (S.longueur ? S.longueur(p) : 1) *
      ech;
    /* largeur : en travers de la mèche, face à l'extérieur */
    let s = [e[1] * m[2] - e[2] * m[1], e[2] * m[0] - e[0] * m[2], e[0] * m[1] - e[1] * m[0]];
    let l = Math.hypot(...s);
    if (l < 0.05) {
      s = [1, 0, 0];
      l = 1;
    }
    const tw = (R() - 0.5) * 1.1;
    for (let k = 0; k < 3; k++) s[k] = s[k] / l;
    const f = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]];
    for (let k = 0; k < 3; k++) s[k] = s[k] * Math.cos(tw) + f[k] * Math.sin(tw);
    const fin = 1 - ss(0.45, 0.95, d),
      /* dans le fondu : brins fins et clairs, sinon ils font des points noirs sur la peau */
      clair = 0.6 * (1 - plein),
      W =
        (0.4 + 0.6 * plein) *
        lar *
        ech *
        (0.75 + 0.5 * R()) *
        (0.6 + 0.4 * Math.min(1, L / (1.2 * ech))) *
        (1 - 0.45 * fin),
      u0 = R() < fin ? 0.75 : Math.floor(R() * 3) / 4,
      va = 0.6 + 0.55 * R() + 0.35 * (h3(g[0], g[1], g[2] + 9) - 0.5),
      e0 = [...e],
      travers = S.croix
        ? [s, [0, 1, 2].map((k) => s[(k + 1) % 3] * e[(k + 2) % 3] - s[(k + 2) % 3] * e[(k + 1) % 3])]
        : [s];
    for (const s of travers) {
      const o0 = P.length / 3,
        di = [...e0],
        x = c.map((v, k) => v + m[k] * 0.01 * ech);
      for (let k = 0; k <= seg; k++) {
        const y = k / seg;
        for (const z of [-1, 1]) {
          for (let i = 0; i < 3; i++) {
            P.push(x[i] + s[i] * z * W * 0.5);
            N.push(m[i] * 0.8 + di[i] * 0.25 + s[i] * z * 0.3);
            G.push(di[i]);
          }
          UV.push(u0 + (z > 0 ? 0.245 : 0.005), y);
          H.push(clair + (1 - clair) * y);
          V.push(va);
          B.push(S.souple ? (S.souple * y * y * L) / ech : 0);
          Q.push(ix[w[0] > w[1] ? (w[0] > w[2] ? 0 : 2) : w[1] > w[2] ? 1 : 2]);
        }
        if (k < seg) {
          const st = L / seg;
          for (let i = 0; i < 3; i++) x[i] += di[i] * st;
          /* la mèche retombe et suit le crâne */ di[1] -= ((S.gr * 0.55) / seg) * (1 + y);
          const q2 = di[0] * m[0] + di[1] * m[1] + di[2] * m[2],
            mi = 0.02 - 0.35 * y * (L / (5 * ech));
          if (q2 < mi) for (let i = 0; i < 3; i++) di[i] += m[i] * (mi - q2);
          const l2 = Math.hypot(...di) || 1;
          for (let i = 0; i < 3; i++) di[i] /= l2;
          const a = o0 + k * 2;
          I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    }
  }
  return {
    pos: new Float32Array(P),
    nor: new Float32Array(N),
    tan: new Float32Array(G),
    uv: new Float32Array(UV),
    h: new Float32Array(H),
    v: new Float32Array(V),
    bal: S.souple ? new Float32Array(B) : null,
    src: Q,
    idx: I,
  };
}

/* ----- Cheveux longs : chaque mèche suit le crâne puis tombe, sans traverser la tête, le cou ni le dos -----
   o : comme meches(), plus corps : positions du buste (cou, dos, épaules) ; c0 : centre du repère tc dans le maillage */
export function longues(o, G, ech, part = 1) {
  const { pos, nor, tc, idx, dens, corps, c0 } = o,
    R = alea(23),
    NF_ = 25,
    NT = 48,
    NY = 60,
    PI = Math.PI,
    C = [0, c0[1] + 12.2 * ech, c0[2] + 1.0 * ech],
    dy = 1.0 * ech,
    yb = c0[1] - 34 * ech,
    Rs = new Float32Array(NF_ * NT),
    Rc = new Float32Array(NY * NT),
    wr = (t) => ((t % NT) + NT) % NT;
  const ajoute = (x, y, z, cr) => {
    const a = x - C[0],
      b = y - C[1],
      c = z - C[2],
      r = Math.hypot(a, b, c),
      th = Math.round((Math.atan2(a, c) / 2 / PI) * NT);
    if (cr) {
      const f = Math.round((Math.acos(cl(b / r, -1, 1)) / PI) * (NF_ - 1)),
        q = f * NT + wr(th);
      if (r > Rs[q]) Rs[q] = r;
    }
    const h = Math.round((y - yb) / dy);
    if (h >= 0 && h < NY) {
      const q = h * NT + wr(th),
        d = Math.hypot(a, c);
      if (d > Rc[q]) Rc[q] = d;
    }
  };
  for (let i = 0; i < pos.length / 3; i++)
    if (tc[i * 4 + 1] > -0.35) ajoute(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], true);
  if (corps)
    for (let i = 0; i < corps.length / 3; i++)
      if (corps[i * 3 + 1] > yb - dy && corps[i * 3 + 1] < c0[1] - 3 * ech && Math.abs(corps[i * 3]) < 0.17)
        ajoute(corps[i * 3], corps[i * 3 + 1], corps[i * 3 + 2], false);
  const bouche = (A, H) => {
    for (let k = 0; k < 14; k++)
      for (let h = 0; h < H; h++)
        for (let t = 0; t < NT; t++) {
          const q = h * NT + t;
          if (A[q] > 0) continue;
          let u = 0,
            n = 0;
          for (const [a, b] of [
            [0, 1],
            [0, -1],
            [1, 0],
            [-1, 0],
          ]) {
            const g = h + a;
            if (g < 0 || g >= H) continue;
            const e = A[g * NT + wr(t + b)];
            if (e > 0) {
              u += e;
              n++;
            }
          }
          if (n) A[q] = u / n;
        }
    const B = A.slice();
    for (let h = 0; h < H; h++)
      for (let t = 0; t < NT; t++) {
        let u = 0,
          n = 0;
        for (let a = -1; a < 2; a++)
          for (let b = -1; b < 2; b++) {
            const g = cl(h + a, 0, H - 1),
              e = B[g * NT + wr(t + b)];
            if (e > 0) {
              u += e;
              n++;
            }
          }
        A[h * NT + t] = Math.max(n ? u / n : 0, B[h * NT + t] * 0.97);
      }
  };
  bouche(Rs, NF_);
  bouche(Rc, NY);
  const lit = (A, H, h, t) => {
      h = cl(h, 0, H - 1.001);
      const a = Math.floor(h),
        f = h - a;
      t = ((t % NT) + NT) % NT;
      const b = Math.floor(t),
        g = t - b,
        q = (i, j) => A[i * NT + (j % NT)];
      return (q(a, b) * (1 - g) + q(a, b + 1) * g) * (1 - f) + (q(a + 1, b) * (1 - g) + q(a + 1, b + 1) * g) * f;
    },
    rs = (f, t) => lit(Rs, NF_, (f / PI) * (NF_ - 1), (t / 2 / PI) * NT),
    rc = (y, t) => lit(Rc, NY, (y - yb) / dy, (t / 2 / PI) * NT);
  const P = [],
    N = [],
    TG = [],
    UV = [],
    H = [],
    V = [],
    Q = [],
    B = [],
    I = [];
  /* chemin : points {p, n (vers l'extérieur)} -> ruban */
  /* racineFine : largeur à la racine ; une mèche du bord naît en pointe, sinon la lisière fait des dents */
  const ruban = (ch, W, va, bal, src, eff = 1, racineFine = 1) => {
    const m = ch.length,
      o0 = P.length / 3,
      u0 = Math.floor(R() * 4) / 4;
    for (let k = 0; k < m; k++) {
      const a = ch[Math.max(0, k - 1)].p,
        b = ch[Math.min(m - 1, k + 1)].p,
        t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        l = Math.hypot(...t) || 1,
        n = ch[k].n;
      for (let e = 0; e < 3; e++) t[e] /= l;
      let s = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]];
      const ls = Math.hypot(...s) || 1,
        y = k / (m - 1),
        w = W * (eff ? 0.75 + 0.25 * Math.sin(PI * Math.min(1, 0.25 + y * 0.9)) : 1) * (k ? 1 : racineFine);
      for (const z of [-1, 1]) {
        for (let e = 0; e < 3; e++) {
          P.push(ch[k].p[e] + (s[e] / ls) * z * w * 0.5 - n[e] * 0.06 * w);
          N.push(n[e] + (s[e] / ls) * z * 0.45);
          TG.push(t[e]);
        }
        UV.push(u0 + (z > 0 ? 0.245 : 0.005), y);
        H.push(racineFine < 1 ? 0.6 + 0.4 * y : 0.35 + 0.65 * y);
        V.push(va);
        B.push(bal ? bal(y, ch[k].p) : 0);
        Q.push(src);
      }
      if (k < m - 1) {
        const q = o0 + k * 2;
        I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    }
  };
  /* racines tirées au hasard sur le crâne */
  const T = [],
    A = [];
  let tot = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]];
    if ((dens(a) + dens(b) + dens(c)) / 3 < 0.3) continue;
    const u = [0, 1, 2].map((k) => pos[b * 3 + k] - pos[a * 3 + k]),
      v = [0, 1, 2].map((k) => pos[c * 3 + k] - pos[a * 3 + k]);
    tot += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
    T.push(t);
    A.push(tot);
  }
  const n = Math.round(G.n * part),
    seg = part < 0.2 ? 5 : G.seg || (part < 1 ? 7 : 10),
    PAS = part < 1 ? 12 : 6,
    lar = (part < 1 ? 2.6 : 1.55) * ech,
    sph = (f, t, r) => [
      C[0] + r * Math.sin(f) * Math.sin(t),
      C[1] + r * Math.cos(f),
      C[2] + r * Math.sin(f) * Math.cos(t),
    ],
    nsph = (f, t) => [Math.sin(f) * Math.sin(t), Math.cos(f), Math.sin(f) * Math.cos(t)];
  const fa = G.fa || 1.22,
    noeud = (d = 0) => sph(fa, PI, rs(fa, PI) + d * ech);
  /* point au hasard dans un triangle du crâne */
  const dans = (t) => {
    let u = R(),
      v = R();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    return [0, 1, 2].map(
      (k) => pos[idx[t] * 3 + k] * (1 - u - v) + pos[idx[t + 1] * 3 + k] * u + pos[idx[t + 2] * 3 + k] * v,
    );
  };
  const raie =
    G.queue || G.chignon
      ? []
      : T.filter((t) => Math.abs(tc[idx[t] * 4]) < 0.075 && tc[idx[t] * 4 + 1] > 0.95 && tc[idx[t] * 4 + 2] > -0.15);
  /* la raie va du front jusqu'un peu derrière le sommet ; angles depuis le sommet */
  const RAIE_AR = -0.4;
  let raieAv = 0;
  for (const t of raie) {
    const i = idx[t] * 3;
    if (pos[i + 2] > C[2]) raieAv = Math.max(raieAv, Math.atan2(pos[i + 2] - C[2], pos[i + 1] - C[1]));
  }
  for (let q = 0; q < n && tot; q++) {
    const r = ((q + R()) / n) * tot;
    let lo = 0,
      hi = A.length - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (A[m] < r) lo = m + 1;
      else hi = m;
    }
    const surRaie = raie.length > 0 && R() < 0.26,
      t = surRaie ? raie[Math.floor(R() * raie.length)] : T[lo],
      ix = [idx[t], idx[t + 1], idx[t + 2]],
      q_ = [0, 1, 2].map((e) => tc[ix[0] * 4 + e]);
    const fr = RAIE_AR + R() * (raieAv - RAIE_AR);
    if ((G.masque && R() > G.masque(q_)) || (q_[1] < (G.queue || G.chignon ? 0.3 : 0.52) && q_[2] > -0.02)) continue;
    const p = dans(t),
      a = surRaie ? (R() < 0.5 ? -1 : 1) * (0.05 + 0.4 * R()) * ech : p[0] - C[0],
      b = surRaie ? Math.cos(fr) * 9 * ech : p[1] - C[1],
      c = surRaie ? Math.sin(fr) * 9 * ech : p[2] - C[2],
      r0 = Math.hypot(a, b, c),
      f0 = Math.acos(cl(b / r0, -1, 1)),
      t0 = Math.atan2(a, c),
      cou = (0.15 + R() * G.vol) * ech,
      va = 0.72 + 0.5 * R(),
      ch = [];
    if (G.queue || G.chignon) {
      /* tirés vers l'attache : arc de grand cercle posé sur le crâne */ const u = nsph(f0, t0),
        w = nsph(fa + (R() - 0.5) * 0.1, PI + (R() - 0.5) * 0.16),
        an = Math.acos(cl(u[0] * w[0] + u[1] * w[1] + u[2] * w[2], -1, 1)) || 1e-3,
        sg = Math.max(3, Math.round(seg * Math.min(1, 0.35 + an / 1.8)));
      for (let k = 0; k <= sg; k++) {
        const y = k / sg,
          x = Math.sin((1 - y) * an) / Math.sin(an),
          z = Math.sin(y * an) / Math.sin(an),
          d = [0, 1, 2].map((e) => u[e] * x + w[e] * z),
          f = Math.acos(cl(d[1], -1, 1)),
          th = Math.atan2(d[0], d[2]),
          rr = rs(f, th) + (0.1 + Math.sin(PI * y) * 0.35 + 0.25 * y) * ech + cou * 0.6 * Math.min(1, y * 4);
        ch.push({ p: [0, 1, 2].map((e) => C[e] + d[e] * rr), n: d });
      }
      const bord = ss(0.4, 1, Math.min(dens(ix[0]), dens(ix[1]), dens(ix[2])));
      ruban(ch, lar * (0.26 + 0.46 * bord), va, null, ix[0], 1, 0.12);
      continue;
    }
    /* lâchés : raie au milieu, derrière les oreilles, puis dans le dos ou devant l'épaule */
    const cote = a + (surRaie ? 0 : (R() - 0.5) * (R() < 0.35 ? 3.2 : 0.8) * ech) >= 0 ? 1 : -1,
      bob = G.long < 25,
      dev = false,
      tmin = bob ? 1.24 : 1.36;
    let f = f0,
      th = Math.abs(t0) < 0.02 ? 0.02 * cote : t0;
    if (th * cote < 0) th = cote * Math.min(PI - 0.02, Math.abs(th));
    let s0 = Math.abs(th),
      y = 0,
      L = G.long * (0.86 + 0.2 * R()) * ech,
      fait = 0;
    const cible = bob ? Math.max(tmin, s0) : dev ? 0.8 : 2.45 + R() * 0.85,
      ph0 = Math.sin(s0 * 5 + cote) * 1.5 + R() * 0.9;
    let bas = false;
    ch.push({ p: sph(f, cote * s0, rs(f, s0 * cote) + 0.05 * ech), n: nsph(f, cote * s0) });
    for (let k = 1; k <= seg; k++) {
      const av = Math.pow(k / seg, 1.5);
      for (let m = 0; m < PAS; m++) {
        const d = (L * (av - fait)) / PAS;
        if (!bas) {
          const rr = rs(f, cote * s0),
            e = Math.max(tmin, Math.min(cible, s0 + 0.4)) - s0,
            vt = cl(e * 2.6, -1, 3.2) / Math.max(0.05, Math.sin(f)),
            nn = Math.hypot(1, Math.sin(f) * vt);
          f += d / rr / nn;
          s0 += cl((vt * d) / rr / nn, -0.3, Math.max(0, e));
          if (f > 1.62) {
            bas = true;
            y = C[1] + rr * Math.cos(f);
          }
        } else {
          y -= d;
          const e = cible - s0;
          s0 += (cl(e * 1.6, -1, 1) * d) / (5 * ech);
        }
      }
      const corde = L * (av - fait);
      fait = av;
      const ga =
        (corde * corde) / (60 * ech) +
        (0.25 + 0.75 * Math.min(1, fait * 4)) * cou +
        (0.25 + 0.5 * Math.min(1, fait * 3)) * ech;
      let p_, n_;
      if (!bas) {
        const rr = rs(f, cote * s0) + ga;
        p_ = sph(f, cote * s0, rr);
        n_ = nsph(f, cote * s0);
      } else {
        const bo = bob ? -1.6 * ech * ss(0.75, 1, fait) : 0,
          lo_ = rs(1.75, cote * s0) * (bob ? 0.98 : 0.8),
          rr =
            cl(
              Math.max(rc(y, cote * s0), rc(y - 2 * ech, cote * s0)),
              lo_,
              Math.max(lo_, (s0 < 1.1 || s0 > 2.2 ? 14 : 9.5) * ech),
            ) +
            ga +
            bo;
        p_ = [C[0] + rr * Math.sin(cote * s0), y, C[2] + rr * Math.cos(s0)];
        n_ = [Math.sin(cote * s0), 0.1, Math.cos(s0)];
      }
      if (G.onde) {
        const w = Math.sin(((fait * L) / ech) * (G.pas || 0.62) + ph0) * G.onde * ech * Math.min(1, fait * 3),
          v = Math.cos(((fait * L) / ech) * (G.pas || 0.62) + ph0) * G.onde * 0.5 * ech * Math.min(1, fait * 3);
        p_[0] += Math.cos(cote * s0) * w + n_[0] * Math.abs(v);
        p_[2] -= Math.sin(cote * s0) * w - n_[2] * Math.abs(v);
      }
      ch.push({ p: p_, n: n_ });
    }
    if (G.dread) {
      for (const g of [0, 1]) {
        const c2 = ch.map((q) => {
          const a = g ? 1.35 : -0.35,
            t = [-q.n[2], 0, q.n[0]];
          return { p: q.p, n: [0, 1, 2].map((e) => q.n[e] * Math.cos(a) + t[e] * Math.sin(a)) };
        });
        ruban(c2, G.dread * (part < 1 ? 1.5 : 1) * ech, va, (e) => 0.45 * ss(0.35, 1, e), ix[0], 0);
      }
      continue;
    }
    ruban(
      ch,
      lar * (0.8 + 0.35 * R()),
      va,
      bob ? (e) => 0.3 * ss(0.4, 1, e) : (e, p) => 0.85 * ss(0, 1, (c0[1] + 4 * ech - p[1]) / (24 * ech)),
      ix[0],
      1,
      dens(ix[0]) < 0.95 ? 0.12 : 1,
    );
  }
  if (part > 0.2) {
    const noue = G.queue || G.chignon,
      m = noue ? 1300 : 700;
    for (let q = 0; q < m && tot; q++) {
      let t = T[Math.floor(R() * T.length)],
        best = t,
        bd = 9;
      for (let k = 0; k < 7; k++) {
        const u = T[Math.floor(R() * T.length)],
          d = dens(idx[u]);
        if (d < bd && tc[idx[u] * 4 + 1] > 0.45) {
          bd = d;
          best = u;
        }
      }
      if (tc[idx[best] * 4 + 1] < 0.45) continue;
      if (G.masque && G.masque([0, 1, 2].map((e) => tc[idx[best] * 4 + e])) < 0.5) continue;
      if (!noue && tc[idx[best] * 4 + 1] < 0.85 && tc[idx[best] * 4 + 2] > 0) continue;
      const i = idx[best],
        p = dans(best),
        a = p[0] - C[0],
        b = p[1] - C[1],
        c = p[2] - C[2],
        f = Math.acos(cl(b / Math.hypot(a, b, c), -1, 1)),
        t0 = Math.atan2(a, c),
        L = (noue ? 1.6 + 2.2 * R() : 1 + 1.4 * R()) * ech,
        ch = [],
        si_ = a >= 0 ? 1 : -1;
      if (noue) {
        /* couchés vers l'attache, comme le reste */
        const u = nsph(f, t0),
          w = nsph(fa, PI),
          an = Math.acos(cl(u[0] * w[0] + u[1] * w[1] + u[2] * w[2], -1, 1)) || 1e-3;
        for (let k = 0; k <= 3; k++) {
          const g = Math.min(an, (L * k) / 3 / rs(f, t0)),
            x = Math.sin(an - g) / Math.sin(an),
            z = Math.sin(g) / Math.sin(an),
            v = [0, 1, 2].map((e) => u[e] * x + w[e] * z),
            rr = rs(Math.acos(cl(v[1], -1, 1)), Math.atan2(v[0], v[2])) + (0.05 + 0.14 * k) * ech;
          ch.push({ p: [0, 1, 2].map((e) => C[e] + v[e] * rr), n: v });
        }
      } else
        for (let k = 0; k <= 3; k++) {
          const y = k / 3,
            d = (L * y) / rs(f, t0),
            f2 = f + (f < 1 ? -0.2 : 0.7) * d,
            t2 = t0 + (si_ * d * (f < 1 ? 0.95 : 0.6)) / Math.max(0.4, Math.sin(f));
          ch.push({ p: sph(f2, t2, rs(f2, t2) + (0.05 + 0.35 * Math.sin(PI * y * 0.6)) * ech), n: nsph(f2, t2) });
        }
      ruban(ch, (part < 1 ? 0.3 : 0.24) * ech, 0.7 + 0.4 * R(), null, i, 1, noue ? 0.5 : 1);
    }
  }
  if (G.queue && G.natte) {
    const m = Math.round(66 * Math.max(part, 0.4)),
      sg = part < 1 ? 12 : 26,
      b0 = noeud(1.0),
      L = G.queue * ech;
    for (let q = 0; q < m; q++) {
      const b = q % 3,
        a = R() * 2 * PI,
        e = Math.sqrt(R()) * 0.75 * ech,
        ch = [],
        va = 0.72 + 0.5 * R();
      for (let k = 0; k <= sg; k++) {
        const y = k / sg,
          s = y * L,
          ou = (1 - Math.exp(-s / (4 * ech))) * 3.6 * ech,
          am = (1.25 - 0.75 * y) * ech,
          ph = (s / (5.2 * ech)) * 2 * PI + b * 2.094,
          re = 1 - 0.45 * y,
          x = Math.sin(ph) * am + Math.cos(a) * e * re,
          prof = Math.sin(2 * ph) * am * 0.42 + Math.sin(a) * e * re,
          Y = b0[1] - Math.max(0, s - ou * 0.5);
        let z = b0[2] - ou;
        const mi = Y < C[1] ? rc(Y, PI) + 1.6 * ech : 0;
        if (C[2] - z < mi) z = C[2] - mi;
        z -= prof;
        const no = [Math.cos(a) * 0.7 + Math.sin(ph) * 0.3, 0.1, -0.6 - Math.sin(a) * 0.6],
          l = Math.hypot(...no);
        ch.push({ p: [x, Y, z], n: no.map((v) => v / l) });
      }
      ruban(ch, (part < 1 ? 1.5 : 0.85) * ech, va, (y) => y * y * 0.7, -1, 0);
    }
    elastique(b0, 0.95);
  } else if (G.queue) {
    const m = Math.round(150 * Math.max(part, 0.3)),
      sg = part < 1 ? 6 : 12,
      b0 = noeud(1.0);
    for (let q = 0; q < m; q++) {
      const a = R() * 2 * PI,
        e = Math.sqrt(R()),
        L = G.queue * (0.72 + 0.34 * R()) * ech,
        ch = [],
        va = 0.7 + 0.55 * R();
      for (let k = 0; k <= sg; k++) {
        const y = k / sg,
          s = y * L,
          ou = (1 - Math.exp(-s / (4.2 * ech))) * 4.2 * ech,
          ch_ = Math.max(0, s - ou * 0.55),
          rg = (0.55 + 1.75 * Math.sin(PI * Math.min(1, 0.12 + y * 0.72))) * (1 - 0.35 * y * y) * ech * e;
        let x = Math.cos(a) * rg * 1.15,
          z = b0[2] - ou,
          Y =
            b0[1] +
            0.6 * ech * Math.sin(PI * Math.min(1, s / (5 * ech))) -
            ch_ +
            Math.sin(a) * rg * (1 - Math.min(1, s / (4 * ech))) * 0.9;
        z -= Math.sin(a) * rg * Math.min(1, s / (4 * ech));
        const d = C[2] - z,
          mi = Y < C[1] ? rc(Y, PI) + 1.0 * ech : 0;
        if (d < mi) z = C[2] - mi - (1 + Math.sin(a)) * rg * 0.5;
        const no = [
            Math.cos(a) * 0.8,
            0.15 + 0.5 * (1 - Math.min(1, s / (4 * ech))) * Math.sin(a),
            -0.55 - Math.sin(a) * 0.6,
          ],
          l = Math.hypot(...no);
        ch.push({ p: [x, Y, z], n: no.map((v) => v / l) });
      }
      ruban(ch, (part < 1 ? 2.0 : 1.15) * ech, va, (y) => y * y, -1);
    }
    elastique(b0, 1.05);
  }
  if (G.chignon) {
    const r1 = G.chignon * ech,
      b0 = noeud(0),
      c1 = [0, b0[1] + 0.4 * ech, b0[2] - r1 * 0.62],
      m = Math.round(170 * Math.max(part, 0.3));
    for (let q = 0; q < m; q++) {
      const ax = [(R() - 0.5) * 0.9, (R() - 0.5) * 0.9, -1],
        l = Math.hypot(...ax).valueOf();
      for (let e = 0; e < 3; e++) ax[e] /= l;
      const u = [ax[1], -ax[0], 0],
        lu = Math.hypot(...u) || 1;
      u[0] /= lu;
      u[1] /= lu;
      const w = [ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0]],
        h = R() * 1.7 - 0.75,
        rr = Math.sqrt(Math.max(0.05, 1 - h * h)),
        a0 = R() * 2 * PI,
        sg = part < 1 ? 4 : 8,
        ch = [];
      for (let k = 0; k <= sg; k++) {
        const a = a0 + (k / sg) * 2.3,
          d = [0, 1, 2].map((e) => (u[e] * Math.cos(a) + w[e] * Math.sin(a)) * rr + ax[e] * h),
          k2 = r1 * (0.92 + 0.12 * R());
        ch.push({ p: [0, 1, 2].map((e) => c1[e] + d[e] * k2 * (e === 2 ? 0.82 : 1)), n: d });
      }
      ruban(ch, (part < 1 ? 2.2 : 1.2) * ech, 0.7 + 0.5 * R(), null, -1, 0);
    }
    elastique([0, b0[1], b0[2] - 0.2 * ech], 1.3);
  }
  function elastique(c, r) {
    /* attache */ const m = 10,
      o0 = P.length / 3;
    for (let k = 0; k <= m; k++) {
      const a = (k / m) * 2 * PI;
      for (const z of [-0.35, 0.35]) {
        P.push(c[0] + Math.cos(a) * r * ech, c[1] + Math.sin(a) * r * ech, c[2] - z * ech);
        N.push(Math.cos(a), Math.sin(a), 0);
        TG.push(-Math.sin(a), Math.cos(a), 0);
        UV.push(0.12, 0.02);
        H.push(0.02);
        V.push(0.5);
        B.push(0);
        Q.push(-1);
      }
      if (k < m) {
        const q = o0 + k * 2;
        I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    }
  }
  return {
    pos: new Float32Array(P),
    nor: new Float32Array(N),
    tan: new Float32Array(TG),
    uv: new Float32Array(UV),
    h: new Float32Array(H),
    v: new Float32Array(V),
    bal: new Float32Array(B),
    src: Q,
    idx: I,
  };
}
/* Dessins : mèches courtes (la 4e, clairsemée, sert à la lisière) et longues (brins serrés, pointes effilées). */
function dessin(n, brins) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d'),
    I = g.createImageData(n, n),
    d = I.data;
  for (let i = 0; i < n * n; i++) d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 120;
  for (let m = 0; m < 4; m++)
    for (const [x0, x1, L, W, s, on, de = 0] of brins(m)) {
      for (let y = Math.floor(de * n); y < n; y++) {
        const t = y / n / L;
        if (t > 1) break;
        const x = ((m + x0 + (x1 - x0) * t * t + on * Math.sin(t * 7 + x0 * 40)) * n) / 4,
          w = ((W * n) / 256) * (1 - t * t * t * 0.7) * (de ? 0.35 + 0.65 * ss(de, de + 0.05, y / n) : 1);
        for (
          let q = Math.max((m * n) / 4 + 1, Math.floor(x - w - 1));
          q <= Math.min(((m + 1) * n) / 4 - 2, x + w + 1);
          q++
        ) {
          const a = cl(w + 0.5 - Math.abs(q + 0.5 - x), 0, 1) * (1 - ss(0.86, 1, t)),
            o = ((n - 1 - y) * n + q) * 4;
          if (a > 0.02) {
            const k = a >= d[o + 3] / 255 ? 1 : a;
            for (let e = 0; e < 3; e++) d[o + e] += (s - d[o + e]) * k;
            d[o + 3] = Math.max(d[o + 3], a * 255);
          }
        }
      }
    }
  g.putImageData(I, 0, 0);
  return c;
}
export const dessinMeches = (n = 512) => {
  const R = alea(5);
  return dessin(n, (m) =>
    [...Array(m === 3 ? 5 : 15)].map((_, k) => {
      const N = m === 3 ? 5 : 15,
        x = 0.1 + (0.8 * (k + R() * 0.8)) / N;
      return [
        x,
        0.5 + (x - 0.5) * (0.6 + 0.5 * R()) + (R() - 0.5) * 0.14,
        0.74 + 0.26 * R(),
        (m === 3 ? 0.45 : 0.8) + 0.6 * R(),
        70 + R() * 170,
        0,
      ];
    }),
  );
};
const dessinLongs = (n = 512) => {
  const R = alea(9);
  return dessin(n, (m) =>
    [...Array(46)].map((_, k) => {
      const x = 0.05 + 0.9 * (k % 2 ? R() : (k + 0.5) / 46);
      return [
        x,
        0.5 + (x - 0.5) * (0.7 + 0.35 * R()) + (R() - 0.5) * 0.1,
        k % 3 ? 0.8 + 0.2 * R() : 0.55 + 0.4 * R(),
        0.55 + 0.75 * R(),
        70 + R() * 165,
        0.006 * R(),
        0.002 + 0.1 * R() * R(),
      ];
    }),
  );
};
/* Touffe frisée : petites boucles serrées dans une forme arrondie, plus claires vers la pointe. */
function dessinFrise(boucle, n = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d'),
    R = alea(17),
    l = n / 4;
  for (let m = 0; m < 4; m++)
    for (let k = 0; k < (boucle ? 95 : 190); k++) {
      const y = R(),
        demi = 0.4 * Math.sqrt(Math.max(0, 1 - ((y - 0.25) / 0.7) ** 2)),
        r = l * (boucle ? 0.09 + 0.07 * R() : 0.035 + 0.05 * R()),
        s = Math.round(60 + 150 * R()),
        a = R() * 6.3;
      if (y > 0.93) continue;
      g.strokeStyle = `rgb(${s},${s},${s})`;
      g.lineWidth = l * (boucle ? 0.02 + 0.02 * R() : 0.014 + 0.012 * R());
      g.beginPath();
      g.arc(l * (m + 0.5 + (R() * 2 - 1) * demi), n * (1 - y), r, a, a + 3.4 + 2 * R());
      g.stroke();
    }
  return c;
}
const TXM = {};
export function matiereMeches(THREE, col, far, long, frise) {
  const kt = frise ? 'f' + +frise : long ? 'l' : 'c';
  if (!TXM[kt]) {
    TXM[kt] = new THREE.CanvasTexture(frise ? dessinFrise(frise === 2) : long ? dessinLongs() : dessinMeches());
    TXM[kt].anisotropy = 8;
  }
  const b = { color: col, map: TXM[kt], alphaTest: far ? 0.2 : 0.32, side: THREE.DoubleSide, alphaToCoverage: !far },
    m = far
      ? new THREE.MeshLambertMaterial(b)
      : new THREE.MeshStandardMaterial({ ...b, roughness: 0.9, metalness: 0, envMapIntensity: 0.25 }),
    U = (m.userData.bal = { value: new THREE.Vector3() });
  m.onBeforeCompile = (q) => {
    q.uniforms.bal = U;
    q.vertexShader = q.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float hh,hv,hb;attribute vec3 tg;uniform vec3 bal;varying float vH,vV;varying vec3 vTg;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vH=hh;vV=hv;
#ifdef USE_SKINNING
vTg=normalMatrix*(skinMatrix*vec4(tg,0.)).xyz;
#else
vTg=normalMatrix*tg;
#endif`,
      )
      .replace('#include <skinning_vertex>', '#include <skinning_vertex>\ntransformed+=bal*hb;');
    let f = q.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vH,vV;varying vec3 vTg;')
      .replace(
        '#include <map_fragment>',
        `vec4 tx=texture2D(map,vMapUv);diffuseColor.a*=tx.a;diffuseColor.rgb*=(.45+1.25*tx.r)*vV*mix(.34,1.12,smoothstep(0.,.75,vH));`,
      )
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);');
    if (!far)
      f = f.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
      {vec3 T=normalize(vTg+normal*(.10+.25*(tx.r-.5))),Hh=normalize(directionalLights[0].direction+geometryViewDir);float a=dot(T,Hh),k=sqrt(max(0.,1.-a*a)),nl=smoothstep(-.1,.5,dot(normal,directionalLights[0].direction));
      reflectedLight.directSpecular=(vec3(.035)*pow(k,70.)+diffuseColor.rgb*.9*pow(k,18.))*directionalLights[0].color*nl*${long ? '.26' : '.11'}*smoothstep(.1,.6,vH);}`,
      );
    q.fragmentShader = f;
    recoitOmbre(q);
  };
  m.customProgramCacheKey = () => 'meche' + (far ? 1 : 0) + (long ? 'l' : '');
  return m;
}
