/* Lisière des cheveux lue sur les vues : front, golfes, tempes. Le contour reste celui tracé sur la tête de référence
   (pas de trou ni d'encoche) ; chaque nœud est seulement déplacé vers la vraie limite, dans des bornes plausibles. */
import { SCAN_IMPLANTATION, SCAN_LISIERE_LUE } from '../jeu/reglages/scan.js';
import { projeter, O } from './camera.js';
import { borne } from './calculs.js';
import { auMasque } from './masques.js';

const { CONTOUR, RAYON, AXE_Z } = SCAN_IMPLANTATION;
const { FIN, ANGLE_MAX, LARGE, PORTEE, MAX, FACE, MINIMUM, PAS, SOMMET, CHEVELU, COTES, FRONT_NU } = SCAN_LISIERE_LUE;

/* Contour de référence avec des nœuds rapprochés là où la photo peut le corriger. */
export function contourFin(sexe) {
  const base = CONTOUR[sexe === 'f' ? 'f' : 'm'];
  const fin = [base[0]];
  for (let k = 1; k < base.length; k++) {
    const [a0, y0] = base[k - 1];
    const [a1, y1] = base[k];
    const n = a1 <= ANGLE_MAX ? Math.max(1, Math.round(Math.hypot((a1 - a0) * RAYON, y1 - y0) / FIN)) : 1;
    for (let j = 1; j <= n; j++) fin.push([a0 + ((a1 - a0) * j) / n, y0 + ((y1 - y0) * j) / n]);
  }
  return fin;
}

/* Part de cheveux vue en chaque sommet, toutes vues confondues ; -1 où aucune vue ne le montre de face. */
function cheveuxVus(M, pos, N, vues, cam) {
  const somme = new Float32Array(M.n);
  const poids = new Float32Array(M.n);
  const clarte = new Float32Array(M.n);
  const o = [0, 0, 0];
  vues.forEach((v, w) => {
    const m = v.masques;
    if (!m) return;
    const q = cam[w];
    const { R } = q;
    for (let i = 0; i < M.n; i++) {
      if (M.pos[i * 3 + 1] < 0) continue;
      projeter(q, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], o);
      const X = [0, 1, 2].map((k) => R[k * 3] * (pos[i * 3] - O[0]) + R[k * 3 + 1] * (pos[i * 3 + 1] - O[1]) + R[k * 3 + 2] * (pos[i * 3 + 2] - O[2]));
      const oeil = [-X[0], -X[1], q.D - X[2]];
      const n = [0, 1, 2].map((k) => R[k * 3] * N[i * 3] + R[k * 3 + 1] * N[i * 3 + 1] + R[k * 3 + 2] * N[i * 3 + 2]);
      const face = (oeil[0] * n[0] + oeil[1] * n[1] + oeil[2] * n[2]) / Math.hypot(...oeil);
      if (face < FACE || auMasque(m, m.tete, o[0], o[1]) < 0.5) continue;
      somme[i] += face * auMasque(m, m.cheveux, o[0], o[1]);
      poids[i] += face;
      clarte[i] += face * clarteVue(v.img, o[0], o[1]);
    }
  });
  return { H: somme.map((s, i) => (poids[i] ? s / poids[i] : -1)), L: clarte.map((s, i) => (poids[i] ? s / poids[i] : 0)) };
}

/* Clarté en lumière vraie (0 à 1) autour d'un pixel. */
function clarteVue(img, x, y) {
  const [X, Y] = [Math.round(x), Math.round(y)];
  if (X < 1 || Y < 1 || X >= img.width - 1 || Y >= img.height - 1) return 0;
  let s = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const o = ((Y + j) * img.width + X + i) * 4;
      s += Math.pow((img.data[o] * 0.3 + img.data[o + 1] * 0.59 + img.data[o + 2] * 0.11) / 255, 2.2);
    }
  return s / 9;
}

/* Côtés rasés ou en dégradé : sous des cheveux très courts la peau se voit, les côtés sont plus clairs que le dessus.
   Rend 0 (côtés aussi fournis que le dessus) à 1 (côtés couleur de peau) ; null si on ne peut pas le dire. */
