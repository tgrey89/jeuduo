/* Teint : retire les grandes taches laissées par l'éclairage de la photo, et refait l'ombre de barbe d'un seul tenant.
   Seules les grandes variations changent : grain, rides, sourcils et poils restent ceux de la photo. */
import { SCAN_TEINT } from '../jeu/reglages/scan.js';
import { borne, doux } from './calculs.js';
import { conflits, patron } from './implantation.js';
import { raccorder } from './couture.js';

const { GARDE, GARDE_BARBE, FLOU, PAS, LIMITE, CERNES, CERNES_COULEUR, BARBE, LEVRES, LEVRES_CLARTE, LEVRES_DEDANS } = SCAN_TEINT;
const lin = (x) => Math.pow(x / 255, 2.2);
const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

/* 1 sur la peau nue ; 0 sur les yeux, sourcils, narines et lèvres, qui ont leur propre couleur (cm, tête de référence) */
function peauNue(x, y, z) {
  const a = Math.abs(x);
  if (z < 4) return 1;
  const boite = (x0, x1, y0, y1) =>
    doux(x0 - 0.5, x0, a) * (1 - doux(x1, x1 + 0.5, a)) * doux(y0 - 0.4, y0, y) * (1 - doux(y1, y1 + 0.4, y));
  return (
    (1 - boite(-1, 3, -5, -2.1)) *
    (1 - boite(1.2, 5, 2.4, 4.6)) *
    (1 - boite(0.8, 6.4, 4.5, 6.2)) *
    (1 - boite(-1, 1.9, -0.9, 0.9))
  );
}

/* Moyenne glissante, trois passages, sur m valeurs par case. */
function flouter(a, g, m, r) {
  const b = new Float32Array(a.length);
  const passe = (E, S, pas, saut) => {
    for (let l = 0; l < g; l++)
      for (let k = 0; k < m; k++) {
        const at = (i) => (l * saut + borne(i, 0, g - 1) * pas) * m + k;
        let s = 0;
        for (let i = -r; i <= r; i++) s += E[at(i)];
        for (let i = 0; i < g; i++) {
          S[at(i)] = s / (2 * r + 1);
          s += E[at(i + r + 1)] - E[at(i - r)];
        }
      }
  };
  for (let n = 0; n < 3; n++) {
    passe(a, b, 1, g);
    passe(b, a, g, 1);
  }
  return a;
}

/* Écart moyen à la teinte (logarithme), flouté en sautant les traits du visage. */
function ecarts(d, S, g, ton, P, vu, Z) {
  const A = new Float32Array(g * g * 5);
  for (let o = 0; o < g * g; o++) {
    if (!vu[o]) continue;
    const w = 0.001 + peauNue(P[o * 3], P[o * 3 + 1], P[o * 3 + 2]),
      x = (o % g) * PAS + 1,
      y = ((o / g) | 0) * PAS + 1;
    for (let k = 0; k < 3; k++) {
      let s = 0;
      for (const [i, j] of [
        [0, 0],
        [2, 0],
        [0, 2],
        [2, 2],
      ])
        s += lin(d[((y + j) * S + x + i) * 4 + k]) / 4;
      A[o * 5 + k] = w * Math.log((s + 1e-3) / (ton[k] + 1e-3));
    }
    A[o * 5 + 3] = w;
    A[o * 5 + 4] = (w * Z[o * 4 + 1]) / 255; // barbe attendue, floutée de la même façon : pas de halo clair à son bord
  }
  return flouter(A, g, 5, Math.max(1, Math.round(g * FLOU)));
}

/* Teinte moyenne de l'arrière du crâne, jamais photographié : le visage doit s'y raccorder. */
function repere(A, P, vu, g) {
  const s = [0, 0, 0, 0];
  for (let o = 0; o < g * g; o++) {
    const y = P[o * 3 + 1],
      z = P[o * 3 + 2];
    if (!vu[o] || o % g < 0.75 * g || z > -2 || y < 3) continue;
    for (let k = 0; k < 4; k++) s[k] += A[o * 5 + k];
  }
  return [0, 1, 2].map((k) => (s[3] ? s[k] / s[3] : 0));
}

/* Paupières et cernes : ombre locale, sans le flou large */
const paupiere = (x, y, z) => {
  const a = Math.abs(x);
  return z < 5 ? 0 : doux(0.9, 1.7, a) * (1 - doux(5, 5.8, a)) * doux(1.6, 2.6, y) * (1 - doux(4.3, 5, y));
};

/* Force de la barbe : assombrissement médian du menton et de la mâchoire. */
function forceBarbe(A, Z, g, P) {
  const v = [];
  for (let o = 0; o < g * g; o++) {
    const y = P[o * 3 + 1];
    if (!(Z[o * 4 + 1] >= 200) || y > -3.6 || P[o * 3 + 2] < 5 || A[o * 5 + 3] < 0.05) continue;
    v.push(-(A[o * 5] * 0.3 + A[o * 5 + 1] * 0.59 + A[o * 5 + 2] * 0.11) / A[o * 5 + 3]);
  }
  v.sort((a, b) => a - b);
  return v.length ? borne(v[v.length >> 1] - BARBE.seuil, 0, BARBE.max) : 0;
}

