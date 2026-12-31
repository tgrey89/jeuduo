/* Pelouse : terrain, lignes, usure et brins en relief. */
import { PELOUSE } from './reglages/stade.js';
import { EAU } from './reglages/meteo.js';
import * as THREE from 'three';
import { canvas, rnd } from './atelier.js';
import { SOLEIL_GLSL, recoitOmbre, suitSoleil } from './ombre_tribune.js';
import { LARGEUR_M, LONGUEUR_M, cartePelouse } from './pelouse_carte.js';

const { BANDE_M, POINT_M, NIVEAUX } = PELOUSE;
function bladeTex() {
  // brins vus de dessus, motif raccordable ; rouge : clarté, vert : hauteur, bleu : teinte sèche
  const N = 512,
    [c, g] = canvas(N, N);
  g.fillStyle = 'rgb(26,20,60)';
  g.fillRect(0, 0, N, N);
  g.lineCap = 'round';
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 6500; i++) {
      const x = rnd() * N,
        y = rnd() * N,
        a = rnd() * 6.28,
        l = 7 + rnd() * 13,
        h = (k * 70 + 30 + rnd() * 75) | 0,
        v = (50 + k * 48 + rnd() * 60) | 0,
        dry = rnd() < 0.09 ? 210 : (30 + rnd() * 70) | 0;
      g.strokeStyle = `rgb(${v},${h},${dry})`;
      g.lineWidth = 1.1 + rnd() * 1.1;
      for (const ox of [0, x < 20 ? N : x > N - 20 ? -N : 0])
        for (const oy of [0, y < 20 ? N : y > N - 20 ? -N : 0]) {
          g.beginPath();
          g.moveTo(x + ox, y + oy);
          g.quadraticCurveTo(
            x + ox + Math.cos(a) * l * 0.5 + rnd() * 3,
            y + oy + Math.sin(a) * l * 0.5,
            x + ox + Math.cos(a + 0.4) * l,
            y + oy + Math.sin(a + 0.4) * l,
          );
          g.stroke();
          if (!ox && !oy) continue;
        }
    }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 16;
  return t;
}
const GRASS_GLSL = `
float lnA(float d,float w){return 1.-smoothstep(.055,.055+w,abs(d));}
float pitchLines(vec2 p,float w){
  vec2 a=abs(p);float m=0.;
  if(a.x<22.56&&a.y<35.06){
    m=max(lnA(a.x-22.5,w),lnA(a.y-35.,w));m=max(m,lnA(p.y,w));m=max(m,lnA(length(p)-6.,w));m=max(m,1.-smoothstep(.13,.13+w,length(p)));
    if(a.y>21.9&&a.x<13.06)m=max(m,max(lnA(a.x-13.,w)*step(22.,a.y+.05),lnA(a.y-22.,w)));
    if(a.y>30.4&&a.x<6.06)m=max(m,max(lnA(a.x-6.,w)*step(30.5,a.y+.05),lnA(a.y-30.5,w)));
    vec2 s=vec2(p.x,a.y-26.);m=max(m,1.-smoothstep(.13,.13+w,length(s)));if(a.y<22.)m=max(m,lnA(length(s)-6.,w));
    m=max(m,lnA(length(a-vec2(22.5,35.))-1.,w));
  }return m;}
/* bande de tonte : 1 ou -1, bord un peu irrégulier */
float mowDir(vec2 p,float h){return clamp(sin((p.y+(h-.5)*.22)*3.14159/${BANDE_M.toFixed(1)})*9.,-1.,1.);}
vec4 carte(vec2 p){return texture2D(ct,p/vec2(${LARGEUR_M.toFixed(1)},${LONGUEUR_M.toFixed(1)})+.5);}
vec3 grassColor(vec2 p,float light,float dry,vec4 k,vec3 vdir){
  float m=mowDir(p,k.a);
  float reflet=m*(vdir.x*.8+vdir.z*.5); // l'herbe couchée vers nous paraît sombre, dans l'autre sens claire
  vec3 c=mix(vec3(.041,.096,.017),vec3(.110,.212,.037),light);
  c*=1.+.10*m+.10*reflet;
  c=mix(c,c*vec3(1.22,1.02,.90)+vec3(.006,.004,.001),k.g*.6);
  return mix(c,vec3(.15,.14,.055)*(.4+light),dry*.38);
}
`;

