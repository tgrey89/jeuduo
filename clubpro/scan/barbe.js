/* Barbe et moustache : zones tracées sur la tête de référence (cm), mesure de la barbe sur la photo, rasage de l'image,
   ombre peinte sur la peau. Les poils en relief viennent de jeu/joueurs/pilosite.js, avec les mêmes zones. */
import { borne, doux } from './calculs.js';
import { patron } from './implantation.js';

/* Quantité de poils par zone (0 à 1) et longueur (cm). auto : quantités lues sur la photo. */
export const BARBES = {
  auto: { nom: 'La mienne', long: 0.32 },
  rase: { nom: 'Rasé', moustache: 0, menton: 0, joues: 0, long: 0 },
  trois: { nom: '3 jours', moustache: 0.5, menton: 0.55, joues: 0.45, long: 0.16 },
  moustache: { nom: 'Moustache', moustache: 1, menton: 0, joues: 0, long: 0.75 },
  bouc: { nom: 'Bouc', moustache: 0.95, menton: 1, joues: 0, long: 0.7 },
  collier: { nom: 'Collier', moustache: 0, menton: 1, joues: 1, long: 0.7 },
  courte: { nom: 'Courte', moustache: 0.9, menton: 0.95, joues: 0.85, long: 0.45 },
  pleine: { nom: 'Fournie', moustache: 1, menton: 1, joues: 1, long: 1.1, pointe: 1.5 },
  longue: { nom: 'Longue', moustache: 1, menton: 1, joues: 1, long: 1.5, pointe: 3.4 },
};
const FAIBLE = 0.12; // quantité sous laquelle la photo est laissée telle quelle
const RESTE = 0.3; // part du relief de la photo gardée sous une barbe refaite
const OMBRE = 0.75; // force de l'ombre peinte pour une barbe pleine
const PAS = 4; // les zones se calculent sur une grille 4 fois plus petite
const lin = (x) => Math.pow(Math.max(0, x) / 255, 2.2);
const lum = (r, v, b) => r * 0.3 + v * 0.59 + b * 0.11;

/* Valeur d'une ligne brisée [[a, y], ...] */
function ligne(L, a) {
  for (let k = 1; k < L.length; k++)
    if (a <= L[k][0]) {
      const t = borne((a - L[k - 1][0]) / (L[k][0] - L[k - 1][0]), 0, 1);
      return L[k - 1][1] + (L[k][1] - L[k - 1][1]) * t;
    }
  return L[L.length - 1][1];
}
/* Haut de la barbe sur la joue, et bord de la mâchoire : [écart au milieu, hauteur] */
const JOUE = [
  [2.6, -3.4],
  [3.4, -2.9],
  [4.6, -2.5],
  [5.6, -1.9],
  [6.3, -1],
  [6.7, 0.4],
  [7, 2.4],
];
const MACHOIRE = [
  [0, -8.5],
  [1.5, -8.4],
  [3.5, -7.8],
  [5.1, -6.7],
  [5.9, -5.7],
  [6.6, -3.6],
  [7, -2],
  [7.4, -1],
];

/* Part de chaque zone en un point de la tête de référence : { moustache, menton, joues } */
export function zonesBarbe(x, y, z) {
  const a = Math.abs(x),
    levres = doux(1, 1.14, Math.hypot(a / 2.75, (y + 3.45) / (y > -3.45 ? 1.02 : 1.2)));
  if (!levres || z < 1 || y > 2.4 || y < -10) return { moustache: 0, menton: 0, joues: 0 };
  const moustache = levres * (1 - doux(-1.55, -1.15, y + 0.13 * a)) * (1 - doux(2.8, 3.5, a)) * doux(-4.1, -3.3, y),
    bas = doux(-0.35, 0.35, y - ligne(MACHOIRE, a)) * doux(5.5, 7, z + Math.max(0, a - 2) * 1.4),
    coin = doux(2.3, 2.7, a) * (1 - doux(3.2, 3.7, a)) * (1 - doux(-3.9, -3.3, y)),
    mouche = (1 - doux(0.5, 1, a)) * (1 - doux(-4.75, -4.5, y)),
    pointe = (1 - doux(2.1, 3, a)) * (1 - doux(-4.9, -4.6, y)) * (1 - 0.4 * doux(-5.7, -5.2, y)),
    menton = levres * bas * Math.max(coin, mouche, pointe),
    oreille = doux(
      ligne(
        [
          [-4, 1.2],
          [-1, 2.6],
          [0.5, 3.9],
          [4, 4.1],
        ],
        y,
      ),
      ligne(
        [
          [-4, 2],
          [-1, 3.4],
          [0.5, 4.5],
          [4, 4.7],
        ],
        y,
      ),
      z,
    ),
    joues =
      levres *
      bas *
      oreille *
      doux(2.6, 3.3, a) *
      (1 - doux(-0.35, 0.35, y - ligne(JOUE, a))) *
      (1 - doux(0.9, 2.3, y));
  return { moustache, menton, joues: joues * (1 - menton) };
}

export const couverture = (b, x, y, z) => {
  const q = zonesBarbe(x, y, z);
  return Math.max(q.moustache * b.moustache, q.menton * b.menton, q.joues * b.joues);
};

