/* Bas du maillot : ourlet d'aplomb, tissu lissé autour du bassin et toujours par-dessus le short. */
import { lisse } from './calculs.js';

const NA = 48; // secteurs autour du corps
const NH = 12; // tranches de hauteur
const HAUT = 0.2; // m au-dessus du bassin : début de la reprise
const BAS = 0.112; // m sous le bassin : ourlet devant et derrière
const COTES = 0.014; // m : ourlet un peu plus haut sur les côtés
const JEU = 0.007; // m entre le short et le maillot
const RENTRE = 0.03; // m : retrait du haut du short, caché par le maillot
const LISSAGE = 0.85; // part des plis d'origine effacée à l'ourlet

const estMaillot = (U, i) => U[i * 2] < 0.715 && U[i * 2 + 1] > 0.59;
const estShort = (U, i) => U[i * 2] < 0.8 && U[i * 2 + 1] < 0.585 && !(U[i * 2 + 1] < 0.31 && U[i * 2] > 0.69);

/* moyenne glissante le long d'une ligne ; boucle : la ligne se referme (tour du corps) */
function adoucir(L, passes, boucle) {
  let a = L;
  const n = L.length;
  const j = (i) => (boucle ? (i + n) % n : Math.min(n - 1, Math.max(0, i)));
  for (let p = 0; p < passes; p++) a = a.map((v, i) => v * 0.5 + (a[j(i - 1)] + a[j(i + 1)]) * 0.25);
  return a;
}

/* complète les secteurs vides avec leurs voisins */
function boucher(L) {
  const n = L.length;
  return L.map((v, i) => {
    if (v !== null) return v;
    for (let d = 1; d < n; d++) {
      const a = L[(i - d + n) % n];
      const b = L[(i + d) % n];
      if (a !== null || b !== null) return a === null ? b : b === null ? a : (a + b) / 2;
    }
    return 0;
  });
}

/* valeur entre deux secteurs ; s : position en secteurs */
function entre(L, s) {
  const i = Math.floor(s);
  const f = s - i;
  return L[((i % NA) + NA) % NA] * (1 - f) + L[(((i + 1) % NA) + NA) % NA] * f;
}

const cle = (P, i) =>
  `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`;

/* sommets du bord libre du tissu : une arête du bord n'appartient qu'à un seul triangle */
function bordLibre(P, U, idx) {
  const A = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    if (![0, 1, 2].every((k) => estMaillot(U, idx[t + k]))) continue;
    for (let k = 0; k < 3; k++) {
      const a = cle(P, idx[t + k]);
      const b = cle(P, idx[t + ((k + 1) % 3)]);
      const e = a < b ? a + '|' + b : b + '|' + a;
      A.set(e, (A.get(e) || 0) + 1);
    }
  }
  const B = new Set();
  for (const [e, nb] of A) if (nb === 1) e.split('|').forEach((k) => B.add(k));
  return B;
}

/* Normales refaites là où le tissu a bougé ; les sommets confondus (coutures) partagent la leur. */
function normales(P, N, idx, part) {
  const M = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]];
    if (!part[a] && !part[b] && !part[c]) continue;
    const u = [0, 1, 2].map((k) => P[b * 3 + k] - P[a * 3 + k]);
    const v = [0, 1, 2].map((k) => P[c * 3 + k] - P[a * 3 + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const i of [a, b, c]) {
      const k = cle(P, i);
      const s = M.get(k) || M.set(k, [0, 0, 0]).get(k);
      for (let z = 0; z < 3; z++) s[z] += n[z];
    }
  }
  for (let i = 0; i < part.length; i++) {
    if (!part[i]) continue;
    const n = M.get(cle(P, i));
    if (!n) continue;
    const l = Math.hypot(...n) || 1;
    for (let z = 0; z < 3; z++) N[i * 3 + z] += (n[z] / l - N[i * 3 + z]) * part[i];
  }
}

const autour = (P, i, zc) => ((Math.atan2(P[i * 3], P[i * 3 + 2] - zc) / (2 * Math.PI)) * NA + NA) % NA;

/* Milieu du tissu d'avant en arrière. */
function milieu(P, L) {
  let z0 = 9;
  let z1 = -9;
  for (const i of L) {
    z0 = Math.min(z0, P[i * 3 + 2]);
    z1 = Math.max(z1, P[i * 3 + 2]);
  }
  return (z0 + z1) / 2;
}

/* Trame de référence, lue sur un gabarit au tissu sain : tous les maillots ont les mêmes sommets.
   L : sommets concernés ; S : place autour du corps, en secteurs ; H : 0 en haut de la reprise, 1 à l'ourlet. */
