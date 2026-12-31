/* Cou : creux de la nuque sous le crâne, cou plus fin que la mâchoire, muscles qui vont de l'oreille à la gorge.
   Le modèle de tête donne un cou presque cylindrique. Unités : cm, dans le repère de la tête. */
import { CORPS_COU } from '../reglages/corps.js';
const { CREUX, TAILLE, SILLON, MUSCLE, GORGE, BAS_NUQUE } = CORPS_COU;
const cloche = (t) => Math.exp(-t * t);
const lisse = (x, a, b) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/* Distance d'un point au muscle, tracé comme un segment. */
function loinDuMuscle(x, y, z) {
  const { haut, bas } = MUSCLE;
  const u = bas.map((v, k) => v - haut[k]);
  const p = [x - haut[0], y - haut[1], z - haut[2]];
  const long2 = u[0] ** 2 + u[1] ** 2 + u[2] ** 2;
  const t = Math.min(1, Math.max(0, (p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) / long2));
  return Math.hypot(p[0] - u[0] * t, p[1] - u[1] * t, p[2] - u[2] * t);
}

/* P : positions de la tête, modifiées sur place ; ref : tête de référence, qui dit où est le cou. */
export function sculpterCou(P, ref, femme) {
  const taille = femme ? TAILLE.femme : TAILLE.homme;
  const force = femme ? MUSCLE.femme : MUSCLE.homme;
  for (let i = 0; i < P.length / 3; i++) {
    const x = ref[i * 3];
    const y = ref[i * 3 + 1];
    const z = ref[i * 3 + 2];
    if (y > 4 || z > 7) continue;
    const a = Math.abs(x);
    const arriere = 1 - lisse(z, -5, 0.5);
    const creux = cloche((y - CREUX.y) / CREUX.haut) * arriere;
    P[i * 3 + 2] += creux * (CREUX.fond + SILLON.fond * cloche(a / SILLON.large));
    /* le bas de la nuque avance : sinon il ressort en bourrelet au-dessus du col, surtout tête levée */
    const bas = cloche((y - BAS_NUQUE.y) / BAS_NUQUE.haut) * lisse(y, BAS_NUQUE.bord[0], BAS_NUQUE.bord[1]);
    P[i * 3 + 2] += BAS_NUQUE.fond * bas * arriere * cloche(a / BAS_NUQUE.large);
    const sousMachoire = 1 - lisse(y + 0.6 * Math.max(0, z), -4.5, -2.5);
    P[i * 3] *= 1 - taille * cloche((y - TAILLE.y) / TAILLE.haut) * Math.max(arriere, sousMachoire);
    /* la gorge recule sous le menton : sans ce creux, le cou descend tout droit depuis le menton comme un goitre */
    const devant = lisse(z, 0, 3) * (1 - lisse(y + 0.6 * Math.max(0, z), GORGE.sous[0], GORGE.sous[1]));
    P[i * 3 + 2] -= GORGE.fond * devant * cloche((y - GORGE.y) / GORGE.haut) * cloche(a / GORGE.large);
    /* le dessous du menton remonte vers la mâchoire : il part vers l'arrière avant de descendre */
    const { z: zm, y: ym, haut, rayon } = GORGE.menton;
    P[i * 3 + 1] += haut * cloche((z - zm) / rayon) * cloche((y - ym) / rayon) * cloche(a / GORGE.large);
    const bosse = force * cloche(loinDuMuscle(a, y, z) / MUSCLE.rayon) * lisse(y, -3, -5);
    if (bosse < 0.01) continue;
    const r = Math.hypot(x, z) || 1;
    P[i * 3] += (bosse * x) / r;
    P[i * 3 + 2] += (bosse * z) / r;
  }
  return P;
}
