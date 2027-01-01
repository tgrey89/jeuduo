/* Drapé de la tenue : le tissu simulé dans Blender (outils/relief/drape.py) donne sa forme au maillot et au short du jeu. */
import { CORPS_DRAPE } from '../reglages/corps.js';
import { D } from './donnees.js';

const { FORCE } = CORPS_DRAPE;
const QUART_MM = 0.00025; // m : unité de `drape.json`

/* g : tenue d'un corps, modifiée sur place. Chaque sommet suit sa normale : vers le corps là où le tissu colle, vers le
   dehors là où il fait un pli. Les normales restent celles du corps : l'ombre des plis vient déjà de `tex/kit_n.jpg`. */
export function draper(g) {
  const ecarts = D.drape && D.drape.mm4;
  const P = g.attributes.position.array;
  const N = g.attributes.normal.array;
  if (!ecarts || ecarts.length * 3 !== P.length) return; // tenue d'un autre maillage : on la laisse telle quelle
  for (let i = 0; i < ecarts.length; i++) {
    const pas = ecarts[i] * QUART_MM * FORCE;
    if (!pas) continue;
    P[i * 3] += N[i * 3] * pas;
    P[i * 3 + 1] += N[i * 3 + 1] * pas;
    P[i * 3 + 2] += N[i * 3 + 2] * pas;
  }
  g.attributes.position.needsUpdate = true;
}
