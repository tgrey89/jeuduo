/* État de la pelouse pendant le match : sèche, mouillée ou sous la pluie. */
import { SOLS } from '../reglages/meteo.js';

/* Commun à tous les calculs du pas en cours, comme le ballon de deplacement.js : reposé au début de chaque pas. */
export let sol = SOLS.sec;

export function poseSol(meteo) {
  sol = SOLS[meteo];
}
