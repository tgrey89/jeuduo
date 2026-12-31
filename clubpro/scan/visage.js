/* Reconstruction du visage, sans dépendance ni affichage.
   forme(vues, ref)      vues du repère  -> 468 points 3D moyens, dans le repère de la tête de référence (m)
   deformer(...)         points voulus + maillage -> maillage déformé (peau, cheveux)
   peindre(...)          photos + maillage déformé -> peau dépliée sur le patron de texture
   Une vue = {p:Float32Array(478*3) pixels, w, h, img:ImageData, lacet} */
const NL = 468,
  cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  ss = (a, b, x) => {
    x = cl((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
export const OVALE = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
  172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
];
/* Bord intérieur des lèvres : ignoré pour la forme, la bouche du joueur reste fermée. */
const LEVRE = new Set([78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95]),
  TENUS = [...Array(NL).keys()].filter((i) => !LEVRE.has(i));
const OEIL = [
  [33, 133, 159, 145],
  [263, 362, 386, 374],
];
/* ----- petites mathématiques ----- */
function jacobi4(A) {
  let V = [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ];
  for (let it = 0; it < 60; it++) {
    let p = 0,
      q = 1,
      m = 0;
    for (let i = 0; i < 4; i++)
      for (let j = i + 1; j < 4; j++)
        if (Math.abs(A[i][j]) > m) {
          m = Math.abs(A[i][j]);
          p = i;
          q = j;
        }
    if (m < 1e-14) break;
    const t = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]),
      c = Math.cos(t),
      s = Math.sin(t);
    for (let k = 0; k < 4; k++) {
      const a = A[k][p],
        b = A[k][q];
      A[k][p] = c * a - s * b;
      A[k][q] = s * a + c * b;
    }
    for (let k = 0; k < 4; k++) {
      const a = A[p][k],
        b = A[q][k];
      A[p][k] = c * a - s * b;
      A[q][k] = s * a + c * b;
    }
    for (let k = 0; k < 4; k++) {
      const a = V[k][p],
        b = V[k][q];
      V[k][p] = c * a - s * b;
      V[k][q] = s * a + c * b;
    }
  }
  let b = 0;
  for (let i = 1; i < 4; i++) if (A[i][i] > A[b][b]) b = i;
  return V.map((r) => r[b]);
}
/* Similitude (échelle, rotation, translation) qui amène a sur b au mieux (Horn), poids par point. */
export function caler(a, b, w, n = NL) {
  let W = 0;
  const ma = [0, 0, 0],
    mb = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const k = w ? w[i] : 1;
    W += k;
    for (let c = 0; c < 3; c++) {
      ma[c] += k * a[i * 3 + c];
      mb[c] += k * b[i * 3 + c];
    }
  }
  for (let c = 0; c < 3; c++) {
    ma[c] /= W;
    mb[c] /= W;
  }
  const S = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  let va = 0;
  for (let i = 0; i < n; i++) {
    const k = w ? w[i] : 1;
    for (let c = 0; c < 3; c++) {
      const u = a[i * 3 + c] - ma[c];
      va += k * u * u;
      for (let d = 0; d < 3; d++) S[c][d] += k * u * (b[i * 3 + d] - mb[d]);
    }
  }
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = S,
    q = jacobi4([
      [xx + yy + zz, yz - zy, zx - xz, xy - yx],
      [yz - zy, xx - yy - zz, xy + yx, zx + xz],
      [zx - xz, xy + yx, yy - xx - zz, yz + zy],
      [xy - yx, zx + xz, yz + zy, zz - xx - yy],
    ]),
    [e, x, y, z] = q;
  const R = [
    [1 - 2 * (y * y + z * z), 2 * (x * y - e * z), 2 * (x * z + e * y)],
    [2 * (x * y + e * z), 1 - 2 * (x * x + z * z), 2 * (y * z - e * x)],
    [2 * (x * z - e * y), 2 * (y * z + e * x), 1 - 2 * (x * x + y * y)],
  ];
  let t = 0;
  for (let c = 0; c < 3; c++) for (let d = 0; d < 3; d++) t += R[d][c] * S[c][d];
  const s = t / va;
  return { s, R, t: mb.map((m, d) => m - s * (R[d][0] * ma[0] + R[d][1] * ma[1] + R[d][2] * ma[2])) };
}
const mene = (T, a, n = NL) => {
  const o = new Float32Array(n * 3);
  for (let i = 0; i < n; i++)
    for (let d = 0; d < 3; d++)
      o[i * 3 + d] = T.s * (T.R[d][0] * a[i * 3] + T.R[d][1] * a[i * 3 + 1] + T.R[d][2] * a[i * 3 + 2]) + T.t[d];
  return o;
};
/* Résolution d'un système dense symétrique ou non, plusieurs seconds membres. */
function resoudre(A, B, n, m) {
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r * n + i]) > Math.abs(A[p * n + i])) p = r;
    if (p !== i) {
      for (let c = i; c < n; c++) {
        const t = A[i * n + c];
        A[i * n + c] = A[p * n + c];
        A[p * n + c] = t;
      }
      for (let c = 0; c < m; c++) {
        const t = B[i * m + c];
        B[i * m + c] = B[p * m + c];
        B[p * m + c] = t;
      }
    }
    const d = 1 / A[i * n + i];
    for (let r = i + 1; r < n; r++) {
      const f = A[r * n + i] * d;
      if (!f) continue;
      for (let c = i + 1; c < n; c++) A[r * n + c] -= f * A[i * n + c];
      for (let c = 0; c < m; c++) B[r * m + c] -= f * B[i * m + c];
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    const d = 1 / A[i * n + i];
    for (let c = 0; c < m; c++) {
      let v = B[i * m + c];
      for (let k = i + 1; k < n; k++) v -= A[i * n + k] * B[k * m + c];
      B[i * m + c] = v * d;
    }
  }
  return B;
}
/* Interpolation lisse (noyau |r|) : prolonge à tout l'espace des valeurs connues en quelques points ; `lis` tolère le bruit du repère. */
function lisse(X, n, F, m, lis) {
  const A = new Float64Array(n * n);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      A[i * n + j] =
        -Math.hypot(X[i * 3] - X[j * 3], X[i * 3 + 1] - X[j * 3 + 1], X[i * 3 + 2] - X[j * 3 + 2]) +
        (i === j ? lis : 0);
  const B = resoudre(A, Float64Array.from(F), n, m);
  return (x, y, z, o) => {
    for (let c = 0; c < m; c++) o[c] = 0;
    for (let j = 0; j < n; j++) {
      const r = -Math.hypot(x - X[j * 3], y - X[j * 3 + 1], z - X[j * 3 + 2]);
      for (let c = 0; c < m; c++) o[c] += r * B[j * m + c];
    }
    return o;
  };
}
/* ----- Points du maillage ----- */
export function points(pos, carte) {
  const o = new Float32Array(NL * 3);
  for (let i = 0; i < NL; i++)
    for (let k = 0; k < 3; k++) {
      const v = carte.tri[i * 3 + k],
        w = carte.poids[i * 3 + k] / 1000;
      for (let c = 0; c < 3; c++) o[i * 3 + c] += pos[v * 3 + c] * w;
    }
  return o;
}
const brut = (v) => {
  const o = new Float32Array(NL * 3);
  for (let i = 0; i < NL; i++) {
    o[i * 3] = v.p[i * 3];
    o[i * 3 + 1] = -v.p[i * 3 + 1];
    o[i * 3 + 2] = -v.p[i * 3 + 2];
  }
  return o;
};
/* Biais du repère mesuré sur des têtes connues, selon le lacet de la vue (interpolé entre -27°, 0 et +27°). */
const biais = (c, l = 0) => {
  const k = cl(Math.abs(l) / 27, 0, 1),
    q = l < 0 ? c.biaisG : c.biaisD;
  return Float32Array.from(c.biais, (x, i) => (x * (1 - k) + q[i] * k) * 1e-5);
};
/* ----- Forme : moyenne des vues, chacune comptant surtout dans le plan de son image ----- */
export function forme(vues, ref, carte) {
  const cible = ref;
  let M = ref;
  const Q = vues.map(brut),
    B = vues.map((v) => biais(carte, v.lacet)),
    plus = (a, b, s) => a.map((x, i) => x + s * b[i]);
  for (let it = 0; it < 5; it++) {
    const A = new Float64Array(NL * 9),
      b = new Float64Array(NL * 3);
    vues.forEach((v, k) => {
      const T = caler(Q[k], plus(M, B[k], 1)),
        q = plus(mene(T, Q[k]), B[k], -1),
        R = T.R,
        side = Math.sin((v.lacet || 0) / 57.3),
        g = Math.abs(v.lacet || 0) < 12 ? 1.6 : 1;
      for (let i = 0; i < NL; i++) {
        const x = (cible[i * 3] - cible[4 * 3]) / 0.07,
          vis = cl(1 - side * x * 1.7, 0.04, 1.3),
          w = g * (Math.abs(side) < 0.2 ? 1 : vis * vis),
          D = [w, w, w * 0.12];
        for (let r = 0; r < 3; r++)
          for (let c = 0; c < 3; c++) {
            let s = 0;
            for (let d = 0; d < 3; d++) s += R[r][d] * D[d] * R[c][d];
            A[i * 9 + r * 3 + c] += s;
            b[i * 3 + r] += s * q[i * 3 + c];
          }
      }
    });
    const N = new Float32Array(NL * 3);
    for (let i = 0; i < NL; i++) N.set(resoudre(A.slice(i * 9, i * 9 + 9), b.slice(i * 3, i * 3 + 3), 3, 1), i * 3);
    M = mene(caler(N, cible), N);
  }
  return M;
}
/* ----- Maillage ----- */
/* pos : sommets de peau (tous) ; zone(i) : sommet de tête ? oeil(i) : 0 non, 1 œil gauche, 2 droit ; cheveux : sommets */
export function deformer(F, pos, carte, zone, oeil, cheveux) {
  let bas = 9;
  for (let i = 0; i < pos.length / 3; i++) if (zone(i)) bas = Math.min(bas, pos[i * 3 + 1]);
  bas += 0.012;
  const L = points(pos, carte),
    T = caler(F, L),
    V = mene(T, F),
    na = carte.ancres.length,
    nt = TENUS.length,
    n = nt + na,
    X = new Float32Array(n * 3),
    D = new Float32Array(NL * 3),
    Z = new Float32Array(n * 3);
  for (let i = 0; i < NL; i++) {
    const k = [0, 1, 2].map((c) => V[i * 3 + c] - L[i * 3 + c]),
      l = Math.hypot(...k),
      f = l > 0.022 ? 0.022 / l : 1;
    for (let c = 0; c < 3; c++) D[i * 3 + c] = k[c] * f;
  }
  TENUS.forEach((v, i) => {
    for (let c = 0; c < 3; c++) {
      X[i * 3 + c] = L[v * 3 + c];
      Z[i * 3 + c] = D[v * 3 + c];
    }
  });
  carte.ancres.forEach((v, i) => {
    for (let c = 0; c < 3; c++) X[(nt + i) * 3 + c] = pos[v * 3 + c];
  });
  const f = lisse(X, n, Z, 3, 0.0012),
    o = [0, 0, 0],
    P = new Float32Array(pos),
    H = cheveux && new Float32Array(cheveux),
    oe = OEIL.map((e) => [0, 1, 2].map((c) => e.reduce((s, i) => s + D[i * 3 + c], 0) / 4));
  for (let i = 0; i < P.length / 3; i++) {
    const e = oeil(i),
      k = ss(bas, bas + 0.05, P[i * 3 + 1]);
    if (!e && k) {
      f(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], o);
      for (let c = 0; c < 3; c++) P[i * 3 + c] += o[c] * k;
    } else {
      if (e) for (let c = 0; c < 3; c++) P[i * 3 + c] += oe[e - 1][c] - (c === 2 ? 0.0004 : 0);
    }
  }
  if (H)
    for (let i = 0; i < H.length / 3; i++) {
      f(H[i * 3], H[i * 3 + 1], H[i * 3 + 2], o);
      for (let c = 0; c < 3; c++) H[i * 3 + c] += o[c];
    }
  return { pos: P, cheveux: H, points: points(P, carte) };
}
/* Normales lissées, en recollant les sommets dédoublés aux coutures. */
export function normales(pos, idx, base) {
  const m = new Map(),
    r = new Int32Array(base.length / 3),
    N = new Float32Array(pos.length);
  for (let i = 0; i < r.length; i++) {
    const k =
      Math.round(base[i * 3] * 2e4) + ',' + Math.round(base[i * 3 + 1] * 2e4) + ',' + Math.round(base[i * 3 + 2] * 2e4);
    if (!m.has(k)) m.set(k, i);
    r[i] = m.get(k);
  }
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3],
      u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]),
      v = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]),
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const q of [a, b, c]) for (let k = 0; k < 3; k++) N[r[q / 3] * 3 + k] += n[k];
  }
  for (let i = 0; i < r.length; i++) {
    const a = r[i] * 3,
      l = Math.hypot(N[a], N[a + 1], N[a + 2]) || 1;
    if (r[i] === i) for (let k = 0; k < 3; k++) N[a + k] /= l;
  }
  for (let i = 0; i < r.length; i++) if (r[i] !== i) for (let k = 0; k < 3; k++) N[i * 3 + k] = N[r[i] * 3 + k];
  return N;
}
/* ----- Couleurs ----- */
const med = (a) => {
  a.sort((x, y) => x - y);
  return a.length ? a[a.length >> 1] : 0;
};
/* Couleur moyenne, en lumière : pour les cheveux, dont l'image nette montre surtout les creux noirs entre les mèches.
   Avec la valeur du milieu, la même chevelure était lue plus foncée sur une vidéo nette que sur une vidéo floue. */