export function trame(P, U, idx, bras, hanche) {
  const y1 = hanche + HAUT;
  const L = [];
  for (let i = 0; i < P.length / 3; i++) if (estMaillot(U, i) && bras(i) <= 0.3 && P[i * 3 + 1] <= y1) L.push(i);
  const zc = milieu(P, L);
  const S = L.map((i) => autour(P, i, zc));
  let bord = Array(NA).fill(null);
  L.forEach((i, k) => {
    const s = Math.round(S[k]) % NA;
    const y = P[i * 3 + 1];
    if (bord[s] === null || y < bord[s]) bord[s] = y;
  });
  bord = boucher(bord);
  const libre = bordLibre(P, U, idx);
  const H = L.map((i, k) => {
    const h = (y1 - P[i * 3 + 1]) / (y1 - entre(bord, S[k]));
    return libre.has(cle(P, i)) && h > 0.5 ? 1 : Math.min(0.97, Math.max(0, h));
  });
  return { L, S, H };
}

/* P, N : sommets et normales modifiés sur place ; hanche : hauteur du bassin (m) */
export function ourler(P, N, U, idx, { L, S, H }, hanche) {
  const n = P.length / 3;
  const y1 = hanche + HAUT;
  const zc = milieu(P, L);
  const secteur = (i) => autour(P, i, zc);
  const rayon = (i) => Math.hypot(P[i * 3], P[i * 3 + 2] - zc);

  /* forme moyenne du tissu : rayon par tranche et par secteur */
  const som = Array.from({ length: NH }, () => Array(NA).fill(0));
  const nb = Array.from({ length: NH }, () => Array(NA).fill(0));
  L.forEach((i, k) => {
    const h = Math.min(NH - 1, Math.floor(H[k] * NH));
    const s = Math.round(S[k]) % NA;
    som[h][s] += rayon(i);
    nb[h][s]++;
  });
  let R = som.map((l, h) => adoucir(boucher(l.map((v, s) => (nb[h][s] ? v / nb[h][s] : null))), 10, true));
  const col = Array.from({ length: NA }, (_, s) =>
    adoucir(
      R.map((l) => l[s]),
      3,
      false,
    ),
  );
  R = R.map((l, h) => l.map((_, s) => col[s][h]));

  /* cible : hauteur de l'ourlet, puis rayon au moins égal à celui du short */
  const cible = (s) => hanche - BAS + COTES * Math.sin((s / NA) * 2 * Math.PI) ** 2;
  const sh = Array.from({ length: NH }, () => Array(NA).fill(0));
  for (let i = 0; i < n; i++) {
    if (!estShort(U, i)) continue;
    const y = P[i * 3 + 1];
    const s = secteur(i);
    const h = Math.floor(((y1 - y) / (y1 - cible(s))) * NH);
    if (h < 0 || h > NH) continue;
    for (const d of [-1, 0, 1]) {
      const q = (Math.round(s) + d + NA) % NA;
      const t = Math.min(NH - 1, h);
      sh[t][q] = Math.max(sh[t][q], rayon(i));
    }
  }
  R = R.map((l, h) =>
    adoucir(
      l.map((v, s) => Math.max(v, sh[h][s] ? sh[h][s] + JEU : 0)),
      2,
      true,
    ),
  );

  const part = new Float32Array(n);
  L.forEach((i, k) => {
    const s = S[k];
    const h = H[k];
    const m = lisse(h, 0.05, 0.55);
    const t = Math.min(NH - 1.001, Math.max(0, h * NH - 0.5));
    const a = Math.floor(t);
    const voulu = entre(R[a], s) * (1 - (t - a)) + entre(R[a + 1], s) * (t - a);
    const r = rayon(i) || 1e-4;
    const min = entre(sh[Math.round(t)], s);
    let r2 = r + (voulu - r) * LISSAGE * m;
    if (min) r2 += Math.max(0, min + JEU * 0.6 - r2) * m;
    const s0 = secteur(i);
    const ecart = ((s - s0 + NA * 1.5) % NA) - NA / 2;
    const angle = ((s0 + ecart * m) / NA) * 2 * Math.PI;
    P[i * 3] = Math.sin(angle) * r2;
    P[i * 3 + 2] = zc + Math.cos(angle) * r2;
    const y = y1 - h * (y1 - cible(s));
    P[i * 3 + 1] += (y - P[i * 3 + 1]) * lisse(h, 0, 0.3);
    part[i] = m;
  });
  normales(P, N, idx, part);

  /* haut du short, caché par le maillot : rentré, sinon il ressort quand le joueur se penche */
  for (let i = 0; i < n; i++) {
    if (!estShort(U, i)) continue;
    const m = lisse(P[i * 3 + 1] - cible(secteur(i)), 0.03, 0.09);
    if (!m) continue;
    const r = rayon(i) || 1e-4;
    const f = Math.max(0.5, 1 - (RENTRE * m) / r);
    P[i * 3] *= f;
    P[i * 3 + 2] = zc + (P[i * 3 + 2] - zc) * f;
  }
}
