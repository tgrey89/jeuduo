/* Peau tirée de plusieurs vues : même lumière pour toutes, et chaque morceau pris surtout dans l'image qui le montre le mieux.
   Mélanger les vues à parts égales rendrait la peau floue. */
import { borne } from './calculs.js';

const NET = 8; // plus grand : passage plus franc d'une vue à l'autre
const AVANTAGE_FACE = 15; // les yeux et la bouche viennent d'une seule image : le regard change entre les vues
const DE_FACE = 0.5; // cosinus minimal pour comparer la lumière de deux vues
const ECART_LUMIERE = 4; // correction maximale entre deux vues, en lumière : des photos prises à des moments différents
const PAIRES_MIN = 40;
const FLOU = 0.012; // en fraction du patron : au-delà de cette taille, les vues sont mélangées
const PAS = 4; // le flou se calcule sur une grille 4 fois plus petite
const lin = (x) => Math.pow(x / 255, 2.2);

/* Détail de l'image nette, teintes larges du mélange doux : pas de raccord visible entre deux vues.
   nette, douce : couleurs S×S×3 ; vu : poids ; flou(a, l, h, m, rayon). Modifie `nette`. */
export function fondreVues(nette, douce, vu, S, flou) {
  const g = Math.floor(S / PAS);
  const A = new Float32Array(g * g * 4);
  const B = new Float32Array(g * g * 4);
  for (let i = 0; i < g * g; i++) {
    const o = (((i / g) | 0) * PAS + 2) * S + (i % g) * PAS + 2;
    if (!vu[o]) continue;
    for (let k = 0; k < 3; k++) {
      A[i * 4 + k] = nette[o * 3 + k];
      B[i * 4 + k] = douce[o * 3 + k];
    }
    A[i * 4 + 3] = B[i * 4 + 3] = 1;
  }
  flou(A, g, g, 4, S * FLOU / PAS);
  flou(B, g, g, 4, S * FLOU / PAS);
  for (let o = 0; o < S * S; o++) {
    if (!vu[o]) continue;
    const y = Math.min(g - 1, (((o / S) | 0) / PAS) | 0);
    const x = Math.min(g - 1, ((o % S) / PAS) | 0);
    const i = (y * g + x) * 4;
    for (let k = 0; k < 3; k++) nette[o * 3 + k] *= borne((B[i + k] + 1e-4) / (A[i + k] + 1e-4), 0.4, 2.5);
  }
}

/* Rang de la vue la plus de face. */
export function rangFace(vues) {
  let r = 0;
  vues.forEach((v, k) => {
    if (Math.abs(v.lacet || 0) < Math.abs(vues[r].lacet || 0)) r = k;
  });
  return r;
}

/* Part d'une vue dans la couleur d'un point ; f : cosinus entre la peau et l'objectif. */
export const partVue = (f, face) => Math.pow(borne(f, 0, 1), NET) * (face ? AVANTAGE_FACE : 1);

function couleur(img, x, y) {
  const i = Math.round(x);
  const j = Math.round(y);
  if (i < 0 || j < 0 || i >= img.width || j >= img.height) return null;
  const o = (j * img.width + i) * 4;
  return [0, 1, 2].map((k) => lin(img.data[o + k]));
}

/* Gain par couleur qui ramène chaque vue à la lumière de la vue de face.
   places : par vue, [x, y, cosinus] de chaque sommet ; sommets : rangs à comparer. */
export function gainsVues(vues, places, sommets) {
  const face = rangFace(vues);
  return vues.map((v, k) => {
    if (k === face) return [1, 1, 1];
    const rapports = [[], [], []];
    for (const i of sommets) {
      const [a, b] = [places[face], places[k]];
      if (a[i * 3 + 2] < DE_FACE || b[i * 3 + 2] < DE_FACE) continue;
      const p = couleur(vues[face].img, a[i * 3], a[i * 3 + 1]);
      const q = couleur(v.img, b[i * 3], b[i * 3 + 1]);
      if (p && q) for (let c = 0; c < 3; c++) if (q[c] > 0.002) rapports[c].push(p[c] / q[c]);
    }
    return rapports.map((t) => {
      if (t.length < PAIRES_MIN) return 1;
      t.sort((x, y) => x - y);
      return borne(t[t.length >> 1], 1 / ECART_LUMIERE, ECART_LUMIERE);
    });
  });
}
