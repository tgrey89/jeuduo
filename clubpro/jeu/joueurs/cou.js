/* Cou : creux de la nuque sous le crâne, cou plus fin que la mâchoire, muscles qui vont de l'oreille à la gorge.
   Le modèle de tête donne un cou presque cylindrique. Unités : cm, dans le repère de la tête. */
const CREUX = { y: -4.6, haut: 4.2, fond: 1.5 }; // hauteur du milieu, étendue, profondeur
const TAILLE = { y: -6.2, haut: 3.6, homme: 0.02, femme: 0.07 }; // part de largeur retirée
const SILLON = { large: 1.1, fond: 0.4 }; // entre les deux muscles de la nuque
const MUSCLE = { haut: [6, -3, -1.6], bas: [1.6, -12.5, 4.6], rayon: 1.15, homme: 0.55, femme: 0.22 };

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
    const sousMachoire = 1 - lisse(y + 0.6 * Math.max(0, z), -4.5, -2.5);
    P[i * 3] *= 1 - taille * cloche((y - TAILLE.y) / TAILLE.haut) * Math.max(arriere, sousMachoire);
    const bosse = force * cloche(loinDuMuscle(a, y, z) / MUSCLE.rayon) * lisse(y, -3, -5);
    if (bosse < 0.01) continue;
    const r = Math.hypot(x, z) || 1;
    P[i * 3] += (bosse * x) / r;
    P[i * 3 + 2] += (bosse * z) / r;
  }
  return P;
}
