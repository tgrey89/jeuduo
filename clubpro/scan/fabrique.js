/* Des vues gardées à la fiche du visage. Ne connaît ni l'écran ni la page : voir page.js. */
import { SCAN_LISIERE_LUE, SCAN_PAGES } from '../jeu/reglages/scan.js';
import { teinteCheveux } from './masques.js';
import { charge } from './repere.js';
import { chargerTete, construire } from './tete.js';
import { cheveux, peau, teinte } from './visage.js';

const ici = new URL('.', import.meta.url).href;
const { FRONT, FRANGE, QUALITE_PEAU, QUALITE_ZONE } = SCAN_PAGES;
const ecart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/* Front haut : on cherche les cheveux plus loin au-dessus ; deux points voisins doivent donner la même teinte. */
function auDessusDuFront(v, teintePeau) {
  const rayon = Math.max(2, Math.round(v.taille * FRONT.RAYON));
  for (const loin of FRONT.PAS) {
    const lus = FRONT.POINTS.map((i) => {
      const x = v.p[i * 3] + (v.p[i * 3] - v.p[152 * 3]) * loin;
      const y = v.p[i * 3 + 1] + (v.p[i * 3 + 1] - v.p[152 * 3 + 1]) * loin;
      return y > 3 ? teinte(v.img, x, y, rayon) : null;
    }).filter(Boolean);
    if (lus.length < 2) return null;
    if (lus.every((c) => ecart(c, teintePeau) > FRONT.PAS_PEAU) && ecart(lus[0], lus[1]) < FRONT.MEME) return lus[0];
  }
  return null;
}

/* Des cheveux sur le front ? La teinte y est alors plus proche des cheveux que de la joue. */
function frange(v, teintePeau, teinteLue) {
  const rayon = Math.max(2, Math.round(v.taille * FRANGE.RAYON));
  const couverts = FRANGE.POINTS.filter((i) => {
    const c = teinte(v.img, v.p[i * 3], v.p[i * 3 + 1], rayon);
    return ecart(c, teinteLue) < ecart(c, teintePeau);
  });
  return couverts.length >= FRANGE.MINIMUM;
}

/* Côtés nettement plus clairs que le dessus : coupe courte en dégradé. */
function coupeDeDepart(v, sexe, teintePeau, teinteLue, fondu) {
  if (sexe === 'f') return 'q';
  if (!teinteLue) return '';
  if (frange(v, teintePeau, teinteLue)) return 'a';
  return fondu > SCAN_LISIERE_LUE.FONDU ? 'B' : 'c';
}

/* vues : la plus de face d'abord. cote : pixels de la peau dépliée. Rend une fiche faite de textes et de nombres. */
export async function fabriquer(vues, sexe, cote) {
  await chargerTete(charge, ici);
  const face = vues[0];
  const teintePeau = peau(face);
  const brute = teinteCheveux(face) || cheveux(face, teintePeau) || auDessusDuFront(face, teintePeau);
  const { img, dens, ...reste } = construire(vues, brute, cote, sexe);
  /* même correction de lumière que la peau */
  const lu = brute && brute.map((x, k) => Math.min(255, x * Math.pow(reste.gain[k], 1 / 2.2)));
  const coupe = coupeDeDepart(face, sexe, teintePeau, lu, reste.forme.f);
  const coul = img.toDataURL('image/jpeg', QUALITE_PEAU);
  const zone = dens.toDataURL('image/jpeg', QUALITE_ZONE);
  return { ...reste, coul, zone, lu, coupe };
}