export function fonduLu(M, pos, N, vues, cam) {
  const { H, L } = cheveuxVus(M, pos, N, vues, cam);
  const zones = { dessus: [], cotes: [], peau: [] };
  for (let i = 0; i < M.n; i++) {
    if (H[i] < 0) continue;
    const [x, y, z] = [M.pos[i * 3], M.pos[i * 3 + 1], M.pos[i * 3 + 2]];
    const angle = Math.atan2(Math.abs(x), z - AXE_Z);
    if (H[i] > 0.5 && y > SOMMET) zones.dessus.push(L[i]);
    else if (H[i] > 0.5 && angle > COTES.de && angle < COTES.a && y > COTES.bas && y < COTES.haut) zones.cotes.push(L[i]);
    else if (H[i] < 0.1 && y > FRONT_NU.bas && y < FRONT_NU.haut && Math.abs(x) < FRONT_NU.large && z > 5) zones.peau.push(L[i]);
  }
  if (Object.values(zones).some((t) => t.length < MINIMUM)) return null;
  const [dessus, cotes, peau] = ['dessus', 'cotes', 'peau'].map((k) => zones[k].reduce((s, l) => s + l, 0) / zones[k].length);
  if (peau - dessus < 0.05) return null;
  return +borne((cotes - dessus) / (peau - dessus), 0, 1).toFixed(2);
}

/* Décalage (cm, vers les cheveux) qui sépare le mieux peau et cheveux en travers du contour, autour d'un nœud. */
function decalage(points) {
  let mieux = 0;
  let cout = 1e9;
  for (let t = -MAX; t <= MAX; t += PAS) {
    let c = Math.abs(t) * 0.02 * points.length;
    for (const [s, h] of points) c += s > t ? 1 - h : h;
    if (c < cout) [cout, mieux] = [c, t];
  }
  return mieux;
}

/* Rend, pour chaque nœud du contour fin, [écart d'angle en millièmes, écart de hauteur en centièmes de cm]. */
export function lireLisiere(M, pos, N, vues, cam, sexe) {
  const C = contourFin(sexe).map(([a, y]) => [a * RAYON, y]);
  const { H } = cheveuxVus(M, pos, N, vues, cam);
  /* crâne rasé ou cheveux que le lecteur ne voit pas : on ne déduit pas une calvitie, le contour de référence reste */
  const dessus = [];
  for (let i = 0; i < M.n; i++) if (H[i] >= 0 && M.pos[i * 3 + 1] > SOMMET) dessus.push(H[i]);
  if (dessus.length < MINIMUM || dessus.reduce((s, h) => s + h, 0) / dessus.length < CHEVELU) return null;
  const brut = C.map((c, k) => {
    if (c[0] / RAYON > ANGLE_MAX) return null;
    const [p, s] = [C[Math.max(0, k - 1)], C[Math.min(C.length - 1, k + 1)]];
    const l = Math.hypot(s[0] - p[0], s[1] - p[1]);
    const T = [(s[0] - p[0]) / l, (s[1] - p[1]) / l];
    const points = [];
    for (let i = 0; i < M.n; i++) {
      if (H[i] < 0) continue;
      const u = Math.atan2(Math.abs(M.pos[i * 3]), M.pos[i * 3 + 2] - AXE_Z) * RAYON - c[0];
      const w = M.pos[i * 3 + 1] - c[1];
      const [long, travers] = [u * T[0] + w * T[1], -u * T[1] + w * T[0]];
      if (Math.abs(long) < LARGE && Math.abs(travers) < PORTEE) points.push([travers, H[i]]);
    }
    return points.length < MINIMUM ? null : { t: decalage(points), T };
  });
  return brut.map((b, k) => {
    if (!b) return [0, 0];
    /* un nœud ne part pas seul : moyenne avec ses voisins lus */
    const voisins = [brut[k - 1], b, b, brut[k + 1]].filter(Boolean);
    const t = borne(voisins.reduce((s, v) => s + v.t, 0) / voisins.length, -MAX, MAX);
    return [Math.round(((-b.T[1] * t) / RAYON) * 1000), Math.round(b.T[0] * t * 100)];
  });
}

/* Contour d'une fiche : celui de référence déplacé par la lisière lue. */
export const contourLu = (sexe, lue) => contourFin(sexe).map(([a, y], k) => [a + (lue[k]?.[0] || 0) / 1000, y + (lue[k]?.[1] || 0) / 100]);
