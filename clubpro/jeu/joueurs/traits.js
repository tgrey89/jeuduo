/* Traits du visage réglés à la main après un scan : nez, pommettes, oreilles, de -1 à 1. Le repère du visage place presque
   toujours un nez moyen ; ces réglages finissent la ressemblance. Unités : cm, tête de référence. */
import { CORPS_TRAITS } from '../reglages/corps.js';
import { poserOreilles } from '../../scan/oreilles.js';

const { NEZ, POMMETTES, OREILLES, MACHOIRE, MENTON } = CORPS_TRAITS;
const cloche = (t) => Math.exp(-t * t);

/* Rayons différents en largeur, hauteur et profondeur : le nez est long et étroit. */
const autour = (x, y, z, { centre, rayons }) =>
  cloche(Math.hypot((x - centre[0]) / rayons[0], (y - centre[1]) / rayons[1], (z - centre[2]) / rayons[2]));

/* P : positions de la tête, modifiées sur place ; M : modèle de tête ; f : fiche du visage. */
export function poserTraits(P, M, f) {
  const borne = (x) => Math.max(-1, Math.min(1, +x || 0));
  const [nez, pommettes, oreilles, machoire, menton] = [f.nez, f.pommettes, f.oreilles, f.machoire, f.menton].map(borne);
  if (nez || pommettes || machoire || menton)
    for (let i = 0; i < M.n; i++) {
      const [x, y, z] = [M.pos[i * 3], M.pos[i * 3 + 1], M.pos[i * 3 + 2]];
      const n = nez * autour(x, y, z, NEZ);
      const p = pommettes * autour(Math.abs(x), y, z, POMMETTES);
      const m = machoire * autour(Math.abs(x), y, z, MACHOIRE);
      P[i * 3] += (p * POMMETTES.dehors + m * MACHOIRE.dehors) * Math.sign(x);
      P[i * 3 + 1] += n * NEZ.haut - menton * autour(x, y, z, MENTON) * MENTON.bas;
      P[i * 3 + 2] += n * NEZ.avant + p * POMMETTES.avant;
    }
  return oreilles ? poserOreilles(M, P, { ecart: oreilles * OREILLES.ecart }) : P;
}
