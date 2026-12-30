/* Public : une image par spectateur, orientée comme sa tribune, et les éclairs d'appareils photo.
   Les matières servent à tous les stades ; seules les places changent. */
import * as THREE from 'three';
import { tirage } from './atelier.js';
import { VIRAGE, VISITEUR } from './tribunes.js';

const COLONNES = 8; // attitudes et tenues dans la planche (joueurs/gradins.js)
/* Colonnes tirées au sort selon le camp : 0, 1, 3 et 6 portent la couleur du club, 0, 2 et 3 une écharpe. */
const TENUES = {
  local: [0, 1, 2, 3, 6, 5, 0, 4],
  virage: [0, 1, 3, 0, 1, 6, 3, 0],
  visiteur: [4, 4, 7, 6],
};
const MANTEAUX_VIRAGE = 0.35; // le virage porte bien plus souvent le maillot
const MANTEAUX_VISITEURS = 0.12;
const ECLAIRS = 360; // appareils photo, au plus

const SOMMETS = `attribute vec4 off,cell;attribute float camp;uniform float t,ex;varying vec2 vu,vk;varying vec3 vl;varying float vz,vc;
void main(){
  vc=camp;vk=fract(vec2(cell.z*41.7,cell.z*173.3+cell.y));
  float r=cell.z,e=min(1.,ex*(camp>.5&&camp<1.5?1.35:1.)),b=t*(5.+r*3.)+cell.y;
  float up=step(1.05-e*.95,fract(r*7.31+floor(t*.45+r*9.)*.37)),fl=step(.5,fract(r*13.7));
  vu=vec2((cell.x+mix(uv.x,1.-uv.x,fl))/${COLONNES}.,(uv.y+up)*.5);
  float h=clamp((cell.w-1.)/9.5,0.,1.);
  vl=mix(vec3(1.),vec3(.72,.8,1.),h)*(1.05-.5*h)*(.72+.5*r)*mix(vec3(1.),vec3(1.12,.95,.82),fract(r*5.3));
  float j=max(0.,sin(b))*e*(.12+.3*up)+sin(t*1.1+cell.y)*.012;
  vec3 p=position*(.9+.2*fract(r*3.7));p.y+=j;p.x+=sin(t*.8+cell.y)*.02;
  float a=off.w;vec3 w=vec3(p.x*cos(a),p.y,-p.x*sin(a))+off.xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);vz=gl_Position.w;
}`;