function moyenne(img, x, y, r) {
  const s = [0, 0, 0];
  let n = 0;
  for (let j = -r; j <= r; j++)
    for (let i = -r; i <= r; i++) {
      const X = Math.round(x + i);
      const Y = Math.round(y + j);
      if (X < 0 || Y < 0 || X >= img.width || Y >= img.height) continue;
      const o = (Y * img.width + X) * 4;
      for (let k = 0; k < 3; k++) s[k] += Math.pow(img.data[o + k] / 255, 2.2);
      n++;
    }
  return s.map((v) => 255 * Math.pow(v / Math.max(1, n), 1 / 2.2));
}
export function teinte(img, x, y, r) {
  const c = [[], [], []];
  for (let j = -r; j <= r; j++)
    for (let i = -r; i <= r; i++) {
      const X = Math.round(x + i),
        Y = Math.round(y + j);
      if (X < 0 || Y < 0 || X >= img.width || Y >= img.height) continue;
      const o = (Y * img.width + X) * 4;
      for (let k = 0; k < 3; k++) c[k].push(img.data[o + k]);
    }
  return c.map(med);
}
export const JOUE = [50, 280, 117, 346, 205, 425, 151];
export function peau(v) {
  const r = Math.max(2, Math.round(v.taille * 0.02)),
    c = JOUE.map((i) => teinte(v.img, v.p[i * 3], v.p[i * 3 + 1], r));
  return [0, 1, 2].map((k) => med(c.map((a) => a[k])));
}
/* Remonte le milieu du front jusqu'à quitter la peau, puis lit les cheveux avant d'atteindre le décor.
   Un front haut ou une lisière claire faisait lire un mélange de peau et de cheveux. */
