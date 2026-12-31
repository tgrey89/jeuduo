/* Lumière de la photo, lue sur le blanc des yeux : une photo sombre ou jaune ne doit pas changer la couleur de peau. */
import { SCAN_EXPOSITION } from '../jeu/reglages/scan.js';
import { borne } from './calculs.js';
import { teinte } from './visage.js';

const { ASSOMBRIR, DOUTE, OEIL, GAIN_MAX, GAIN_MIN, NEUTRE, PEAU_MAX, PONT, RAPPORT, ROUGE_MAX, TEINTE, VOISINE } = SCAN_EXPOSITION;
const OEILS = [
  { iris: 468, bord: 469, tour: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246] },
  { iris: 473, bord: 474, tour: [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398] },
];
const lin = (x) => Math.pow(x / 255, 2.2);
export const clarte = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

/* Vrai si (x, y) est dans le contour, donné en rangs de repères. */
function dedans(v, tour, x, y) {
  let oui = false;
  for (let i = 0, j = tour.length - 1; i < tour.length; j = i++) {
    const xi = v.p[tour[i] * 3],
      yi = v.p[tour[i] * 3 + 1],
      xj = v.p[tour[j] * 3],
      yj = v.p[tour[j] * 3 + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) oui = !oui;
  }
  return oui;
}

/* Points de l'ouverture d'un œil, iris exclu. */
function pointsBlanc(v, { iris, bord, tour }) {
  const xs = tour.map((i) => v.p[i * 3]),
    ys = tour.map((i) => v.p[i * 3 + 1]),
    cx = v.p[iris * 3],
    cy = v.p[iris * 3 + 1],
    rayon = Math.hypot(v.p[bord * 3] - cx, v.p[bord * 3 + 1] - cy) * OEIL.iris,
    pts = [];
  for (let y = Math.ceil(Math.min(...ys)); y <= Math.max(...ys); y++)
    for (let x = Math.ceil(Math.min(...xs)); x <= Math.max(...xs); x++) {
      if (x < 0 || y < 0 || x >= v.img.width || y >= v.img.height) continue;
      if (Math.hypot(x - cx, y - cy) < rayon || !dedans(v, tour, x, y)) continue;
      const o = (y * v.img.width + x) * 4;
      pts.push([v.img.data[o], v.img.data[o + 1], v.img.data[o + 2]]);
    }
  return pts;
}

/* Blanc des yeux : moyenne des points clairs de toute l'ouverture, sans les tout premiers (reflets). Douze points pris
   au hasard tombaient sur les cils ou la paupière, et le blanc lu était plus sombre que la peau. */
function lireBlanc(v) {
  const pts = OEILS.flatMap((oeil) => pointsBlanc(v, oeil));
  if (pts.length < OEIL.points) return null;
  pts.sort((a, b) => clarte(b) - clarte(a));
  const garde = pts.slice(Math.floor(pts.length * OEIL.reflets), Math.ceil(pts.length * OEIL.clairs));
  return { couleur: [0, 1, 2].map((k) => garde.reduce((s, a) => s + a[k], 0) / garde.length), points: pts.length };
}
export const blancOeil = (v) => (lireBlanc(v) || { couleur: null }).couleur;

/* Clarté de la peau qui touche l'œil. */
function peauVoisine(v) {
  const rayon = Math.max(2, Math.round(v.taille * 0.015)),
    lues = VOISINE.map((i) => clarte(teinte(v.img, v.p[i * 3], v.p[i * 3 + 1], rayon))).sort((a, b) => a - b);
  return (lues[1] + lues[2]) / 2;
}

/* Confiance dans le blanc lu, de 0 à 1. Un vrai blanc d'œil est presque gris ; s'il a la couleur de la peau ou s'il est
   bien plus sombre qu'elle, l'œil est plissé, fermé ou caché et l'on a lu la paupière. */
function confiance(blanc, voisine, ton) {
  if (!blanc) return 0;
  const couleur = (c) => (c[0] - c[2]) / Math.max(1, clarte(c)),
    rapport = lin(voisine) / Math.max(1e-3, lin(clarte(blanc)));
  if (rapport > DOUTE.sombre) return 0;
  return 1 - borne((couleur(blanc) / Math.max(0.05, couleur(ton)) - DOUTE.gris[0]) / (DOUTE.gris[1] - DOUTE.gris[0]), 0, 1);
}

/* Ce que vaut une lecture : sa confiance, et la taille des yeux sur l'image (un blanc de 30 points est plus bruité
   qu'un blanc de 3000). */
const qualite = (sure, lu) => (lu ? sure * Math.sqrt(lu.points) : 0);

