/* Tombé du maillot : sous la poitrine ou le ventre, le tissu descend presque droit au lieu de coller à la taille. */
import { CORPS_TOMBE } from '../reglages/corps.js';
import { BI, D } from './donnees.js';
import { lisse } from './calculs.js';
import { estMaillot, milieu, normales } from './maillot.js';

const { SECTEURS, BANDES, RENTREE, RENTREE_LOURD, HAUT_TORSE, RAMPE, LISSAGES, RETENUE } = CORPS_TOMBE;
const TOUR = 2 * Math.PI;

function partBras(g) {
  const os = new Set(['LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm'].map(BI));
  const I = g.attributes.skinIndex.array;
  const W = g.attributes.skinWeight.array;
  return (i) => [0, 1, 2, 3].reduce((s, k) => s + (os.has(I[i * 4 + k]) ? W[i * 4 + k] / 255 : 0), 0);
}

/* Rayon le plus grand par bande et par secteur, puis trous comblés de haut en bas. */
function profil(points, bande, secteur, rayon) {
  const R = Array.from({ length: BANDES }, () => new Float32Array(SECTEURS));
  for (const i of points) {
    const b = Math.min(BANDES - 1, Math.floor(bande(i)));
    const s = Math.floor(secteur(i)) % SECTEURS;
    R[b][s] = Math.max(R[b][s], rayon(i));
  }
  for (let b = 0; b < BANDES; b++)
    for (let s = 0; s < SECTEURS; s++) {
      if (R[b][s]) continue;
      const g = R[b][(s + SECTEURS - 1) % SECTEURS];
      const d = R[b][(s + 1) % SECTEURS];
      R[b][s] = g && d ? (g + d) / 2 : g || d || (b ? R[b - 1][s] : 0);
    }
  return R;
}

/* Ce que le tissu doit gagner pour tomber : `rentree` : m rentrés au plus par mètre descendu. */
function ecarts(R, pas, rentree) {
  let E = R.map((l) => new Float32Array(l.length));
  for (let s = 0; s < SECTEURS; s++) {
    let tenu = R[0][s];
    for (let b = 1; b < BANDES; b++) {
      tenu = Math.max(R[b][s], tenu - rentree * pas);
      E[b][s] = tenu - R[b][s];
    }
  }
  for (let p = 0; p < LISSAGES; p++)
    E = E.map((l, b) =>
      l.map((v, s) => {
        const cotes = l[(s + 1) % SECTEURS] + l[(s + SECTEURS - 1) % SECTEURS];
        const hauts = E[Math.max(0, b - 1)][s] + E[Math.min(BANDES - 1, b + 1)][s];
        return v * 0.5 + (cotes + hauts) * 0.125;
      }),
    );
  return E;
}

/* Le bas du maillot reste tenu par le bassin : sinon il remonte avec la cuisse et l'ourlet se coupe en biais.
   g : tenue dont les poids n'appartiennent qu'à elle. */
export function retenir(g) {
  const U = g.attributes.uv.array;
  const I = g.attributes.skinIndex.array;
  const W = g.attributes.skinWeight.array;
  const cuisses = new Set(['LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'].map(BI));
  const bassin = BI('Hips');
  for (let i = 0; i < U.length / 2; i++) {
    if (!estMaillot(U, i)) continue;
    const rangs = [0, 1, 2, 3].map((z) => i * 4 + z);
    const pris = rangs.filter((r) => cuisses.has(I[r]) && W[r]);
    if (!pris.length) continue;
    let rendu = 0;
    for (const r of pris) {
      const garde = Math.round(W[r] * (1 - RETENUE));
      rendu += W[r] - garde;
      W[r] = garde;
    }
    const place = rangs.find((r) => I[r] === bassin) ?? rangs.reduce((m, r) => (W[r] < W[m] ? r : m));
    if (I[place] !== bassin) {
      rendu += W[place];
      W[place] = 0;
      I[place] = bassin;
    }
    W[place] += rendu;
  }
}

/* k : corps ; g : sa tenue finie, modifiée sur place. */
export function tomber(k, g) {
  const P = g.attributes.position.array;
  const U = g.attributes.uv.array;
  const J = D.h.chars[k].joints;
  const hanche = J[0][1];
  const haut = hanche + (J[BI('Neck')][1] - hanche) * HAUT_TORSE;
  const bras = partBras(g);
  const points = [];
  let bas = haut;
  for (let i = 0; i < P.length / 3; i++)
    if (estMaillot(U, i) && P[i * 3 + 1] < haut && bras(i) < 0.5) {
      points.push(i);
      bas = Math.min(bas, P[i * 3 + 1]);
    }
  const zc = milieu(P, points);
  const pas = (haut - bas) / BANDES;
  const bande = (i) => (haut - P[i * 3 + 1]) / pas;
  const secteur = (i) => ((Math.atan2(P[i * 3], P[i * 3 + 2] - zc) / TOUR + 1) % 1) * SECTEURS;
  const rayon = (i) => Math.hypot(P[i * 3], P[i * 3 + 2] - zc);
  const rentree = RENTREE + RENTREE_LOURD * Math.max(0, D.h.chars[k].poids || 0);
  const E = ecarts(profil(points, bande, secteur, rayon), pas, rentree);
  const part = new Float32Array(P.length / 3);
  for (const i of points) {
    const y = Math.min(BANDES - 1.001, Math.max(0, bande(i) - 0.5));
    const x = secteur(i) - 0.5 + SECTEURS;
    const [b, s] = [Math.floor(y), Math.floor(x)];
    const v = (l) => E[l][s % SECTEURS] * (1 - (x - s)) + E[l][(s + 1) % SECTEURS] * (x - s);
    const gain = v(b) * (1 - (y - b)) + v(b + 1) * (y - b);
    const f = 1 + (gain * lisse(bande(i) * pas, 0, RAMPE) * (1 - bras(i) * 2)) / (rayon(i) || 1);
    P[i * 3] *= f;
    P[i * 3 + 2] = zc + (P[i * 3 + 2] - zc) * f;
    part[i] = 1;
  }
  normales(P, g.attributes.normal.array, g.index.array, part);
}
