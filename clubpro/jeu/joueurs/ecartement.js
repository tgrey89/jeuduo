/* Écart entre les deux pieds : les captures croisent souvent les jambes en pivot ou à petite vitesse, ce qui se voit
   comme une pose tordue. Ici, chaque pied reste de son côté. */
import { CORPS_ECARTEMENT } from '../reglages/corps.js';
import * as THREE from 'three';
import { damp } from './calculs.js';

const { LENT_MS, VITE_MS, ECART_LENT, ECART_VITE, TOLERANCE, SOUPLESSE, MAXI, PETIT_PAS_S } = CORPS_ECARTEMENT;
const axe = new THREE.Vector3();
const avant = new THREE.Vector3();
const hanche = new THREE.Vector3();
const genou = new THREE.Vector3();
const cheville = new THREE.Vector3();
const cuisse = new THREE.Quaternion();
const tibia = new THREE.Quaternion();
const tour = new THREE.Quaternion();
const inverse = new THREE.Quaternion();

/* Place de la cheville par rapport au bassin, dans la pose en cours. */
function placeCheville(os, f, bassin, echelle) {
  hanche.copy(os[f.up].position).applyQuaternion(bassin);
  cuisse.copy(bassin).multiply(os[f.up].quaternion);
  genou.copy(os[f.lo].position).applyQuaternion(cuisse);
  tibia.copy(cuisse).multiply(os[f.lo].quaternion);
  return cheville.copy(os[f.an].position).applyQuaternion(tibia).add(genou).add(hanche).multiplyScalar(echelle);
}

/* Écarte la jambe entière autour de la hanche ; le pied garde son orientation. */
function tourneJambe(os, f, bassin, angle) {
  const cuisseOs = os[f.up].quaternion;
  const piedOs = os[f.an].quaternion;
  cuisse.copy(bassin).multiply(cuisseOs);
  tibia.copy(cuisse).multiply(os[f.lo].quaternion);
  tour.setFromAxisAngle(avant, angle);
  const pied = tibia.clone().multiply(piedOs);
  cuisse.premultiply(tour);
  tibia.premultiply(tour);
  cuisseOs.copy(inverse.copy(bassin).invert()).multiply(cuisse);
  piedOs.copy(inverse.copy(tibia).invert()).multiply(pied);
}

const ecartVoulu = (vitesse) => {
  const k = Math.min(1, Math.max(0, (vitesse - LENT_MS) / (VITE_MS - LENT_MS)));
  return ECART_LENT + (ECART_VITE - ECART_LENT) * k;
};

/* pieds : [gauche, droit] ; bassin : orientation du bassin dans le monde ; part : 0 pendant un geste ou une chute */
export function ecarte(os, pieds, bassin, { echelle, vitesse, part, dt }) {
  const [g, d] = pieds;
  axe.copy(os[g.up].position).sub(os[d.up].position).applyQuaternion(bassin).setY(0).normalize();
  avant.set(-axe.z, 0, axe.x); // horizontal, perpendiculaire à la ligne des hanches
  const cote = placeCheville(os, g, bassin, echelle).dot(axe);
  const haut = -cheville.y;
  /* un pied posé est retenu au sol : sa vraie place, pas celle de la capture */
  const retenu = (f) => (f.on ? f.ox * axe.x + f.oz * axe.z : 0);
  const ecart = cote + retenu(g) + (g.ec || 0) * +g.on - placeCheville(os, d, bassin, echelle).dot(axe) - retenu(d);
  const ecartVrai = ecart + (d.ec || 0) * +d.on;
  const voulu = ecartVoulu(vitesse) * echelle;
  const manque = Math.min(MAXI, Math.max(0, voulu - ecartVrai)) * part;
  /* le pied en l'air fait tout le chemin ; celui qui est posé ne bouge pas */
  const partGauche = g.on === d.on ? 0.5 : g.on ? 0 : 1;
  g.ec = damp(g.ec || 0, manque * partGauche, SOUPLESSE, dt);
  d.ec = damp(d.ec || 0, manque * (1 - partGauche), SOUPLESSE, dt);
  if (g.ec > 0.002) tourneJambe(os, g, bassin, Math.atan2(g.ec, haut));
  if (d.ec > 0.002) tourneJambe(os, d, bassin, -Math.atan2(d.ec, haut));
  /* deux appuis croisés parce que le corps a tourné au-dessus : le plus éloigné de sa place refait un petit pas */
  if (part < 0.5 || !g.on || !d.on || g.sw > 0 || d.sw > 0 || g.wx === undefined || d.wx === undefined) return;
  const reel = (g.wx - d.wx) * axe.x + (g.wz - d.wz) * axe.z;
  if (reel > voulu - TOLERANCE) return;
  const f = Math.hypot(g.ox, g.oz) > Math.hypot(d.ox, d.oz) ? g : d;
  f.on = false;
  f.sw = PETIT_PAS_S;
}