/* Gain de lumière par couleur (1 : photo bien exposée). ton : teinte de peau lue sur la photo, 0-255.
   repere : teint d'une autre photo de la même personne, mieux lue, ou null. */
export function gainPhoto(v, ton, repere = null) {
  const lu = lireBlanc(v),
    b = lu && lu.couleur,
    voisine = b ? peauVoisine(v) : 0,
    /* une autre photo où les yeux se voient nettement mieux (plus grands, plus fiables) passe devant celle-ci */
    mieux = repere && repere.blanc > qualite(confiance(b, voisine, ton), lu) * DOUTE.mieux,
    sure = mieux ? 0 : confiance(b, voisine, ton),
    /* sans blanc fiable : le teint d'une autre photo, sinon la photo telle quelle */
    secours = repere ? repere.teint.map((x, k) => lin(x) / Math.max(1e-3, lin(ton[k]))) : [1, 1, 1];
  if (!sure) return plafonner(ton, secours.map((x) => borne(x, GAIN_MIN, GAIN_MAX)));
  /* Clarté vraie de la peau : le rapport entre la peau voisine de l'œil et son blanc ne dépend pas de la lumière de
     la photo. La joue est amenée à cette clarté, et la dominante de couleur du blanc est retirée. */
  const Y = lin(clarte(b)),
    vraie = (RAPPORT * lin(voisine)) / Math.max(1e-3, Y),
    lu0 = borne(vraie / Math.max(1e-3, lin(clarte(ton))), GAIN_MIN, GAIN_MAX),
    /* un appareil sous-expose souvent un visage, il le surexpose rarement sans le brûler : on assombrit à moitié */
    g = lu0 < 1 ? Math.pow(lu0, ASSOMBRIR) : lu0,
    gains = b.map((x, k) => g * Math.pow(borne((NEUTRE[k] * Y) / Math.max(1e-3, lin(x)), 0.5, 2), TEINTE));
  return plafonner(ton, gains.map((x, k) => Math.exp(sure * Math.log(x) + (1 - sure) * Math.log(borne(secours[k], GAIN_MIN, GAIN_MAX)))));
}

/* Aucune peau n'est plus claire que PEAU_MAX : un gain qui la dépasse vient d'un œil mal lu, on le ramène. */
function plafonner(ton, gain) {
  const corrige = ton.map((x, k) => 255 * Math.pow(lin(x) * gain[k], 1 / 2.2)),
    trop = Math.max(lin(clarte(corrige)) / lin(PEAU_MAX), lin(Math.max(...corrige)) / lin(ROUGE_MAX));
  return trop > 1 ? gain.map((x) => x / trop) : gain;
}

/* Vrai si une monture barre l'arête du nez. Ne voit que les montures marquées : une monture fine ou claire passe. */
export function lunettes(v) {
  const point = (i) => [v.p[i * 3], v.p[i * 3 + 1]],
    haut = point(9),
    bas = point(195),
    rayon = Math.max(1, Math.round(v.taille * PONT.large)),
    clartes = [];
  for (let pas = 0; pas <= PONT.pas; pas++) {
    const x = Math.round(haut[0] + ((bas[0] - haut[0]) * pas) / PONT.pas),
      y = Math.round(haut[1] + ((bas[1] - haut[1]) * pas) / PONT.pas);
    let somme = 0;
    for (let dx = -rayon; dx <= rayon; dx++) {
      const o = (y * v.img.width + x + dx) * 4;
      somme += clarte([v.img.data[o] || 0, v.img.data[o + 1] || 0, v.img.data[o + 2] || 0]);
    }
    clartes.push(somme / (rayon * 2 + 1));
  }
  for (let pas = PONT.ecart; pas <= PONT.pas - PONT.ecart; pas++) {
    const autour = Math.max(clartes[pas - PONT.ecart], clartes[pas + PONT.ecart], 1);
    if (clartes[pas] / autour < PONT.creux) return true;
  }
  return false;
}

/* Ce qu'une photo apprend en plus de sa netteté. repere : teint de la peau une fois la lumière corrigée, ou null si
   le blanc de l'œil n'est pas fiable ; blanc : ce que vaut cette lecture, pour garder le repère de la photo la mieux lue. */
export function lirePhoto(v, peau) {
  const lu = lireBlanc(v),
    sure = confiance(lu && lu.couleur, lu ? peauVoisine(v) : 0, peau),
    gain = sure > DOUTE.repere ? gainPhoto(v, peau) : null;
  return {
    repere: gain && peau.map((x, k) => 255 * Math.pow(lin(x) * gain[k], 1 / 2.2)),
    blanc: qualite(sure, lu),
    lunettes: lunettes(v),
  };
}
