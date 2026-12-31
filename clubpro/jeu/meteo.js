/* Quel temps fait-il pendant le match. Aucun écran ici. */
import { VARIEE, duCalendrier } from './heure.js';
import { CALENDRIER_METEO } from './reglages/meteo.js';

export const SEC = 'sec';

/* choix et match : comme heureDuMatch */
export const meteoDuMatch = (choix, match, hasard) =>
  choix === VARIEE ? duCalendrier(CALENDRIER_METEO, match, hasard) : choix;

export const meteoAccueil = (choix) => (choix === VARIEE ? SEC : choix);