const MONTEE = { debut: 0.02, fin: 0.42, pas: 0.025, lisiere: 0.3, contraste: 0.42, saut: 34 };
function racinesLues(v, pe) {
  const ecart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
    r = Math.max(2, Math.round(v.taille * 0.014)),
    lus = [];
  for (const i of [109, 10, 338]) {
    const suite = [];
    let avant = null;
    for (let e = MONTEE.debut; e < MONTEE.fin; e += MONTEE.pas) {
      const x = v.p[i * 3] + (v.p[i * 3] - v.p[152 * 3]) * e,
        y = v.p[i * 3 + 1] + (v.p[i * 3 + 1] - v.p[152 * 3 + 1]) * e;
      if (y < 3 || x < 3 || x > v.w - 3) break;
      const c = moyenne(v.img, x, y, r),
        stable =
          avant && ecart(c, avant) < MONTEE.saut && Math.abs(Math.log((c[1] + 4) / (pe[1] + 4))) > MONTEE.contraste;
      if (stable) suite.push(c);
      else if (suite.length) break;
      if (!suite.length && e > MONTEE.lisiere) break;
      avant = c;
    }
    if (suite.length > 1) lus.push(...suite.slice(0, 4));
  }
  return lus.length < 4 ? null : [0, 1, 2].map((k) => med(lus.map((c) => c[k])));
}
/* Cheveux : juste au-dessus du front ; renvoie null si la teinte est celle de la peau (crâne rasé, bonnet couleur peau...). */
export function cheveux(v, pe) {
  const lus = racinesLues(v, pe);
  if (lus) return lus;
  const c = [];
  for (const [i, e] of [
    [10, 0.2],
    [10, 0.27],
    [109, 0.2],
    [338, 0.2],
    [67, 0.2],
    [297, 0.2],
  ]) {
    const x = v.p[i * 3] + (v.p[i * 3] - v.p[152 * 3]) * e,
      y = v.p[i * 3 + 1] + (v.p[i * 3 + 1] - v.p[152 * 3 + 1]) * e;
    if (y > 2 && x > 2 && x < v.w - 2) c.push(moyenne(v.img, x, y, Math.max(2, Math.round(v.taille * 0.025))));
  }
  if (c.length < 2) return null;
  const q = [0, 1, 2].map((k) => med(c.map((a) => a[k])));
  return Math.hypot(q[0] - pe[0], q[1] - pe[1], q[2] - pe[2]) < 34 ? null : q;
}
export function nettete(img, p) {
  const x0 = Math.max(1, Math.round(p[234 * 3])),
    x1 = Math.min(img.width - 1, Math.round(p[454 * 3])),
    y0 = Math.max(1, Math.round(p[10 * 3 + 1])),
    y1 = Math.min(img.height - 1, Math.round(p[152 * 3 + 1])),
    d = img.data,
    W = img.width * 4;
  let s = 0,
    n = 0,
    l = 0;
  for (let y = y0; y < y1; y += 2)
    for (let x = x0; x < x1; x += 2) {
      const o = y * W + x * 4 + 1,
        g = 4 * d[o] - d[o - 4] - d[o + 4] - d[o - W] - d[o + W];
      s += g * g;
      l += d[o];
      n++;
    }
  return { net: n ? s / n : 0, lum: n ? l / n : 0 };
}
/* ----- Peau dépliée ----- */
/* Sortie : pixels RGBA du rectangle `cadre` [x,y,l,h] (en pixels d'une texture de côté S) ; l'alpha dit où la photo compte. */
const CONT = [
  [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246],
  [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466],
];
/* Yeux : l'œil de la photo est posé sur le globe. Sortie RGBA du rectangle `cadre` ; alpha nul hors des paupières. */
export function peindreYeux({ vue, def, idx, uv, oeil, carte, cadre, S }) {
  const [cx, cy, W, H] = cadre,
    L = def.points,
    na = carte.ancres.length,
    n = NL + na,
    X = new Float32Array(n * 3),
    E = new Float32Array(n * 2),
    T = caler(L, brut(vue)),
    q = mene(T, L),
    R = T.R,
    im = vue.img,
    I = im.data,
    out = new Uint8ClampedArray(W * H * 4);
  X.set(L);
  carte.ancres.forEach((a, i) => {
    for (let c = 0; c < 3; c++) X[(NL + i) * 3 + c] = def.pos[a * 3 + c];
  });
  for (let i = 0; i < NL; i++) {
    E[i * 2] = vue.p[i * 3] - q[i * 3];
    E[i * 2 + 1] = -vue.p[i * 3 + 1] - q[i * 3 + 1];
  }
  const f = lisse(X, n, E, 2, 0.0004),
    o = [0, 0],
    C = {},
    co = (i) => {
      if (C[i]) return C[i];
      const P = def.pos.subarray(i * 3, i * 3 + 3);
      f(P[0], P[1], P[2], o);
      return (C[i] = [
        T.s * (R[0][0] * P[0] + R[0][1] * P[1] + R[0][2] * P[2]) + T.t[0] + o[0],
        -(T.s * (R[1][0] * P[0] + R[1][1] * P[1] + R[1][2] * P[2]) + T.t[1] + o[1]),
        P[2],
      ]);
    };
  const D = (k, x, y) => {
    const c = CONT[k];
    let ins = false,
      m = 1e9;
    for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
      const a = [vue.p[c[i] * 3], vue.p[c[i] * 3 + 1]],
        b = [vue.p[c[j] * 3], vue.p[c[j] * 3 + 1]];
      if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) ins = !ins;
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        t = cl(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      m = Math.min(m, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy));
    }
    return ins ? m : -m;
  };
  const ec = Math.hypot(vue.p[33 * 3] - vue.p[133 * 3], vue.p[33 * 3 + 1] - vue.p[133 * 3 + 1]) * 0.05,
    lum = [];
  for (let t = 0; t < idx.length; t += 3) {
    const V = [idx[t], idx[t + 1], idx[t + 2]],
      k = oeil(V[0]) - 1;
    if (k < 0 || !oeil(V[1]) || !oeil(V[2])) continue;
    const p = V.map((i) => [uv[i * 2] * S - cx, (1 - uv[i * 2 + 1]) * S - cy]),
      c = V.map(co),
      d = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]);
    if (Math.abs(d) < 1e-6) continue;
    const mz = L[(k ? 362 : 133) * 3 + 2] - 0.012;
    if ((c[0][2] + c[1][2] + c[2][2]) / 3 < mz) continue;
    for (
      let y = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1])));
      y <= Math.min(H - 1, Math.max(p[0][1], p[1][1], p[2][1]));
      y++
    )
      for (
        let x = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0])));
        x <= Math.min(W - 1, Math.max(p[0][0], p[1][0], p[2][0]));
        x++
      ) {
        const v = ((x + 0.5 - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (y + 0.5 - p[0][1])) / d,
          w = ((p[1][0] - p[0][0]) * (y + 0.5 - p[0][1]) - (x + 0.5 - p[0][0]) * (p[1][1] - p[0][1])) / d,
          u = 1 - v - w;
        if (u < -0.02 || v < -0.02 || w < -0.02) continue;
        const fx = cl(u * c[0][0] + v * c[1][0] + w * c[2][0], 0, im.width - 2),
          fy = cl(u * c[0][1] + v * c[1][1] + w * c[2][1], 0, im.height - 2),
          a = ss(-ec * 0.6, ec * 1.2, D(k, fx, fy));
        if (!a) continue;
        const ix = fx | 0,
          iy = fy | 0,
          ax = fx - ix,
          ay = fy - iy,
          e = (iy * im.width + ix) * 4,
          g = e + im.width * 4,
          z = (y * W + x) * 4;
        for (let c3 = 0; c3 < 3; c3++)
          out[z + c3] =
            (I[e + c3] * (1 - ax) + I[e + 4 + c3] * ax) * (1 - ay) + (I[g + c3] * (1 - ax) + I[g + 4 + c3] * ax) * ay;
        out[z + 3] = a * 255;
        if (a > 0.9) lum.push(out[z] * 0.3 + out[z + 1] * 0.59 + out[z + 2] * 0.11);
      }
  }
  if (lum.length < 60) return null;
  lum.sort((a, b) => a - b);
  const g = cl(196 / lum[(lum.length * 0.93) | 0], 1, 2.1);
  for (let i = 0; i < out.length; i += 4) for (let c = 0; c < 3; c++) out[i + c] *= g;
  return { data: out, W, H };
}
const f00 = (V) =>
  Math.max(
    0,
    V.findIndex((v) => Math.abs(v.lacet || 0) < 12),
  );
