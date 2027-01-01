/* La scène 3D : moteur, lumières, stade, ballon, ombres de contact et marques au sol. */
import * as THREE from 'three';
import { BROUILLARD, HEURES } from '../reglages/lumiere.js';
import { makePost, nightEnv } from '../post.js';
import { ballTexture, buildStadium } from '../stadium.js';
import { recoitOmbre } from '../ombre_tribune.js';
import { creerZone } from '../zone.js';
import { VUE } from '../reglages/camera.js';
import { $, P, SIM } from '../partie/base.js';
import { C } from '../partie/sauvegarde.js';
import { etat } from '../partie/etat.js';

const { OMBRES } = VUE;
const { nuit } = HEURES; // au départ ; eclairage.js change l'heure ensuite
export const canvas = $('c');
export let R;
try {
  R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('err').textContent = "Ce navigateur ne permet pas l'affichage 3D (WebGL).";
  throw e;
}
R.setPixelRatio(etat.dpr);
R.shadowMap.enabled = true;
R.shadowMap.type = THREE.PCFShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping;
R.toneMappingExposure = nuit.exposition;
/* Traitements d'image complets seulement sur ordinateur ; sur téléphone, rendu direct : fluidité et réponse des commandes d'abord. */
export const post = makePost(R);
export const COARSE = matchMedia('(pointer:coarse)').matches;
post.ok = post.on;
post.on = false;
export const scene = new THREE.Scene();
export const reflets = nightEnv(R);
scene.environment = reflets;
scene.environmentIntensity = nuit.ambiance;
scene.fog = new THREE.Fog(BROUILLARD.couleur, BROUILLARD.debut, BROUILLARD.fin);
export const cam = new THREE.PerspectiveCamera(30, 1, 0.3, 400);
export const ambiant = new THREE.HemisphereLight(nuit.ciel.haut, nuit.ciel.sol, nuit.ciel.force);
scene.add(ambiant);
export const key = new THREE.DirectionalLight(nuit.projecteur.couleur, nuit.projecteur.force);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
let ombres = '';
export function cadreOmbres(nom) {
  if (nom === ombres) return;
  ombres = nom;
  const o = OMBRES[nom];
  const c = key.shadow.camera;
  c.left = c.bottom = -o.cote;
  c.right = c.top = o.cote;
  c.near = o.pres;
  c.far = o.loin;
  c.updateProjectionMatrix();
  key.shadow.bias = o.biais;
  key.shadow.normalBias = o.normale;
  key.shadow.radius = o.flou;
}
cadreOmbres('match');
scene.add(key, key.target);
export const contre = [
  [-40, -50],
  [40, 50],
].map(([x, z]) => {
  const l = new THREE.DirectionalLight(nuit.contre.couleur, nuit.contre.force);
  l.position.set(x, 32, z);
  scene.add(l);
  return l;
});
export const stadium = buildStadium(
  scene,
  [
    {
      t: ((C.club && C.club.name) || 'LES POTES') + '  BILLETTERIE',
      a: '#0b0f18',
      b: '#141b2a',
      c: '#e8ebf0',
      s: 'barre',
    },
    { t: 'GARAGE DU PORT', a: '#10284a', b: '#0b1d38', c: '#dfe6ee', s: 'rond', e: 3 },
    { t: 'Boulangerie du Stade', a: '#e6e2d8', b: '#d9d4c7', c: '#3b2a1c', s: 'epi', p: 700 },
    { t: 'RADIO TRIBUNE 97.4', a: '#1a1013', b: '#3a1118', c: '#f0e6e2', s: 'onde', e: 2 },
    { t: 'TOITURES MERCIER', a: '#17261d', b: '#0f1b15', c: '#d9e2d6', s: 'toit', e: 2 },
    { t: 'transports horizon', a: '#cfd6dc', b: '#e4e8eb', c: '#173a5e', s: 'barre', p: 800, h: 44 },
  ],
  R,
);
export const ball = new THREE.Mesh(
  new THREE.SphereGeometry(P.R, 40, 28),
  new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.34 }),
);
ball.material.onBeforeCompile = recoitOmbre;
ball.castShadow = true;
scene.add(ball);
/* ombres de contact */
const blobT = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'),
    r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  r.addColorStop(0, 'rgba(0,0,0,.72)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
export const blobs = new THREE.InstancedMesh(
  new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false }),
  17,
);
blobs.frustumCulled = false;
scene.add(blobs);
/* ombres douces des trois autres mâts : la signature d'un match de nuit */
export const FL = [
  [24, 29],
  [-24, 29],
  [24, -29],
].map(([x, z]) => {
  const l = Math.hypot(x, z);
  return [-x / l, -z / l];
});
const flT = (() => {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 128;
  const g = c.getContext('2d'),
    im = g.createImageData(48, 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 48; x++) {
      const v = y / 127,
        w = 0.3 + 0.12 * v,
        u = Math.abs(x / 47 - 0.5) / w,
        s = Math.max(0, 1 - u * u * 1.6),
        e = Math.min(1, v * 9) * Math.pow(1 - v, 1.15);
      im.data[(y * 48 + x) * 4 + 3] = 255 * s * s * e;
    }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  return t;
})();
export const fls = new THREE.InstancedMesh(
  new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5),
  new THREE.MeshBasicMaterial({
    map: flT,
    transparent: true,
    depthWrite: false,
    opacity: nuit.ombresMats,
    color: 0x02050a,
  }),
  54,
);
fls.frustumCulled = false;
fls.renderOrder = 1;
scene.add(fls);
const ringM = (c, a, b, o) => {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(a, b, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }),
  );
  m.position.y = 0.025;
  m.visible = false;
  scene.add(m);
  return m;
};
export const ring = ringM(0xf2b705, 0.46, 0.56, 0.95);
export const tring = ringM(0xffffff, 0.5, 0.57, 0.85);
export const disc = ringM(0xf2b705, 0.02, 0.46, 0.32);
export const bring = ringM(0xffffff, 0.17, 0.23, 0.9);
const ag = new THREE.BufferGeometry();
ag.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.95, -0.17, 0, 0.66, 0.17, 0, 0.66], 3));
export const arrow = new THREE.Mesh(
  ag,
  new THREE.MeshBasicMaterial({ color: 0xf2b705, side: THREE.DoubleSide, depthWrite: false, transparent: true }),
);
arrow.position.y = 0.03;
arrow.visible = false;
scene.add(arrow);
export const ZONE = creerZone(scene, SIM.zoneConseillee);
