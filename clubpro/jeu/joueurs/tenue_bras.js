/* Tenue des bras en déplacement : les captures écartent les coudes et tournent les paumes vers l'arrière, ce qui donne
   une allure de cow-boy. Ici les bras tombent près du corps, l'avant-bras reste dans l'axe. */
import * as THREE from 'three';

const LENT_MS = 2.5; // m/s : jusque-là, bras au plus près
const VITE_MS = 6; // m/s : au-delà, les coudes s'ouvrent comme dans une vraie course
/* part de la direction de l'os tournée vers l'extérieur du corps, au plus : [marche, course] */
const COUDE = [0.17, 0.3];
const MAIN = [0.09, 0.12];
const LONG_BRAS = 0.28; // m, de l'épaule au coude
const LONG_AVANT_BRAS = 0.25; // m, du coude au poignet
const FLANC = 0.07; // m : la main reste au moins aussi loin dehors de l'épaule quand elle passe à côté du corps
const DEVANT = [0.08, 0.18]; // m devant l'épaule : la main quitte le flanc, elle peut revenir devant le buste
const RESTE = 0.2; // part de l'écart d'origine gardée, pour que chacun bouge à sa façon

const repere = new THREE.Quaternion();
const inverse = new THREE.Quaternion();
const tour = new THREE.Quaternion();
const avant = new THREE.Vector3();
const apres = new THREE.Vector3();

/* Tient un os entre deux écarts, mini et maxi, vers l'extérieur du corps ; rend sa direction dans `apres`. parent : orientation de son parent dans le repère du buste ; axe : direction au repos. */
function tient(os, parent, axe, cote, mini, maxi, part) {
  repere.copy(parent).multiply(os.quaternion);
  avant.copy(axe).applyQuaternion(repere).normalize();
  const dehors = avant.x * cote;
  apres.copy(avant);
  const voulu = Math.max(mini, dehors > maxi ? maxi + (dehors - maxi) * RESTE : dehors);
  if (voulu === dehors) return;
  const x = dehors + (voulu - dehors) * part;
  const reste = Math.sqrt((1 - x * x) / Math.max(1e-4, 1 - dehors * dehors));
  apres.set(x * cote, avant.y * reste, avant.z * reste);
  tour.setFromUnitVectors(avant, apres);
  os.quaternion.copy(inverse.copy(parent).invert()).multiply(tour.multiply(repere));
}

const parentBras = new THREE.Quaternion();
const coude = new THREE.Vector3();

/* Écart minimal de l'avant-bras pour que la main n'entre pas dans le maillot. */
function ecartFlanc(os, axe, cote) {
  avant.copy(axe).applyQuaternion(repere.copy(parentBras).multiply(os.quaternion));
  const z = LONG_BRAS * coude.z + LONG_AVANT_BRAS * avant.z;
  const k = Math.min(1, Math.max(0, (DEVANT[1] - z) / (DEVANT[1] - DEVANT[0])));
  const mini = Math.min(0.6, (FLANC - LONG_BRAS * coude.x * cote) / LONG_AVANT_BRAS);
  return -1 + (mini + 1) * k * k * (3 - 2 * k);
}

/* os : squelette ; repos : directions des bras au repos ; part : 0 pendant un geste */
export function tientBras(os, repos, vitesse, part) {
  const k = Math.min(1, Math.max(0, (vitesse - LENT_MS) / (VITE_MS - LENT_MS)));
  const selon = ([lent, vite]) => lent + (vite - lent) * k;
  for (const [S, cote, bras, avantBras] of [
    ['Left', 1, repos.la, repos.lf],
    ['Right', -1, repos.ra, repos.rf],
  ]) {
    parentBras.copy(os[S + 'Shoulder'].quaternion);
    tient(os[S + 'Arm'], parentBras, bras, cote, -1, selon(COUDE), part);
    coude.copy(apres);
    parentBras.multiply(os[S + 'Arm'].quaternion);
    const mini = ecartFlanc(os[S + 'ForeArm'], avantBras, cote);
    tient(os[S + 'ForeArm'], parentBras, avantBras, cote, mini, selon(MAIN), part);
  }
}