const milieu = (v) => v.sort((a, b) => a - b)[v.length >> 1];

/* Barbe de la photo : assombrissement de chaque zone par rapport aux pommettes, et couleur des poils.
   Qui a de la moustache a aussi un peu de barbe, même si la lumière du menton la cache. */
export function lireBarbe(M, d, S) {
  const g = Math.floor(S / PAS),
    { P, vu } = patron(M, g),
    noms = ['moustache', 'menton', 'joues'],
    V = noms.map(() => [[], []]),
    clairs = [[], []],
    poils = [];
  for (let o = 0; o < g * g; o++) {
    const [x, y, z] = [P[o * 3], P[o * 3 + 1], P[o * 3 + 2]];
    if (!vu[o] || z < 4 || y > 2.5 || o % g > 0.72 * g) continue;
    const i = (((o / g) | 0) * PAS + 2) * S * 4 + ((o % g) * PAS + 2) * 4,
      c = [lin(d[i]), lin(d[i + 1]), lin(d[i + 2])],
      l = Math.log(lum(...c) + 1e-3),
      s = x > 0 ? 1 : 0;
    if (y > -0.5 && Math.abs(x) > 3 && Math.abs(x) < 5.4) clairs[s].push(l);
    const q = zonesBarbe(x, y, z);
    noms.forEach((n, k) => {
      if (q[n] > 0.8 && y > -7.6) V[k][s].push(l);
    });
    if (Math.max(q.moustache, q.menton) > 0.8 && y > -7.2) poils.push([l, c]);
  }
  const r = {};
  noms.forEach((n, k) => {
    const e = [0, 1].map((s) => (V[k][s].length && clairs[s].length ? milieu(clairs[s]) - milieu(V[k][s]) : 0)),
      m = (e[0] + e[1]) / 2;
    r[n] = borne((m - 0.1) / 0.55, 0, 1);
  });
  r.menton = Math.max(r.menton, r.moustache * 0.5);
  r.joues = Math.max(r.joues, r.menton * 0.5);
  poils.sort((a, b) => a[0] - b[0]);
  const sombres = poils.slice(Math.floor(poils.length * 0.04), Math.ceil(poils.length * 0.22));
  r.teinte = [0, 1, 2].map((k) =>
    sombres.length ? 255 * Math.pow(sombres.reduce((s, p) => s + p[1][k], 0) / sombres.length, 1 / 2.2) : 60,
  );
  return r;
}

/* Barbe à dessiner : la coupe choisie, ou celle de la photo (« photo » : image gardée telle quelle) ; null s'il n'y a rien à refaire. */
export function choisir(cle, lue) {
  if (cle === 'photo') return null;
  const b = BARBES[cle] || BARBES.auto;
  if (b !== BARBES.auto) return b;
  if (Math.max(lue.moustache, lue.menton) < FAIBLE) return null;
  return { ...b, moustache: lue.moustache, menton: lue.menton, joues: lue.joues };
}

const hasard = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/* Efface la barbe de la photo puis peint l'ombre de la nouvelle. d : pixels S×S ; peau, poil : teintes 0-255. */
export function peindreBarbe(M, d, S, b, peau, poil) {
  const g = Math.floor(S / PAS),
    { P, vu } = patron(M, g),
    A = new Float32Array(g * g * 2),
    tous = { moustache: 1, menton: 1, joues: 1 },
    ton = peau.map((v) => Math.log(lin(v) + 1e-3)),
    pc = poil.map(lin);
  for (let o = 0; o < g * g; o++) {
    if (!vu[o] || o % g > 0.74 * g) continue;
    const p = [P[o * 3], P[o * 3 + 1], P[o * 3 + 2]];
    A[o * 2] = couverture(tous, ...p);
    A[o * 2 + 1] = couverture(b, ...p);
  }
  for (let y = 0; y < S; y++)
    for (let x = 0; x < 0.74 * S; x++) {
      const fx = borne((x + 0.5) / PAS - 0.5, 0, g - 1.01),
        fy = borne((y + 0.5) / PAS - 0.5, 0, g - 1.01),
        q = ((fy | 0) * g + (fx | 0)) * 2,
        u = fx % 1,
        v = fy % 1,
        lit = (k) =>
          (A[q + k] * (1 - u) + A[q + 2 + k] * u) * (1 - v) +
          (A[q + g * 2 + k] * (1 - u) + A[q + g * 2 + 2 + k] * u) * v,
        zone = lit(0);
      if (zone < 0.01) continue;
      const o = (y * S + x) * 4,
        grain = hasard(x, y),
        brin = hasard(x, y >> 2),
        ombre = Math.min(0.9, lit(1) * OMBRE * (0.45 + 0.75 * brin + 0.35 * grain));
      for (let k = 0; k < 3; k++) {
        const l = Math.log(lin(d[o + k]) + 1e-3),
          rase = ton[k] + (l - ton[k]) * RESTE + (grain - 0.5) * 0.05,
          c = Math.exp(l + (rase - l) * zone);
        d[o + k] = 255 * Math.pow(c * (1 - ombre) + pc[k] * ombre, 1 / 2.2);
      }
    }
}
