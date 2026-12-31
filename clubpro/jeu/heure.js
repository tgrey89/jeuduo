/* À quelle heure se joue le match. Aucun écran ici. */
import { CALENDRIER } from './reglages/lumiere.js';

export const VARIEE = 'a';

function auSort(parts, hasard) {
  let reste = hasard();
  for (const [heure, part] of Object.entries(parts)) {
    reste -= part;
    if (reste < 0) return heure;
  }
  return 'nuit';
}

/* choix : réglage du joueur ; match : { tour } en coupe, { journee } en championnat, { train }, ou {} en match libre.
   Coupe et championnat ont une heure fixe : un match rejoué se rejoue à la même heure. */
export function heureDuMatch(choix, { train, tour, journee }, hasard) {
  if (choix !== VARIEE) return choix;
  if (train) return CALENDRIER.entrainement;
  if (tour !== undefined) return CALENDRIER.coupe[tour];
  if (journee !== undefined) return CALENDRIER.championnat[journee % CALENDRIER.championnat.length];
  return auSort(CALENDRIER.libre, hasard);
}

export const heureAccueil = (choix) => (choix === VARIEE ? 'nuit' : choix);
