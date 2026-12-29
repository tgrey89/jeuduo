/* Implantation des cheveux : contour tracé sur la tête de référence (cm), donc sans couture ni encoche.
   La photo ne règle que la hauteur du front et des golfes, dans des limites plausibles. */
import { borne, doux } from './calculs.js';

/* Contour vu de côté : [angle autour de la tête (0 devant, pi derrière), hauteur en cm]. Cheveux au-dessus. */
const CONTOUR = {
  m: [
    [0, 10.6],
    [0.3, 10.6],
    [0.55, 10.4],
    [0.72, 9.6],
    [0.8, 8.3],
    [0.85, 6.8],
    [0.95, 5.2],
    [1.06, 4],
    [1.09, 2.4],
    [1.12, 1.3],
    [1.27, 1.2],
    [1.31, 2.8],
    [1.4, 3.8],
    [1.6, 4],
    [1.8, 3.8],
    [1.94, 2.7],
    [2.02, 0.8],
    [2.12, -1],
    [2.24, -2.7],
    [2.5, -3.3],
    [3.2, -3.4],
  ],
  f: [
    [0, 10.3],
    [0.3, 10.2],
    [0.52, 9.8],
    [0.7, 8.9],
    [0.8, 7.6],
    [0.88, 6.3],
    [1, 5.2],
    [1.12, 4.3],
    [1.17, 3.2],
    [1.21, 2.4],
    [1.27, 2.4],
    [1.31, 3.2],
    [1.4, 3.8],
    [1.6, 4],
    [1.8, 3.8],
    [1.94, 2.7],
    [2.02, 0.8],
    [2.12, -0.8],
    [2.26, -2],
    [2.6, -2.7],
    [3.2, -3.1],
  ],
};
const RAYON = 7.3; // cm : un angle devient une longueur sur le crâne
const AXE_Z = 1; // cm : axe vertical autour duquel on tourne
const COUTURE = 0.72; // fraction du patron : à gauche le visage, à droite l'arrière du crâne
const BORD = [-0.3, 0.85]; // cm : largeur du dégradé au bord

/* Distance signée (cm) au contour, positive dans les cheveux. */
function distance(contour, angle, y) {
  let d2 = 1e9,
    limite = contour[0][1];
  for (let k = 1; k < contour.length; k++) {
    const [a0, y0] = contour[k - 1],
      [a1, y1] = contour[k],
      ux = (a1 - a0) * RAYON,
      uy = y1 - y0,
      px = (angle - a0) * RAYON,
      py = y - y0,
      t = borne((px * ux + py * uy) / (ux * ux + uy * uy), 0, 1);
    d2 = Math.min(d2, (px - ux * t) ** 2 + (py - uy * t) ** 2);
    if (angle >= a0 && angle <= a1) limite = y0 + ((y1 - y0) * (angle - a0)) / (a1 - a0);
  }
  return (y > limite ? 1 : -1) * Math.sqrt(d2);
}

/* Hauteur du front lue sur la photo : part de peau nue entre 7,6 et 12,2 cm, au milieu et aux golfes. */
const LU = { bas: 7.6, haut: 12.2 };
function frontLu(M, D, g, xMin, xMax) {
  let nus = 0,
    n = 0;
  for (let i = 0; i < M.n; i++) {
    const x = Math.abs(M.pos[i * 3]),
      y = M.pos[i * 3 + 1];
    if (M.uv[i * 2] > COUTURE || x < xMin || x > xMax || y < LU.bas || y > LU.haut || M.pos[i * 3 + 2] < 5) continue;
    const c = borne((M.uv[i * 2] * g) | 0, 0, g - 1),
      l = borne(((1 - M.uv[i * 2 + 1]) * g) | 0, 0, g - 1);
    n++;
    nus += 1 - D[l * g + c];
  }
  return n ? LU.bas + (nus / n) * (LU.haut - LU.bas) : 10.5;
}

function contourDe(M, D, g, sexe) {
  const base = CONTOUR[sexe === 'f' ? 'f' : 'm'],
    milieu = borne(frontLu(M, D, g, 0, 2) - 10.5, -0.8, 0.8),
    golfe = borne(frontLu(M, D, g, 3, 4.6) - 10.4, -0.5, 0.9);
  return base.map(([a, y]) => {
    const p = doux(0.2, 0.6, a) * (1 - doux(0.72, 1, a)),
      m = 1 - doux(0.2, 0.6, a);
    return [a, y + milieu * m + golfe * p];
  });
}

export const surCrane = (M, i) => M.uv[i * 2] > COUTURE && M.pos[i * 3 + 1] > 5;

/* Parcourt les cases couvertes par les triangles de peau dont le premier sommet est `garde`. marge : débord, en part de triangle. */
function tracer(M, g, marge, garde, pose) {
  for (let t = 0; t < M.peau.length; t += 3) {
    if (!garde(M.peau[t])) continue;
    const T = [M.peau[t], M.peau[t + 1], M.peau[t + 2]],
      p = T.map((i) => [M.uv[i * 2] * g - 0.5, (1 - M.uv[i * 2 + 1]) * g - 0.5]),
      d = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]);
    if (Math.abs(d) < 1e-7) continue;
    const xs = p.map((q) => q[0]),
      ys = p.map((q) => q[1]),
      m = marge > 0.1 ? 2 : 0;
    for (let y = Math.max(0, Math.ceil(Math.min(...ys) - m)); y <= Math.min(g - 1, Math.max(...ys) + m); y++)
      for (let x = Math.max(0, Math.ceil(Math.min(...xs) - m)); x <= Math.min(g - 1, Math.max(...xs) + m); x++) {
        const a = ((x - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (y - p[0][1])) / d,
          b = ((p[1][0] - p[0][0]) * (y - p[0][1]) - (x - p[0][0]) * (p[1][1] - p[0][1])) / d;
        if (a >= -marge && b >= -marge && a + b <= 1 + marge) pose(y * g + x, T, a, b);
      }
  }
}

