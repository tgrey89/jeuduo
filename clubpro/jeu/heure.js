/* À quelle heure se joue le match. Aucun écran ici. */
import { CALENDRIER } from './reglages/lumiere.js';

export const VARIEE = 'a';

function auSort(parts, hasard) {
  let reste = hasard();
  for (const [nom, part] of Object.entries(parts)) {
    reste -= part;
    if (reste < 0) return nom;
  }
  return Object.keys(parts).pop();
}

/* match : { tour } en coupe, { journee } en championnat, { train }, ou {} en match libre.
   Coupe et championnat sont fixes : un match rejoué se rejoue dans les mêmes conditions. */
export function duCalendrier(calendrier, { train, tour, journee }, hasard) {
  if (train) return calendrier.entrainement;
  if (tour !== undefined) return calendrier.coupe[tour];
  if (journee !== undefined) return calendrier.championnat[journee % calendrier.championnat.length];
  return auSort(calendrier.libre, hasard);
}

/* choix : réglage du joueur */
export const heureDuMatch = (choix, match, hasard) =>
  choix === VARIEE ? duCalendrier(CALENDRIER, match, hasard) : choix;

export const heureAccueil = (choix) => (choix === VARIEE ? 'nuit' : choix);
