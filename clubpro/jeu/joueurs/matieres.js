/* Matières : peau, tissu, cheveux. */
import { CORPS_MATIERES } from '../reglages/corps.js';
import * as THREE from 'three';
import { STYLES, matiereMeches } from '../cheveux.js';
import { recoitOmbre } from '../ombre_tribune.js';
import { BI, TX } from './donnees.js';
import { CHEV, COUPES, GLS, poil } from './coiffure.js';

const { JAMBES, SOUS_MAILLOT, PEAU, OEIL } = CORPS_MATIERES;
const estJambe = () =>
  ['LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'].map((os) => `abs(float(skinIndex.x)-${BI(os)}.)<.5`).join('||');

/* Éclaircit la peau des jambes. */
function accorde(sh, gain) {
  sh.uniforms.gainJambe = { value: new THREE.Vector3(...gain) };
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying float vJambe;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nvJambe=(${estJambe()})?1.:0.;`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vJambe;uniform vec3 gainJambe;')
    .replace(
      '#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(1.),gainJambe,vJambe);',
    );
}

/* Lumière renvoyée par le décor : sur la peau, la pelouse et le ciel la verdissaient. On garde sa force, moins sa couleur. */
/* La peau laisse passer un peu de lumière : elle ne tombe pas dans le noir dès qu'elle tourne le dos au projecteur. */
const ENV = PEAU.ENVELOPPE.toFixed(2);
const NEUTRE = `{vec3 gris=vec3(.3,.59,.11);float force=dot(reflectedLight.indirectDiffuse,gris)/max(.001,dot(diffuseColor.rgb,gris));
      reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,diffuseColor.rgb*force*vec3(${PEAU.CHAUD.join()}),${PEAU.NEUTRE.toFixed(2)});
      reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,vec3(dot(reflectedLight.indirectSpecular,gris)),${PEAU.NEUTRE.toFixed(2)})*${PEAU.REFLET.toFixed(2)};}`;

/* Le haut du short est dessiné comme s'il était un peu plus loin : quand le genou monte, il reste sous le maillot. */
const glisserShort = (code) =>
  code.replace(
    '#include <project_vertex>',
    `#include <project_vertex>