/* Seul le tissu change de couleur : manteaux et sweats d'un soir de match, ou maillot des visiteurs. */
const POINTS = `uniform sampler2D map,tissu;uniform vec3 visite,visite2;uniform float manteaux;varying vec2 vu,vk;varying vec3 vl;varying float vz,vc;
void main(){
  vec4 c=texture2D(map,vu);if(c.a<.45)discard;
  vec3 o=c.rgb/c.a;float y=fract(vu.y*2.),lu=dot(o,vec3(.3,.59,.11)),k=texture2D(tissu,vu).r/c.a;
  float part=vc>1.5?${MANTEAUX_VISITEURS}:vc>.5?manteaux*${MANTEAUX_VIRAGE}:manteaux;
  if(vk.x<part){
    vec3 m=vk.y<.24?vec3(.055,.065,.095):vk.y<.44?vec3(.045,.045,.05):vk.y<.58?vec3(.20,.19,.175):vk.y<.70?vec3(.24,.20,.135):vk.y<.82?vec3(.07,.085,.055):vk.y<.92?vec3(.075,.115,.20):vec3(.42,.42,.43);
    o=mix(o,m*(.45+1.5*clamp(lu*1.3,0.,1.)),k);
  }else if(vc>1.5)o=mix(o,(vk.y<.8?visite:visite2)*(.4+.9*clamp(lu*1.3,0.,1.)),k);
  vec3 q=o*vl*.74*(.42+.58*smoothstep(.02,.75,y));
  q=mix(vec3(dot(q,vec3(.3,.59,.11))),q,.80);
  q=mix(q,vec3(.030,.042,.075),smoothstep(40.,150.,vz)*.42);
  gl_FragColor=vec4(q,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;

const ECLAIR_SOMMETS = `attribute float sd;uniform float t,ex;varying float a;
void main(){
  float c=floor(t*11.+sd*57.),h=fract(sin(c*12.9898+sd*78.233)*43758.5453);
  a=step(1.-(.0005+.09*ex*ex),h);vec4 mv=viewMatrix*vec4(position,1.);
  gl_PointSize=a*clamp(820./-mv.z,5.,34.);gl_Position=projectionMatrix*mv;
}`;
const ECLAIR_POINTS = `varying float a;
void main(){
  vec2 c=gl_PointCoord-.5;float r=length(c)*2.;if(a<.5||r>1.)discard;
  float k=pow(1.-r,1.6);gl_FragColor=vec4(vec3(1.,.97,.92)*(1.1*k+5.*smoothstep(.42,.18,r)),1.);
}`;

function silhouette() {
  const plan = new THREE.PlaneGeometry(0.86, 1.44);
  const u = plan.attributes.uv;
  for (let i = 0; i < 4; i++) u.setX(i, 0.5 + (u.getX(i) - 0.5) * 0.717);
  return plan;
}

function foule(places, hasard) {
  const plan = silhouette();
  const g = new THREE.InstancedBufferGeometry();
  g.index = plan.index;
  g.setAttribute('position', plan.attributes.position);
  g.setAttribute('uv', plan.attributes.uv);
  const n = places.length;
  const off = new Float32Array(n * 4);
  const cell = new Float32Array(n * 4);
  const camp = new Float32Array(n);
  places.sort((a, b) => a.y - b.y);
  places.forEach((p, i) => {
    const tenues = p.camp === VIRAGE ? TENUES.virage : p.camp === VISITEUR ? TENUES.visiteur : TENUES.local;
    const bouge = (m) => (hasard() - 0.5) * m;
    off.set([p.x + bouge(0.16), p.y + 0.22 + bouge(0.1), p.z + bouge(0.16), p.tour], i * 4);
    cell.set([tenues[(hasard() * tenues.length) | 0], hasard() * 6.28, hasard(), p.y], i * 4);
    camp[i] = p.camp;
  });
  g.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4));
  g.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 4));
  g.setAttribute('camp', new THREE.InstancedBufferAttribute(camp, 1));
  g.instanceCount = n;
  return g;
}

function photographes(places, hasard) {
  const n = Math.min(ECLAIRS, places.length);
  const position = new Float32Array(n * 3);
  const graine = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = places[(i * 7919 + 13) % places.length];
    position.set([p.x + Math.sin(p.tour) * 0.4, p.y + 0.62, p.z + Math.cos(p.tour) * 0.4], i * 3);
    graine[i] = hasard();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('sd', new THREE.BufferAttribute(graine, 1));
  return g;
}

/* u : { t, ex } partagés avec le stade (temps et fièvre du public). */
export function creerPublic(scene, u) {
  const matiere = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: null },
      tissu: { value: null },
      visite: { value: new THREE.Color() },
      visite2: { value: new THREE.Color() },
      manteaux: { value: 0.56 },
      ...u,
    },
    vertexShader: SOMMETS,
    fragmentShader: POINTS,
  });
  const eclair = new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: ECLAIR_SOMMETS,
    fragmentShader: ECLAIR_POINTS,
  });
  const gens = new THREE.Mesh(new THREE.BufferGeometry(), matiere);
  const flashs = new THREE.Points(new THREE.BufferGeometry(), eclair);
  for (const o of [gens, flashs]) {
    o.frustumCulled = false;
    scene.add(o);
  }
  gens.visible = false;
  let planches = null;
  return {
    flashs,
    /* places : voir tribunes.js ; ferveur : part du public en couleurs du club */
    asseoir(places, ferveur) {
      const hasard = tirage(23);
      gens.geometry.dispose();
      flashs.geometry.dispose();
      gens.geometry = foule(places, hasard);
      flashs.geometry = photographes(places, hasard);
      matiere.uniforms.manteaux.value = 1 - ferveur;
      return places.length;
    },
    /* images : planche des spectateurs aux couleurs du club qui reçoit */
    habiller(images) {
      if (planches) for (const p of Object.values(planches)) p.dispose();
      planches = images;
      matiere.uniforms.map.value = images.image.texture;
      matiere.uniforms.tissu.value = images.tissu.texture;
      gens.visible = true;
    },
    visiteurs(maillot, motif) {
      matiere.uniforms.visite.value.set(maillot);
      matiere.uniforms.visite2.value.set(motif);
    },
  };
}
