/* Forme du visage tirée de toutes les vues du scan : biais du repère selon l'angle, puis écart en relief de chaque point.
   Unités : cm dans le repère de la tête, pixels dans l'image. */
import { SCAN_MULTIVUES } from '../jeu/reglages/scan.js';
import { borne } from './calculs.js';

export const NB_POINTS = 468;
const { PRECISION_CM, SOUPLESSE_CM, ABERRANT_CM, ECART_MAX_CM, ANGLES_FORME, ECART_ANGLE, LACET_FORME } =
  SCAN_MULTIVUES;
const PAS_COMPACT = 2000; // écarts rangés en 1/2000 cm

/* Biais et confiance d'un point pour une vue tournée de `lacet` degrés, interpolés entre les angles mesurés. */
export function biaisVue(C, lacet) {
  const A = C.angles;
  if (!A) return { biais: C.biais, conf: C.conf };
  let k = 0;
  while (k < A.length - 2 && lacet > A[k + 1]) k++;
  const t = borne((lacet - A[k]) / (A[k + 1] - A[k]), 0, 1);
  const melange = (T) => T[k].map((x, i) => x * (1 - t) + T[k + 1][i] * t);
  return { biais: melange(C.biaisA), conf: melange(C.confA) };
}

/* Façons dont le repère se trompe d'une personne à l'autre à cet angle (il place par exemple un nez moyen) : décalages de
   chaque point, en millièmes de cm. Mesurées à droite, prises en miroir à gauche. */
export function facons(C, lacet) {
  if (!C.angles || !C.modes) return [];
  const pas = C.angles[1] - C.angles[0];
  const M = C.modes[Math.min(C.modes.length - 1, Math.round(Math.abs(lacet) / pas))];
  if (lacet >= 0) return M;
  return M.map((m) => m.map((_, k) => (k % 2 ? 1 : -1) * m[C.miroir[k >> 1] * 2 + (k % 2)]));
}

/* Résout un système symétrique 3×3. */
function resoudre3(H, G) {
  const [a, b, c, d, e, f] = H;
  const A = d * f - e * e;
  const B = c * e - b * f;
  const D = b * e - c * d;
  const det = a * A + b * B + c * D;
  return [
    (A * G[0] + B * G[1] + D * G[2]) / det,
    (B * G[0] + (a * f - c * c) * G[1] + (b * c - a * e) * G[2]) / det,
    (D * G[0] + (b * c - a * e) * G[1] + (a * d - b * b) * G[2]) / det,
  ];
}

/* P : points du modèle ajusté ; cam : caméra de chaque vue, avec le défaut du repère qu'on y a trouvé ; O : centre de la tête.
   Chaque point est déplacé en relief pour tomber juste dans toutes les vues à la fois. */
export function ecartsVues(P, C, cam, vues, O, decal) {
  const sortie = new Float32Array(NB_POINTS * 3);
  const reperes = vues.map((v, w) => {
    const { biais, conf } = biaisVue(C, v.lacet || 0);
    return { conf, biais: biais.map((x, k) => x + cam[w].defaut[k]) };
  });
  for (let i = 0; i < NB_POINTS; i++) {
    let D = decal ? [decal[i * 3], decal[i * 3 + 1], decal[i * 3 + 2]] : [0, 0, 0];
    const depart = [0, 1, 2].map((k) => P[i * 3 + k] - D[k] - O[k]);
    for (let tour = 0; tour < 4; tour++) {
      const raideur = 1 / SOUPLESSE_CM ** 2;
      const H = [raideur, 0, 0, raideur, 0, raideur];
      const G = D.map((x) => -raideur * x);
      vues.forEach((v, w) => {
        const q = cam[w];
        const R = q.R;
        const X = depart.map((x, k) => x + D[k]);
        const a = R[0] * X[0] + R[1] * X[1] + R[2] * X[2];
        const b = R[3] * X[0] + R[4] * X[1] + R[5] * X[2];
        const z = R[6] * X[0] + R[7] * X[1] + R[8] * X[2];
        const f = q.D / (q.D - z);
        const { biais, conf } = reperes[w];
        const rx = (v.p[i * 3] - q.x) / q.s - f * a - biais[i * 2] / 1000;
        const ry = -(v.p[i * 3 + 1] - q.y) / q.s - f * b - biais[i * 2 + 1] / 1000;
        const p = (conf[i] / PRECISION_CM) ** 2 / (1 + (rx * rx + ry * ry) / ABERRANT_CM ** 2);
        for (const [ligne, h, r] of [
          [0, a, rx],
          [3, b, ry],
        ]) {
          const J = [0, 1, 2].map((k) => f * (R[ligne + k] + (h * R[6 + k]) / (q.D - z)));
          H[0] += p * J[0] * J[0];
          H[1] += p * J[0] * J[1];
          H[2] += p * J[0] * J[2];
          H[3] += p * J[1] * J[1];
          H[4] += p * J[1] * J[2];
          H[5] += p * J[2] * J[2];
          for (let k = 0; k < 3; k++) G[k] += p * J[k] * r;
        }
      });
      const pas = resoudre3(H, G);
      D = D.map((x, k) => borne(x + pas[k], -ECART_MAX_CM, ECART_MAX_CM));
    }
    sortie.set(D, i * 3);
  }
  return sortie;
}

/* Rangement des écarts dans la fiche du visage. */
export function rangerEcarts(E) {
  const octets = new Uint8Array(Int16Array.from(E, (x) => Math.round(x * PAS_COMPACT)).buffer);
  let t = '';
  for (const x of octets) t += String.fromCharCode(x);
  return btoa(t);
}

export function sortirEcarts(t) {
  const octets = Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
  return Float32Array.from(new Int16Array(octets.buffer), (x) => x / PAS_COMPACT);
}

export function vuesDeForme(vues) {
  const pris = [];
  for (const angle of ANGLES_FORME) {
    let r = -1;
    let mieux = ECART_ANGLE;
    vues.forEach((v, k) => {
      const e = Math.abs((v.lacet || 0) - angle);
      if (Math.abs(v.lacet || 0) > LACET_FORME || pris.includes(k) || e > mieux) return;
      mieux = e;
      r = k;
    });
    if (r >= 0) pris.push(r);
  }
  if (pris.length) return pris;
  const l = vues.map((v) => Math.abs(v.lacet || 0));
  return [l.indexOf(Math.min(...l))];
}

/* Place d'un point du repère dans l'image, biais de l'angle et défaut propre à cette vue retirés. s : pixels par cm. */
const memoire = new WeakMap();
export function pointVrai(C, v, i, s, defaut) {
  if (!memoire.has(v)) memoire.set(v, biaisVue(C, v.lacet || 0).biais);
  const b = memoire.get(v);
  const [x, y] = [0, 1].map((k) => ((b[i * 2 + k] + (defaut ? defaut[i * 2 + k] : 0)) / 1000) * s);
  return [v.p[i * 3] - x, v.p[i * 3 + 1] + y];
}
