/* Cadrage en écran vertical : quand le ballon part sur un côté, la caméra se décale et recule un peu pour montrer
   le ballon et la ligne de touche, sans jamais perdre le joueur. */
import * as THREE from 'three';

const PRES_LIGNE_M = 11; // distance ballon - ligne où celle-ci commence à compter
const TOUT_PRES_M = 5; // distance où elle compte en entier
const MARGE_LIGNE_M = 0.4; // on montre un peu d'herbe derrière la ligne
const PROFONDEUR_M = [2, 6]; // un point trop près de la caméra, ou derrière, ne la déplace pas
const SOUPLESSE = 3.5; // 1/s : le décalage suit le ballon sans à-coup
const PLONGE_MAX = -1.1; // rad : jamais tout à fait à la verticale
const BORD = 0.86; // place la plus excentrée du ballon ou de la ligne, 1 : bord de l'écran

/* joueur : place la plus excentrée du joueur ; recul : mètres au plus */
export const CADRE = {
  pro: { joueur: 0.52, recul: 3 },
  large: { joueur: 0.66, recul: 5 },
  tele: { joueur: 0.72, recul: 5 },
};

const RIEN = { pas: 0, r: 0 };
const etat = { pas: 0, r: 0 };
const vue = new THREE.Vector3();
const droite = new THREE.Vector3();
const ecart = new THREE.Vector3();
const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const place = (camera, x, z) => {
  ecart.set(x, 0, z).sub(camera);
  return { cote: ecart.dot(droite), loin: ecart.dot(vue) };
};

/* Décalage et recul voulus pour un cadrage donné ; nuls si tout est déjà visible. */
function voulus(camera, demi, joueur, ballon, demiTerrain, { joueur: limite, recul }) {
  const h = place(camera, joueur.x, joueur.z);
  const b = place(camera, ballon.x, ballon.z);
  if (b.loin < PROFONDEUR_M[0] || h.loin < 1) return RIEN;
  const poids = borne((b.loin - PROFONDEUR_M[0]) / (PROFONDEUR_M[1] - PROFONDEUR_M[0]), 0, 1);
  const cote = Math.sign(ballon.x) || 1;
  const reste = demiTerrain - Math.abs(ballon.x);
  const proche = borne((PRES_LIGNE_M - reste) / (PRES_LIGNE_M - TOUT_PRES_M), 0, 1);
  const l = place(camera, cote * (demiTerrain + MARGE_LIGNE_M), ballon.z);
  /* décalage signé qui ferait entrer un point, pour un recul donné : nul s'il est déjà visible */
  const manque = (p, r) => Math.sign(p.cote) * Math.max(0, Math.abs(p.cote) - BORD * demi * (p.loin + r));
  /* du même côté, le plus grand décalage suffit ; de part et d'autre, ils se compensent */
  const voulu = (r) => {
    const u = manque(b, r);
    const v = manque(l, r) * proche;
    return u * v > 0 ? Math.sign(u) * Math.max(Math.abs(u), Math.abs(v)) : u + v;
  };
  const total = voulu(0);
  if (total === 0) return RIEN;
  const sens = Math.sign(total);
  const permis = (r) => Math.max(0, h.cote * sens + limite * demi * (h.loin + r));
  /* chaque mètre de recul élargit l'image des deux côtés */
  const r = borne((Math.abs(total) - permis(0)) / ((BORD + limite) * demi), 0, recul) * poids;
  const pas = Math.min(Math.max(0, voulu(r) * sens), permis(r)) * sens * poids;
  return { pas, r };
}

/* Aucun point (pieds, ballon) ne passe sous les boutons : la caméra plonge juste assez pour les remonter.
   points : [{ x, y, z }] ; demi : demi-hauteur de l'image à 1 m ; bas : place la plus basse permise (-1 à 1) */
export function degageBas(camera, vise, demi, points, bas) {
  vue.copy(vise).sub(camera);
  const long = Math.hypot(vue.x, vue.z) || 1;
  const pente = Math.atan2(vue.y, long);
  const limite = Math.atan(-bas * demi);
  let plonge = 0;
  for (const p of points) {
    const loin = ((p.x - camera.x) * vue.x + (p.z - camera.z) * vue.z) / long;
    if (loin < 0.8) continue;
    plonge = Math.max(plonge, pente - Math.atan2(p.y - camera.y, loin) - limite);
  }
  if (plonge > 0) vise.y = camera.y + Math.tan(Math.max(PLONGE_MAX, pente - plonge)) * long;
}

/* camera, vise : modifiés sur place ; demi : demi-largeur de l'image à 1 m ; net : changement de plan, sans transition */
export function cadreCote(camera, vise, demi, joueur, ballon, demiTerrain, cadre, dt, net) {
  vue.copy(vise).sub(camera).normalize();
  droite.set(-vue.z, 0, vue.x).normalize();
  const v = voulus(camera, demi, joueur, ballon, demiTerrain, cadre);
  const k = net ? 1 : 1 - Math.exp(-SOUPLESSE * dt);
  etat.pas += (v.pas - etat.pas) * k;
  etat.r += (v.r - etat.r) * k;
  camera.addScaledVector(droite, etat.pas).addScaledVector(vue, -etat.r);
  vise.addScaledVector(droite, etat.pas);
}