export function peindre({ vues, F, def, pos0, idx, uv, carte, cadre, S, lumiere = 0.8 }) {
  const [cx, cy, W, H] = cadre,
    N = normales(def.pos, idx, pos0),
    nv = uv.length / 2,
    L = def.points,
    X = new Float32Array((NL + carte.ancres.length) * 3);
  X.set(L);
  carte.ancres.forEach((v, i) => {
    for (let c = 0; c < 3; c++) X[(NL + i) * 3 + c] = def.pos[v * 3 + c];
  });
  const use = new Uint8Array(nv);
  for (const i of idx) use[i] = 1;
  const VV = vues.map((v) => {
    const T = caler(L, brut(v)),
      q = mene(T, L),
      n = NL + carte.ancres.length,
      E = new Float32Array(n * 2);
    for (let i = 0; i < NL; i++) {
      E[i * 2] = v.p[i * 3] - q[i * 3];
      E[i * 2 + 1] = -v.p[i * 3 + 1] - q[i * 3 + 1];
    }
    const f = lisse(X, n, E, 2, 0.0004),
      o = [0, 0],
      c = new Float32Array(nv * 3),
      R = T.R;
    for (let i = 0; i < nv; i++)
      if (use[i]) {
        const P = def.pos.subarray(i * 3, i * 3 + 3),
          n = N.subarray(i * 3, i * 3 + 3);
        f(P[0], P[1], P[2], o);
        c[i * 3] = T.s * (R[0][0] * P[0] + R[0][1] * P[1] + R[0][2] * P[2]) + T.t[0] + o[0];
        c[i * 3 + 1] = -(T.s * (R[1][0] * P[0] + R[1][1] * P[1] + R[1][2] * P[2]) + T.t[1] + o[1]);
        c[i * 3 + 2] = R[2][0] * n[0] + R[2][1] * n[1] + R[2][2] * n[2];
      }
    return { v, c, face: Math.abs(v.lacet || 0) < 12 };
  });
  const nb = W * H,
    co = VV.map(() => new Float32Array(nb * 3)),
    wt = VV.map(() => new Float32Array(nb)),
    nx = new Float32Array(nb),
    ny = new Float32Array(nb),
    hy = new Float32Array(nb),
    haut = (L[105 * 3 + 1] + L[334 * 3 + 1]) / 2 + 0.006,
    tp = peau(vues[f00(vues)]),
    lp = tp[0] * 0.3 + tp[1] * 0.59 + tp[2] * 0.11;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t],
      b = idx[t + 1],
      c = idx[t + 2],
      p = [a, b, c].map((i) => [uv[i * 2] * S - cx, (1 - uv[i * 2 + 1]) * S - cy]),
      d = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]);
    if (Math.abs(d) < 1e-6) continue;
    const x0 = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0]) - 1)),
      x1 = Math.min(W - 1, Math.ceil(Math.max(p[0][0], p[1][0], p[2][0]) + 1)),
      y0 = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1]) - 1)),
      y1 = Math.min(H - 1, Math.ceil(Math.max(p[0][1], p[1][1], p[2][1]) + 1)),
      mg = 1.2 / Math.sqrt(Math.abs(d));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const v = ((x + 0.5 - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (y + 0.5 - p[0][1])) / d,
          w = ((p[1][0] - p[0][0]) * (y + 0.5 - p[0][1]) - (x + 0.5 - p[0][0]) * (p[1][1] - p[0][1])) / d,
          u = 1 - v - w;
        if (u < -mg || v < -mg || w < -mg) continue;
        const o = y * W + x;
        hy[o] = u * def.pos[a * 3 + 1] + v * def.pos[b * 3 + 1] + w * def.pos[c * 3 + 1];
        nx[o] = u * N[a * 3] + v * N[b * 3] + w * N[c * 3];
        ny[o] = u * N[a * 3 + 1] + v * N[b * 3 + 1] + w * N[c * 3 + 1];
        VV.forEach((q, k) => {
          const C = q.c,
            z = u * C[a * 3 + 2] + v * C[b * 3 + 2] + w * C[c * 3 + 2];
          if (z < 0.12) return;
          const im = q.v.img,
            fx = cl(u * C[a * 3] + v * C[b * 3] + w * C[c * 3] - 0.5, 0, im.width - 1.01),
            fy = cl(u * C[a * 3 + 1] + v * C[b * 3 + 1] + w * C[c * 3 + 1] - 0.5, 0, im.height - 1.01),
            ix = fx | 0,
            iy = fy | 0,
            ax = fx - ix,
            ay = fy - iy,
            e = (iy * im.width + ix) * 4,
            g = e + im.width * 4,
            I = im.data;
          for (let c3 = 0; c3 < 3; c3++)
            co[k][o * 3 + c3] =
              (I[e + c3] * (1 - ax) + I[e + 4 + c3] * ax) * (1 - ay) + (I[g + c3] * (1 - ax) + I[g + 4 + c3] * ax) * ay;
          wt[k][o] = (q.face ? 1.5 : 1) * Math.pow(ss(0.12, 0.95, z), q.face ? 1.5 : 3) + 1e-4;
        });
      }
  }
  /* mêmes couleurs d'une vue à l'autre, mesurées là où elles se recouvrent */
  const f0 = Math.max(
    0,
    VV.findIndex((q) => q.face),
  );
  VV.forEach((q, k) => {
    if (k === f0) return;
    const g = [0, 1, 2].map((c) => {
      let a = 0,
        b = 0;
      for (let o = 0; o < nb; o += 5) {
        const w = Math.min(wt[k][o], wt[f0][o]);
        if (w > 0.12) {
          a += w * co[f0][o * 3 + c];
          b += w * co[k][o * 3 + c];
        }
      }
      return b ? cl(a / b, 0.55, 1.8) : 1;
    });
    for (let o = 0; o < nb; o++) for (let c = 0; c < 3; c++) co[k][o * 3 + c] *= g[c];
  });
  const M = masque(uv, carte, cadre, S),
    out = new Uint8ClampedArray(nb * 4),
    RGB = new Float32Array(nb * 3);
  for (let o = 0; o < nb; o++) {
    let s = 0;
    for (let k = 0; k < VV.length; k++) s += wt[k][o];
    if (!s) continue;
    for (let k = 0; k < VV.length; k++) {
      const w = wt[k][o] / s;
      for (let c = 0; c < 3; c++) RGB[o * 3 + c] += w * co[k][o * 3 + c];
    }
    const lu = (RGB[o * 3] * 0.3 + RGB[o * 3 + 1] * 0.59 + RGB[o * 3 + 2] * 0.11) / lp,
      fr = ss(haut, haut + 0.008, hy[o]) * (1 - ss(0.7, 0.88, lu));
    out[o * 4 + 3] = 255 * M[o] * cl(s * 1.6, 0, 1) * (1 - fr); /* mèches sur le front : on garde la peau du modèle */
  }
  /* lumière de la pièce : variation du premier ordre selon l'orientation de la peau, retirée en grande partie */
  const A = new Float64Array(9),
    B = new Float64Array(3);
  for (let o = 0; o < nb; o += 7) {
    if (out[o * 4 + 3] < 200) continue;
    const l = RGB[o * 3] * 0.3 + RGB[o * 3 + 1] * 0.59 + RGB[o * 3 + 2] * 0.11;
    if (l < 18 || l > 248) continue;
    const v = [1, nx[o], ny[o]],
      y = Math.log(l);
    for (let i = 0; i < 3; i++) {
      B[i] += v[i] * y;
      for (let j = 0; j < 3; j++) A[i * 3 + j] += v[i] * v[j];
    }
  }
  for (let i = 0; i < 3; i++) A[i * 4] += 1;
  const [, bx, by] = resoudre(A, B, 3, 1);
  for (let o = 0; o < nb; o++) {
    const g = Math.exp(-lumiere * cl(cl(bx, -1.2, 1.2) * nx[o] + 0.5 * cl(by, -0.9, 0.9) * ny[o], -0.7, 0.7));
    for (let c = 0; c < 3; c++) out[o * 4 + c] = RGB[o * 3 + c] * g;
  }
  return { data: out, W, H };
}
/* Zone du visage : l'ovale du repère, rentré d'un souffle au front et aux tempes (cheveux, oreilles), fondu sur les bords. */
function masque(uv, carte, [cx, cy, W, H], S) {
  const pt = (i) => {
      let u = 0,
        v = 0;
      for (let k = 0; k < 3; k++) {
        const q = carte.tri[i * 3 + k],
          w = carte.poids[i * 3 + k] / 1000;
        u += uv[q * 2] * w;
        v += uv[q * 2 + 1] * w;
      }
      return [u * S - cx, (1 - v) * S - cy];
    },
    c = pt(168),
    P = OVALE.map((i, k) => {
      const p = pt(i),
        n = OVALE.length,
        h = Math.cos((k / n) * 2 * Math.PI);
      return p.map((x, j) => c[j] + (x - c[j]) * (h > 0.55 ? 0.965 : h < -0.4 ? 0.975 : 0.93));
    }),
    d = 4,
    w = Math.ceil(W / d),
    h = Math.ceil(H / d);
  let m = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const Y = (y + 0.5) * d,
      xs = [];
    P.forEach((a, i) => {
      const b = P[(i + 1) % P.length];
      if (a[1] > Y !== b[1] > Y) xs.push(a[0] + ((Y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    });
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2)
      for (let x = Math.max(0, Math.ceil(xs[k] / d)); x < Math.min(w, xs[k + 1] / d); x++) m[y * w + x] = 1;
  }
  const r = Math.round(((S / 1024) * 14) / d),
    fl = (st, sz, n, l) => {
      const o = new Float32Array(w * h);
      for (let i = 0; i < n; i++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += m[i * sz + cl(k, 0, l - 1) * st];
        for (let k = 0; k < l; k++) {
          o[i * sz + k * st] = s / (2 * r + 1);
          s += m[i * sz + Math.min(l - 1, k + r + 1) * st] - m[i * sz + Math.max(0, k - r) * st];
        }
      }
      m = o;
    };
  for (let k = 0; k < 2; k++) {
    fl(1, w, h, w);
    fl(w, 1, w, h);
  }
  const o = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const fx = cl(x / d - 0.5, 0, w - 1.01),
        fy = cl(y / d - 0.5, 0, h - 1.01),
        i = fy | 0,
        j = fx | 0,
        a = fx - j,
        b = fy - i,
        q = i * w + j;
      o[y * W + x] = ss(
        0.18,
        0.92,
        (m[q] * (1 - a) + m[q + 1] * a) * (1 - b) + (m[q + w] * (1 - a) + m[q + w + 1] * a) * b,
      );
    }
  return o;
}
/* ----- Rangement compact (points sur 16 bits) ----- */
export const ranger = (F) => {
  const m = [0, 1, 2].map((c) => {
      let s = 0;
      for (let i = 0; i < NL; i++) s += F[i * 3 + c];
      return s / NL;
    }),
    q = Int16Array.from(F, (x, i) => Math.round((x - m[i % 3]) * 2e5)),
    b = new Uint8Array(q.buffer);
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s);
};
export const sortir = (t) => {
  const s = atob(t),
    b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return Float32Array.from(new Int16Array(b.buffer), (x) => x / 2e5);
};
