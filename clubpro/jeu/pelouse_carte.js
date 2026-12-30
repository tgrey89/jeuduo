/* Carte de la pelouse : une seule image pour tout le terrain, calculée une fois par la carte graphique au chargement.
   Rien ne s'y répète : tonte irrégulière, zones fatiguées, terre, mottes. */
import { PELOUSE_CARTE } from './reglages/stade.js';
import * as THREE from 'three';

const { TAILLE } = PELOUSE_CARTE;
export const { LARGEUR_M, LONGUEUR_M } = PELOUSE_CARTE;
/* rouge : clarté ; vert : herbe fatiguée ; bleu : terre ; alpha : hasard doux, sert à varier le détail de près */
const CALCUL = `
precision highp float;
varying vec2 vUv;
float ha(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float no(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(ha(i),ha(i+vec2(1.,0.)),f.x),mix(ha(i+vec2(0.,1.)),ha(i+vec2(1.,1.)),f.x),f.y);
}
/* chaque couche est tournée : le quadrillage du bruit ne s'aligne jamais */
float fb(vec2 p){
  float s=0.,a=.5;
  for(int i=0;i<5;i++){s+=a*no(p);p=mat2(.8,-.6,.6,.8)*p*2.07+17.3;a*=.5;}
  return s/.97;
}
float bosse(float x,float c,float l){float d=(x-c)/l;return exp(-d*d);}
/* là où ça joue le plus : axe, surfaces, couloirs, rond central */
float passage(vec2 p){
  vec2 a=abs(p);
  float m=.55*bosse(p.x,0.,9.)*(.5+.5*smoothstep(34.,6.,a.y));
  m+=.6*bosse(a.x,0.,7.5)*bosse(a.y,30.,4.5);
  m+=.3*bosse(a.x,20.2,1.8)*smoothstep(33.,18.,a.y);
  return clamp(m+.3*bosse(length(p),1.5,2.6),0.,1.);
}
/* là où l'herbe s'en va : devant les buts, points de penalty, engagement, bord de touche */
float usure(vec2 p){
  vec2 a=abs(p);
  float but=bosse(a.x,0.,3.)*bosse(a.y,33.9,1.5);
  float penalty=.6*bosse(p.x,0.,.7)*bosse(a.y,26.,.6);
  float engagement=.4*bosse(length(p),0.,1.3);
  return max(max(but,penalty),max(engagement,.22*bosse(a.x,23.5,.45)*smoothstep(26.,10.,a.y)));
}
/* mottes arrachées et traces de glissade, semées au hasard, plus nombreuses où l'on joue */
float mottes(vec2 p,float pas){
  float m=0.;
  for(int k=0;k<2;k++){
    float e=k==0?1.9:3.7;
    vec2 q=p*e+float(k)*31.7+vec2(no(p*1.3),no(p*1.3+9.))*1.6;
    vec2 i=floor(q);
    float h=ha(i+float(k)*7.),t=ha(i+3.1)*6.283;
    vec2 d=fract(q)-.5-(vec2(ha(i+1.7),ha(i+5.3))-.5)*.5;
    d=mat2(cos(t),-sin(t),sin(t),cos(t))*d*vec2(1.,1.4+2.4*ha(i+8.8));
    float r=.10+.12*ha(i+2.2);
    m=max(m,step(1.-(.012+.13*pas*pas),h)*smoothstep(r,r*.35,length(d)+(no(p*24.)-.5)*.10));
  }
  return m;
}
void main(){
  vec2 p=(vUv-.5)*vec2(${LARGEUR_M.toFixed(1)},${LONGUEUR_M.toFixed(1)});
  vec2 g=p+vec2(fb(p*.21),fb(p*.21+40.))*5.; // déforme les taches : plus de formes rondes
  float grand=fb(g*.05+3.),moyen=fb(g*.24+11.),petit=fb(p*1.15+23.),fin=fb(p*4.3+51.);
  float sillons=no(vec2(p.x*.33+moyen*2.,p.y*3.4))*.6+no(vec2(p.x*.9,p.y*9.))*.4; // passages de la tondeuse
  float pas=passage(p);
  float fatigue=smoothstep(.40,.86,pas*(.35+.9*moyen)+(petit-.5)*.45+(fin-.5)*.25);
  float dru=smoothstep(.52,.72,grand)*(1.-pas);
  float clair=.5+(grand-.5)*.34+(moyen-.5)*.20+(petit-.5)*.17+(fin-.5)*.24+(sillons-.5)*.16-dru*.07;
  float u=usure(p);
  float terre=smoothstep(.40,.78,u*(.45+.9*petit)+(fin-.5)*.55*step(.05,u)+.10*u);
  terre=max(terre,.75*mottes(p,pas));
  gl_FragColor=vec4(clamp(clair,0.,1.),fatigue,clamp(terre,0.,1.),no(p*.62+77.));
}`;

function dessine(R, cible) {
  const matiere = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: CALCUL,
  });
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), matiere);
  plan.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(plan);
  const avant = R.getRenderTarget();
  R.setRenderTarget(cible);
  R.render(scene, new THREE.Camera());
  R.setRenderTarget(avant);
  plan.geometry.dispose();
  matiere.dispose();
}

/* R : moteur de rendu */
export function cartePelouse(R) {
  const cible = new THREE.WebGLRenderTarget(TAILLE[0], TAILLE[1], {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    anisotropy: 8,
  });
  dessine(R, cible);
  // un téléphone peut vider la mémoire graphique en arrière-plan : cette image n'a pas de copie ailleurs
  R.domElement.addEventListener('webglcontextrestored', () => dessine(R, cible));
  return cible.texture;
}