if(uv.x<.8&&uv.y<.585&&!(uv.y<.31&&uv.x>.69)){
  float recul=${SOUS_MAILLOT.RECUL.toFixed(3)}*smoothstep(${SOUS_MAILLOT.BAS.toFixed(3)},${SOUS_MAILLOT.HAUT.toFixed(3)},uv.y);
  vec4 loin=projectionMatrix*vec4(mvPosition.xyz*(1.+recul/length(mvPosition.xyz)),1.);
  gl_Position.z=loin.z/loin.w*gl_Position.w;
}`,
  );

function dress(m, kind, far, rac) {
  const gt = kind === 'skin' && m.userData.gant,
    te = !!m.userData.tete;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float ao;varying float vAO;varying vec2 vDU;' +
          (kind === 'skin' ? 'attribute vec4 tc;varying vec4 vT;' : ''),
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvAO=ao;vDU=uv;' +
          (kind === 'skin' ? 'vT=tc;' : '') +
          (gt
            ? `vGt=(abs(float(skinIndex.x)-${BI('LeftHand')}.)<.5||abs(float(skinIndex.x)-${BI('RightHand')}.)<.5)?skinWeight.x:0.;`
            : ''),
      );
    if (kind === 'kit') sh.vertexShader = glisserShort(sh.vertexShader);
    if (gt) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vGt;');
    if (rac) sh.uniforms.rac = { value: rac.c };
    let f = sh.fragmentShader.replace(
      '#include <common>',
      '#include <common>\nvarying float vAO;varying vec2 vDU;' +
        (kind === 'skin' ? 'varying vec4 vT;uniform vec3 rac;' + GLS : ''),
    );
    if (kind === 'skin')
      f = f.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      bool oeil=${te ? 'vDU.x<.25&&vDU.y<.25' : 'vDU.x>.858&&vDU.y>.862'};if(vT.y>.1&&!oeil){float d=vT.y-bord(vT.xyz)-(${(rac ? rac.l : 0).toFixed(3)})+(no(vDU*260.)-.5)*.05;float k=smoothstep(-.03,.07,d)*vT.w*(.72+.28*ha(floor(vDU*620.)));diffuseColor.rgb=mix(diffuseColor.rgb,rac*.5,k*${(rac ? rac.k : 0.9).toFixed(2)});}`,
      );
    if (gt)
      f = f.replace('#include <common>', '#include <common>\nvarying float vGt;').replace(
        '#include <color_fragment>',
        `#include <color_fragment>
if(vGt>.42){float q=fract(vDU.y*70.);diffuseColor.rgb=mix(vec3(.90,.91,.93),vec3(.86,.16,.07),step(.62,fract((vDU.x+vDU.y)*26.)))*(.88+.12*step(.3,q));if(vGt<.62)diffuseColor.rgb=vec3(.05,.055,.07);}`,
      ); // gants du gardien
    if (kind === 'kit')
      f = f.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      {vec2 k=vDU*vec2(420.,470.);float fw=fwidth(k.x)+fwidth(k.y),z=clamp(1.-fw*.9,0.,1.);float d=smoothstep(.16,.34,length(fract(vec2(k.x+.5*mod(floor(k.y),2.),k.y))-.5));if(vDU.y>.31)diffuseColor.rgb*=mix(1.,.74+.26*d,z);}`,
      );
    if (kind === 'skin')
      f = f.replace(
        '#include <roughnessmap_fragment>',
        `float gr=fract(sin(dot(floor(vDU*900.),vec2(12.99,78.23)))*43758.5);float roughnessFactor=roughness+(gr-.5)*.16*clamp(1.-fwidth(vDU.x)*600.,0.,1.);roughnessFactor=mix(1.,roughnessFactor,smoothstep(.35,.6,vAO));if(oeil)roughnessFactor=.12;`,
      );
    if (kind === 'skin' && m.normalMap)
      f = f
        .replace('#include <common>', '#include <common>\nfloat sC=1.;')
        .replace(
          '#include <normal_fragment_maps>',
          `{vec3 kp=texture2D(normalMap,vNormalMapUv).xyz;sC=clamp(1.+(kp.z-.6)*.9,.6,1.2);vec3 mapN=vec3((kp.xy*2.-1.)*normalScale,0.);mapN.z=sqrt(max(.06,1.-dot(mapN.xy,mapN.xy)));normal=normalize(tbn*mapN);}`,
        );
    if (kind === 'kit') {
      sh.uniforms.pl = { value: TX.kit_n };
      f = f.replace('#include <common>', '#include <common>\nuniform sampler2D pl;float kC=1.;').replace(
        '#include <normal_fragment_maps>',
        `
      {vec3 kp=texture2D(pl,vDU).xyz;kC=clamp(1.+(kp.z-.64)*${far ? '.4' : '.45'},.62,1.12);
      #ifdef USE_NORMALMAP_TANGENTSPACE
      vec3 mapN=vec3((kp.xy*2.-1.)*normalScale,0.);mapN.z=sqrt(max(.06,1.-dot(mapN.xy,mapN.xy)));normal=normalize(tbn*mapN);
      #endif
      }`,
      );
    }
    f = f.replace(
      '#include <aomap_fragment>',
      `#include <aomap_fragment>
      ${kind === 'skin' ? NEUTRE : ''}
      float vA=${kind === 'skin' ? `oeil?${OEIL.OMBRE.toFixed(2)}:vAO` : 'vAO'},aO=vA*vA;reflectedLight.indirectDiffuse*=aO;reflectedLight.indirectSpecular*=aO;reflectedLight.directDiffuse*=mix(.45,1.,vA);reflectedLight.directSpecular*=vA;
      float nV=saturate(dot(normal,geometryViewDir));${far ? 'reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.27,.30,.37)*aO;' : ''}` +
        {
          kit: `reflectedLight.directDiffuse*=kC;reflectedLight.indirectDiffuse*=kC*kC;reflectedLight.indirectDiffuse+=(diffuseColor.rgb*.75+.02)*pow(1.-nV,3.5)*.9*aO;`,
          skin: `float nL=dot(normal,directionalLights[0].direction);reflectedLight.directDiffuse*=.88;reflectedLight.directDiffuse+=diffuseColor.rgb*RECIPROCAL_PI*directionalLights[0].color*(max(0.,(nL+${ENV})/(1.+${ENV}))-max(0.,nL))*aO;${m.normalMap ? 'reflectedLight.directDiffuse*=sC;reflectedLight.indirectDiffuse*=sC*sC;' : ''}if(vT.y<-5.)reflectedLight.indirectDiffuse*=.80;reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.42,.16,.08)*directionalLights[0].color*.085*smoothstep(-.4,.08,nL)*smoothstep(.55,.02,nL)*vAO;reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.17,.12,.10)*pow(1.-nV,3.)*aO;if(oeil)reflectedLight.indirectDiffuse+=diffuseColor.rgb*${OEIL.LUEUR.toFixed(2)};`,
          hair: `reflectedLight.indirectDiffuse+=vec3(.035,.03,.026)*pow(1.-nV,2.);`,
        }[kind],
    );
    sh.fragmentShader = f;
    recoitOmbre(sh);
    if (m.userData.jambe) accorde(sh, m.userData.jambe);
  };
  m.customProgramCacheKey = () =>
    'd' +
    kind +
    (gt ? 'g' : '') +
    (te ? 't' : '') +
    (m.userData.jambe ? 'j' : '') +
    (far ? 1 : 0) +
    (m.normalMap ? 'n' : '') +
    (rac ? rac.l + '_' + rac.k : '');
  m.userData.rac = rac;
  return m;
}

/* Version légère pour les joueurs éloignés : même texture, éclairage simple. */
const farMat = {},
  far = (m, kind) =>
    (farMat[m.uuid] =
      farMat[m.uuid] ||
      dress(
        Object.assign(
          new THREE.MeshLambertMaterial({ map: m.map, color: m.color, alphaTest: m.alphaTest, side: m.side }),
          { userData: { gant: m.userData.gant, tete: m.userData.tete, jambe: m.userData.jambe } },
        ),
        kind,
        true,
        m.userData.rac,
      ));

const skinMat = {};

const racine = (k, col) => ({ c: new THREE.Color(col), l: COUPES[k].ligne, k: k === 'r' ? 0.5 : 0.92 });

export function skinMaterial(k, tint, gant) {
  if (k === 'f') k = 'c';
  const id = k + (tint || '') + (gant ? 'g' : '');
  return (skinMat[id] =
    skinMat[id] ||
    dress(
      Object.assign(
        new THREE.MeshStandardMaterial({
          map: TX['skin_' + k],
          normalMap: TX.skin_n,
          normalScale: new THREE.Vector2(1.4, 1.4),
          roughness: 0.62,
          metalness: 0,
          color: tint || (k === 'a' || k === 'd' ? 0xeedccf : 0xffffff),
        }),
        { userData: { gant: !!gant, jambe: JAMBES[k] } },
      ),
      'skin',
      false,
      racine(k, CHEV[k]),
    ));
}

const poils = {};

function hairMaterial(k, col) {
  const id = k + (col || ''),
    q = STYLES[k] && new THREE.Color(col || CHEV[k]).multiplyScalar(1.5);
  return (poils[id] = poils[id] ||
    (q ? [false, true].map((loin) => matiereMeches(THREE, q, loin, false, STYLES[k].frise)) : 0) || [
      poil(k, col || CHEV[k]),
      poil(k, col || CHEV[k], true),
    ]);
}

export { dress, far, farMat, hairMaterial, racine };