/* Brins vus de dessus, sans répétition visible : deux morceaux du motif pris au hasard selon l'endroit, puis fondus. */
const BRINS_GLSL = `
vec3 brins(vec2 u,vec2 dx,vec2 dy,float h){
  float l=h*9.,i=floor(l),f=l-i;
  vec2 a=sin(vec2(3.,7.)*i)*.5,b=sin(vec2(3.,7.)*(i+1.))*.5;
  if(f<.3)return textureGrad(bt,u+a,dx,dy).rgb; // un seul morceau suffit : deux fois moins de lectures
  if(f>.7)return textureGrad(bt,u+b,dx,dy).rgb;
  return mix(textureGrad(bt,u+a,dx,dy).rgb,textureGrad(bt,u+b,dx,dy).rgb,smoothstep(.3,.7,f));
}
/* une taille de détail : chaque niveau double la précédente et tourne, pour ne pas s'aligner avec elle */
vec3 niveau(float n,vec2 p,vec2 dx,vec2 dy,float h){
  float a=n*2.1,c=cos(a),s=sin(a);
  mat2 r=mat2(c,-s,s,c)*(1.35*exp2(-n));
  return brins(r*p+n*.37,r*dx,r*dy,h);
}
/* le détail suit la taille d'un point d'écran : touffes nettes de loin, brins de près, jamais de flou */
vec3 herbe(vec2 p,float h){
  vec2 dx=dFdx(p),dy=dFdy(p);
  float point=sqrt(length(dx)*length(dy));
  float n=clamp(log2(point/${POINT_M.toFixed(4)}),0.,${NIVEAUX.toFixed(1)}),i=floor(n),f=n-i;
  if(f<.3)return niveau(i,p,dx,dy,h);
  if(f>.7)return niveau(i+1.,p,dx,dy,h);
  return mix(niveau(i,p,dx,dy,h),niveau(i+1.,p,dx,dy,h),smoothstep(.3,.7,f));
}
`;

const SOL_GLSL = `
vec2 gp=vW.xz;
vec3 vd=normalize(cameraPosition-vW);
float fw=max(length(fwidth(gp))*.75,.004);
float near=1.-smoothstep(5.,30.,length(cameraPosition-vW));
vec4 k=carte(gp);
vec3 b=herbe(gp,k.a);
float li=clamp((b.r-.42)*(1.75+.1*near)+.47+(k.r-.5)*1.25,0.,1.);
vec3 gc=grassColor(gp,li,smoothstep(.55,.8,b.b)*near,k,vd);
/* terre : visible là où l'herbe est courte */
float terre=smoothstep(.12,.75,k.b+(.5-b.g)*.5*step(.06,k.b));
gc=mix(gc,mix(vec3(.066,.050,.027),vec3(.125,.098,.054),b.r),terre*.82);
/* peinture : posée sur les brins hauts, usée où l'on marche */
float lm=pitchLines(gp,fw)*(.80+.30*k.r)*(1.-.45*terre);
lm*=mix(1.,smoothstep(.10,.40,b.g+.1),near*.75);
gc=mix(gc,vec3(.62,.66,.58)*(.72+.4*li),clamp(lm,0.,1.)*.93);
gc*=mix(1.,.62+.62*b.g,near*.8);
diffuseColor.rgb=gc*mix(1.,${EAU.SOMBRE.toFixed(2)},eau);
`;

const EAU_GLSL = `
/* Terrain mouillé : l'herbe fonce, renvoie le ciel et étire les lampes des mâts vers la caméra. L'eau reste là où l'herbe est usée. */
if(eau>0.){
  float flaque=smoothstep(.35,.85,k.b)*eau;
  float relief=mix(.10,.34,near)*(1.-.75*flaque);
  vec3 n=normalize(vec3((b.r-.45)*relief,1.,(b.b-.3)*relief));
  vec3 r=reflect(-vd,n);
  float rasant=pow(1.-max(dot(vd,n),0.),3.);
  /* de près, l'eau perle sur le haut des brins ; entre eux, l'herbe reste sombre */
  float film=(eau*(.55+.9*k.a)+flaque*.6)*mix(.6+.8*b.g,2.1*smoothstep(.3,.85,b.r)*b.g+.08,near);
  vec3 brillant=cielEau*smoothstep(.02,.45,r.y)*min(.05+.75*rasant,.42)*film;
  for(int i=0;i<4;i++){
    vec3 m=vec3(i<2?-1.:1.,1.,i%2==0?-1.:1.)*vec3(${EAU.MATS_M.map((v) => v.toFixed(1)).join()});
    vec3 l=normalize(m-vW);
    /* traînée : étroite de côté, longue vers la caméra, comme une lampe dans l'eau */
    float cote=max(dot(normalize(r.xz),normalize(l.xz)),0.),haut=r.y-l.y;
    brillant+=vec3(1.,.98,.92)*matsEau*(pow(cote,260.)*exp(-haut*haut*5.)+.22*pow(cote,24.)*exp(-haut*haut*4.))*(.12+.9*rasant)*film;
  }
  totalEmissiveRadiance+=brillant;
}
`;

