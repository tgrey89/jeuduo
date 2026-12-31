/* Ombre des tribunes sur la pelouse et les joueurs, de jour. Calculée d'après la hauteur du stade et la place du soleil :
   la carte des ombres ne couvre que les abords du ballon, le bord de l'ombre y aurait sauté d'une image à l'autre. */
import { OMBRE_TRIBUNE } from './reglages/stade.js';
import { HAUT_MUR, MARCHE, PIED, PROFONDEUR } from './toits.js';
import * as THREE from 'three';

const { BORD_COTE, BORD_BOUT, DEMI_COTE, DEMI_BOUT, DEMI_ANNEAU, HAUT_TOIT, FLOU } = OMBRE_TRIBUNE;
const AUCUNE = -1; // m, hauteur d'une tribune qui ne fait pas d'ombre
const uniforms = {
  soleil: { value: new THREE.Vector3(1, 1, 1) },
  murs: { value: new THREE.Vector4(AUCUNE, 1, AUCUNE, 1) }, // hauteur et demi-longueur : côté, puis bout
  penombre: { value: 0 },
};

/* p : point du monde. Rend 1 au soleil, moins dans l'ombre. On suit le rayon jusqu'au bord du toit, côté puis bout. */
export const SOLEIL_GLSL = `
uniform vec3 soleil;uniform vec4 murs;uniform float penombre;
float auSoleil(vec3 p){
  if(penombre<=0.)return 1.; // la nuit : rien à calculer
  vec2 t=(sign(soleil.xz)*vec2(${BORD_COTE.toFixed(1)},${BORD_BOUT.toFixed(1)})-p.xz)/soleil.xz;
  vec2 dessus=p.y+t*soleil.y-murs.xz,ecart=abs(p.zx+t*soleil.zx)-murs.yw;
  vec2 o=(1.-smoothstep(-${FLOU.toFixed(2)},${FLOU.toFixed(2)},dessus))*(1.-smoothstep(-${FLOU.toFixed(2)},${FLOU.toFixed(2)},ecart));
  return 1.-penombre*max(o.x,o.y);
}
`;

/* sh : programme d'une matière éclairée de three.js, reçu par onBeforeCompile. À appeler en dernier. */
export function recoitOmbre(sh) {
  suitSoleil(sh.uniforms);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + SOLEIL_GLSL).replace(
    '#include <lights_fragment_end>',
    `#include <lights_fragment_end>
{float so=auSoleil(cameraPosition-vViewPosition*mat3(viewMatrix));reflectedLight.directDiffuse*=so;reflectedLight.directSpecular*=so;}`,
  );
}

export const suitSoleil = (liste) => Object.assign(liste, uniforms);

/* Hauteur utile au bord de la pelouse. Sans toit, c'est le mur du fond, en retrait, qui fait l'ombre. */
function hauteur({ rangs, toit }, pente) {
  const h = PIED + rangs * MARCHE;
  if (toit !== 'aucun') return h + HAUT_TOIT[toit];
  return h + HAUT_MUR - (rangs * PROFONDEUR + 1.7) * pente;
}

/* plan : voir stades.js ; heure : fiche de reglages/lumiere.js */
export function poserOmbre(plan, { projecteur, ombreTribune }) {
  const [x, y, z] = projecteur.place;
  uniforms.soleil.value.set(x, y, z).normalize();
  uniforms.penombre.value = ombreTribune;
  if (!ombreTribune) return uniforms.murs.value.set(AUCUNE, 1, AUCUNE, 1);
  const demi = plan.anneau ? [DEMI_ANNEAU, DEMI_ANNEAU] : [DEMI_COTE, DEMI_BOUT];
  const cote = hauteur(plan.cotes, y / Math.abs(x));
  const bout = hauteur(plan.bouts, y / Math.abs(z));
  return uniforms.murs.value.set(cote, demi[0], bout, demi[1]);
}