/* Cases du crâne où l'image montre aussi l'intérieur de la bouche ou du nez : à repeindre en peau. */
const CONFLITS = {};
export function conflits(M, S) {
  if (CONFLITS[S]) return CONFLITS[S];
  const autre = new Uint8Array(S * S),
    v = new Set();
  tracer(
    M,
    S,
    1.5,
    (i) => M.uv[i * 2] > COUTURE && M.pos[i * 3 + 1] < 5 && M.pos[i * 3 + 2] > 0,
    (o) => (autre[o] = 1),
  );
  tracer(
    M,
    S,
    0.5,
    (i) => surCrane(M, i),
    (o) => autre[o] && v.add(o),
  );
  return (CONFLITS[S] = [...v]);
}

/* Position de référence de chaque case du patron, trous bouchés de proche en proche. */
const PATRONS = {};
function patron(M, g) {
  if (PATRONS[g]) return PATRONS[g];
  const P = new Float32Array(g * g * 3),
    vu = new Uint8Array(g * g);
  const pose = (o, T, a, b) => {
    vu[o] = 1;
    for (let k = 0; k < 3; k++)
      P[o * 3 + k] = (1 - a - b) * M.pos[T[0] * 3 + k] + a * M.pos[T[1] * 3 + k] + b * M.pos[T[2] * 3 + k];
  };
  /* le crâne en dernier : là où deux morceaux se chevauchent, c'est lui que l'on voit */
  tracer(M, g, 0.01, (i) => !surCrane(M, i), pose);
  tracer(M, g, 0.01, (i) => surCrane(M, i), pose);
  boucher(P, vu, g);
  return (PATRONS[g] = { P, vu });
}

const PASSES = 6; // cases gagnées autour de chaque morceau du patron
function boucher(P, vu, g) {
  for (let n = 0; n < PASSES; n++) {
    const avant = vu.slice();
    for (let o = 0; o < g * g; o++) {
      if (avant[o]) continue;
      const x = o % g,
        voisins = [x > 0 ? o - 1 : -1, x < g - 1 ? o + 1 : -1, o - g, o + g];
      const v = voisins.find((i) => i >= 0 && i < g * g && avant[i]);
      if (v === undefined) continue;
      vu[o] = 1;
      for (let k = 0; k < 3; k++) P[o * 3 + k] = P[v * 3 + k];
    }
  }
}

/* D : implantation lue sur la photo (g×g, 0 à 1). Rend l'implantation propre, par case et par sommet. */
export function implanter(M, D, g, sexe) {
  const contour = contourDe(M, D, g, sexe),
    en = (x, y, z) => doux(BORD[0], BORD[1], distance(contour, Math.atan2(Math.abs(x), z - AXE_Z), y)),
    { P, vu } = patron(M, g),
    cases = new Float32Array(g * g),
    sommets = new Float32Array(M.n);
  for (let o = 0; o < g * g; o++) if (vu[o]) cases[o] = en(P[o * 3], P[o * 3 + 1], P[o * 3 + 2]);
  /* au bord du morceau d'image, pas de case vide qui laisserait voir la peau */
  tracer(
    M,
    g,
    1,
    (i) => surCrane(M, i),
    (o) => (cases[o] = Math.max(cases[o], 1)),
  );
  for (const i of new Set(M.peau)) sommets[i] = en(M.pos[i * 3], M.pos[i * 3 + 1], M.pos[i * 3 + 2]);
  return { cases, sommets };
}
/* Fondu d'une coupe (voir FONDUS, jeu/coupes.js) : 0 où la peau est nue, 1 où les cheveux sont pleins. */
const NUQUE = 5; // cm : le fondu descend d'autant derrière la tête
export function fondre(M, g, { bas, haut, raie }) {
  const en = (x, y, z) => {
      const a = Math.atan2(Math.abs(x), z - AXE_Z),
        d = NUQUE * doux(1.7, 2.5, a),
        f = 1 - doux(0.6, 0.85, a) * (1 - doux(bas - d, haut - d, y));
      if (!raie || z < -1 || y < 9) return f;
      return f * doux(raie.large * 0.5, raie.large, Math.abs(x - raie.x));
    },
    { P, vu } = patron(M, g),
    cases = new Float32Array(g * g).fill(1),
    sommets = new Float32Array(M.n);
  for (let o = 0; o < g * g; o++) if (vu[o]) cases[o] = en(P[o * 3], P[o * 3 + 1], P[o * 3 + 2]);
  for (let i = 0; i < M.n; i++) sommets[i] = en(M.pos[i * 3], M.pos[i * 3 + 1], M.pos[i * 3 + 2]);
  return { cases, sommets };
}
export { patron };
