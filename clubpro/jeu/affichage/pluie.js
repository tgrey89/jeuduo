/* Pluie à l'image : gouttes qui tombent et éclats au sol. Tout le mouvement est calculé par la carte graphique. */
import * as THREE from 'three';
import { PLUIE } from '../reglages/meteo.js';

const { VITESSE_MS, VENT_MS, TRAINEE_M, LARGEUR_M, VOLUME_M, VUE_LOIN_M, BORD_M, IMPACT_S, IMPACT_M } = PLUIE;
const f = (n) => n.toFixed(4);

const COMMUN = `
attribute vec4 graine;uniform vec3 centre;uniform float cote,t;varying vec2 vC;varying float vA;
bool abrite(vec2 p){return abs(p.x)>${f(BORD_M[0])}||abs(p.y)>${f(BORD_M[1])};}
`;
const SORTIE = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

/* Chaque goutte reste à sa place dans le monde quand la caméra bouge : seul le volume dessiné se déplace. */
const GOUTTE_VS = `${COMMUN}
uniform float point; // taille d'un point d'écran à 1 m
void main(){
  vec3 boite=vec3(cote,${f(VOLUME_M.hauteur)},cote);
  float v=${f(VITESSE_MS)}*(.85+.3*graine.w);
  vec3 chute=vec3(${f(VENT_MS[0])},-v,${f(VENT_MS[1])});
  vec3 p=mod(graine.xyz*boite+chute*t-centre,boite)+centre-vec3(cote*.5,0.,cote*.5);
  vec3 sens=normalize(chute),versCam=cameraPosition-p;
  float d=length(versCam),l=max(${f(LARGEUR_M)},d*point);
  vec3 cotes=normalize(cross(sens,versCam));
  vC=position.xy;
  vA=(${f(LARGEUR_M)}/l)*smoothstep(.8,2.5,d);
  p+=cotes*position.x*l-sens*position.y*${f(TRAINEE_M)};
  gl_Position=p.y<0.||abrite(p.xz)?vec4(0.,0.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const GOUTTE_FS = `
uniform vec3 clarte;uniform float opacite;varying vec2 vC;varying float vA;
void main(){
  float a=(1.-4.*vC.x*vC.x)*smoothstep(0.,.25,vC.y)*smoothstep(1.,.5,vC.y);
  gl_FragColor=vec4(clarte,a*opacite*min(1.,vA*1.6));${SORTIE}}`;

/* Un éclat : il change de place à chaque nouvelle goutte ; trois perles d'eau montent et retombent. */
const IMPACT_VS = `${COMMUN}
void main(){
  float n=t/${f(IMPACT_S)}+graine.w,tour=floor(n);
  vA=n-tour;
  vec2 g=fract(graine.xy+vec2(.618,.382)*tour)*cote;
  vec2 p=mod(g-centre.xz,vec2(cote))+centre.xz-cote*.5;
  vec4 q=viewMatrix*vec4(p.x,.004,p.y,1.);
  vC=position.xy;
  q.xy+=vec2(vC.x*1.3,vC.y)*${f(IMPACT_M)}*(.6+.8*graine.z);
  gl_Position=abrite(p)?vec4(0.,0.,2.,1.):projectionMatrix*q;
}`;
const IMPACT_FS = `
uniform vec3 clarte;uniform float opacite;varying vec2 vC;varying float vA;
float perle(vec2 c,float r){return smoothstep(r,r*.4,length(vC-c));}
void main(){
  float h=4.*vA*(1.-vA);
  float a=perle(vec2(-.38*vA,.55*h),.09)+perle(vec2(.34*vA,.75*h),.08)+perle(vec2(.05,.95*h),.07);
  float rond=length(vec2(vC.x,(vC.y-.12)*3.5))/(.12+.36*vA); // la petite onde, vue presque à plat
  a+=.45*smoothstep(.55,.9,rond)*(1.-smoothstep(.9,1.2,rond))*(1.-vA);
  gl_FragColor=vec4(clarte,min(1.,a)*(1.-vA*vA)*opacite*1.7);${SORTIE}}`;

function graines(nombre) {
  const valeurs = new Float32Array(nombre * 4);
  for (let i = 0; i < valeurs.length; i++) valeurs[i] = Math.random();
  const forme = new THREE.InstancedBufferGeometry();
  /* x : largeur, de -0,5 à 0,5 ; y : longueur, de 0 à 1 */
  const coins = [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0];
  forme.setAttribute('position', new THREE.Float32BufferAttribute(coins, 3));
  forme.setIndex([0, 1, 2, 0, 2, 3]);
  forme.setAttribute('graine', new THREE.InstancedBufferAttribute(valeurs, 4));
  return forme;
}

function calque(scene, nombre, uniforms, vertexShader, fragmentShader) {
  const matiere = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(graines(nombre), matiere);
  m.frustumCulled = false;
  m.visible = false;
  m.renderOrder = 5;
  scene.add(m);
  return m;
}

export function creerPluie(scene) {
  const uniforms = {
    t: { value: 0 },
    centre: { value: new THREE.Vector3() },
    cote: { value: VOLUME_M.pres },
    point: { value: 0.001 },
    clarte: { value: new THREE.Color() },
    opacite: { value: 0 },
  };
  const gouttes = calque(scene, PLUIE.GOUTTES, uniforms, GOUTTE_VS, GOUTTE_FS);
  const impacts = calque(scene, PLUIE.IMPACTS, uniforms, IMPACT_VS, IMPACT_FS);
  let tombe = false;
  let part = 1;

  function montre() {
    gouttes.visible = tombe;
    impacts.visible = tombe && part > 0.5; // téléphone à la peine : la pluie suffit
    gouttes.geometry.instanceCount = Math.round(PLUIE.GOUTTES * part);
    impacts.geometry.instanceCount = Math.round(PLUIE.IMPACTS * part);
  }

  return {
    /* heure : 'jour', 'soir' ou 'nuit' */
    regler(oui, heure) {
      tombe = oui;
      uniforms.clarte.value.setRGB(...PLUIE.CLARTE[heure]);
      uniforms.opacite.value = PLUIE.OPACITE[heure];
      montre();
    },
    /* part des gouttes gardées, selon la qualité d'image */
    alleger(garde) {
      part = garde;
      montre();
    },
    /* vise : point regardé ; hauteurImage : en points d'écran */
    image(dt, camera, vise, hauteurImage) {
      if (!tombe) return;
      uniforms.t.value = (uniforms.t.value + dt) % 600;
      const { x, z } = camera.position;
      const loin = Math.hypot(vise.x - x, vise.z - z) > VUE_LOIN_M;
      const cote = loin ? VOLUME_M.loin : VOLUME_M.pres;
      const recul = Math.hypot(vise.x - x, vise.z - z) || 1;
      const avance = loin ? recul * 0.75 : Math.min(recul, cote * 0.4);
      uniforms.cote.value = cote;
      uniforms.centre.value.set(x + ((vise.x - x) / recul) * avance, 0, z + ((vise.z - z) / recul) * avance);
      uniforms.point.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / hauteurImage;
    },
  };
}