/* R : moteur de rendu ; S : le stade ; reçoit blades, bladeOK et grass(caméra, joueurs) */
export function creerPelouse(scene, S, R) {
  const bt = bladeTex();
  const ct = cartePelouse(R);
  const mouille = {
    eau: { value: 0 },
    cielEau: { value: new THREE.Color() },
    matsEau: { value: 0 },
  };
  const pm = new THREE.MeshLambertMaterial({ color: 0xffffff });
  pm.onBeforeCompile = (sh) => {
    sh.uniforms.bt = { value: bt };
    sh.uniforms.ct = { value: ct };
    Object.assign(sh.uniforms, mouille);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D bt,ct;uniform float eau,matsEau;uniform vec3 cielEau;varying vec3 vW;' +
          GRASS_GLSL +
          BRINS_GLSL,
      )
      .replace('#include <map_fragment>', SOL_GLSL)
      .replace(
        '#include <lights_fragment_end>',
        '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.27,.30,.38);' +
          EAU_GLSL,
      );
    recoitOmbre(sh);
  };
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(LARGEUR_M, LONGUEUR_M), pm);
  pitch.rotation.x = -Math.PI / 2;
  pitch.receiveShadow = true;
  scene.add(pitch);
  /* brins en relief : un tapis qui suit la caméra quand elle est basse */
  const NB = 5200,
    LB = 9,
    bg = new THREE.InstancedBufferGeometry();
  bg.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        -0.5, 0, 0, 0.5, 0, 0, 0.15, 1, 0.3, -0.3, 0, 0.8, 0.6, 0, 0.9, 0.9, 0.8, 1.3, -1.1, 0, -0.3, -0.2, 0, -0.5,
        -1.2, 0.9, -1,
      ],
      3,
    ),
  );
  {
    const o = new Float32Array(NB * 4);
    for (let i = 0; i < NB; i++) o.set([rnd() * LB, rnd() * LB, rnd() * 6.283, rnd()], i * 4);
    bg.setAttribute('sd', new THREE.InstancedBufferAttribute(o, 4));
    bg.instanceCount = NB;
  }
  const bm = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: suitSoleil({
      c: { value: new THREE.Vector2() },
      t: S.u.t,
      ct: { value: ct },
      pl: { value: Array.from({ length: 6 }, () => new THREE.Vector2(99, 99)) },
      L: { value: 1 },
    }),
    vertexShader:
      `attribute vec4 sd;uniform vec2 c;uniform float t;uniform sampler2D ct;uniform vec2 pl[6];varying vec3 vc;` +
      GRASS_GLSL +
      SOLEIL_GLSL +
      `
      void main(){vec2 g=c+mod(sd.xy-c+${(LB / 2).toFixed(1)},${LB.toFixed(1)})-${(LB / 2).toFixed(1)};float e=1.-smoothstep(${(LB * 0.34).toFixed(2)},${(LB * 0.49).toFixed(2)},length(g-c));
      float s=sin(sd.z),k=cos(sd.z);vec3 q=position;q.xz=mat2(k,-s,s,k)*q.xz;vec4 m=carte(g);float w=m.b;float h=(.022+.022*sd.w)*e*(1.-.8*w);
      vec3 wp=vec3(g.x+q.x*.011,q.y*h,g.y+q.z*.011);wp.x+=mowDir(g,m.a)*q.y*.014;wp.x+=sin(t*1.6+g.x*2.+g.y)*.003*q.y;
      vec3 vd=normalize(cameraPosition-wp);vc=grassColor(g,.34+.5*q.y+.3*(sd.w-.5),step(.95,sd.w),m,vd);
      vc=mix(vc,vec3(.6,.64,.56),pitchLines(g,.02)*.85);float sh=1.;for(int i=0;i<6;i++){float d=length(g-pl[i]);sh=min(sh,.45+.55*smoothstep(.12,.55,d));}vc*=sh*(.65+.55*q.y)*auSoleil(vec3(g.x,0.,g.y));
      if(e*h<.002)wp=vec3(0.,-9.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader: `uniform float L;varying vec3 vc;void main(){gl_FragColor=vec4(vc*L,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  });
  /* part : 0 sèche à 1 trempée ; heure : 'jour', 'soir' ou 'nuit' ; brins : leur clarté au sec */
  S.mouiller = (part, heure, brins) => {
    const { ciel, mats } = EAU.REFLETS[heure];
    mouille.eau.value = part;
    mouille.cielEau.value.setRGB(...ciel);
    mouille.matsEau.value = mats;
    bm.uniforms.L.value = brins * (1 + (EAU.SOMBRE - 1) * part);
  };
  const blades = new THREE.Mesh(bg, bm);
  blades.frustumCulled = false;
  blades.visible = false;
  scene.add(blades);
  S.blades = blades;
  S.bladeOK = true;
  const _f = new THREE.Vector3();
  S.grass = (cam, players) => {
    const on = S.bladeOK && cam.position.y < 6.5;
    blades.visible = on;
    if (!on) return;
    cam.getWorldDirection(_f);
    const l = Math.hypot(_f.x, _f.z) || 1,
      d = 2.6 + cam.position.y * 1.15;
    bm.uniforms.c.value.set(cam.position.x + (_f.x / l) * d, cam.position.z + (_f.z / l) * d);
    const u = bm.uniforms.pl.value;
    const cx = bm.uniforms.c.value.x,
      cz = bm.uniforms.c.value.y;
    let k = 0;
    for (const p of players) if (k < 6 && Math.abs(p.x - cx) < 5.5 && Math.abs(p.z - cz) < 5.5) u[k++].set(p.x, p.z);
    while (k < 6) u[k++].set(99, 99);
  };
}