/* Rend la teinte moyenne de la peau. d : pixels S×S, modifiés sur place. ton : teinte de la peau (0-255), poil : couleur des cheveux, zones(g) : pixels de la carte des zones. */
export function unifier(M, d, S, ton255, poil, zones, femme, poils = null) {
  const g = Math.floor(S / PAS),
    { P, vu } = patron(M, g),
    ton = ton255.map(lin),
    Z = zones(g),
    A = ecarts(d, S, g, ton, P, vu, Z),
    force = femme ? 0 : forceBarbe(A, Z, g, P),
    pc = poil.map(lin),
    clair = lum(pc) / Math.max(1e-3, lum(ton)),
    part = borne((1 - Math.exp(-force)) / Math.max(0.35, 1 - clair), 0, 0.6),
    base = repere(A, P, vu, g),
    K = new Float32Array(g * g * 3).fill(1);
  for (let o = 0; o < g * g; o++) {
    const w = A[o * 5 + 3];
    if (!vu[o] || w < 1e-4) continue;
    const [x, y, z] = [P[o * 3], P[o * 3 + 1], P[o * 3 + 2]],
      b = (A[o * 5 + 4] / w) * part,
      visage = doux(0, 4, z) * (1 - doux(8.5, 11, y)),
      p = paupiere(x, y, z);
    const poilu = poils ? poils(x, y, z) : 0;
    const sombre = [0, 0, 0];
    if (p) {
      const i = (((o / g) | 0) * PAS + 2) * S + (o % g) * PAS + 2;
      /* même correction pour les trois couleurs : séparées, elles laissaient une tache bleu-vert contre le nez */
      const manque = [0, 1, 2].map((k) => -Math.log((lin(d[i * 4 + k]) + 0.002) / (ton[k] + 0.002)));
      const moyen = (manque[0] + manque[1] + manque[2]) / 3;
      const leve = p * CERNES * borne(moyen - 0.15, 0, 1.6);
      /* une ombre brun-rouge éclaircie telle quelle devient orange vif : sa couleur revient en partie vers la peau */
      for (let k = 0; k < 3; k++) sombre[k] = leve * (1 + CERNES_COULEUR * borne((manque[k] - moyen) / Math.max(0.15, moyen), -1, 1));
    }
    for (let k = 0; k < 3; k++) {
      const e = A[o * 5 + k] / w,
        but = b ? Math.log((ton[k] * (1 - b) + pc[k] * b + 1e-3) / (ton[k] + 1e-3)) : 0;
      const c = (but + base[k] - e) * (1 - GARDE * (1 - Math.min(1, b * 3))) * visage * (1 - GARDE_BARBE * poilu);
      K[o * 3 + k] = Math.exp((borne(c, -LIMITE, LIMITE) * (1 - p * 0.5) + sombre[k]) / 2.2);
    }
  }
  rosirLevres(d, S, K, g, P, ton);
  flouter(K, g, 3, 1);
  appliquer(d, S, K, g);
  const crane = reboucher(M, d, S, ton, base);
  appliquer(d, S, raccorder(M, d, S, crane, flouter), g);
  return crane;
}

function rosirLevres(d, S, K, g, P, ton) {
  const m = new Float32Array(g * g),
    s = [0, 0, 0, 0];
  for (let o = 0; o < g * g; o++) {
    if (P[o * 3 + 2] < 8.5) continue;
    m[o] = 1 - doux(0.6, 1.1, Math.hypot(P[o * 3] / 2.7, (P[o * 3 + 1] + 3.4) / 1.15));
    if (m[o] < 0.6) continue;
    const i = (((o / g) | 0) * PAS + 2) * S + (o % g) * PAS + 2,
      lue = [0, 1, 2].map((k) => lin(d[i * 4 + k]) * K[o * 3 + k] ** 2.2);
    /* l'intérieur de la bouche, sombre et rouge, faisait croire à des lèvres déjà bien marquées */
    if (lum(lue) < lum(ton) * LEVRES_DEDANS) continue;
    for (let k = 0; k < 3; k++) s[k] += Math.log((lue[k] + 1e-3) / (ton[k] + 1e-3));
    s[3]++;
  }
  if (!s[3]) return;
  const c = LEVRES.map((v, k) => borne(v - (s[k] - s[0]) / s[3], -1.2, 0) / 2.2),
    /* des lèvres plus claires que la peau n'existent pas : on les assombrit toutes couleurs ensemble */
    sombre = borne(LEVRES_CLARTE - s[0] / s[3], -1.2, 0) / 2.2;
  for (let o = 0; o < g * g; o++) {
    if (!m[o]) continue;
    for (let k = 0; k < 3; k++) K[o * 3 + k] *= Math.exp(((k ? c[k] : 0) + sombre) * m[o]);
  }
}

function reboucher(M, d, S, ton, base) {
  const c = ton.map((v, k) => 255 * Math.pow(borne(v * Math.exp(base[k]), 0, 1), 1 / 2.2));
  for (const o of conflits(M, S)) for (let k = 0; k < 3; k++) d[o * 4 + k] = c[k];
  return c;
}

function appliquer(d, S, K, g) {
  for (let y = 0; y < S; y++) {
    const fy = borne((y + 0.5) / PAS - 0.5, 0, g - 1.01),
      i = fy | 0,
      b = fy - i;
    for (let x = 0; x < S; x++) {
      const fx = borne((x + 0.5) / PAS - 0.5, 0, g - 1.01),
        j = fx | 0,
        a = fx - j,
        q = (i * g + j) * 3,
        o = (y * S + x) * 4;
      for (let k = 0; k < 3; k++)
        d[o + k] *=
          (K[q + k] * (1 - a) + K[q + 3 + k] * a) * (1 - b) +
          (K[q + g * 3 + k] * (1 - a) + K[q + g * 3 + 3 + k] * a) * b;
    }
  }
}
