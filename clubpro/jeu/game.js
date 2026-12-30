/* Jeu : rendu, caméras, entrées, son, ralentis, menus, progression. La règle du match est dans sim.js. */
import { CADRES_MENU, EFFET_SPRINT, MENU_SEUL, VUES } from './reglages/camera.js';
import { LUMIERE, QUALITES as QL, REPOS_SCAN } from './reglages/lumiere.js';
import { VUE } from './reglages/camera.js';
import * as THREE from 'three';
import { BLASON_LISTE, imageBlason } from './blasons.js';
import { loadPlayers, Figure, kitTexture, crowdAtlas, autre, chargeVisages, trierLesTetes } from './players.js';
import { creerScan } from '../scan/ecran.js';
import { makePost, nightEnv } from './post.js';
import { son } from './son.js';
import { echec, preparation, termine } from './chargement.js';
import { NOM, VERSION } from './version.js';
import { creerReperes } from './reperes.js';
import { creerZone } from './zone.js';
import { creerAide, presDuBut } from './aide.js';
import { BOUTONS_PLACE, JOYSTICK, PANNE } from './reglages/interface.js';
import { surveilleEcran } from './rotation.js';
import { adversaire, cloture, creerSaison, finie, joueJournee, scoreForfait } from './championnat.js';
import { bilanJournee, ecranChampionnat, resumeAccueil } from './ecran_championnat.js';
import { creerEquipe } from './equipe.js';
import { balance, creerFlou } from './effort.js';
import { CADRE, cadreCote, degageBas } from './cadrage.js';
import { buildStadium, ballTexture } from './stadium.js';
import { MAISON, STADES } from './stades.js';
import { creerEcranGabarit } from './ecran_gabarit.js';
import { tirage } from './atelier.js';
import { DOMICILE, EXTERIEUR, NEUTRE, lieuCoupe, lieuLibre, lieuLigue } from './lieu.js';
const SIM = window.SIM,
  P = SIM.P,
  $ = (i) => document.getElementById(i),
  cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
/* ---------- Carrière (dans ce navigateur) ---------- */
const K = window.CAREER;
const DEF = {
  sys: '2-3-2',
  sty: '',
  rendu: '2',
  mini: 'd',
  zone: true, // place conseillée au sol
  repere: true,
  aide: true,
  vus: null, // conseils déjà donnés, voir aide.js
  mix: 'm',
  prof: 'finisseur',
  profs: {},
  name: 'JOUEUR',
  num: 10,
  pos: '7',
  len: '120',
  char: 'a',
  lv: '1',
  cam: '',
  off: true,
  attr: { speed: 3, pass: 3, shot: 3, def: 3, stam: 3 },
  pts: 3,
  m: 0,
  g: 0,
  a: 0,
  sum: 0,
};
let C = { ...DEF, attr: { ...DEF.attr } };
try {
  const s = JSON.parse(localStorage.getItem('clubpro') || 'null');
  if (s) C = { ...C, ...s, attr: { ...DEF.attr, ...s.attr } };
  C.profs = C.profs || {};
  if (C.v !== 5 && C.v !== 6) {
    C.v = 5;
    C.len = '120';
    C.btn = null;
    C.bs = 1;
    C.left = false;
  }
} catch (e) {}
const save = () => {
  try {
    localStorage.setItem('clubpro', JSON.stringify(C));
  } catch (e) {}
};
if (!K.PROFILES[C.prof]) C.prof = 'finisseur';
if (C.v !== 6) {
  C.v = 6;
  const o = {
    0: 'gardien',
    1: 'central',
    2: 'central',
    3: 'ailier',
    4: 'meneur',
    5: 'ailier',
    6: 'finisseur',
    7: 'finisseur',
  };
  C.prof = o[C.pos] || 'finisseur';
}
const P0 = () => (C.profs[C.prof] = C.profs[C.prof] || K.fresh(C.prof)),
  isGK = () => C.prof === 'gardien';
if (!K.PROFILES[C.prof].slots.includes(+C.pos)) C.pos = String(K.PROFILES[C.prof].slots[0]);
/* ---------- Scène ---------- */
const canvas = $('c');
let R;
try {
  R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('err').textContent = "Ce navigateur ne permet pas l'affichage 3D (WebGL).";
  throw e;
}
let dpr = Math.min(devicePixelRatio || 1, 2);
R.setPixelRatio(dpr);
R.shadowMap.enabled = true;
R.shadowMap.type = THREE.PCFShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping;
R.toneMappingExposure = LUMIERE.exposition;
/* Traitements d'image complets seulement sur ordinateur ; sur téléphone, rendu direct : fluidité et réponse des commandes d'abord. */
const post = makePost(R),
  COARSE = matchMedia('(pointer:coarse)').matches;
post.ok = post.on;
post.on = false;
const scene = new THREE.Scene();
scene.environment = nightEnv(R);
scene.environmentIntensity = LUMIERE.ambiance;
scene.fog = new THREE.Fog(LUMIERE.brouillard.couleur, LUMIERE.brouillard.debut, LUMIERE.brouillard.fin);
const cam = new THREE.PerspectiveCamera(30, 1, 0.3, 400);
scene.add(new THREE.HemisphereLight(LUMIERE.ciel.haut, LUMIERE.ciel.sol, LUMIERE.ciel.force));
const key = new THREE.DirectionalLight(LUMIERE.projecteur.couleur, LUMIERE.projecteur.force);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
const {
  OMBRES,
  BLASON_SCORE,
  OR_VEDETTE,
  CRANS_BOT,
  SUIVI_PRO,
  BALLON_PROCHE_M,
  SECOUSSE,
  BAS_LIBRE,
  SPRINT_COURT,
  SPRINT_LONG,
  VOILE_BORDS,
  FLOU_DEPART,
  BLASON_AVANT_MATCH,
  DEVANT_CAMERA_M,
  PRESSE_M,
  AN_C,
  ECRAN_60_MS,
  ATTENTE_SONS_MS,
} = VUE;
let ombres = '';
function cadreOmbres(nom) {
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
}
cadreOmbres('match');
scene.add(key, key.target);
const contre = [
  [-40, -50],
  [40, 50],
].map(([x, z]) => {
  const l = new THREE.DirectionalLight(LUMIERE.contre.couleur, LUMIERE.contre.force);
  l.position.set(x, 32, z);
  scene.add(l);
  return l;
});
const stadium = buildStadium(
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
const ball = new THREE.Mesh(
  new THREE.SphereGeometry(P.R, 40, 28),
  new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.34 }),
);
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
const blobs = new THREE.InstancedMesh(
  new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false }),
  17,
);
blobs.frustumCulled = false;
scene.add(blobs);
/* ombres douces des trois autres mâts : la signature d'un match de nuit */
const FL = [
    [24, 29],
    [-24, 29],
    [24, -29],
  ].map(([x, z]) => {
    const l = Math.hypot(x, z);
    return [-x / l, -z / l];
  }),
  flT = (() => {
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
const fls = new THREE.InstancedMesh(
  new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5),
  new THREE.MeshBasicMaterial({ map: flT, transparent: true, depthWrite: false, opacity: 0.4, color: 0x02050a }),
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
const ring = ringM(0xf2b705, 0.46, 0.56, 0.95),
  tring = ringM(0xffffff, 0.5, 0.57, 0.85),
  disc = ringM(0xf2b705, 0.02, 0.46, 0.32),
  bring = ringM(0xffffff, 0.17, 0.23, 0.9);
const ag = new THREE.BufferGeometry();
ag.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.95, -0.17, 0, 0.66, 0.17, 0, 0.66], 3));
const arrow = new THREE.Mesh(
  ag,
  new THREE.MeshBasicMaterial({ color: 0xf2b705, side: THREE.DoubleSide, depthWrite: false, transparent: true }),
);
arrow.position.y = 0.03;
arrow.visible = false;
scene.add(arrow);
const ZONE = creerZone(scene, SIM.zoneConseillee);
/* ---------- Équipes ---------- */
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16)),
  gap = (a, b) => {
    const x = rgb(a),
      y = rgb(b);
    return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
  },
  lum = (h) => {
    const c = rgb(h);
    return (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
  };
const ink = (...c) => {
  const s = (k) => Math.min(...c.map((x) => gap(k, x)));
  return s('#ffffff') >= s('#12141c') ? '#ffffff' : '#12141c';
};
/* Maillot complet à partir de cinq choix : numéro lisible et liserés sont déduits. */
function fullKit(k, sponsor, boots, club) {
  const two = k.pat !== 'uni',
    num = ink(k.shirt, ...(two && !/bande|eclair/.test(k.pat) ? [k.mot] : []));
  return {
    ...k,
    club,
    sleeve: k.pat === 'moitie' ? k.mot : k.shirt,
    trim: gap(k.mot, k.shirt) > 60 ? k.mot : num,
    num,
    edge: two ? (num === '#ffffff' ? '#12141c' : '#ffffff') : null,
    stripes: k.pat === 'rayures' ? k.mot : null,
    sash: k.pat === 'bande' ? k.mot : null,
    eclair: k.pat === 'eclair' ? k.mot : null,
    sponsor: sponsor.toUpperCase().slice(0, 11),
    boots,
  };
}
const main = (k) =>
  k.pat === 'moitie' || k.pat === 'rayures' || k.pat === 'cerceaux'
    ? '#' +
      rgb(k.shirt)
        .map((v, i) =>
          Math.round((v + rgb(k.mot)[i]) / 2)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    : k.shirt;
const PAL = [
    '#a3121f',
    '#e03a2f',
    '#e8731f',
    '#f2c81b',
    '#1f7a43',
    '#3fb56b',
    '#7ec4ee',
    '#1d3f8f',
    '#17264d',
    '#6d3aa8',
    '#e58ab5',
    '#6e1f35',
    '#17181f',
    '#6b7280',
    '#c9cdd6',
    '#f4f5f7',
  ],
  PATS = { uni: 'Uni', rayures: 'Rayures', cerceaux: 'Cerceaux', bande: 'Bande', moitie: 'Moitié', eclair: 'Éclair' };
const CLUB0 = {
  name: 'LES POTES',
  kit: { shirt: '#a3121f', pat: 'uni', mot: '#f2c81b', shorts: '#17181f', socks: '#a3121f' },
};
if (!C.club || !C.club.kit) C.club = JSON.parse(JSON.stringify(CLUB0));
C.cups = C.cups || 0;
let kitAdverse = null; // tenue portée par l'adversaire, changée si elle ressemble à la nôtre
let KIT = [],
  GK = [],
  foe = K.CUP.CLUBS.rivage;
const cname = () => C.club.name.trim() || 'MON CLUB',
  abbr = () =>
    cname()
      .replace(/^(LES|LE|LA|FC|AS|RC|US) /, '')
      .replace(/[^A-ZÀ-Ü0-9]/g, '')
      .slice(0, 3) || 'CLB';
/* Notre club, tel que le blason le demande. */
const nous = () => ({ name: cname(), ab: abbr(), kit: C.club.kit });
let lieu = DOMICILE;
/* Le public est-il pour cette équipe ? En finale, il est partagé : chaque camp a les siens. */
const chez = (equipe) => lieu === NEUTRE || (equipe === 0) === (lieu === DOMICILE);
const annonceLieu = () =>
  lieu === DOMICILE ? '' : (lieu === NEUTRE ? STADES.finale.nom : 'À l’extérieur : ' + STADES[foe.id].nom) + '\n';
/* Contraste garanti : l'adversaire passe en tenue extérieure si les couleurs se ressemblent, les gardiens se distinguent des deux équipes. */
function setKits() {
  const m = C.club.kit,
    a = main(m);
  let f = foe.kit;
  if (gap(main(f), a) < 150) {
    const o = [
      ['#f4f5f7', '#23344f'],
      ['#17181f', '#f2c81b'],
      ['#f2c81b', '#17181f'],
    ].sort((x, y) => gap(y[0], a) - gap(x[0], a))[0];
    f = gap(main(foe.ext), a) >= 150 ? foe.ext : { shirt: o[0], pat: 'uni', mot: o[1], shorts: o[0], socks: o[0] };
  }
  kitAdverse = f;
  KIT = [fullKit(m, cname(), '#f2f4f6', nous()), fullKit(f, foe.name, '#22262e', foe)];
  const b = main(f),
    c = ['#2fae5b', '#f07b1a', '#e7d21c', '#8a4fc9', '#38bdc9'].sort(
      (x, y) => Math.min(gap(y, a), gap(y, b)) - Math.min(gap(x, a), gap(x, b)),
    );
  GK = [0, 1].map((i) =>
    fullKit(
      { shirt: c[i], pat: 'uni', mot: '#17181f', shorts: '#17181f', socks: c[i] },
      i ? foe.name : cname(),
      KIT[i].boots,
      i ? foe : nous(),
    ),
  );
  const q = document.querySelectorAll('#sb .t0,#sb .t1');
  q[0].innerHTML = imageBlason(nous(), BLASON_SCORE) + abbr();
  q[1].innerHTML = foe.ab + imageBlason(foe, BLASON_SCORE);
  q[0].style.borderColor = lum(a) < 0.12 ? m.mot : a;
  q[1].style.borderColor = lum(b) < 0.12 ? '#e9edf5' : b;
}
setKits();
function theme() {
  const a = C.club.kit,
    c = lum(a.shirt) < 0.13 ? (lum(a.mot) < 0.13 ? '#3a4358' : a.mot) : a.shirt,
    r = document.documentElement.style;
  r.setProperty('--club', c);
  r.setProperty('--clubink', ink(c));
}
theme();
/* Nos coéquipiers ; ceux d'en face viennent de leur club. */
const PARTENAIRES = ['BRIVEAU', 'SANKHO', 'TAVERNEL', 'ROSCARD', 'LEVANTI', 'OUMAREK', 'BASTIDE', 'VERCOUR'];
const nomJoueur = (p) => (p.team ? foe.joueurs : PARTENAIRES)[p.slot];
const CH = ['a', 'b', 'c', 'd', 'b', 'a', 'd', 'c'];
let figs = [],
  w = null,
  inp = { mx: 0, mz: 0, sprint: false },
  state = 'menu',
  menuFig = null,
  ex = 0.15;
const numOf = (p) => (p.isHuman ? C.num : p.num === +C.num && p.team === 0 ? p.num + 20 : p.num);
const dispose = (f) => {
  scene.remove(f.root);
  f.kitMat.map.dispose();
  f.kitMat.dispose();
  if (f.kitFar) f.kitFar.dispose();
  f.meshes[0].skeleton.dispose();
  f.rendre();
};
/* place du visage dans la liste, pour qu'aucun coéquipier n'ait la même tête que le joueur */
function visageBot(p) {
  const rang = (slot) =>
    ((slot * 3 + p.team * 5) % 8) + (C.mix === 'f' || (C.mix === 'x' && (slot + p.team) % 2) ? 8 : 0);
  const mien = VIS.actif() ? -1 : 'abcdefghijklmnop'.indexOf(C.char);
  return autre(p.team === 0 && rang(p.slot) === mien ? rang(+C.pos) : rang(p.slot));
}
/* ---------- Tailles et poids ---------- */
const GAB = SIM.gabarit;
const estFemme = (v) => !!v && String(v.h)[0] === 'f'; // rien tant que les visages se chargent
/* Le poids réglé avec le visage enregistré vaut aussi pour le corps, tant qu'on n'a pas choisi mieux ici. */
const partDuVisage = () => (VIS.actif() ? +VIS.actif().f.poids || 0 : 0);
function gabaritMoi() {
  const femme = estFemme(moi());
  const f = partDuVisage();
  if (C.gab && C.gab.f === f) return { cm: C.gab.cm, kg: C.gab.kg, femme };
  const { cm } = C.gab || GAB.habituel(C.prof, femme);
  return { cm, kg: GAB.poidsPour(C.prof, femme, cm, f), femme };
}
const graineDe = (texte) => [...texte].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 2147483647, 7);
/* Tiré au hasard une fois pour toutes : le même joueur garde sa taille d'un match à l'autre. */
function gabaritBot(p, ami) {
  const femme = estFemme(ami ? ami.v : visageBot(p));
  const g = GAB.tireGabarit(p.prof, femme, tirage(graineDe('place ' + p.slot + (p.team ? foe.id : 'moi')) + 1));
  if (ami) g.kg = GAB.poidsPour(p.prof, femme, g.cm, +ami.v.f.poids || 0);
  return { ...g, femme };
}
const corpsDe = (prof, g, crans) => {
  const part = GAB.corpulence(prof, g.femme, g);
  return { cm: g.cm, corpulence: crans ? Math.round(part * crans) / crans : part };
};
/* Visages enregistrés : joueurs de champ d'abord, gardien en dernier. Rend une table « équipe:place ». */
function placeAmis() {
  const places = new Map();
  for (const t of [0, 1]) {
    const libres = [7, 6, 5, 4, 3, 2, 1, 0].filter((s) => t || s !== +C.pos);
    VIS.bots(t ? 'adv' : 'eq')
      .slice(0, libres.length)
      .forEach((ami, i) => places.set(t + ':' + libres[i], ami));
  }
  return places;
}
function gabaritsDuMatch() {
  const amis = placeAmis();
  return [0, 1].map((team) =>
    SIM.BOTMV.map((prof, slot) =>
      !team && slot === +C.pos ? gabaritMoi() : gabaritBot({ team, slot, prof }, amis.get(team + ':' + slot)),
    ),
  );
}
/* p : joueur du match, ou { team, slot, line, num, mv, prof } sur l'accueil ; ami : visage enregistré qui prend sa place */
function figureBot(p, ami, gab) {
  const chaussures = ['#15171b', '#f2f2ee', '#15171b', '#e9e23a', '#ff6b1c', '#1aa3d9', '#f2f2ee'];
  return new Figure({
    gant: p.line === 'G',
    char: CH[(p.slot + p.team * 3) % 8],
    visage: ami ? ami.v : visageBot(p),
    kit: {
      ...(p.line === 'G' ? GK : KIT)[p.team],
      small: true,
      boots: p.vedette ? OR_VEDETTE : chaussures[(p.slot * 5 + p.team * 3) % 7],
      number: ami ? ami.num : numOf(p),
      name: ami ? ami.nom : nomJoueur(p),
    },
    mv: p.mv,
    profil: p.prof,
    ...corpsDe(p.prof, gab, CRANS_BOT),
  });
}
/* ---------- Équipe de l'écran d'accueil ---------- */
/* Hors match, les corps ne reçoivent pas d'ombre : sur iPhone, elle noircissait les torses et les jambes. */
function sansOmbre(f) {
  for (const m of f.meshes) m.receiveShadow = false;
  return f;
}
const equipe = creerEquipe(
  scene,
  (rang) => {
    /* même ordre qu'en match : les visages enregistrés vont d'abord aux joueurs de champ */
    const slot = [7, 6, 5, 4, 3, 2, 1, 0].filter((s) => s !== +C.pos)[rang];
    const prof = SIM.BOTMV[slot];
    const p = { team: 0, slot, line: slot ? '' : 'G', num: slot + 1, mv: SIM.MV[prof], prof };
    const ami = VIS.bots('eq')[rang];
    return sansOmbre(figureBot(p, ami, gabaritBot(p, ami)));
  },
  dispose,
);
const nombreEquipe = () => VIS.bots('eq').length || Infinity;
const cleEquipe = () => JSON.stringify([C.club, C.pos, C.num, C.mix, C.char, C.vis, VIS.cle('eq')]);
/* pendant le chargement, toute l'équipe d'un coup */
function montreTout() {
  const vue = portrait() ? 'portrait' : 'paysage';
  const n = nombreEquipe();
  do equipe.montrer(vue, n, cleEquipe(), 1 / 60);
  while (!equipe.complete(vue, n));
}
function montreEquipe(dt) {
  if (page === 'menu') equipe.montrer(portrait() ? 'portrait' : 'paysage', nombreEquipe(), cleEquipe(), dt);
  else equipe.cacher();
}
function newFigs() {
  figs.forEach(dispose);
  const amis = placeAmis();
  figs = w.players.map((p, i) => {
    const hu = p.isHuman,
      mo = amis.get(p.team + ':' + p.slot),
      f = hu
        ? new Figure({
            gant: p.line === 'G',
            char: corps(),
            visage: moi(),
            kit: {
              ...(p.line === 'G' ? GK : KIT)[p.team],
              small: false,
              boots: '#f2b705',
              number: numOf(p),
              name: C.name,
            },
            mv: p.mv,
            profil: p.prof,
            ...corpsDe(p.prof, p.gab),
          })
        : figureBot(p, mo, p.gab);
    p.label = hu ? C.name : mo ? mo.nom : nomJoueur(p);
    scene.add(f.root);
    f.fx = { dk: 0, ds: 1, hi: 0, sl: 0, hold: 0, thr: 0 };
    return f;
  });
  trierLesTetes();
}
/* Tout ce qu'un match affiche est compilé et envoyé à la puce graphique pendant le chargement : pas de saccade au premier plan rapproché. */
function chauffe() {
  const L = ['a', 'b', 'c', 'd', 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((c, i) => {
    const f = new Figure({
      gant: i === 3,
      char: i < 4 ? c : 'a',
      visage: i < 4 ? null : autre(c),
      kit: { ...KIT[0], small: true, number: 1, name: '' },
      mv: SIM.MV[Object.keys(SIM.MV)[i % 4]],
    });
    f.root.position.set(i - 1.5, 0, -2);
    scene.add(f.root);
    return f;
  });
  ring.visible = disc.visible = arrow.visible = true;
  resize();
  for (const near of [true, false]) {
    for (const f of [...L, menuFig]) f.detail(near);
    R.compile(scene, cam);
    post.render(scene, cam, 0);
  }
  menuFig.detail(true);
  ring.visible = disc.visible = arrow.visible = false;
  L.forEach(dispose);
}
/* Vignette d'un visage : tête et épaules, rendues à part. */
function vignette(v) {
  const n = 128,
    sc = new THREE.Scene(),
    f = new Figure({ char: 'a', visage: v, kit: { ...KIT[0], small: true, number: '', name: '' }, mv: SIM.MV[C.prof] }),
    rt = new THREE.WebGLRenderTarget(n, n),
    c = new THREE.PerspectiveCamera(11.5, 1, 0.1, 20),
    l = new THREE.DirectionalLight(0xffffff, 2.6),
    px = new Uint8Array(n * n * 4);
  l.position.set(-0.6, 1.1, 1.6);
  sc.add(l, l.target, new THREE.HemisphereLight(0xffffff, 0x8a8f9a, 1.5));
  sc.background = new THREE.Color(0.012, 0.02, 0.045);
  sc.add(f.root);
  f.meshes.forEach((m) => (m.receiveShadow = false));
  for (let i = 0; i < 3; i++) f.update({ x: 0, z: 0, vx: 0, vz: 0, fx: 0.22, fz: 1, pose: 'menu', k: 1 }, 1 / 30);
  f.root.updateMatrixWorld(true);
  const h = f.bone('Head', new THREE.Vector3());
  c.position.set(h.x, h.y + 0.09, h.z + 1.55);
  c.lookAt(h.x, h.y + 0.075, h.z);
  const t0 = R.getRenderTarget();
  R.setRenderTarget(rt);
  R.render(sc, c);
  R.readRenderTargetPixels(rt, 0, 0, n, n, px);
  R.setRenderTarget(t0);
  const k = document.createElement('canvas');
  k.width = k.height = n;
  const g = k.getContext('2d'),
    I = g.createImageData(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const a = ((n - 1 - y) * n + x) * 4,
        b = (y * n + x) * 4;
      for (let e = 0; e < 3; e++) I.data[b + e] = 255 * Math.pow(px[a + e] / 255, 1 / 2.2);
      I.data[b + 3] = 255;
    }
  g.putImageData(I, 0, 0);
  rt.dispose();
  f.kitMat.map.dispose();
  f.kitMat.dispose();
  f.meshes[0].skeleton.dispose();
  f.rendre();
  return k.toDataURL('image/jpeg', 0.85);
}
const VIS = creerScan({
  $,
  C,
  save,
  portrait: vignette,
  profils: () => sheet('prof'),
  repos,
  ouvre: () => sheet('scan'),
  ferme: () => {
    sheet('prof');
    VIS.cartes();
    fillMenu();
  },
  redessine: () => {
    if (ready && state === 'menu') buildMenuFig();
  },
});
const moi = () => VIS.actif() || autre(Math.max(0, 'abcdefghijklmnop'.indexOf(C.char))),
  corps = () => ('abcd'.includes(C.char) ? C.char : 'a');
function buildMenuFig() {
  if (menuFig) dispose(menuFig);
  setKits();
  theme();
  menuFig = new Figure({
    gant: isGK(),
    char: corps(),
    visage: moi(),
    kit: { ...(isGK() ? GK : KIT)[0], boots: '#f2b705', number: C.num, name: C.name },
    mv: SIM.MV[C.prof],
    ...corpsDe(C.prof, gabaritMoi()),
  });
  scene.add(sansOmbre(menuFig).root);
}
/* ---------- Son ---------- */

const audio = () => son.start(),
  whistle = (k) => son.sifflet(k === 1 ? 1 : k);
/* ---------- Mesures sur l'appareil ---------- */
const M = { t0: 0, lat: [], ft: [], cpu: 0, n: 0, time: 0, slow: 0 };
let measT = 0;
function measReset() {
  M.t0 = 0;
  M.lat.length = 0;
  M.ft.length = 0;
  M.cpu = M.n = M.time = M.slow = 0;
}
let warm = 0;
function measAdd(ms, cpu) {
  if (warm > 0) {
    warm--;
    return;
  }
  if (ms > 1500) return;
  M.n++;
  M.time += ms;
  M.cpu += cpu;
  if (ms > (capMs || 16.7) * 1.4) M.slow++;
  M.ft.push(ms);
  if (M.ft.length > 18000) M.ft.shift();
}
const med = (a) => {
  if (!a.length) return 0;
  const b = [...a].sort((x, y) => x - y);
  return b[b.length >> 1];
};
function measData() {
  const f = [...M.ft].sort((a, b) => b - a),
    k = Math.max(1, Math.ceil(f.length / 100)),
    worst = f.slice(0, k).reduce((a, b) => a + b, 0) / k,
    S = w ? w.cmdStat : { given: 0, done: 0, lost: 0, waitMax: 0, cut: 0 },
    h = w ? w.hs : { aimed: 0, hit: 0 };
  return [
    ['Images par seconde', M.n ? ((1000 * M.n) / M.time).toFixed(0) : '-'],
    ['Pires moments (1 %)', f.length ? (1000 / worst).toFixed(0) + ' i/s' : '-'],
    ['Maximum permis par le téléphone', capMs ? (1000 / capMs).toFixed(0) + ' i/s' : '-'],
    ['Images en retard', M.n ? ((M.slow / M.n) * 100).toFixed(1).replace('.', ',') + ' %' : '-'],
    ['Niveau de qualité', 5 - ql + ' sur 5'],
    ['Calcul par image', M.n ? (M.cpu / M.n).toFixed(1).replace('.', ',') + ' ms' : '-'],
    [
      'Geste : relâcher → ballon',
      M.lat.length ? med(M.lat).toFixed(0) + ' ms (max ' + Math.max(...M.lat).toFixed(0) + ')' : '-',
    ],
    ['Ordres donnés / perdus / coupés par un adversaire', S.given + ' / ' + S.lost + ' / ' + S.cut],
    ['Passes au joueur visé', h.hit + ' / ' + h.aimed],
    ['Résolution', canvas.width + ' × ' + canvas.height + ' (×' + dpr.toFixed(2) + ')'],
    ['Écran', innerWidth + ' × ' + innerHeight],
  ];
}
const measHTML = () =>
  '<div class="ms">' +
  measData()
    .map(([a, b]) => `<span>${a}</span><b>${b}</b>`)
    .join('') +
  '</div>';
function measLive(dt) {
  const e = $('meas');
  e.hidden = !C.meas || state !== 'play';
  if (e.hidden) return;
  if ((measT -= dt) > 0) return;
  measT = 0.5;
  e.innerHTML = measHTML();
}
async function measCopy(b) {
  const t =
    `${NOM}, version ${VERSION}\n` +
    measData()
      .map((x) => x.join(' : '))
      .join('\n') +
    '\n' +
    window.GARDE.erreurs.map((e) => 'Erreur : ' + e + '\n').join('') +
    navigator.userAgent;
  try {
    await navigator.clipboard.writeText(t);
    b.textContent = 'Mesures copiées';
  } catch (e) {
    b.textContent = "Copie refusée : faites une capture d'écran";
  }
}
/* ---------- Placement des boutons (réglable, par orientation) ---------- */
const BD = BOUTONS_PLACE,
  ori = () => (innerWidth > innerHeight ? 'L' : 'P');
function layout() {
  const o = (C.btn && C.btn[ori()]) || {},
    k = C.bs || 1;
  for (const id in BD) {
    const z = BD[id][2] * k,
      bord = 14 + (BD[id][0] - 14) * k,
      [r, b] = o[id] || [C.left ? innerWidth - bord - z : bord, 10 + (BD[id][1] - 10) * k],
      e = $(id);
    e.style.width = e.style.height = z + 'px';
    e.style.right = cl(r, 0, innerWidth - z) + 'px';
    e.style.bottom = cl(b, 0, innerHeight - z) + 'px';
    e.style.fontSize = (id === 'bSprint' || id === 'bSkill' ? 14 : 15) * Math.sqrt(k) + 'px';
  }
  document.body.classList.toggle('lefty', !!C.left);
}
let editing = false,
  drag = null;
function editButtons(from) {
  editing = true;
  $('opts').hidden = $('end').hidden = true;
  $('pad').hidden = false;
  $('edit').hidden = false;
  $('iSize').value = (C.bs || 1) * 100;
  layout();
  $('eOk').onclick = () => {
    editing = false;
    save();
    $('edit').hidden = true;
    if (from === 'menu') {
      $('pad').hidden = true;
      $('opts').hidden = false;
    } else {
      state = 'play';
      pause();
    }
  };
}
/* ---------- Entrées ---------- */
let far = false,
  jx = 0,
  jy = 0,
  sid = null,
  sx = 0,
  sy = 0,
  spT = false,
  fwd = [0, -1],
  rgt = [1, 0];
const held = { pass: -1, through: -1, cross: -1, shoot: -1 },
  mode0 = {},
  keys = {},
  pp = {};
const stick = $('stick'),
  knob = $('knob');
canvas.addEventListener('pointerdown', (e) => {
  if (state === 'replay') {
    endReplay();
    return;
  }
  if (e.isPrimary && sid !== null) relacheTout(); // seul doigt posé : l'ancien est parti sans prévenir
  if (state !== 'play' || sid !== null || (C.left ? e.clientX < innerWidth * 0.45 : e.clientX > innerWidth * 0.55))
    return;
  sid = e.pointerId;
  sx = e.clientX;
  sy = e.clientY;
  jx = jy = 0;
  stick.style.display = 'block';
  stick.style.left = sx + 'px';
  stick.style.top = sy + 'px';
  knob.style.transform = '';
  try {
    canvas.setPointerCapture(sid);
  } catch (_) {}
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== sid) return;
  let dx = e.clientX - sx,
    dy = e.clientY - sy;
  const r = JOYSTICK.RAYON,
    d = Math.hypot(dx, dy);
  far = d > r * (far ? JOYSTICK.RELACHE : JOYSTICK.A_FOND);
  stick.style.borderColor = far ? '#f2b705' : '';
  if (d > r) {
    dx *= r / d;
    dy *= r / d;
    if (d > r * 2) {
      sx += (e.clientX - sx) * (1 - (r * 2) / d);
      sy += (e.clientY - sy) * (1 - (r * 2) / d);
      stick.style.left = sx + 'px';
      stick.style.top = sy + 'px';
    }
  }
  jx = dx / r;
  jy = dy / r;
  knob.style.transform = `translate(${dx}px,${dy}px)`;
});
function lacheJoystick() {
  far = false;
  stick.style.borderColor = '';
  sid = null;
  jx = jy = 0;
  stick.style.display = 'none';
}
const su = (e) => {
  if (e.pointerId === sid) lacheJoystick();
};
/* Oublie tous les doigts, sans lancer l'action des boutons lâchés. perdus : seulement ceux des boutons encore marqués. */
function relacheTout(perdus) {
  const marques = [...document.querySelectorAll('#pad .btn.down')];
  if (sid !== null) lacheJoystick();
  if (perdus && !marques.length) return;
  for (const b of marques) b.classList.remove('down');
  for (const k in held) held[k] = -1;
  spT = false;
  skAt = -1;
  suite = fleches = '';
  sa.on = false;
  drag = null;
}
canvas.addEventListener('pointerup', su);
canvas.addEventListener('pointercancel', su);
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => e.preventDefault());
const aim = () => {
  const m = Math.hypot(inp.mx, inp.mz);
  return m > 0.2 ? [inp.mx / m, inp.mz / m] : [w.human.fx, w.human.fz];
};
const defending = () =>
    w &&
    (w.human.line === 'G'
      ? !(w.owner && w.owner.team === 0) && (w.mode === 'play' || (w.restart && w.restart.type === 'penalty'))
      : !w.train && w.mode === 'play' && !SIM.ballonPour(w, 0)),
  DEFK = { shoot: 'poke', cross: 'slide' };
let style = null; // 'fin' : enroulé, 'chip' : piqué
let tirA = -1e9,
  motT = 0,
  motS = '';
const mot = (s) => {
  motS = s;
  motT = performance.now() + 900;
};
let gagne = -1e9,
  avaitB = false; // instant où votre joueur vient de récupérer le ballon
function press(k) {
  /* deuxième appui sur TIR juste après le premier : la frappe est reprise, ras de terre, et c'est la durée de ce second appui qui la dose */
  if (k === 'shoot' && state === 'play' && w && performance.now() - tirA < 330) {
    const g = w.human.wind,
      c = g && g.kind === 'shot' ? g.data : w.cmd && w.cmd.type === 'shoot' ? w.cmd : null;
    if (c) {
      if (g) {
        w.human.wind = null;
        w.cmdStat.done--;
      }
      w.cmd = null;
      tirA = -1e9;
      ras = true;
      held.shoot = performance.now();
      mode0.shoot = 'att';
      style = 'ras';
      sa.on = false;
      mot('RAS DE TERRE');
      return;
    }
  }
  /* deuxième appui sur PASSE ou PROF. : même passe, mais levée ; la durée du second appui la dose */
  if (
    (k === 'pass' || k === 'through') &&
    state === 'play' &&
    w &&
    held.shoot < 0 &&
    passA.k === k &&
    performance.now() - passA.t < 300
  ) {
    const g = w.human.wind,
      c = g && g.kind === k ? g.data : w.cmd && w.cmd.type === k ? w.cmd : null;
    if (c) {
      if (g) {
        w.human.wind = null;
        w.cmdStat.done--;
      }
      w.cmd = null;
      passA = { k: '', t: -1e9 };
      lob = k;
      held[k] = performance.now();
      mode0[k] = 'att';
      mot(k === 'pass' ? 'PASSE LEVÉE' : 'PROFONDEUR LOBÉE');
      return;
    }
  }
  /* deuxième appui sur APPEL ou APPEL PROF. : le partenaire doit lever le ballon */
  if (
    (k === 'pass' || k === 'through') &&
    state === 'play' &&
    w &&
    appelA.k === k &&
    performance.now() - appelA.t < 330 &&
    w.owner &&
    w.owner !== w.human &&
    w.owner.team === 0
  ) {
    const a = aim();
    appelA = { k: '', t: -1e9 };
    w.cmd = { type: k, power: 0, ax: a[0], az: a[1], ttl: 0.6, style: null, lob: 1 };
    mot(k === 'pass' ? 'APPEL EN L’AIR' : 'APPEL LOBÉ');
    return;
  }
  /* TIR puis PASSE avant que le ballon parte : feinte de frappe, sortie vers le joystick */
  if (
    k === 'pass' &&
    state === 'play' &&
    w &&
    w.owner === w.human &&
    ((held.shoot >= 0 && mode0.shoot === 'att') || (w.human.wind && w.human.wind.kind === 'shot'))
  ) {
    held.shoot = -1;
    sa.on = false;
    const q = Math.hypot(inp.mx, inp.mz) > 0.35,
      a = aim();
    w.cmd = {
      type: 'skill',
      power: q ? 1 : 0,
      ax: a[0],
      az: a[1],
      ttl: 0.3,
      coupe: 1,
      kind: q && Math.abs(a[0] * w.human.fz - a[1] * w.human.fx) > 0.5 ? 'crochet' : 'feinte',
    };
    mot('FEINTE DE FRAPPE');
    return;
  }
  if (held[k] >= 0 || state !== 'play' || !w) return;
  if (SIM.enAttente(w)) w.cmd = null; // un nouvel ordre remplace celui qui attendait le ballon
  if (DEFK[k] && performance.now() - gagne < 450) return; // un tacle de trop ne devient pas une frappe
  held[k] = performance.now();
  style = null;
  ras = false;
  lob = '';
  if (k === 'shoot') sa.on = false;
  /* def : on défend ; dem : on demande au partenaire ; att : on joue le ballon */
  mode0[k] = defending() ? 'def' : w.owner && w.owner !== w.human && w.owner.team === 0 ? 'dem' : 'att';
  if (mode0[k] === 'def' && DEFK[k]) {
    const a = aim(),
      g = w.human.line === 'G';
    w.cmd = {
      type: g && k === 'shoot' ? 'dive' : DEFK[k],
      power: 0,
      ax: a[0],
      az: a[1],
      raw: Math.hypot(inp.mx, inp.mz) > 0.35,
      ttl: 0.4,
    };
  }
}
const FULL = 850,
  powOf = (k) => Math.min(1, Math.max(0, performance.now() - held[k] - 40) / (ras && k === 'shoot' ? 680 : FULL));
let eplonge = 0,
  ras = false,
  lob = '',
  passA = { k: '', t: -1e9 }, // dernière passe brève, dernier appel : un second appui les change en ballon levé
  appelA = { k: '', t: -1e9 };
function release(k) {
  if (held[k] < 0) return;
  const p = powOf(k);
  held[k] = -1;
  if (state !== 'play' || !w || mode0[k] === 'def' || defending()) return;
  if (mode0[k] === 'dem' && !w.owner && w.passTarget !== w.human) return; // demande arrivée trop tard : pas de frappe à la place
  const a = aim();
  if (!(w.owner && w.owner !== w.human)) M.t0 = performance.now();
  if (k === 'shoot') {
    const rs = ras;
    const e = balaye();
    w.cmd = shotCmd();
    w.cmd.power = p;
    if (rs) w.cmd.style = 'ras';
    else w.cmd.court = p < 0.2 ? 0.16 : p < 0.34 ? 0.09 : 0;
    if (e) {
      w.cmd.eff = e;
      mot((Math.abs(e) > 0.95 ? 'GROS EFFET ' : 'EFFET ') + (e > 0 ? 'À DROITE' : 'À GAUCHE'));
    } else if (eplonge && !rs) {
      w.cmd.plonge = eplonge;
      mot('FRAPPE PLONGEANTE');
    }
    tirA = rs ? -1e9 : performance.now();
    ras = false;
    held.shoot = -1;
    sa.on = false;
    return;
  }
  const lv = lob === k;
  lob = '';
  w.cmd = { type: k, power: p, ax: a[0], az: a[1], ttl: 0.6, style: null };
  if (mode0[k] === 'dem') appelA = { k, t: performance.now() };
  if (lv) w.cmd.lob = 1;
  else if ((k === 'pass' || k === 'through') && p < 0.17 && w.owner === w.human) {
    w.cmd.court = 0.1;
    passA = { k, t: performance.now() };
  } // appui bref : un dixième de seconde pour laisser venir un second
}
const bind = (id, d, u) => {
  const el = $(id);
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (editing) {
      const q = el.getBoundingClientRect();
      drag = { id, x: e.clientX, y: e.clientY, r: innerWidth - q.right, b: innerHeight - q.bottom };
      try {
        el.setPointerCapture(e.pointerId);
      } catch (_) {}
      return;
    }
    el.classList.add('down');
    try {
      el.setPointerCapture(e.pointerId);
    } catch (_) {}
    d();
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== id) return;
    C.btn = C.btn || {};
    const o = (C.btn[ori()] = C.btn[ori()] || {});
    o[id] = [drag.r - (e.clientX - drag.x), drag.b - (e.clientY - drag.y)];
    layout();
  });
  const f = (e) => {
    drag = null;
    if (!el.classList.contains('down')) return;
    el.classList.remove('down');
    u();
  };
  el.addEventListener('pointerup', f);
  el.addEventListener('pointercancel', f);
  el.addEventListener('lostpointercapture', f);
};
const BOUTONS = [
  ['bPass', 'pass'],
  ['bThru', 'through'],
  ['bCross', 'cross'],
  ['bShoot', 'shoot'],
];
/* ordre en attente du ballon : affiché au-dessus du joueur et sur le bouton */
const PRET = { pass: 'PASSE PRÊTE', through: 'PROF. PRÊTE', cross: 'CENTRE PRÊT', shoot: 'TIR PRÊT' };
let prevuVu = '';
for (const [id, k] of BOUTONS)
  bind(
    id,
    () => press(k),
    () => release(k),
  );
/* Visée au doigt : on garde TIR appuyé et on glisse, le viseur suit le pouce dans le but. Sans glisser : visée classique au joystick. */
const sa = { on: false, u: 0, h: 0.3 };
/* Coup de pouce rapide sur le côté au moment de relâcher : effet. La visée reste celle d'avant le geste. */
let trace = [];
function balaye() {
  const n = performance.now(),
    l = trace[trace.length - 1];
  arc = mesArc();
  eplonge = 0;
  if (!l || n - l.t > 110) return Math.abs(arc) > 0.35 && l && n - l.t < 220 ? arc * 0.9 : 0;
  {
    const a = trace.find((q) => l.t - q.t <= 130) || l,
      dy = l.y - a.y,
      vy = dy / Math.max(16, l.t - a.t);
    if (dy > 20 && vy > 0.32 && dy > Math.abs(l.x - a.x) * 1.1) {
      eplonge = cl(vy / 0.9, 0.5, 1);
      sa.on = a.on;
      sa.u = a.u;
      sa.h = a.h;
      style = a.s;
      trace = [];
      return 0;
    }
  }
  const a = trace.find((q) => l.t - q.t <= 130) || l,
    dx = l.x - a.x,
    dy = l.y - a.y,
    v = Math.abs(dx) / Math.max(16, l.t - a.t);
  trace = [];
  if (Math.abs(dx) < 20 || v < 0.32 || Math.abs(dx) < Math.abs(dy) * 1.1) return 0;
  sa.on = a.on;
  sa.u = a.u;
  sa.h = a.h;
  style = a.s;
  return cl(Math.sign(dx) * cl(0.3 + v * 0.62, 0.35, 1.15) + arc * 0.45, -1.35, 1.35);
}
/* courbure du tracé : un geste en arc de cercle donne plus d'effet qu'un geste droit */
let arc = 0;
const mesArc = () => {
  const q = trace;
  if (q.length < 5) return 0;
  const e = q[q.length - 1],
    s = q.find((z) => e.t - z.t <= 260) || q[0],
    i = q.indexOf(s),
    m = q[(i + q.length - 1) >> 1],
    ax = e.x - s.x,
    ay = e.y - s.y,
    l = Math.hypot(ax, ay);
  if (l < 26) return 0;
  return cl((((m.x - s.x) * ay - (m.y - s.y) * ax) / l / l) * 4.5, -1, 1) * (ay < 0 ? -1 : 1);
};
{
  let x0 = 0,
    y0 = 0;
  const e = $('bShoot');
  e.addEventListener('pointerdown', (q) => {
    x0 = q.clientX;
    y0 = q.clientY;
    sa.on = false;
    trace = [{ t: performance.now(), x: x0, y: y0, on: false, u: 0, h: 0.3, s: null }];
  });
  e.addEventListener('pointermove', (q) => {
    if (held.shoot < 0 || editing || mode0.shoot !== 'att') return;
    trace.push({ t: performance.now(), x: q.clientX, y: q.clientY, on: sa.on, u: sa.u, h: sa.h, s: style });
    if (trace.length > 40) trace.shift();
    const dx = q.clientX - x0,
      dy = y0 - q.clientY;
    if (!sa.on && Math.hypot(dx, dy) < 9) return;
    sa.on = true;
    const m = C.man ? 1.35 : 1;
    sa.u = cl(dx / 44, -m, m);
    sa.h = cl(0.2 + (Math.max(0, dy - 4) / 46) * 1.7, 0.15, C.man ? 2.9 : 1.85);
    style = ras ? 'ras' : dy < -26 ? 'chip' : null;
  });
}
function shotCmd() {
  const p = powOf('shoot'),
    a = aim(),
    c = { type: 'shoot', power: p, ax: a[0], az: a[1], ttl: 0.6, style, man: C.man };
  if (sa.on) {
    c.u = sa.u;
    c.h = sa.h;
    const sd = w.dir > 0 ? -1 : 1,
      dx = sd * sa.u * 3 - w.ball.x,
      dz = w.dir * P.HL - w.ball.z,
      l = Math.hypot(dx, dz) || 1;
    c.ax = dx / l;
    c.az = dz / l;
  }
  return c;
}
/* Vignette du but, vue du tireur : gardien, point visé, cercle où partent deux tirs sur trois. */
const gv = $('gv'),
  gc = gv.getContext('2d');
function goalView(on) {
  const s = on ? SIM.shotPlan(w, w.human, { ...shotCmd(), pre: 1 }) : null;
  gv.hidden = !s || s.out;
  if (gv.hidden) return false;
  const W = gv.width,
    H = gv.height,
    k = W / 8.6,
    X = (x) => W / 2 + x * k,
    Y = (y) => H - 26 - y * k,
    sd = w.dir > 0 ? -1 : 1;
  gc.clearRect(0, 0, W, H);
  gc.fillStyle = 'rgba(8,14,26,.88)';
  gc.fillRect(0, 0, W, H);
  gc.fillStyle = 'rgba(66,112,48,.75)';
  gc.fillRect(0, Y(0), W, H - Y(0));
  gc.strokeStyle = 'rgba(255,255,255,.16)';
  gc.lineWidth = 1;
  gc.beginPath();
  for (let i = -11; i < 12; i++) {
    gc.moveTo(X(i * 0.26), Y(0));
    gc.lineTo(X(i * 0.26), Y(2.1));
  }
  for (let i = 1; i < 8; i++) {
    gc.moveTo(X(-3), Y(i * 0.26));
    gc.lineTo(X(3), Y(i * 0.26));
  }
  gc.stroke();
  const g = w.keepers[1];
  if (g) {
    const D = Math.abs(w.dir * P.HL - w.ball.z) || 1,
      q = cl(Math.abs(w.dir * P.HL - g.z) / D, 0, 0.9),
      x = cl(sd * (w.ball.x + (g.x - w.ball.x) / (1 - q)), -4, 4);
    gc.fillStyle = '#f2b705';
    gc.beginPath();
    gc.arc(X(x), Y(1.62), 0.17 * k, 0, 7);
    gc.fill();
    gc.fillRect(X(x - 0.24), Y(1.42), 0.48 * k, 0.72 * k);
    gc.fillRect(X(x - 0.2), Y(0.7), 0.16 * k, 0.7 * k);
    gc.fillRect(X(x + 0.04), Y(0.7), 0.16 * k, 0.7 * k);
  }
  gc.strokeStyle = '#fff';
  gc.lineWidth = 5;
  gc.lineJoin = 'round';
  gc.beginPath();
  gc.moveTo(X(-3), Y(0));
  gc.lineTo(X(-3), Y(2.1));
  gc.lineTo(X(3), Y(2.1));
  gc.lineTo(X(3), Y(0));
  gc.stroke();
  const x = X(cl(s.u * 3, -4.1, 4.1)),
    y = Y(cl(s.ty, 0.05, 2.9)),
    col = s.rx < 0.75 ? '#6fdc7e' : s.rx < 1.25 ? '#ffd23c' : '#ff7a5c';
  gc.save();
  gc.beginPath();
  gc.rect(0, 0, W, H);
  gc.clip();
  gc.strokeStyle = col;
  gc.fillStyle = col + '33';
  gc.lineWidth = 4;
  gc.beginPath();
  gc.ellipse(x, y, Math.max(6, s.rx * k), Math.max(5, s.ry * k), 0, 0, 7);
  gc.fill();
  gc.stroke();
  gc.fillStyle = '#fff';
  gc.beginPath();
  gc.arc(x, y, 5, 0, 7);
  gc.fill();
  gc.restore();
  gc.font = '700 19px "Barlow Condensed",Arial,sans-serif';
  gc.textBaseline = 'middle';
  gc.fillStyle = '#fff';
  gc.textAlign = 'left';
  gc.fillText({ fin: 'PLACÉ', chip: 'PIQUÉ' }[s.style] || 'TENDU', 10, H - 12);
  gc.textAlign = 'right';
  gc.fillStyle = col;
  gc.fillText(s.why || Math.round(s.D) + ' m', W - 10, H - 12);
  return true;
}
bind(
  'bSprint',
  () => (spT = true),
  () => (spT = false),
);
/* GESTE : joystick poussé, le geste part tout de suite ; joystick au centre, un appui bref feinte la frappe ; appui long, on protège le ballon. En défense : épaule. */
let skAt = -1,
  skDone = false;
const raw = () => Math.hypot(inp.mx, inp.mz) > 0.35;
/* Combinaisons : le bouton GESTE est un stick droit. On glisse le pouce dans une ou plusieurs directions, comptées par rapport au sens de course :
   A avant, R arrière, G gauche, D droite. La plus longue suite reconnue part dès qu'on relâche ou qu'on marque un temps. */
const COMBO = {
  AR: 'talonnade',
  RA: 'foulard',
  RAA: 'foulard',
  GD: 'elastico',
  DG: 'elastico',
  AG: 'double',
  AD: 'double',
  RG: 'roulette',
  RD: 'roulette',
  RGA: 'roulette',
  RDA: 'roulette',
  DRG: 'elastico',
  GRD: 'elastico',
};
let suite = '',
  fleches = '',
  sg = null;
const finSuite = () => {
  if (!suite) return;
  const h = w && w.human,
    s = suite;
  suite = '';
  skDone = true;
  if (state !== 'play' || !h || w.owner !== h) return;
  let k = null,
    n = s.length;
  for (; n > 1 && !k; n--) k = COMBO[s.slice(0, n)] || null;
  const last = [...s].reverse().find((c) => c === 'G' || c === 'D'),
    L = [sg.fz, -sg.fx],
    F = [sg.fx, sg.fz],
    V = { A: F, R: [-F[0], -F[1]], G: L, D: [-L[0], -L[1]] };
  const v = k ? V[last || 'A'] : V[s[0]];
  w.cmd = {
    type: 'skill',
    power: 1,
    ax: v[0],
    az: v[1],
    ttl: 0.35,
    kind: k || { A: null, R: 'retour', G: 'crochet', D: 'crochet' }[s[0]],
  };
};
function geste(dx, dy) {
  // un trait du pouce (pixels écran) devient une direction
  const x = rgt[0] * dx - fwd[0] * dy,
    z = rgt[1] * dx - fwd[1] * dy,
    f = x * sg.fx + z * sg.fz,
    l = x * sg.fz - z * sg.fx,
    c = Math.abs(f) > Math.abs(l) ? (f > 0 ? 'A' : 'R') : l > 0 ? 'G' : 'D';
  if (suite[suite.length - 1] !== c || sg.neuf) {
    suite += c;
    fleches += Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '→' : '←') : dy > 0 ? '↓' : '↑';
    sg.neuf = false;
  }
  sg.t = performance.now();
  if (suite.length >= 3) finSuite();
}
function skDown() {
  if (state !== 'play' || !w || skAt >= 0) return;
  if (SIM.enAttente(w)) {
    w.cmd = null;
    mot('ORDRE ANNULÉ');
    return;
  }
  skAt = performance.now();
  skDone = false;
  suite = fleches = '';
  const h = w.human;
  sg = { x: null, y: 0, fx: h.fx, fz: h.fz, t: 0, bouge: false, neuf: false };
  if (h.line === 'G') return;
  if (w.owner !== h && (!w.owner || w.owner.team !== h.team)) {
    const a = aim();
    w.cmd = { type: 'charge', power: 0, ax: a[0], az: a[1], ttl: 0.2 };
    skDone = true;
  }
}
function skUp() {
  if (skAt < 0) return;
  const t = performance.now() - skAt;
  skAt = -1;
  if (state !== 'play' || !w) return;
  if (suite) finSuite();
  else if (!skDone && !sg.bouge && t < 260 && w.owner === w.human) {
    const a = aim(),
      q = raw();
    w.cmd = { type: 'skill', power: q ? 1 : 0, ax: q ? a[0] : 0, az: q ? a[1] : 0, ttl: 0.25 };
  }
  setTimeout(() => {
    if (skAt < 0) fleches = '';
  }, 350);
}
{
  const e = $('bSkill');
  e.addEventListener('pointerdown', (q) => {
    if (sg) {
      sg.x = q.clientX;
      sg.y = q.clientY;
    }
  });
  e.addEventListener('pointermove', (q) => {
    if (skAt < 0 || skDone || !sg || editing || !w || w.owner !== w.human) return;
    if (sg.x === null) {
      sg.x = q.clientX;
      sg.y = q.clientY;
    }
    const dx = q.clientX - sg.x,
      dy = q.clientY - sg.y;
    if (Math.hypot(dx, dy) < 17) return;
    sg.bouge = true;
    sg.x = q.clientX;
    sg.y = q.clientY;
    geste(dx, dy);
  });
}
bind('bSkill', skDown, skUp);
const KP = { KeyJ: 'pass', KeyX: 'pass', KeyI: 'through', KeyL: 'cross', KeyK: 'shoot', Space: 'shoot' },
  typing = (e) => /INPUT|SELECT/.test(e.target.tagName);
addEventListener('keydown', (e) => {
  if (e.repeat || typing(e)) return;
  keys[e.code] = 1;
  if (state === 'replay' && e.code === 'Space') {
    endReplay();
    return;
  }
  if (state !== 'play') return;
  if (KP[e.code]) {
    press(KP[e.code]);
    e.preventDefault();
  }
  if ((e.code === 'KeyU' && held.shoot < 0) || e.code === 'KeyE') skDown();
  if (e.code === 'KeyC') nextCam();
  if (e.code === 'Escape') pause();
  if (e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => {
  keys[e.code] = 0;
  if (KP[e.code]) release(KP[e.code]);
  if (e.code === 'KeyU' || e.code === 'KeyE') skUp();
});
function readInput() {
  let x = jx,
    y = jy,
    s = spT,
    aFond = far;
  const kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.KeyQ || keys.ArrowLeft ? 1 : 0),
    ky = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.KeyZ || keys.ArrowUp ? 1 : 0);
  if (kx || ky) {
    const l = Math.hypot(kx, ky);
    x = kx / l;
    y = ky / l;
    aFond = true;
  }
  if (keys.ShiftLeft || keys.ShiftRight) s = true;
  for (const g of navigator.getGamepads ? navigator.getGamepads() : []) {
    if (!g) continue;
    const a = g.axes[0] || 0,
      b = g.axes[1] || 0;
    if (Math.hypot(a, b) > 0.18) {
      x = a;
      y = b;
      aFond = Math.hypot(a, b) > JOYSTICK.MANETTE;
    }
    {
      const u = g.axes[2] || 0,
        v = g.axes[3] || 0;
      if (Math.hypot(u, v) > 0.6 && w && w.owner === w.human) {
        if (!pp.sd) {
          sg = sg && suite ? sg : { fx: w.human.fx, fz: w.human.fz, t: 0 };
          sg.neuf = true;
          pp.sd = true;
          pp.su = u;
          pp.sv = v;
          geste(u * 20, v * 20);
        } else if (u * pp.su + v * pp.sv < 0.3) {
          pp.su = u;
          pp.sv = v;
          geste(u * 20, v * 20);
        }
      } else pp.sd = false;
    }
    const B = (i) => !!(g.buttons[i] && g.buttons[i].pressed);
    if (B(7)) s = true;
    {
      const v = B(6);
      if (v && !pp.sk) skDown();
      if (!v && pp.sk) skUp();
      pp.sk = v;
    }
    if (held.shoot >= 0) style = B(4) ? 'chip' : B(5) ? 'fin' : style;
    for (const [k, v] of [
      ['pass', B(0)],
      ['shoot', B(1)],
      ['cross', B(2)],
      ['through', B(3)],
    ]) {
      if (v && !pp[k]) press(k);
      if (!v && pp[k]) release(k);
      pp[k] = v;
    }
    break;
  }
  inp.mx = rgt[0] * x - fwd[0] * y;
  inp.mz = rgt[1] * x - fwd[1] * y;
  inp.sprint = s;
  inp.course = aFond;
  if (held.shoot >= 0 && (keys.KeyU || keys.KeyO)) style = keys.KeyO ? 'chip' : 'fin';
  const d = defending();
  if (suite && performance.now() - sg.t > 190) finSuite();
  inp.shield = skAt >= 0 && !sg.bouge && performance.now() - skAt > 220 && !!w && w.owner === w.human;
  /* jauge en cours, ballon au pied : l'adversaire doit insister un peu plus pour le prendre */
  inp.appui = !!w && w.owner === w.human && BOUTONS.some(([, k]) => held[k] >= 0 && mode0[k] === 'att');
  inp.contain = held.pass >= 0 && mode0.pass === 'def' && d;
  inp.rush = held.through >= 0 && mode0.through === 'def' && d;
}
/* ---------- Caméras ---------- */
const cp = new THREE.Vector3(5, 1.6, 6),
  ct = new THREE.Vector3(),
  tp = new THREE.Vector3(),
  tt = new THREE.Vector3();
let fov = 30,
  tf = 30,
  snap = true,
  pd = [0, -1],
  shake = 0;
const flou = creerFlou(R);
const CALME = matchMedia('(prefers-reduced-motion:reduce)').matches; // réglage du téléphone : pas de secousse
const portrait = () => innerWidth / innerHeight < 1.1,
  camMode = () =>
    w && w.human.line === 'G' ? C.camG || 'pro' : C.cam || (portrait() || (w && w.train) ? 'pro' : 'tele');
function nextCam() {
  const o = ['tele', 'pro', 'large'];
  {
    const v = o[(o.indexOf(camMode()) + 1) % 3];
    if (w && w.human.line === 'G') C.camG = v;
    else C.cam = v;
  }
  save();
  banner('Caméra ' + { tele: 'télé', pro: 'joueur', large: 'tactique' }[camMode()], '', 0.8);
  snap = true;
}
/* tirs au but : votre joueur n'est ni le tireur ni le gardien visé ; la caméra se place derrière le tireur */
const joueSeance = () =>
  (w.restart && w.restart.taker === w.human) || (w.human.line === 'G' && w.so.live && w.so.T !== w.human.team);
const vueTireur = () => w.so && w.so.i > 0 && !(w.human.line === 'G' && w.so.T !== w.human.team);
let dos = 0;
const { portrait: PV, paysage: PH } = VUES.joueur;
let zk = 0.5,
  vit = 0, // part de sprint, 0 à 1, plus forte quand il dure
  pointe = 0, // départ de sprint, 0 à 1 : flou seulement, la caméra ne tremble pas
  epuise = 0; // part de fatigue visible, 0 à 1
function camera(b, h, dt, t) {
  vit = damp(
    vit,
    state === 'play' && w && w.mode === 'play' && (h.sprinting || h !== w.human)
      ? cl((Math.hypot(h.vx, h.vz) - EFFET_SPRINT.debut) / EFFET_SPRINT.etendue, 0, 1) *
          (SPRINT_COURT + SPRINT_LONG * SIM.effortLong(h))
      : 0,
    2.6,
    dt,
  );
  const part = state === 'play' && w && w.mode === 'play' && h.sprinting && Math.hypot(h.vx, h.vz) > 2;
  pointe = damp(pointe, part ? SIM.departDe(h) : 0, part ? 9 : 5, dt);
  const enJeu = state === 'play' && w && !w.train && h === w.human;
  epuise = damp(epuise, enJeu ? SIM.fatigueDe(h) : 0, enJeu ? 1.6 : 6, dt);
  const po = portrait();
  const tireur = !!w && state === 'play' && vueTireur();
  if (state === 'menu' || !w) {
    const cadre = page === 'moi' && $('moi').classList.contains('gabarit') ? 'gabarit' : page;
    const visage = VIS.enPied() ? 'enPied' : VIS.essai() ? 'visage' : 'scan';
    const V = [...(CADRES_MENU[cadre === 'scan' ? visage : cadre] || CADRES_MENU.autre)[po ? 'portrait' : 'paysage']];
    if (page === 'menu' && po && nombreEquipe() === 1) V[4] = MENU_SEUL;
    const a = page === 'menu' && po ? Math.sin(t * 0.16) * 0.06 : 0.1 + Math.sin(t * 0.16) * 0.09,
      [d, hy, ly, fv, nx, ny] = V,
      H = Math.tan(fv * 0.00873) * d,
      rx = Math.cos(a),
      rz = -Math.sin(a),
      o = (-nx * H * innerWidth) / innerHeight;
    tp.set(Math.sin(a) * d + rx * o, hy - ny * H, Math.cos(a) * d + rz * o);
    tt.set(rx * o, ly - ny * H, rz * o);
    tf = fv;
  } else if (state === 'replay') {
    const g = rp.side * P.HL;
    tp.set(rp.cx * 13.5, 3.1, g - rp.side * 15);
    tt.set(b.x * 0.82, 0.75 + b.y * 0.4, b.z * 0.72 + g * 0.28);
    const d = tp.distanceTo(tt);
    tf = cl((po ? 620 : 430) / d, 24, po ? 62 : 46);
  } else if (w.mode === 'goal' && w.modeT < 3.3 && w.shotBy) {
    const s = w.shotBy;
    tp.set(s.x * 0.72, 1.9, s.z + (s.z > 0 ? -1 : 1) * 7.5);
    tt.set(s.x, 1.15, s.z);
    tf = po ? 44 : 32;
  } else if (
    tireur ||
    (w.restart &&
      w.restart.taker === h &&
      (w.restart.type === 'penalty' || (w.restart.type === 'cf' && w.restart.wall)))
  ) {
    /* tirs au but : cadre fixe sur le point de penalty, le ballon part sans que la caméra bouge */
    const o = tireur ? { x: 0, z: 9 - P.HL } : b,
      g = tireur ? -P.HL : w.dir * P.HL,
      dx = -o.x * 0.6,
      dz = g - o.z,
      l = Math.hypot(dx, dz) || 1;
    /* un bot prend son élan : la caméra recule pour le montrer en entier */
    const elan = tireur && (w.restart ? w.restart.taker : w.shotBy) !== h,
      recul = elan ? VUES.penalty.reculElan : VUES.penalty.recul,
      cote = elan && po ? 0.4 : 1.5;
    const sd = C.left ? 1 : -1,
      ox = (-dz / l) * sd,
      oz = (dx / l) * sd;
    tp.set(o.x - (dx / l) * recul - ox * cote, 3.1, o.z - (dz / l) * recul - oz * cote);
    tt.set(o.x + (dx / l) * 9 - ox * 0.2, 0.9, o.z + (dz / l) * 9 - oz * 0.2);
    tf = po ? 52 : 36;
  } else if (camMode() === 'tele') {
    const a = po ? 6 : C.left ? 12 : 1.5,
      q = po ? 6 : C.left ? 1.5 : 12,
      z = cl(cl(cl(b.z + cl((h.z - b.z) * 0.42, -8, 8), -28, 28), h.z - q, h.z + a), -34, 34),
      x = b.x + cl((h.x - b.x) * 0.4, -6, 6);
    const pr = cl((Math.max(x, h.x) - 4) / 17, 0, 1);
    tf =
      (po
        ? VUES.tele.champ.portrait
        : (innerHeight < 360 ? VUES.tele.champ.petit : VUES.tele.champ.paysage) + Math.max(0, x) * 0.14) -
      (po ? 4 : 2.6) * vit +
      (po ? 5 : 4) * pr;
    /* le joueur et le ballon restent toujours cadrés, même collés à la touche du côté de la caméra */
    const hf = tf * 0.00873,
      mg = po ? 0.36 : 0.42,
      bas = (p) => Math.atan2(VUES.tele.hauteur, VUES.tele.recul - p.x) - Math.atan(mg * Math.tan(hf)),
      T0 = Math.atan2(11.85, VUES.tele.recul - (cl(x, -14, 14) * 0.62 - 1.9)),
      T = Math.max(T0, bas(h), Math.abs(b.x - h.x) < 13 ? bas(b) - 0.02 : 0),
      lg = ((Math.tan(hf) * innerWidth) / innerHeight) * Math.hypot(VUES.tele.recul - h.x, VUES.tele.hauteur) * 0.72,
      zz = cl(z, h.z - lg, h.z + lg);
    tp.set(VUES.tele.recul, VUES.tele.hauteur, zz * (0.9 + 0.1 * pr));
    tt.set(VUES.tele.recul - 11.85 / Math.tan(T), 0.75, zz);
  } else if (camMode() === 'large') {
    const A = w.dir,
      q = cl(b.z * -A, -34, 30);
    /* recul : le joueur reste au-dessus des boutons, même loin derrière le ballon (gardien) */
    const m = po ? 4 : h.line === 'G' ? 5 : 13,
      recul = po ? 5 : 6.5,
      cx = cl(b.x * 0.6, h.x - m, h.x + m),
      hz = h.z * -A,
      q2 = cl(q, hz - recul, hz + (po ? 9 : 7));
    tp.set(po ? cx : cx * 0.85, VUES.large.hauteur, (q2 + VUES.large.recul) * -A);
    tt.set(cx, 0, (q2 - 3) * -A);
    tf = (po ? VUES.large.champ.portrait : VUES.large.champ.paysage) - 4 * vit;
  } else if (h.line === 'G' && camMode() === 'pro') {
    const g = -w.dir * P.HL;
    /* la cage est masquée : la caméra peut reculer derrière la ligne ; plus loin et plus haut en vertical */
    let z = h.z - w.dir * (po ? 5.4 : 4.2);
    if ((z - g) * w.dir < (po ? -4.6 : -2.6)) z = g - w.dir * (po ? 4.6 : 2.6);
    tf = po ? 62 : 50;
    /* il regarde vers le ballon, mais le gardien reste dans l'image, même en vertical */
    /* en plongeon, on suit le corps et non l'endroit d'où il est parti */
    const lx = h.x + (h.dv && h.dv.ph < 2 ? h.dv.gx : 0),
      px = lx * 0.85,
      recul = Math.max(1.5, Math.abs(h.z - z)),
      bord = Math.tan(tf * 0.00873) * (innerWidth / innerHeight) * 0.5,
      lui = (lx - px) / recul,
      vise = (cl(b.x, -14, 14) * 0.45 + lx * 0.3 - px) / 14;
    tp.set(px, po ? 2.7 : 2.1, z);
    tt.set(px + cl(vise, lui - bord, lui + bord) * 14, po ? -1 : 0.1, z + w.dir * 14);
  } // vue gardien, depuis l'intérieur du but
  else {
    const dx = b.x - h.x,
      dz = b.z - h.z,
      d = Math.hypot(dx, dz),
      k = cl((d - 1.5) / 10, 0, 1);
    const A = w.dir;
    let x = (dx / (d || 1)) * k * 0.75,
      z = ((-A * dz) / (d || 1)) * k * 0.75 - 1;
    if (z > -0.45) z = -0.45;
    z *= -A;
    const l = Math.hypot(x, z);
    x /= l;
    z /= l;
    pd[0] = damp(pd[0], x, 2.4, dt);
    pd[1] = damp(pd[1], z, 2.4, dt);
    const q = Math.hypot(...pd);
    zk = damp(zk, cl(1 - (d - 1.5) / 13, 0, 1), snap ? 1e3 : 1.3, dt);
    dos = damp(dos, cl((-dz * A - 1) / 9, 0, 1), snap ? 1e3 : 1.6, dt); // ballon dans le dos : on recule et on monte
    /* il court vers nous : pas de rapprochement, on recule pour garder le ballon devant lui dans l'image */
    const v0 = Math.hypot(h.vx, h.vz) || 1,
      vers = cl(-(h.vx * pd[0] + h.vz * pd[1]) / (q * v0), -1, 1),
      zoom = vit * cl(1 - 1.6 * Math.max(0, vers), -0.6, 1);
    const D =
        (po ? PV.recul - PV.approche * zk : PH.recul - PH.approche * zk) +
        (po ? 4.5 : 2.5) * dos -
        (po ? PV.sprint : PH.sprint) * zoom,
      Hc =
        (po ? PV.hauteur - PV.descente * zk : PH.hauteur - PH.descente * zk) +
        (po ? 2.4 : 1.2) * dos -
        (po ? 0.8 : 1.3) * zoom; // plus près quand vous avez le ballon, plus large quand il est loin
    tp.set(h.x - (pd[0] / q) * D, Hc, h.z - (pd[1] / q) * D);
    const av = po ? 2.3 + 1.6 * (1 - zk) : innerHeight < 420 ? 4 : 5.2;
    tt.set(h.x + (pd[0] / q) * av + dx * 0.12, 0.7 + 0.25 * zk, h.z + (pd[1] / q) * av + dz * 0.12);
    tf = (po ? PV.champ : PH.champ) + 5 * vit;
  } // en vertical le joueur est cadré plus haut, au-dessus des boutons
  if (
    po &&
    state === 'play' &&
    w &&
    !tireur &&
    h.line !== 'G' &&
    w.mode !== 'goal' &&
    !(w.restart && w.restart.taker === h)
  )
    cadreCote(tp, tt, Math.tan(tf * 0.00873) * (innerWidth / innerHeight), h, b, P.HW, CADRE[camMode()], dt, snap);
  if (po && w && state === 'play' && !tireur && camMode() === 'pro' && w.mode !== 'goal') {
    /* la caméra suit avec un peu de retard : on cadre là où ils seront par rapport à elle */
    const ax = h.vx / SUIVI_PRO,
      az = h.vz / SUIVI_PRO,
      jeu = [{ x: h.x + ax, y: 0, z: h.z + az }];
    if (Math.hypot(b.x - h.x, b.z - h.z) < BALLON_PROCHE_M && b.y < 1.5) jeu.push({ x: b.x + ax, y: 0, z: b.z + az });
    degageBas(tp, tt, Math.tan(tf * 0.00873), jeu, BAS_LIBRE);
  }
  const k = snap ? 1e3 : state === 'replay' ? 9 : camMode() === 'pro' && state === 'play' ? SUIVI_PRO : 3.2;
  cp.x = damp(cp.x, tp.x, k, dt);
  cp.y = damp(cp.y, tp.y, k, dt);
  cp.z = damp(cp.z, tp.z, k, dt);
  ct.x = damp(ct.x, tt.x, k * 1.2, dt);
  ct.y = damp(ct.y, tt.y, k * 1.2, dt);
  ct.z = damp(ct.z, tt.z, k * 1.2, dt);
  fov = snap ? tf : damp(fov, tf, 3, dt);
  snap = false;
  cam.position.copy(cp);
  shake = Math.max(0, shake - dt * 2);
  const secousse = state === 'play' ? SECOUSSE[camMode()] : 1;
  if (shake > 0) {
    cam.position.x += Math.sin(t * 71) * 0.05 * shake * secousse;
    cam.position.y += Math.sin(t * 57) * 0.05 * shake * secousse;
  }
  cam.lookAt(ct);
  if (C.rendu !== '0' && !CALME && state === 'play') balance(cam, t, vit * secousse, epuise * secousse);
  if (Math.abs(cam.fov - fov) > 0.01) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
  const fx = ct.x - cp.x,
    fz = ct.z - cp.z,
    l = Math.hypot(fx, fz) || 1;
  fwd = [fx / l, fz / l];
  rgt = [-fz / l, fx / l];
}
/* ---------- Ralenti ---------- */
/* instant de la touche de balle dans la foulée, pour que le pied soit au ballon à ce moment-là */
const touchOf = (p) =>
  w.owner !== p || p.hands || w.ball.y > 0.4
    ? 0
    : p.cutT > 0 || p.ctlT > 0
      ? 1
      : p.isHuman
        ? Math.max(0, Math.cos((p.dph || 0) * 6.283)) ** 6 * (Math.hypot(p.vx, p.vz) > 0.8 ? 1 : 0)
        : cl((p.touchCd - 0.12) / 0.14, 0, 1);
const HIST = [];
let rp = null,
  recT = 0,
  wantReplay = false;
const histClear = () => {
  while (HIST.length) POOL.push(HIST.pop());
};
const NOMG = {
  crochet: 'Crochet',
  retour: 'Demi-tour',
  pont: 'Grand pont',
  passement: 'Passement de jambes',
  feinte: 'Feinte',
  elastico: 'Élastico',
  roulette: 'Roulette',
  talonnade: 'Talonnade',
  foulard: 'Coup du foulard',
  double: 'Double contact',
};
const SKN = [
    '',
    'crochet',
    'retour',
    'pont',
    'passement',
    'feinte',
    'elastico',
    'roulette',
    'talonnade',
    'foulard',
    'double',
  ],
  POOL = [];
const shot = () => {
  const r = POOL.pop() || {
    b: new Float32Array(3),
    p: Array.from({ length: 16 }, () => new Float32Array(42)),
    k: null,
    goal: 0,
  };
  r.k = null;
  r.goal = 0;
  r.b[0] = w.ball.x;
  r.b[1] = w.ball.y;
  r.b[2] = w.ball.z;
  const P = w.players;
  for (let i = 0; i < P.length; i++) {
    const p = P[i],
      a = r.p[i];
    a[0] = p.x;
    a[1] = p.z;
    a[2] = p.vx;
    a[3] = p.vz;
    a[4] = p.fx;
    a[5] = p.fz;
    a[6] = p.commitT > 0 ? 1 : 0;
    a[7] = p.lean;
    a[8] = p.hands ? 1 : 0;
    a[9] = p.throwing ? 1 : 0;
    a[10] = p.jumpT > 0 ? p.jumpT : 0;
    a[11] = p.fallT > 0 ? 1 : 0;
    a[12] = p.sk ? SKN.indexOf(p.sk.kind) : 0;
    a[13] = p.stag > 0 ? 1 : 0;
    a[14] = p.sgx;
    a[15] = p.sgz;
    a[16] = p.chA > 0 ? 1 : 0;
    a[17] = p.shield ? 1 : 0;
    a[18] = touchOf(p);
    a[34] = p.tap || 0;
    a[35] = p.ap || 0;
    a[36] = p.apx || 0;
    a[37] = p.apz || 0;
    if (p.sk) {
      a[19] = 1 - p.sk.t / p.sk.T;
      a[20] = p.sk.side;
    }
    const v = p.dv;
    a[21] = v ? 1 : 0;
    if (v) {
      a[22] = v.s;
      a[23] = v.gx;
      a[24] = v.gy;
      a[25] = v.hx;
      a[26] = v.hy;
      a[27] = v.A;
      a[28] = v.ext;
      a[29] = v.ph;
      a[30] = v.r || 0;
      a[31] = v.pris ? 1 : 0;
      a[32] = v.ph ? 1 : Math.min(1, v.t / v.D);
      a[33] = v.type === 'face' || v.type === 'haut' ? 1 : 0;
      a[38] = gclip(v);
    }
    a[39] = p.acro ? (p.acro.k === 'retourne' ? 1 : 2) : 0;
    a[40] = p.acro ? p.acro.dy : 0;
    a[41] = p.chestT > 0 ? 1 : 0;
  }
  return r;
};
function record(dt) {
  recT += dt;
  if (recT < 1 / 40) return;
  recT = 0;
  HIST.push(shot());
  if (HIST.length > 300) POOL.push(HIST.shift());
}
function startReplay() {
  let e = HIST.length;
  for (let i = HIST.length - 1; i > 0; i--)
    if (HIST[i].goal) {
      e = Math.min(HIST.length, i + 34);
      break;
    }
  const a = Math.max(0, e - (+C.len > 60 ? 135 : 84)),
    gx = HIST[Math.max(0, e - 60)].b[0];
  rp = { h: HIST.slice(a, e), t: 0, cx: gx > 0 ? -1 : 1, side: w.inGoal || 1, last: -1 };
  if (rp.h.length < 30) {
    rp = null;
    return;
  }
  state = 'replay';
  snap = true;
  figs.forEach((f) => {
    f.act = null;
    f.kp = 0;
    f.fx.dk = 0;
    f.fx.ac = f.fx.ch = f.fx.sp = f.fx.fp = false;
  });
  $('rep').hidden = false;
  $('pad').hidden = true;
  $('rad').hidden = $('bal').hidden = true;
  $('tag').hidden = gv.hidden = true;
}
function endReplay() {
  rp = null;
  state = 'play';
  snap = true;
  histClear();
  $('rep').hidden = true;
  $('pad').hidden = $('rad').hidden = $('tag').hidden = false;
  w.modeT = 0;
  figs.forEach((f) => {
    f.act = null;
    f.kp = 0;
    f.fx.dk = 0;
    f.fx.ac = f.fx.ch = f.fx.sp = f.fx.fp = false;
  });
}
/* ---------- Affichage ---------- */
let note = '',
  cardT = 0;
let bt = 0;
/* seuls ces titres s'affichent en grand ; les autres arrivent en plein jeu et ne doivent pas le cacher */
const GRANDS = /^(BUT|Mi-temps|Fin|Penalty|Tirs au but)/;
/* club : son blason au-dessus du titre */
function banner(a, b, t, club) {
  if (note && /Coup franc|Penalty/.test(a)) {
    b = /^À vous/.test(b) ? b : note; // la consigne passe avant le nom du fautif
    t = 2;
  }
  note = '';
  $('ban').children[0].textContent = a;
  if (club) $('ban').children[0].insertAdjacentHTML('afterbegin', imageBlason(club, BLASON_AVANT_MATCH));
  $('ban').classList.toggle('grand', GRANDS.test(a));
  $('ban').children[1].textContent = b || '';
  $('ban').classList.add('on');
  bt = t || 1.4;
}
const RN = {
  cf: 'Coup franc',
  penalty: 'Penalty',
  touche: 'Touche',
  corner: 'Corner',
  '6m': 'Sortie de but',
  kickoff: "Coup d'envoi",
};
const swing = (i, kind, at, mir) => {
  const by = w.ball.y;
  if (kind === 'shot' && by > 0.5 && by < 1.3 && !w.restart) kind = 'volee';
  if (kind === 'volee') figs[i].play('volee', at, !mir);
  else if (kind === 'tete') figs[i].play('tete', at, mir);
  else figs[i].play(kind === 'pass' || kind === 'through' ? 'pass' : w.kickId & 1 ? 'shot' : 'shot2', at, mir);
  const q = HIST[HIST.length - 1];
  if (q) q.k = [i, kind, mir, at];
};
function events() {
  for (const e of w.events) {
    const r = w;
    if (e.type === 'windup') swing(w.players.indexOf(e.p), e.kind, e.T, e.mirror);
    else if (e.type === 'kick') {
      son.frappe(e.speed, w.ball.x, w.ball.z);
      const i = w.players.indexOf(e.p),
        p = e.p,
        f = figs[i];
      if (p.isHuman && M.t0) {
        const d = performance.now() - M.t0;
        M.lat.push(d);
        M.t0 = 0;
      }
      if (p.acro || (p.jumpT > 0 && w.ball.y > 1.2)) {
      } else if (e.kind !== 'throw' && !e.wound && w.ball.y > 1.35 && p.line !== 'G') swing(i, 'tete', 0.05, false);
      else if (e.kind !== 'throw' && !e.wound) {
        const lx = (w.ball.x - p.x) * p.fz - (w.ball.z - p.z) * p.fx;
        swing(i, e.kind, 0.05, lx > 0.06);
      }
      if (e.kind === 'shot') ex = Math.max(ex, 0.55);
    } else if (e.type === 'but') {
      const tireur = w.lastKicker,
        p = w.shotBy || (tireur && tireur.team === e.team ? tireur : null),
        contre = !p && tireur && tireur.line !== 'G';
      if (e.team === 0 && !w.train) {
        if (e.assist && p) entG[p.slot] = (entG[p.slot] || 0) + 0.12;
        else if (p === w.human && w.shotAssist) entG[w.shotAssist.slot] = (entG[w.shotAssist.slot] || 0) + 0.08;
      }
      banner(
        'BUT !',
        (p ? p.label + ' ' : contre ? 'Contre son camp ' : '') +
          Math.max(1, Math.floor((w.clock / w.halfLen) * 45)) +
          "'" +
          (e.assist ? ' (votre passe)' : ''),
        3,
      );
      ex = chez(e.team) ? 1 : 0.35;
      shake = 1;
      stadium.hit(w.ball.z, w.ball.x, w.ball.y);
      whistle(1);
      if (HIST.length) HIST[HIST.length - 1].goal = 1;
      wantReplay = !w.train && (+C.len > 60 || e.team === 0);
      son.at('filet', w.ball.x, w.ball.z, 1.2);
      if (chez(e.team)) {
        son.foule('but', 1.05, { d: 0.05 });
        son.foule('appl', 0.5, { d: 4.2 });
      } else {
        son.foule('but', 0.24, { lp: 1500, d: 0.1, pan: 0.7 });
        son.foule('boo', 0.55, { d: 1.2 });
      }
    } else if (e.type === 'tabdebut') {
      whistle(2);
      banner('Tirs au but', 'Cinq chacun, puis mort subite', 2.4);
    } else if (e.type === 'tab') {
      banner(
        e.goal ? 'Marqué !' : e.why === 'arret' ? (e.human ? 'Votre arrêt !' : 'Arrêté !') : 'Raté !',
        (e.team === 0 ? cname() : foe.name) + ' : ' + e.s[e.team] + ' sur ' + w.so.r[e.team].length,
        1.7,
      );
      ex = chez(e.goal ? e.team : 1 - e.team) ? 1 : 0.3;
      whistle(1);
      if (e.goal) son.at('filet', w.ball.x, w.ball.z, 1.1);
      if (ex === 1) son.foule('but', 0.95);
      else son.foule('ooh', 0.9);
      if (e.goal) {
        shake = 0.5;
        stadium.hit(w.ball.z, w.ball.x, w.ball.y);
      }
    } else if (e.type === 'restart' && e.so) {
      histClear();
      snap = true;
      w.players.forEach((p, i) => (figs[i].yaw = Math.atan2(p.fx, p.fz)));
      if (e.human) banner('À vous', 'Gardez TIR, glissez, relâchez', 2);
      else if (e.dive) banner("À vous d'arrêter", 'PLONGER au moment du tir', 2);
      else banner(e.tireur.label, e.team === 0 ? cname() : foe.name, 1.6);
    } else if (e.type === 'restart') {
      if (w.train) {
        if (e.rtype === '6m' || e.rtype === 'corner') banner(Math.abs(w.pbx) < 3.6 ? 'Au-dessus' : 'À côté', '', 0.8);
        continue;
      }
      if (e.rtype !== 'kickoff' || w.clock < 1) whistle(1);
      if (e.rtype === 'corner' && chez(e.team)) son.corner();
      if (e.rtype === 'kickoff' && w.clock < 1) {
        banner(
          foe.name + ' (' + (foe.r + (ligOn ? K.LIGUE.AJ[C.lig.d] : 0)) + ')',
          annonceLieu() +
            K.CUP.STY[foe.sty] +
            '\nÀ surveiller : ' +
            w.teams[1][foe.vedette].label +
            (df ? '\nVotre défi : ' + df.t.charAt(0).toLowerCase() + df.t.slice(1) : ''),
          4.2,
          foe,
        );
        snap = true;
        continue;
      }
      if (e.human)
        banner(
          RN[e.rtype],
          e.rtype === 'penalty' || e.rtype === 'cf'
            ? 'À vous : visez, puis TIR ou PASSE'
            : e.rtype === 'touche'
              ? 'À vous : visez, puis REMISE ou LOIN'
              : 'À vous : visez, puis PASSE',
          2,
        );
      else if (e.rtype !== 'kickoff')
        banner(RN[e.rtype], 'Pour ' + (e.team === 0 ? cname() : foe.name), e.rtype === 'penalty' ? 2 : 1);
      snap = e.rtype === 'kickoff';
    } else if (e.type === 'faute') {
      whistle(1);
      snap = false;
      banner(e.pen ? 'Penalty !' : 'Faute', (e.card ? 'Carton jaune pour ' : 'De ') + e.by.label, 1.6);
      note = (e.card ? 'Carton jaune, ' : 'Faute de ') + e.by.label;
      ex = Math.max(ex, 0.7);
      if (e.card) cardT = 2.2;
      if (chez(1 - e.by.team)) son.foule('boo', 0.6, { d: 0.25 });
    } else if (e.type === 'horsjeu') {
      whistle(1);
      banner('Hors-jeu', '', 0.9);
      note = 'Hors-jeu';
    } else if (e.type === 'parade') {
      banner(e.human ? 'Votre parade !' : 'Parade !', '', 1);
      ex = 0.8;
      son.at('gants', w.ball.x, w.ball.z, 1.3);
      son.foule('ooh', w.ball.z * w.dir > 0 ? 1 : 0.6, { d: 0.08 });
      if (chez(w.ball.z * w.dir < 0 ? 0 : 1)) son.foule('appl', 0.75, { d: 0.7 });
    } else if (e.type === 'capte') {
      son.at('gants', w.ball.x, w.ball.z, 1);
      if (chez(e.team)) son.foule('appl', 0.35, { d: 0.3 });
    } else if (e.type === 'arret') {
      banner('Arrêt', '', 0.8);
      ex = 0.5;
      son.at('gants', w.ball.x, w.ball.z, 1);
      if (chez(w.ball.z * w.dir < 0 ? 0 : 1)) son.foule('appl', 0.4, { d: 0.4 });
    } else if (e.type === 'geste') {
      const i = w.players.indexOf(e.p),
        f = figs[i];
      if (e.kind === 'feinte') {
        f.play('shot', 0.3, e.side > 0);
        setTimeout(() => f.cut(), 230);
      } else son.frappe(4, w.ball.x, w.ball.z);
      if (e.won && chez(e.p.team) && Math.random() < 0.6) son.foule('ooh', 0.32, { lp: 3000, d: 0.1 });
      if (e.p.isHuman && !e.won) mot(e.rate ? 'GESTE RATÉ' : NOMG[e.kind].toUpperCase());
      if (e.won && e.p.isHuman) {
        banner(NOMG[e.kind] + ' !', (e.combo > 1 ? 'Enchaînement x' + e.combo + ', d' : 'D') + 'éfenseur éliminé', 0.7);
        ex = Math.max(ex, 0.6);
      }
    } else if (e.type === 'epaule') {
      son.at('corps', e.p.x, e.p.z, 1);
      if (e.human && e.win) banner('Duel gagné', '', 0.7);
      else if (e.lost)
        banner(
          'Duel perdu',
          e.protege ? 'Protéger ne dure pas : passez vite' : 'Gardez GESTE pour protéger le ballon',
          1,
        );
    } else if (e.type === 'choc') {
      if (e.f > 3) son.at('corps', e.p.x, e.p.z, cl(e.f * 0.09, 0.2, 0.7));
    } else if (e.type === 'retrait') {
      if (!w.retroDit) {
        w.retroDit = 1;
        banner('Passe en retrait', 'Le gardien la joue au pied', 1.3);
      }
    } else if (e.type === 'feu') {
      if (e.team === 0) {
        w.feux = (w.feux || 0) + 1;
        banner('En feu !', 'Dix secondes : duels, passes et souffle au maximum', 1.6);
        son.foule(chez(0) ? 'but' : 'boo', 0.5);
        ex = 1;
      } else {
        banner(foe.name + ' en feu', 'Cassez leur rythme : tacles et ballon gardé', 1.6);
        son.foule(chez(1) ? 'but' : 'boo', 0.4);
      }
    } else if (e.type === 'chaine') {
      if (e.team === 0) {
        w.serie = Math.max(w.serie || 0, e.n);
        if (e.n >= 5) {
          mot(e.n + ' PASSES DE SUITE');
          if (e.n % 2) son.foule('ooh', 0.2 + 0.05 * Math.min(8, e.n), { lp: 2600 });
        }
      }
    } else if (e.type === 'passOk') {
      const s = w.owner && w.owner.slot;
      if (s != null && !w.train) entG[s] = (entG[s] || 0) + 0.012;
    } else if (e.type === 'devisse') banner('Dévissé', e.fort ? 'Appui trop long' : 'Mal placé', 1.1);
    else if (e.type === 'poteau' || e.type === 'barre') {
      banner(e.type === 'barre' ? 'Barre !' : 'Poteau !', '', 1.1);
      son.at('poteau', w.ball.x, w.ball.z, 1.6);
      son.foule('ooh', 1.15, { d: 0.1 });
      ex = 0.9;
      shake = 0.5;
    } else if (e.type === 'acro') {
      if (e.p.isHuman) banner(e.k === 'retourne' ? 'Retourné !' : 'Tête plongeante !', '', 0.9);
      ex = Math.max(ex, 0.6);
    } else if (e.type === 'acrorate') {
      son.foule('ooh', 0.5);
      if (e.p.isHuman) banner('Manqué', 'Le ballon est passé', 0.9);
    } else if (e.type === 'acrotir') son.foule('ooh', 0.6);
    else if (e.type === 'tete') son.at('rebond', w.ball.x, w.ball.z, 1, 1.25);
    else if (e.type === 'serie') {
      snap = true;
      histClear();
    } else if (e.type === 'sortie') {
      if (e.team === 0) ex = 0.6;
      const ecart = Math.hypot(Math.max(0, Math.abs(w.ball.x) - P.GW / 2), Math.max(0, w.ball.y - P.GH));
      if (w.shotBy && w.shotBy.team === e.team) son.manque(ecart, chez(e.team) ? 1 : 0.4);
    } else if (e.type === 'tacle' && e.human) banner('Ballon récupéré', '', 0.8);
    else if (e.type === 'block') son.at('corps', w.ball.x, w.ball.z, 0.9, 1.2);
    if (e.type === 'tacle') {
      const p = e.p || w.human;
      son.at(p.commitT > 0 ? 'glisse' : 'corps', p.x, p.z, p.commitT > 0 ? 0.9 : 0.5);
    } else if (e.type === 'mitemps') {
      whistle(2);
      son.foule('appl', 0.7, { d: 0.8 });
      {
        const a = SIM.analyse(w),
          d = (k) => (k === 'droite' ? 'droite' : 'gauche'),
          t = [];
        if (a.eux) t.push(foe.name + ' vous attend maintenant à ' + d(a.eux));
        else if (a.moi)
          t.push(
            {
              dribble: 'Ils ont compris que vous dribblez : ils gardent leurs distances',
              tir: 'Ils sortent plus vite sur vos tirs',
              passe: 'Ils ferment vos lignes de passe',
            }[a.moi],
          );
        if (a.nous && t.length < 1) t.push('Votre équipe se méfie de leur côté ' + d(a.nous));
        banner('Mi-temps ' + w.score.join(' - '), t[0] || '', 3.3);
      }
    } else if (e.type === 'fin') {
      whistle(3);
      son.foule(chez(w.win) ? 'but' : 'appl', chez(w.win) ? 0.9 : 0.6, { d: 1.6 });
      finish();
    }
  }
  w.events.length = 0;
}
let radN = 0;
const SANS_REPONSE = {
  horsjeu: 'VOUS ÉTIEZ HORS-JEU',
  loin: 'TROP LOIN',
  pres: 'TROP PRÈS',
  bouche: 'PASSE COUPÉE : BOUGEZ',
};
let appelVu = null; // dernier appel de balle dont le résultat a été affiché
const rad = $('rad'),
  REP = creerReperes({ carte: rad, point: $('bal') }),
  AIDE = creerAide({ bulle: $('aide'), garder: save });
function conseille(dt, mode) {
  const h = w.human,
    ballon = w.owner === h && w.mode === 'play';
  AIDE.cache(!C.aide || !gv.hidden);
  if (!C.aide || (w.mode !== 'play' && !w.train)) return AIDE.ferme();
  C.vus = C.vus || {};
  AIDE.image(dt, C.vus, {
    mode,
    gardien: h.line === 'G',
    seance: !!w.train,
    ballon: ballon && h.line !== 'G',
    but: ballon && presDuBut(h, w.dir, P.HL),
    presse: ballon && w.players.some((p) => p.team === 1 && Math.hypot(p.x - h.x, p.z - h.z) < PRESSE_M),
    court: Math.hypot(inp.mx, inp.mz) > 0.3,
    zone: !!ZONE.place(),
  });
}
/* couleur visible d'un maillot : celle du motif s'il est presque noir */
const couleurCarte = (k) => (lum(main(k)) < 0.12 ? k.mot : main(k));
const v3 = new THREE.Vector3(),
  tag = $('tag'),
  tagB = tag.querySelector('.jus b'),
  tagM = tag.querySelector('.match b');
const LB = {
  a: ['PASSE', 'PROF.', 'CENTRE', 'TIR'],
  m: ['APPEL', 'APPEL PROF.', 'DEMANDE CENTRE', 'TIRE !'],
  d: ['CONTENIR', 'GARDIEN', 'GLISSÉ', 'DEBOUT'],
  g: ['SE PLACER', 'SORTIR', 'PIEDS', 'PLONGER'],
  h: ['PASSE', 'PROF.', 'LONG', 'DÉGAGER'],
  t: ['REMISE', 'LOIN', '', ''], // à la main, centre et tir n'ont pas de sens
};
let curL = null;
const tx = (e, v) => {
    if (e._v !== v) {
      e._v = v;
      e.textContent = v;
    }
  },
  st = (e, k, v) => {
    const q = '_' + k;
    if (e[q] !== v) {
      e[q] = v;
      e.style[k] = v;
    }
  };
function hud(dt) {
  const m = (w.clock / w.halfLen) * 45,
    lim = w.half * 45,
    mm = Math.min(m, lim);
  tx(
    $('ck'),
    w.train
      ? isGK()
        ? w.hs.saves + '/' + (w.hs.saves + w.hs.conceded)
        : w.hs.goals + '/' + w.hs.shots
      : String(Math.floor(mm)).padStart(2, '0') + ':' + String(Math.floor((mm % 1) * 60)).padStart(2, '0'),
  );
  tx(
    $('sc'),
    w.train
      ? 'SÉANCE'
      : w.score.join(' - ') + (w.so ? ' (' + w.so.r.map((r) => r.filter((x) => x).length).join('-') + ')' : ''),
  );
  {
    const f = w.feu,
      k = w.mom,
      E = $('mom');
    E.hidden = !!w.train || !!w.so;
    if (!E.hidden) {
      st(E.children[0], 'width', Math.round((f[0] > 0 ? f[0] / 10 : k[0]) * 50) + '%');
      st(E.children[1], 'width', Math.round((f[1] > 0 ? f[1] / 10 : k[1]) * 50) + '%');
      E.classList.toggle('f0', f[0] > 0);
      E.classList.toggle('f1', f[1] > 0);
    }
    if (df && state === 'play') {
      const v = Math.min(df.n, df.f(w.hs, w) | 0);
      tx($('dfi'), (dfOk ? '✓ ' : '') + df.t + (df.n > 1 ? ' ' + v + '/' + df.n : ''));
      if (!dfOk && v >= df.n) {
        dfOk = true;
        $('dfi').classList.add('oui');
        banner('Défi réussi', df.t, 1.5);
        son.foule('appl', 0.6);
      }
    }
  }
  /* tant que c'est à vous de jouer, la consigne reste ; elle s'efface dès que vous armez */
  if (w.restart && w.restart.taker === w.human && w.mode === 'restart' && !w.train && !w.so) {
    const arme = BOUTONS.some(([, k]) => held[k] >= 0);
    if (arme) bt = Math.min(bt, 0.01);
    else if (bt < 0.3 && /^À vous/.test($('ban').children[1].textContent)) bt = 0.3;
  }
  if (bt > 0 && (bt -= dt) <= 0) $('ban').classList.remove('on');
  if (state !== 'play') {
    $('bal').hidden = $('aide').hidden = true;
    return;
  }
  if (++radN % 3 === 0)
    REP.miniCarte(w, cam, [couleurCarte(C.club.kit), couleurCarte(kitAdverse)], w.so ? '0' : C.mini, ZONE.place());
  const cel = w.mode === 'goal';
  if (cel) gv.hidden = true;
  const spectateur = !!w.so && !joueSeance();
  $('pad').hidden = tag.hidden = cel || spectateur;
  if (C.repere && !cel && !w.so) REP.ballon(w, cam, SIM.ballonPour(w, 0), camMode() === 'pro');
  else $('bal').hidden = true;
  {
    const r = w.restart;
    $('pad').classList.toggle('clair', !!r && r.taker === w.human && (r.type === 'penalty' || !!r.wall));
  }
  const h = w.human,
    d = defending(),
    mate = w.owner && w.owner !== h && w.owner.team === 0,
    gk = h.line === 'G',
    L =
      w.restart && w.restart.type === 'touche' && w.restart.taker === h
        ? LB.t
        : gk
          ? d
            ? LB.g
            : mate
              ? LB.m
              : LB.h
          : d
            ? LB.d
            : mate
              ? LB.m
              : LB.a;
  {
    const o = w.owner === h;
    if (o && !avaitB && w.mode === 'play' && (curL === LB.d || curL === LB.g)) gagne = performance.now();
    avaitB = o;
  }
  if (L !== curL) {
    curL = L;
    ['bPass', 'bThru', 'bCross', 'bShoot'].forEach((id, i) => {
      const e = $(id);
      e.firstElementChild.textContent = L[i];
      e.classList.toggle('sm', L[i].length > 6);
      e.hidden = !L[i];
    });
  }
  {
    const e = $('bSkill'),
      t =
        gk || mate || L === LB.t || (w.restart && w.restart.taker === h)
          ? ''
          : fleches
            ? fleches
            : d || w.owner !== h
              ? 'ÉPAULE'
              : skAt >= 0 && !skDone
                ? 'PROTÉGER'
                : 'GESTE';
    if (e.dataset.t !== t) {
      e.dataset.t = t;
      e.hidden = !t;
      e.firstElementChild.textContent = t;
      e.classList.toggle('sm', t.length > 6);
    }
  }
  if (w.appel !== appelVu) {
    appelVu = w.appel;
    if (appelVu && appelVu.sourd) mot('IL NE VOUS VOIT PAS');
  }
  if (appelVu && appelVu.echec !== undefined && !appelVu.dit) {
    appelVu.dit = true;
    mot(SANS_REPONSE[appelVu.echec] || 'PASSE IMPOSSIBLE');
  }
  conseille(dt, L === LB.m ? 'appui' : L === LB.d ? 'defense' : L === LB.g ? 'gardien' : '');
  let pk = null;
  if (d)
    for (const k in held)
      if (held[k] >= 0 && mode0[k] !== 'def') {
        if (mode0[k] === 'att') mot('BALLON PRIS');
        held[k] = -1; // ballon perdu pendant l'appui : la frappe est annulée
        sa.on = false;
      }
  for (const k in held) if (held[k] >= 0 && mode0[k] === 'att') pk = k;
  const pe = $('pw');
  pe.classList.toggle('on', !!pk && !mate);
  {
    const v = goalView(pk === 'shoot' && !mate);
    rad.hidden = v;
  }
  if (pk) {
    const q = powOf(pk),
      z = pk !== 'shoot' ? '' : q < 0.3 ? 'mou' : q > 0.74 ? 'trop' : '';
    pe.firstElementChild.style.width = q * 100 + '%';
    if (pe._z !== z) {
      pe._z = z;
      pe.classList.toggle('mou', z === 'mou');
      pe.classList.toggle('trop', z === 'trop');
    }
    pe.classList.toggle('tir', pk === 'shoot');
  }
  v3.set(h.x, 2.15 + h.saut, h.z).project(cam);
  st(
    tag,
    'transform',
    'translate3d(' +
      cl(((v3.x + 1) / 2) * innerWidth, 30, innerWidth - 30).toFixed(1) +
      'px,' +
      cl(((1 - v3.y) / 2) * innerHeight, 60, innerHeight - 20).toFixed(1) +
      'px,0) translate(-50%,-100%)',
  );
  const of = SIM.offsideNow(w, h);
  tag.classList.toggle('off', !!of);
  cardT -= dt;
  $('card').hidden = !(cardT > 0);
  const prevu = SIM.enAttente(w);
  if (prevu !== prevuVu) {
    prevuVu = prevu;
    for (const [id, k] of BOUTONS) $(id).classList.toggle('pret', k === prevu);
  }
  tx(tag.firstElementChild, performance.now() < motT ? motS : of ? 'HORS-JEU' : prevu ? PRET[prevu] : C.name);
  st(tagB, 'width', Math.round(h.jus * 50) * 2 + '%');
  st(tagM, 'width', Math.round(h.stamina * 50) * 2 + '%');
  tag.classList.toggle('vide', !!h.aBout);
}
/* ---------- Figures ---------- */
const O = new THREE.Object3D(),
  ax = new THREE.Vector3(),
  pb = new THREE.Vector3();
function pose(f, p, b, dt, joy) {
  const e = f.fx,
    s = (f.s = f.s || {});
  s.x = p.x;
  s.z = p.z;
  s.vx = p.vx;
  s.vz = p.vz;
  s.fx = p.fx;
  s.fz = p.fz;
  s.ix = state === 'replay' ? undefined : p.ix;
  s.iz = state === 'replay' ? undefined : p.iz;
  s.fixe = p.gk || p.sk;
  s.lookX = b.x;
  s.lookZ = b.z;
  s.lache = !p.throwing;
  if (p.throwing || p.hands) {
    s.lookX = p.x + p.fx * 12;
    s.lookZ = p.z + p.fz * 12;
  }
  s.jump = 0;
  /* mouvements capturés, déclenchés par l'état du joueur : ils marchent aussi au ralenti */
  {
    const bt0 = joy && w && w.shotBy === p,
      J = p.jumpT > 0,
      F = p.fallT > 0,
      v = Math.hypot(p.vx, p.vz),
      A = f.act && f.act.nom;
    const ac = p.acro;
    if (ac && !e.ac) f.joue(ac.k, ((p.x * 7) | 0) & 1);
    e.ac = !!ac;
    s.acy = ac ? ac.dy || 0 : damp(s.acy || 0, 0, 8, dt);
    if (p.chestT > 0 && !e.ch && !f.act) f.play('poitrine', 0.03, ((p.x * 7) | 0) & 1);
    e.ch = p.chestT > 0;
    if (J && !e.jp) f.play(v > 2.6 ? 'tete2' : 'tete', Math.max(0, p.jumpT - 0.3), ((p.x * 7) | 0) & 1);
    e.jp = J;
    if (F && !e.fp) {
      if (v > 2.4 && p.vx * p.fx + p.vz * p.fz > 0.5 * v) f.joue('chute2', ((p.x * 7) | 0) & 1);
      else f.play('chute', 0.385, ((p.x * 7) | 0) & 1);
    }
    e.fp = F; // lancé, il part en avant ; sinon il tombe assis
    if (p.slide && !e.sp && !F) f.joue(((p.x * 13) | 0) & 1 ? 'tacle' : 'tacle2', ((p.z * 7) | 0) & 1);
    e.sp = !!p.slide;
    if (
      (A === 'tacle' || A === 'tacle2') &&
      !p.slide &&
      !f.act.out &&
      ((w && w.owner === p && state !== 'replay') || (v > 2.6 && f.act.t > 1))
    ) {
      f.cut();
      f.act.fo = 0.34;
    } // ballon gagné : il se remet debout en repartant
    if (A === 'chute2' && v > 1.8 && f.act.t > 1.7 && !f.act.out) f.cut();
    if (
      ((A === 'releve' && v > 1.6) ||
        (A === 'tete' && v > 2.2 && !J && f.act.t > 0.72) ||
        (A === 'tete2' && !J && f.act.t > 0.66) ||
        ((A === 'joie' || A === 'joie2' || A === 'poulet') && (v > (bt0 ? 3.6 : 1.6) || !joy))) &&
      !f.act.out
    )
      f.cut();
    /* buteur : il file bras écartés, puis fait sa célébration à lui ; les autres sautent, dansent ou lèvent les bras */
    const bt_ = joy && w && w.mode === 'goal' && w.shotBy === p;
    if (!joy) e.cel = null;
    else if (bt_ && !e.cel)
      e.cel = {
        n:
          C.cel && p.isHuman && C.cel !== 'hasard'
            ? C.cel
            : ['roue', 'salto', 'genoux', 'genoux', 'saut', 'poulet'][(Math.random() * 6) | 0],
        t: 0,
        ok: 0,
        av: Math.random() < 0.65,
      };
    if (e.cel && bt_ && !p.acro) {
      const q = e.cel;
      q.t += dt;
      if (!q.ok && q.t > 0.7 && (v < 3.4 || q.t > 1.25)) {
        q.ok = 1;
        q.g = 1.7;
        if (q.n !== 'genoux')
          f.play(q.n === 'saut' ? 'joie2' : q.n, q.n === 'saut' ? 0.75 : AN_C[q.n], Math.random() < 0.5);
      }
      if (q.ok && q.n === 'genoux') q.g -= dt;
    }
    if (
      joy &&
      !(e.cel && !e.cel.ok) &&
      !(e.cel && e.cel.g > 0 && e.cel.n === 'genoux') &&
      !f.act &&
      !p.acro &&
      v < 1.1 &&
      (e.jw = (e.jw ?? Math.random() * 0.5) - dt) <= 0
    ) {
      {
        const r = Math.random();
        f.play(r < 0.45 ? 'joie2' : r < 0.85 ? 'joie' : 'poulet', 0.5, Math.random() < 0.5);
      }
      e.jw = 0.2 + Math.random() * 0.9;
    }
  }
  const L = Math.abs(p.lean);
  if (p.gk && L > 0.18 && !(e.rise && e.dk > 0.02)) {
    if (e.dk < 0.05) {
      e.hi = b.y > 0.9 ? 1 : 0;
      e.ds = Math.sign(p.lean * p.fz) || 1;
    }
    e.dk = Math.min(1, e.dk + dt * 3);
    e.hold2 = 0.22;
  } else if (e.dk > 0) {
    if (!e.rise && e.dk < 0.45) e.dk = Math.max(0, e.dk - dt * 3);
    else if ((e.hold2 -= dt) <= 0) {
      e.rise = true;
      e.dk = Math.max(0, e.dk - dt * 1.35);
    } else e.dk = Math.min(1, e.dk + dt * 3);
  }
  if (e.dk <= 0.02) {
    e.rise = false;
    if (L <= 0.18) e.dk = 0;
  }
  e.hold = damp(e.hold, p.hands ? 1 : 0, 14, dt);
  e.thr = damp(e.thr, p.throwing ? 1 : 0, 12, dt);
  const terre = !!p.acro || (f.act && /^(tacle|retourne|plongeante|chute)/.test(f.act.nom));
  if (terre) e.joy = 0;
  e.joy = damp(e.joy || 0, joy && !terre && !(f.act && f.act.nom === 'joie') ? 1 : 0, 6, dt);
  s.porte = (w && w.owner === p) || (state === 'replay' && p.tcv > 0.02);
  s.repos =
    w &&
    !(w.restart && w.restart.taker === p) &&
    state !== 'replay' &&
    (w.mode !== 'play' || Math.hypot(b.x - p.x, b.z - p.z) > 15) &&
    !p.gk;
  s.decu = !!(
    w &&
    state !== 'replay' &&
    ((w.mode === 'goal' && p.team !== w.scoredBy) || (w.mode === 'end' && w.win >= 0 && p.team !== w.win))
  );
  s.appel = !!(
    p.run &&
    p.run.kind !== 'court' &&
    w &&
    w.owner &&
    w.owner.team === p.team &&
    w.owner !== p &&
    (p.slot * 37 + (w.kickId | 0) * 13) % 5 < 2
  );
  s.ctl = p.ctlT > 0 && !p.hands && b.y < 1;
  s.pose = null;
  s.k = 0;
  const dv = p.dv;
  if (dv) {
    const m = p.fz < 0 ? -1 : 1,
      q = (s.pg = s.pg || {});
    q.s = dv.s * m;
    q.gx = dv.gx * m;
    q.hx = dv.hx * m;
    q.gy = dv.gy;
    q.hy = dv.hy;
    q.A = dv.A;
    q.ext = dv.ext;
    q.ph = dv.ph;
    q.r = dv.r || 0;
    q.pris = dv.pris;
    q.u = dv.ph ? 1 : dv.u !== undefined ? dv.u : Math.min(1, dv.t / dv.D);
    q.debout = dv.debout !== undefined ? dv.debout : dv.type === 'face' || dv.type === 'haut';
    q.cl = GCL[dv.cl !== undefined ? dv.cl : gclip(dv)];
    s.pose = 'plonge';
    s.k = 1;
    if (dv.pris) e.hold = 1;
    e.dk = 0;
    e.rise = false;
  } else if (e.dk > 0.02) {
    s.pose = 'dive';
    s.k = e.dk;
    s.rise = e.rise;
    s.side = e.ds;
    s.high = e.hi;
  } else if (e.thr > 0.05) {
    s.pose = 'throw';
    s.k = e.thr;
  } else if (e.hold > 0.05) {
    s.pose = 'hold';
    s.k = e.hold;
  } else if (e.cel && !e.cel.ok && e.cel.av && joy) {
    s.pose = 'avion';
    s.k = cl(e.joy * 1.2, 0, 1);
  } else if (e.cel && e.cel.ok && e.cel.n === 'genoux' && e.cel.g > -0.35 && joy) {
    s.pose = 'genoux';
    s.k = cl(Math.min((1.7 - e.cel.g) * 6, (e.cel.g + 0.35) * 3), 0, 1);
  } else if (e.joy > 0.05 && !(f.act && /roue|salto|poulet/.test(f.act.nom))) {
    s.pose = 'joy';
    s.k = e.joy;
  }
  s.gk = !!p.gk;
  s.sk = p.skv || null;
  s.stag = p.stagv || 0;
  s.sgx = p.sgx;
  s.sgz = p.sgz;
  s.chg = p.chv || 0;
  s.shield = p.shv || 0;
  s.touch = Math.max(p.tcv || 0, p.dv ? 0 : p.tpv || 0);
  s.tend =
    p.dv || p.skv || (f.act && (f.act.nom === 'shot' || f.act.nom === 'shot2' || f.act.nom === 'pass'))
      ? 0
      : p.tpv || 0;
  s.ballY = b.y;
  s.appui = p.dv ? 0 : p.apv || 0;
  s.apx = p.apx || 0;
  s.apz = p.apz || 0;
  s.set =
    p.gk && state !== 'replay' && w.owner && w.owner.team !== p.team && !p.dv
      ? p.fixe
        ? 1
        : cl(1.6 - Math.hypot(b.x - p.x, b.z - p.z) / 13, 0, 0.6)
      : 0;
  s.alert = p.gk
    ? cl(1.3 - Math.hypot(b.x - p.x, b.z - p.z) / 26, 0, 1)
    : cl(1.4 - Math.hypot(b.x - p.x, b.z - p.z) / 9, 0, 0.5);
  f.update(s, dt);
}
/* geste du gardien selon la hauteur visée ; près du corps il bloque, loin il détourne */
const GCL = [
  'g_mi',
  'g_solp',
  'g_sol',
  'g_mip',
  'g_buste',
  'g_haut',
  'g_bas',
  'g_genou',
  'g_face',
  'g_prise',
  'g_boxe',
];
function gclip(d) {
  if (d.gc) return d.gc;
  const y = d.Y,
    x = Math.abs(d.X);
  return (d.gc =
    d.type === 'haut'
      ? y > 2.2
        ? 10
        : 9
      : d.type === 'face'
        ? y < 0.5
          ? 6
          : y < 0.95
            ? 7
            : y < 1.75
              ? 8
              : 9
        : d.type === 'pieds'
          ? 1
          : y < 0.5
            ? x < 1.3
              ? 1
              : 2
            : y < 1.05
              ? x < 1.2
                ? 3
                : 0
              : y < 1.55
                ? 4
                : 5);
}
const mv = {},
  YB = new THREE.Vector3(0, 1, 0);
function drawBall(b, dt) {
  if (w && b.spin && dt) ball.rotateOnWorldAxis(YB, cl(b.spin * 0.16, -22, 22) * dt);
  const dx = b.x - pb.x,
    dz = b.z - pb.z,
    d = Math.hypot(dx, dz);
  if (d > 0.0005 && d < 2) {
    ax.set(dz / d, 0, -dx / d);
    ball.rotateOnWorldAxis(ax, d / P.R);
  }
  pb.set(b.x, b.y, b.z);
  ball.position.copy(pb);
}
function marks(list, b) {
  let i = 0;
  for (const p of list) {
    O.position.set(p.x + (p.dv && p.dv.ph < 2 ? p.dv.gx : 0), 0.012, p.z);
    O.scale.setScalar(1.15);
    O.updateMatrix();
    blobs.setMatrixAt(i++, O.matrix);
  }
  O.position.set(b.x, 0.014, b.z);
  O.scale.setScalar(0.42 + b.y * 0.12);
  O.updateMatrix();
  blobs.setMatrixAt(i++, O.matrix);
  blobs.count = i;
  blobs.instanceMatrix.needsUpdate = true;
  let k = 0;
  for (const p of list)
    for (const f of FL) {
      O.position.set(p.x + f[0] * 0.04, 0.008 + k * 0.00004, p.z + f[1] * 0.04);
      O.rotation.set(0, Math.atan2(f[0], f[1]), 0);
      O.scale.set(0.95, 1, 2.5);
      O.updateMatrix();
      fls.setMatrixAt(k++, O.matrix);
    }
  O.rotation.set(0, 0, 0);
  fls.count = k;
  fls.instanceMatrix.needsUpdate = true;
}
/* ---------- Déroulé ---------- */
let lastTrain = false;
let ligOn = false,
  df = null,
  dfOk = false,
  entG = {};
let cupOn = false;
const pick = () => {
  const l = Object.keys(K.CUP.CLUBS).filter((i) => K.CUP.CLUBS[i] !== foe);
  return K.CUP.CLUBS[l[(Math.random() * l.length) | 0]];
};
/* clubs de l'écran du championnat, le nôtre compris */
const clubsLigue = () => ({ ...K.CUP.CLUBS, moi: nous() });
const niveauxLigue = () =>
  Object.fromEntries(Object.entries(K.CUP.CLUBS).map(([id, c]) => [id, c.r + K.LIGUE.AJ[C.lig.d]]));
/* score : [nous, eux] ; renvoie la ligne à afficher en fin de match */
function journeeLigue(score) {
  const saison = C.lig.saison;
  if (joueJournee(saison, score, niveauxLigue(), Math.random)) cloture(C.lig, saison);
  save();
  return bilanJournee(saison);
}
function start(ev, train, cup, lig) {
  ligOn = lig === true;
  setQ(C.ql || 0);
  warm = 24;
  train = train === true;
  cupOn = cup === true;
  lastTrain = train;
  audio();
  C.lig = C.lig || K.LIGUE.fresh();
  foe = cupOn ? K.CUP.CLUBS[K.CUP.foe(C.cup)] : ligOn && C.lig.saison ? K.CUP.CLUBS[adversaire(C.lig.saison)] : pick();
  df = train ? null : K.defi(C.prof, Math.random, C.dfAv, +C.len < 60);
  if (df) C.dfAv = df.id;
  dfOk = false;
  entG = {};
  C.ent = C.ent || {};
  setKits();
  w = SIM.create((Date.now() % 1e6) + 1, {
    humanSlot: +C.pos,
    half: train ? 1e5 : +C.len,
    level: ligOn ? K.LIGUE.LV[C.lig.d] : cupOn && C.cup.n === 2 ? Math.min(2, +C.lv + 1) : +C.lv,
    ent: C.ent,
    ko: cupOn,
    prof: C.prof,
    attr: K.simAttr(C.prof, P0()),
    foe: { r: foe.r + (ligOn ? K.LIGUE.AJ[C.lig.d] : 0), sty: foe.sty, sys: foe.sys, vedette: foe.vedette },
    nous: { sys: C.sys, sty: C.sty },
    train,
    gab: gabaritsDuMatch(),
    offside: C.off && !train,
  });
  newFigs();
  lieu = train
    ? DOMICILE
    : ligOn && C.lig.saison
      ? lieuLigue(C.lig.saison)
      : cupOn
        ? lieuCoupe(C.cup)
        : lieuLibre(Math.random);
  installe();
  stadium.deployer();
  equipe.vider();
  if (menuFig) {
    dispose(menuFig);
    menuFig = null;
  }
  histClear();
  wantReplay = false;
  measReset();
  state = 'play';
  snap = true;
  pd = [0, -1];
  layout();
  for (const i of PG) $(i).hidden = true;
  for (const i of ['sb', 'tools', 'pad', 'rad', 'tag']) $(i).hidden = false;
  $('mom').hidden = train;
  $('dfi').hidden = !df;
  $('dfi').classList.remove('oui');
  try {
    if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
  } catch (e) {}
}
function toMenu() {
  state = 'menu';
  pleine();
  w = null;
  figs.forEach(dispose);
  figs = [];
  buildMenuFig();
  lieu = DOMICILE;
  installe();
  sheet('menu');
  for (const i of ['sb', 'tools', 'pad', 'rad', 'bal', 'aide', 'tag', 'rep', 'mom', 'dfi']) $(i).hidden = true;
  ring.visible = tring.visible = arrow.visible = disc.visible = bring.visible = false;
  snap = true;
  fillMenu();
}
function pause() {
  if (state !== 'play') return;
  gv.hidden = true;
  state = 'pause';
  held.pass = held.through = held.cross = held.shoot = -1;
  const e = $('end');
  e.hidden = false;
  e.innerHTML =
    '<h1>Pause</h1>' +
    avisRendu() +
    '<button class="go" id="x1" type="button">Reprendre</button><details>' +
    $('cmd').innerHTML +
    '</details><button class="alt" id="x3" type="button">Régler les boutons</button><button class="alt" id="x4" type="button">' +
    (C.meas ? 'Masquer' : 'Afficher') +
    ' les mesures</button><button class="alt" id="x2" type="button">Quitter le match</button><h2>Système</h2><div class="seg tac" id="pSys"></div><h2>Consigne</h2><div class="seg tac" id="pSty"></div><p id="pTxt"></p>';
  fillTac('pSys', 'pSty', 'pTxt');
  $('x1').onclick = () => {
    e.hidden = true;
    state = 'play';
  };
  /* le match en cours serait perdu : un premier appui demande confirmation */
  const forfait = ligOn && C.lig.saison && scoreForfait(w.score);
  $('x2').onclick = () => {
    if ($('x2').dataset.sur) {
      if (forfait) journeeLigue(forfait);
      toMenu();
      if (forfait) showLig();
      return;
    }
    $('x2').dataset.sur = 1;
    $('x2').textContent = forfait
      ? `Abandonner : défaite ${forfait.join('-')}. Touchez encore`
      : 'Abandonner ce match ? Touchez encore';
  };
  $('x3').onclick = () => editButtons('pause');
  $('x4').onclick = () => {
    C.meas = !C.meas;
    save();
    state = 'play';
    pause();
  };
}
function finish() {
  qEnd();
  const s = w.hs,
    n = Math.min(10, SIM.rating(w) + (dfOk ? 0.8 : 0)),
    st = P0(),
    ov = K.overall(st),
    { gains } = K.apply(st, C.prof, s, n),
    up = K.overall(st) - ov;
  C.m++;
  C.g += s.goals;
  C.a += s.assists;
  C.sum += n;
  const so = w.so && w.so.r.map((r) => r.filter((x) => x).length);
  let cs = '';
  if (cupOn) {
    cs = K.CUP.play(C.cup, w.win === 0, w.score.join('-') + (so ? ' tab' : ''), Math.random);
    if (cs === 'champion') C.cups++;
  }
  let lg = '';
  const journee = ligOn && C.lig.saison ? journeeLigue(w.score) : '';
  if (ligOn && !journee) {
    lg = K.LIGUE.play(C.lig, w.win === 0 ? 1 : w.win === 1 ? -1 : 0, w.score.join('-'), foe.name);
  }
  let am = '';
  {
    let m = 0;
    for (const k in entG) {
      const v = Math.min(1, (C.ent[k] || 0) * 0.985 + entG[k]);
      if (v - (C.ent[k] || 0) > m && entG[k] > 0.03) {
        m = v - (C.ent[k] || 0);
        am = (w.teams[0][k] || {}).label || '';
      }
      C.ent[k] = +v.toFixed(3);
    }
  }
  const enjeu = journee
    ? journee
    : ligOn
      ? {
          montee: 'Montée en ' + K.LIGUE.NOM[C.lig.d] + ' !',
          descente: 'Descente en ' + K.LIGUE.NOM[C.lig.d],
          maintien: 'Saison finie : maintien en ' + K.LIGUE.NOM[C.lig.d],
          titre: 'Champion de Division 1 !',
        }[lg] ||
        K.LIGUE.NOM[C.lig.d] +
          ' : ' +
          C.lig.pts +
          ' point' +
          (C.lig.pts > 1 ? 's' : '') +
          ' après ' +
          C.lig.j +
          ' match' +
          (C.lig.j > 1 ? 's' : '') +
          ' sur ' +
          K.LIGUE.N
      : '';
  save();
  state = 'end';
  const ps = Math.round((w.poss[0] / (w.poss[0] + w.poss[1] || 1)) * 100),
    gk = isGK();
  setTimeout(() => {
    if (state !== 'end') return;
    for (const i of ['pad', 'rad', 'bal', 'aide', 'tag', 'tools', 'mom', 'dfi']) $(i).hidden = true;
    const e = $('end');
    e.hidden = false;
    const [a, b] = w.score;
    const r = (x, l, y) => `<span class="num">${x}</span><span>${l}</span><span class="num">${y}</span>`;
    e.innerHTML = `${cs === 'champion' ? '<h1 class="tro">Coupe gagnée !</h1>' : ''}<h1>${w.win === 0 ? 'Victoire' : w.win === 1 ? 'Défaite' : 'Match nul'} ${a} - ${b}${so ? `, ${so.join(' à ')} aux tirs au but` : ''}</h1>${enjeu ? `<p class="enj">${enjeu}</p>` : ''}${df ? `<p class="dfi ${dfOk ? 'oui' : ''}">Défi ${dfOk ? 'réussi' : 'manqué'} : ${df.t}${dfOk ? ' (+0,8 sur la note)' : ''}</p>` : ''}${am ? `<p>${am} vous cherchera davantage au prochain match.</p>` : ''}<div class="note"><span class="num">${n.toFixed(1).replace('.', ',')}</span><p>Votre note. ${gk ? `Arrêts : ${s.saves}. Buts encaissés : ${s.conceded}.` : `Buts : ${s.goals}. Passes décisives : ${s.assists}.`} Passes réussies : ${s.passOk} sur ${s.passes}. Ballons récupérés : ${s.tackles + s.inter + s.duels}. Dribbles réussis : ${s.beat} sur ${s.skills}.</p></div><div class="st">${r(w.shots[0], 'Tirs', w.shots[1])}${r(w.onTarget[0], 'Cadrés', w.onTarget[1])}${r(ps + '%', 'Possession', 100 - ps + '%')}${r(w.fouls[0], 'Fautes', w.fouls[1])}${r(w.cards[0], 'Cartons jaunes', w.cards[1])}</div><h2>Progression${up > 0 ? `, général +${up}` : ''}</h2><div id="attrs2"></div><button class="go" id="x1" type="button">${cs ? (cs === 'suite' ? 'Suite de la coupe' : 'Voir le tableau') : ligOn ? 'Suite du championnat' : 'Rejouer'}</button><h2>Mesures sur ce téléphone</h2>${avisRendu()}${measHTML()}<button class="alt" id="x5" type="button">Copier les mesures</button><button class="alt" id="x2" type="button">Menu</button>`;
    attrs('attrs2', gains);
    $('x5').onclick = (e) => measCopy(e.target);
    $('x1').onclick = cs
      ? () => {
          toMenu();
          showCup();
        }
      : ligOn
        ? () => {
            toMenu();
            showLig();
          }
        : start;
    $('x2').onclick = toMenu;
  }, 1800);
}
/* Radar des qualités : trait clair = plafond du profil, plein = niveau actuel. */
function radarSVG(st, p) {
  const ks = K.keys(p),
    c = 66,
    R = 46,
    pt = (i, v) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 3,
        r = R * Math.max(0, (v - 30) / 70);
      return (c + Math.cos(a) * r).toFixed(1) + ',' + (c + Math.sin(a) * r).toFixed(1);
    },
    poly = (f) => ks.map((k, i) => pt(i, f(k))).join(' ');
  return `<svg viewBox="0 0 132 132" role="img" aria-label="Radar des qualités">${[65, 100].map((v) => `<polygon points="${poly(() => v)}" fill="none" stroke="#2b3857"/>`).join('')}<polygon points="${poly((k) => K.PROFILES[p].cap[k])}" fill="none" stroke="#c9d3e6" stroke-dasharray="3 3"/><polygon points="${poly((k) => st.r[k])}" fill="rgba(242,183,5,.35)" stroke="#f2b705" stroke-width="2"/>${ks
    .map((k, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 3;
      return `<text x="${(c + Math.cos(a) * 56).toFixed(0)}" y="${(c + Math.sin(a) * 56 + 4).toFixed(0)}" text-anchor="middle" font-size="10" font-weight="700" fill="#dfe6f2">${K.LABEL[k].slice(0, 3).toUpperCase()}</text>`;
    })
    .join('')}</svg>`;
}
function attrs(id, gains) {
  const st = P0(),
    p = C.prof,
    cap = K.PROFILES[p].cap;
  $(id).innerHTML =
    `<div class="pf">${radarSVG(st, p)}<div><span class="ov num">${K.overall(st)}</span> général, plafond ${Math.round(Object.values(cap).reduce((a, b) => a + b) / 6)}<p>${st.m ? `${st.m} match${st.m > 1 ? 's' : ''} avec ce profil, note moyenne ${(st.sum / st.m).toFixed(1).replace('.', ',')}` : 'Aucun match avec ce profil'}</p>${st.notes.length ? `<div class="nt" role="img" aria-label="Notes des derniers matchs : ${st.notes.join(', ')}">${st.notes.map((n) => `<i style="height:${Math.max(6, ((n - 3) / 7) * 100)}%"></i>`).join('')}</div>` : ''}</div></div>` +
    K.keys(p)
      .map(
        (k) =>
          `<div class="at"><span>${K.LABEL[k]}</span><div class="bar" title="Plafond ${cap[k]}"><i style="width:${st.r[k]}%"></i><u style="left:${cap[k]}%"></u></div><span class="num">${st.r[k]}</span><span class="up">${gains && gains[k] ? '+' + gains[k] : ''}</span></div>`,
      )
      .join('') +
    `<p>Chaque qualité monte avec ce que vous réussissez en match. Même total de départ et même plafond pour les 7 profils.</p>`;
}
const SLOTN = {
  0: 'Gardien',
  1: 'Gauche (déf.)',
  2: 'Droite (déf.)',
  3: 'Milieu gauche',
  4: 'Milieu axial',
  5: 'Milieu droit',
  6: 'Attaque gauche',
  7: 'Attaque droite',
};
$('iProf').innerHTML = Object.entries(K.PROFILES)
  .map(([k, v]) => `<option value="${k}">${v.name}</option>`)
  .join('');
$('iProf').onchange = (e) => {
  C.prof = e.target.value;
  C.pos = String(K.PROFILES[C.prof].slots[0]);
  save();
  fillMenu();
  if (ready) buildMenuFig();
};
function fillMenu() {
  C.offs = C.off ? '1' : '0';
  C.mans = C.man ? '1' : '0';
  C.reps = C.repere ? '1' : '0';
  C.aides = C.aide ? '1' : '0';
  C.zones = C.zone ? '1' : '0';
  $('iName').value = C.name;
  $('iNum').value = C.num;
  $('iProf').value = C.prof;
  $('iPos').innerHTML = K.PROFILES[C.prof].slots.map((v) => `<option value="${v}">${SLOTN[v]}</option>`).join('');
  $('iPos').value = C.pos;
  $('bCup').disabled = $('bLig').disabled = !ready;
  $('bLig').innerHTML =
    'Championnat<small>' +
    (C.lig
      ? 'D' + C.lig.d + (C.lig.saison ? resumeAccueil(C.lig.saison) : C.lig.j ? ', ' + C.lig.pts + ' pts' : '')
      : 'D5') +
    '</small>';
  $('bCup').innerHTML =
    'Coupe<small>' +
    (C.cup && !C.cup.out
      ? K.CUP.ROUND[C.cup.n] + ' contre ' + K.CUP.CLUBS[K.CUP.foe(C.cup)].name
      : C.cups
        ? C.cups + (C.cups > 1 ? ' gagnées' : ' gagnée')
        : '') +
    '</small>';
  $('bTrain').innerHTML = 'Entraînement<small>' + (isGK() ? 'arrêts' : 'tirs') + '</small>';
  $('hClub').textContent = cname();
  $('hSub').textContent = K.PROFILES[C.prof].name + ', ' + SLOTN[C.pos].toLowerCase();
  $('hOv').textContent = K.overall(P0());
  $('hNm').textContent = C.name + ' ' + C.num;
  $('qLv').lastElementChild.textContent = LV[C.lv];
  $('qLen').lastElementChild.textContent = LEN[C.len] || C.len;
  $('car').textContent = C.m
    ? `${C.m} match${C.m > 1 ? 's' : ''}, ${C.g} but${C.g > 1 ? 's' : ''}, note ${(C.sum / C.m).toFixed(1).replace('.', ',')}`
    : 'Aucun match joué';
  VIS.liste();
  for (const [id, k] of [
    ['sLv', 'lv'],
    ['sLen', 'len'],
    ['sOff', 'offs'],
    ['sAim', 'mans'],
    ['sRendu', 'rendu'],
    ['sMix', 'mix'],
    ['sMini', 'mini'],
    ['sRep', 'reps'],
    ['sAide', 'aides'],
    ['sZone', 'zones'],
  ])
    $(id)
      .querySelectorAll('button')
      .forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === String(C[k])));
  attrs('attrs');
  montrerGabarit();
}
const montrerGabarit = creerEcranGabarit(
  $,
  () => ({ profil: C.prof, femme: estFemme(moi()), gab: gabaritMoi(), mv: SIM.MV[C.prof], notes: P0().r }),
  (gab, fini) => {
    C.gab = gab && { ...gab, f: partDuVisage() };
    if (fini) save();
    if (ready) buildMenuFig();
  },
);
$('iName').oninput = (e) => {
  C.name = e.target.value.toUpperCase().slice(0, 12);
  save();
};
$('iNum').oninput = (e) => {
  C.num = cl(parseInt(e.target.value) || 10, 1, 99);
  save();
};
for (const i of ['iName', 'iNum'])
  $(i).onchange = () => {
    if (ready) buildMenuFig();
  };
$('iPos').onchange = (e) => {
  C.pos = e.target.value;
  save();
};
$('sMix').onclick = (e) => {
  const v = e.target.dataset.v;
  if (v) {
    C.mix = v;
    save();
    fillMenu();
  }
};
$('sMini').onclick = (e) => {
  if (e.target.dataset.v) {
    C.mini = e.target.dataset.v;
    save();
    fillMenu();
  }
};
$('sRep').onclick = (e) => {
  if (e.target.dataset.v) {
    C.repere = e.target.dataset.v === '1';
    save();
    fillMenu();
  }
};
$('sZone').onclick = (e) => {
  if (e.target.dataset.v) {
    C.zone = e.target.dataset.v === '1';
    save();
    fillMenu();
  }
};
$('sAide').onclick = (e) => {
  if (e.target.dataset.v) {
    C.aide = e.target.dataset.v === '1';
    if (C.aide) C.vus = {}; // « Oui » redonne tous les conseils
    save();
    fillMenu();
  }
};
$('sAim').onclick = (e) => {
  if (e.target.dataset.v) {
    C.man = e.target.dataset.v === '1';
    save();
    fillMenu();
  }
};
$('sOff').onclick = (e) => {
  if (e.target.dataset.v) {
    C.off = e.target.dataset.v === '1';
    save();
    fillMenu();
  }
};
$('sLv').onclick = (e) => {
  if (e.target.dataset.v) {
    C.lv = e.target.dataset.v;
    save();
    fillMenu();
  }
};
/* ---------- Mon club : nom et maillot ---------- */
let part = 'shirt';
const PARTS = { shirt: 'Maillot', mot: 'Motif', shorts: 'Short', socks: 'Bas' };
const CELS = { hasard: 'Surprise', genoux: 'Genoux', roue: 'Roue', salto: 'Salto', poulet: 'Danse', saut: 'Saut' };
function fillClub() {
  $('cCel').innerHTML = Object.entries(CELS)
    .map(([k, v]) => `<button type="button" data-v="${k}" aria-pressed="${(C.cel || 'hasard') === k}">${v}</button>`)
    .join('');
  $('cCel').onclick = (e) => {
    const q = e.target.closest('button');
    if (q) {
      C.cel = q.dataset.v;
      save();
      fillClub();
    }
  };
  fillTac('cSys', 'cSty', 'cTac');
  const q = C.club.kit;
  $('cName').value = C.club.name;
  $('cPat').innerHTML = Object.entries(PATS)
    .map(([v, n]) => `<button type="button" data-v="${v}" aria-pressed="${q.pat === v}">${n}</button>`)
    .join('');
  $('cPart').innerHTML = Object.entries(PARTS)
    .map(
      ([v, n]) =>
        `<button type="button" data-v="${v}" aria-pressed="${part === v}"><i style="background:${q[v]}"></i>${n}</button>`,
    )
    .join('');
  $('cPal').innerHTML = PAL.map(
    (c, i) =>
      `<button type="button" data-v="${c}" style="background:${c}" aria-label="Couleur ${i + 1}" aria-pressed="${q[part] === c}"></button>`,
  ).join('');
  $('cTro').textContent = C.cups
    ? `${C.cups} coupe${C.cups > 1 ? 's' : ''} gagnée${C.cups > 1 ? 's' : ''}`
    : "Aucune coupe pour l'instant";
}
const PG = ['prof', 'lig', 'menu', 'moi', 'scan', 'opts', 'club', 'cup', 'end'];
let page = 'menu';
function sheet(id) {
  page = id;
  snap = true;
  for (const i of PG) $(i).hidden = i !== id;
  if (id !== 'menu') $(id).scrollTop = 0;
}
$('prof').querySelector('.ok').onclick = () => {
  sheet('moi');
  fillMenu();
};
$('bMoi').onclick = () => sheet('moi');
$('bOpt').onclick = () => sheet('opts');
for (const i of ['moi', 'opts'])
  $(i).querySelector('.ok').onclick = () => {
    document.activeElement && document.activeElement.blur();
    sheet('menu');
    fillMenu();
  };
const LV = ['Facile', 'Normal', 'Difficile'],
  LEN = { 45: '2 × 45 s', 120: '2 × 2 min', 180: '2 × 3 min', 300: '2 × 5 min' };
$('qLv').onclick = () => {
  C.lv = String((+C.lv + 1) % 3);
  save();
  fillMenu();
};
$('qLen').onclick = () => {
  const k = Object.keys(LEN);
  C.len = k[(k.indexOf(String(C.len)) + 1) % k.length];
  save();
  fillMenu();
};
$('sRendu').onclick = (e) => {
  if (e.target.dataset.v) {
    C.rendu = e.target.dataset.v;
    save();
    rendu();
    fillMenu();
  }
};
$('sLen').onclick = (e) => {
  if (e.target.dataset.v) {
    C.len = e.target.dataset.v;
    save();
    fillMenu();
  }
};
$('bClub').onclick = () => {
  sheet('club');
  fillClub();
};
$('cOk').onclick = () => {
  sheet('menu');
  fillMenu();
};
$('cName').oninput = (e) => {
  C.club.name = e.target.value
    .toUpperCase()
    .replace(/[^A-ZÀ-Ü0-9 '\-]/g, '')
    .slice(0, 12);
  save();
};
$('cName').onchange = () => {
  /* ne pas refaire les boutons ici : celui qu'on touche pour quitter le champ disparaîtrait avant de répondre */
  $('cName').value = C.club.name;
  if (ready) buildMenuFig();
};
$('cPat').onclick = (e) => {
  const v = e.target.dataset.v;
  if (v) {
    C.club.kit.pat = v;
    save();
    fillClub();
    if (ready) buildMenuFig();
  }
};
$('cPart').onclick = (e) => {
  const b = e.target.closest('button');
  if (b) {
    part = b.dataset.v;
    fillClub();
  }
};
$('cPal').onclick = (e) => {
  const v = e.target.dataset.v;
  if (v) {
    C.club.kit[part] = v;
    save();
    fillClub();
    if (ready) buildMenuFig();
  }
};
/* ---------- Système de jeu et consigne ---------- */
const SYST = {
  '2-3-2': 'Équilibré : deux pointes et des couloirs tenus.',
  '3-3-1': 'Solide : trois derrière, une seule pointe.',
  '3-2-2': 'Axe fermé, deux pointes, couloirs plus ouverts.',
  '2-4-1': 'Maîtrise du milieu, un meneur derrière la pointe.',
  '2-2-3': 'Offensif : deux ailiers et une pointe, milieu dégarni.',
};
const CONS = {
  '': ['Équilibre', 'ni trop haut, ni trop bas'],
  possession: ['Possession', 'on garde, passes courtes'],
  contre: ['Contre', 'on attend, puis on part vite'],
  pressing: ['Pressing', 'on presse haut, en laissant des espaces derrière'],
  direct: ['Direct', 'on joue long et on tire tôt'],
  bloc: ['Bloc bas', 'on défend près du but'],
};
function fillTac(a, b, t) {
  $(a).innerHTML = Object.keys(SYST)
    .map((k) => `<button type="button" data-v="${k}" aria-pressed="${C.sys === k}">${k}</button>`)
    .join('');
  $(b).innerHTML = Object.entries(CONS)
    .map(([k, v]) => `<button type="button" data-v="${k}" aria-pressed="${(C.sty || '') === k}">${v[0]}</button>`)
    .join('');
  $(t).textContent = SYST[C.sys] + ' Consigne : ' + CONS[C.sty || ''][1] + '.';
  const go = (k, e) => {
    const q = e.target.closest('button');
    if (!q) return;
    C[k] = q.dataset.v;
    save();
    if (w && !w.train) SIM.tactique(w, 0, { sys: C.sys, sty: C.sty });
    fillTac(a, b, t);
  };
  $(a).onclick = (e) => go('sys', e);
  $(b).onclick = (e) => go('sty', e);
}
/* ---------- Coupe ---------- */
function showCup() {
  const U = K.CUP;
  if (!C.cup || (C.cup.out && C.cupSeen)) {
    C.cup = U.fresh(Math.random);
    C.cupSeen = false;
    save();
  }
  const c = C.cup;
  sheet('cup');
  const logo = (i) => imageBlason(i === 'moi' ? nous() : U.CLUBS[i], BLASON_LISTE);
  const nm = (i) => (i === 'moi' ? logo(i) + `<b>${cname()}</b>` : i ? logo(i) + U.CLUBS[i].name : '...');
  $('cupT').innerHTML = U.ROUND.map((n, r) => {
    const t = c.t[r] || [],
      k = [4, 2, 1][r];
    let h = `<h2>${n}</h2>`;
    for (let i = 0; i < k; i++)
      h += `<div class="cm"><span>${nm(t[i * 2])}</span><em class="num">${(c.res[r] && c.res[r][i]) || '-'}</em><span>${nm(t[i * 2 + 1])}</span></div>`;
    return h;
  }).join('');
  $('cupH').textContent =
    c.out === 'champion'
      ? 'Vous avez gagné la coupe !'
      : c.out === 'perdu'
        ? `Éliminé. Vainqueur : ${U.CLUBS[c.t[3][0]].name}`
        : `${U.ROUND[c.n]} contre ${U.CLUBS[U.foe(c)].name}`;
  $('cupGo').textContent = c.out ? 'Nouvelle coupe' : 'Jouer';
  if (c.out) {
    C.cupSeen = true;
    save();
  }
}
function showLig() {
  C.lig = C.lig || K.LIGUE.fresh();
  sheet('lig');
  // une saison commencée avant la version 73 se termine avec ses règles
  if (C.lig.j && !C.lig.saison) return ancienneSaison(C.lig);
  if (!C.lig.saison) {
    C.lig.saison = creerSaison(C.lig.d, Object.keys(K.CUP.CLUBS), Math.random);
    save();
  }
  const s = C.lig.saison;
  const vue = ecranChampionnat(s, clubsLigue(), niveauxLigue());
  const titres = C.lig.titres ? ` · ${C.lig.titres} titre${C.lig.titres > 1 ? 's' : ''}` : '';
  $('ligH').textContent = `${K.LIGUE.NOM[s.division]} · ${vue.titre}${titres}`;
  $('ligP').innerHTML = vue.texte;
  $('ligB').hidden = true;
  $('ligR').innerHTML = vue.corps;
  $('ligI').hidden = false;
  $('ligGo').textContent = vue.bouton;
}
function jouerLigue() {
  if (C.lig.saison && finie(C.lig.saison)) {
    C.lig.saison = null;
    showLig();
  } else start(null, false, false, true);
}
function ancienneSaison(c) {
  const L = K.LIGUE;
  $('ligB').hidden = false;
  $('ligI').hidden = true;
  $('ligGo').textContent = 'Jouer';
  const reste = L.N - c.j,
    man = Math.max(0, L.UP - c.pts);
  $('ligH').textContent = L.NOM[c.d] + (c.titres ? ' · ' + c.titres + ' titre' + (c.titres > 1 ? 's' : '') : '');
  $('ligP').innerHTML =
    `<b class="num">${c.pts}</b> point${c.pts > 1 ? 's' : ''} en ${c.j} match${c.j > 1 ? 's' : ''}. ${man ? `Il en faut ${man} de plus en ${reste} match${reste > 1 ? 's' : ''} pour ${c.d === 1 ? 'le titre' : 'monter'}.` : c.d === 1 ? 'Le titre est assuré.' : 'La montée est assurée.'}${c.d < 5 ? ` Sous ${L.DOWN + 1}, c'est la descente.` : ''}`;
  $('ligB').innerHTML = Array.from({ length: L.N }, (_, i) => {
    const r = c.r[i];
    return `<i class="${r ? (r[2] > 0 ? 'v' : r[2] < 0 ? 'd' : 'n') : ''}" title="${r ? r[0] + ' ' + r[1] : 'à jouer'}">${r ? r[1] : ''}</i>`;
  }).join('');
  $('ligR').innerHTML =
    c.r
      .map((r) => `<div class="cm"><span>${cname()}</span><em class="num">${r[1]}</em><span>${r[0]}</span></div>`)
      .join('') ||
    (c.av
      ? `<p>Saison précédente : ${c.av.pts} points, ${{ montee: 'montée', descente: 'descente', maintien: 'maintien', titre: 'titre' }[c.av.o]}.</p>`
      : '');
}
$('bLig').onclick = showLig;
$('ligBack').onclick = () => {
  sheet('menu');
  fillMenu();
};
$('ligGo').onclick = jouerLigue;
$('bCup').onclick = showCup;
$('cupBack').onclick = () => {
  sheet('menu');
  fillMenu();
};
$('cupGo').onclick = () => {
  if (C.cup.out) showCup();
  else start(null, false, true);
};
$('go').onclick = start;
$('bTrain').onclick = (e) => start(e, true);
$('bEdit').onclick = () => editButtons('menu');
$('iSize').oninput = (e) => {
  C.bs = e.target.value / 100;
  layout();
};
$('eRst').onclick = () => {
  C.bs = 1;
  C.btn = null;
  C.left = false;
  $('iSize').value = 100;
  layout();
};
$('eSide').onclick = () => {
  C.left = !C.left;
  /* les places par défaut changent de côté d'elles-mêmes ; celles choisies à la main, dans les deux sens de l'écran */
  for (const [sens, places] of Object.entries(C.btn || {})) {
    const largeur = sens === ori() ? innerWidth : innerHeight;
    for (const id in places) places[id][0] = largeur - places[id][0] - BD[id][2] * (C.bs || 1);
  }
  layout();
};
/* pendant qu'un pouce tient le joystick, le navigateur n'envoie pas de « click » pour le deuxième doigt */
function auDoigt(e, action) {
  e.addEventListener('pointerdown', (q) => {
    q.preventDefault();
    action();
  });
  e.onclick = (q) => q.detail === 0 && action(); // clavier
}
auDoigt($('bCam'), nextCam);
auDoigt($('bPause'), pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    relacheTout();
    pause();
    son.veille(true);
  } else son.veille(false);
});
/* ---------- Boucle ---------- */
function resize() {
  R.setSize(innerWidth, innerHeight, false);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  snap = true;
}
surveilleEcran({
  ajuste: () => {
    resize();
    layout();
  },
  relache: relacheTout,
});
resize();
layout();
let last = 0,
  acc = 0,
  T = 0,
  slow = 0,
  fast = 0,
  capMs = 0;
const DT = 1 / 120,
  MB = { x: 0.47, y: P.R, z: 0.22 };
/* sons continus : rumeur selon le danger, rebonds, appuis de votre joueur */
let vyP = 0,
  stepP = 0;
function sons(dt) {
  son.cam = cam;
  const p = state === 'play' && w && w.mode !== 'end',
    b = w && w.ball;
  let dg = 0;
  if (p) {
    const o = w.owner,
      T = o ? o.team : w.lastTouchTeam,
      d = 35 - Math.abs(b.z),
      at = (b.z * w.dir > 0 ? 0 : 1) === T;
    dg = at ? cl(1 - (d - 8) / 20, 0, 1) * (T === 0 ? 1 : 0.55) : 0;
    if (w.shotLive) dg = 1;
    if (!o && vyP < -1.6 && b.vy > -0.3 * vyP * 0.3 && b.vy > 0 && b.y < 0.4)
      son.at('rebond', b.x, b.z, cl(-vyP * 0.1, 0.1, 0.8), cl(1.15 + vyP * 0.02, 0.85, 1.15));
    vyP = b.vy;
    const f = figs[w.players.indexOf(w.human)];
    if (f) {
      const q = Math.floor(f.phase * 2),
        v = Math.hypot(w.human.vx, w.human.vz);
      if (q !== stepP && v > 2.2) son.at('pas', w.human.x, w.human.z, cl(v * 0.035, 0.06, 0.28));
      stepP = q;
    }
  }
  son.update(dt, { menu: state === 'menu', pause: state === 'pause', danger: dg, ex });
}
export function tick(dt, adapt) {
  T += dt;
  let b = MB,
    list = [];
  if (state === 'menu') {
    if (menuFig) {
      montreEquipe(dt);
      const ya =
        page === 'club'
          ? 0.12 + Math.max(0, Math.sin(T * 0.45)) ** 0.5 * Math.PI * (Math.sin(T * 0.45) > 0 ? 1 : 0)
          : page === 'scan' && VIS.essai()
            ? 0.1 + Math.sin(T * 0.7) * 0.75
            : 0.2;
      menuFig.update({ x: 0, z: 0, vx: 0, vz: 0, fx: Math.sin(ya), fz: Math.cos(ya), pose: 'menu', k: 1 }, dt);
      {
        const cy = Math.cos(menuFig.yaw),
          sy = Math.sin(menuFig.yaw),
          o = [-0.4, 0.2];
        b = mv;
        mv.x = o[0] * cy + o[1] * sy;
        mv.y = P.R;
        mv.z = -o[0] * sy + o[1] * cy;
      }
      list = [{ x: 0, z: 0 }];
    }
    ex = damp(ex, 0.12, 1, dt);
  } else if (state === 'replay') {
    rp.t += dt * 0.5;
    const f = rp.t * 40,
      i = Math.floor(f),
      n = rp.h.length;
    if (i >= n - 1) {
      endReplay();
    } else {
      const A = rp.h[i],
        B = rp.h[i + 1],
        u = f - i,
        L = (a, b) => a + (b - a) * u;
      for (let j = rp.last + 1; j <= i; j++) {
        const k = rp.h[j].k;
        if (k) {
          const g = figs[k[0]];
          if (k[1] === 'tete') g.play('tete', 0.05, k[2]);
          else if (k[1] === 'volee') g.play('volee', k[3], !k[2]);
          else g.play(k[1] === 'pass' || k[1] === 'through' ? 'pass' : 'shot', k[3], k[2]);
        }
        if (rp.h[j].goal) stadium.hit(rp.h[j].b[2], rp.h[j].b[0], rp.h[j].b[1]);
      }
      rp.last = i;
      b = mv;
      b.x = L(A.b[0], B.b[0]);
      b.y = L(A.b[1], B.b[1]);
      b.z = L(A.b[2], B.b[2]);
      figs.forEach((g, q) => {
        const a = A.p[q],
          c = B.p[q],
          p = (g.rp = g.rp || {});
        p.x = L(a[0], c[0]);
        p.z = L(a[1], c[1]);
        p.vx = a[2];
        p.vz = a[3];
        p.fx = a[4];
        p.fz = a[5];
        p.slide = a[6];
        p.lean = a[7];
        p.hands = a[8];
        p.throwing = a[9];
        p.jumpT = a[10];
        p.fallT = a[11];
        p.skv = a[12] ? { kind: SKN[a[12]], u: a[19], side: a[20] } : null;
        p.stagv = a[13];
        p.sgx = a[14];
        p.sgz = a[15];
        p.chv = a[16];
        p.shv = a[17];
        p.tcv = a[18];
        p.tpv = a[34];
        p.apv = a[35];
        p.apx = a[36];
        p.apz = a[37];
        p.gk = w.players[q].line === 'G';
        if (a[21]) {
          const d = (p.dv = p.dv || {});
          d.s = a[22];
          const J = c[21] ? c : a;
          d.gx = L(a[23], J[23]);
          d.gy = L(a[24], J[24]);
          d.hx = L(a[25], J[25]);
          d.hy = L(a[26], J[26]);
          d.A = L(a[27], J[27]);
          d.ext = L(a[28], J[28]);
          d.ph = a[29];
          d.r = a[30];
          d.pris = !!a[31];
          d.u = a[32];
          d.debout = !!a[33];
          d.cl = a[38];
        } else p.dv = null;
        p.acro = a[39] ? { k: a[39] === 1 ? 'retourne' : 'plongeante', dy: a[40] } : null;
        p.chestT = a[41];
        pose(g, p, b, dt * 0.5);
        list.push(p);
      });
    }
    ex = damp(ex, 0.5, 1, dt);
  }
  if (w && (state === 'play' || state === 'pause' || state === 'end')) {
    if (state === 'play') {
      readInput();
      for (let i = 0; i < figs.length; i++) w.players[i].gph = figs[i].phase + 0.12;
      acc += dt;
      let n = 0;
      while (acc >= DT && n < 14 && w && state === 'play') {
        SIM.step(w, inp, DT);
        acc -= DT;
        n++;
        if (w.events.length) events();
      }
      if (n === 14) acc = 0;
      if (state === 'play') record(dt);
      if (state === 'play' && wantReplay && (w.mode !== 'goal' || w.modeT < 0.9)) {
        wantReplay = false;
        if (w.mode === 'goal') startReplay();
      }
    }
    b = w.ball;
    const near = Math.max(0, 1 - (35 - Math.abs(b.z)) / 22);
    ex = damp(
      ex,
      w.mode === 'goal' ? (w.scoredBy === 0 ? 1 : 0.2) : 0.14 + near * 0.3,
      w.mode === 'goal' ? 3 : 0.7,
      dt,
    );
    const pd2 = state === 'pause' ? 0 : dt;
    w.players.forEach((p, i) => {
      p.slide = p.commitT > 0;
      p.gk = p.line === 'G';
      p.skv = p.sk ? { kind: p.sk.kind, u: 1 - p.sk.t / p.sk.T, side: p.sk.side } : null;
      p.stagv = p.stag > 0 || p.beat > 0 ? (p.stag > 0 ? 1 : 0.0) : 0;
      p.chv = p.chA > 0 ? 1 : 0;
      p.shv = p.shield ? 1 : 0;
      p.tcv = touchOf(p);
      p.tpv = p.tap || 0;
      p.apv = p.ap || 0;
      if (pd2)
        pose(
          figs[i],
          p,
          b,
          pd2,
          ((w.mode === 'goal' && p.team === w.scoredBy) || (w.mode === 'end' && p.team === w.win)) && p.line !== 'G',
        );
    });
    list = w.players;
    {
      const g = w.owner && w.owner.hands && !w.owner.dv ? w.owner : w.players.find((p) => p.throwing);
      if (g) {
        figs[w.players.indexOf(g)].paumes(v3, g.throwing ? 0.1 : 0.11);
        b = mv;
        mv.x = v3.x;
        mv.y = v3.y + (g.throwing ? 0.03 : 0.02);
        mv.z = v3.z;
      }
    }
    const h = w.human,
      vis = state !== 'end' && w.mode !== 'goal';
    ring.visible = arrow.visible = vis;
    const own = w.owner === h;
    disc.visible = vis && own;
    disc.position.x = h.x;
    disc.position.z = h.z;
    const loose = vis && !w.owner && Math.hypot(b.x - h.x, b.z - h.z) < 9;
    bring.visible = loose || (own && vis);
    bring.position.x = b.x;
    bring.position.z = b.z;
    ring.position.x = h.x;
    ring.position.z = h.z;
    arrow.position.x = h.x;
    arrow.position.z = h.z;
    const a = aim();
    arrow.rotation.y = Math.atan2(a[0], a[1]);
    const m = vis && (w.owner === h || (w.restart && w.restart.taker === h)) ? SIM.pickMate(w, a[0], a[1]) : null;
    tring.visible = !!m;
    if (m) {
      tring.position.x = m.x;
      tring.position.z = m.z;
    }
  } else {
    ring.visible = tring.visible = arrow.visible = disc.visible = bring.visible = false;
  }
  if (C.zone && w && state === 'play') ZONE.image(w, dt);
  else ZONE.cacher();
  drawBall(b, dt);
  marks(list, b);
  camera(b, w ? w.human : MB, dt, T);
  const fx = cl(ct.x, -16, 16),
    fz = cl(state === 'menu' ? 0 : ct.z, -30, 30);
  key.target.position.set(fx, 0, fz);
  cadreOmbres(state === 'menu' ? 'accueil' : 'match');
  if (state === 'menu') {
    key.position.set(-15, 20, 22); // assez de face pour éclairer les torses
    contre[0].position.set(26, 17, -30);
    contre[1].position.set(30, 12, 20);
    contre[0].intensity = LUMIERE.contre.accueil[0];
    contre[1].intensity = LUMIERE.contre.accueil[1];
  } else {
    key.position.set(fx - 17, 38, fz - 20);
    if (contre[0].intensity !== LUMIERE.contre.force) {
      contre[0].position.set(-40, 32, -50);
      contre[1].position.set(40, 32, 50);
      contre[0].intensity = contre[1].intensity = LUMIERE.contre.force;
    }
  }
  stadium.degager(cam);
  stadium.ouvrirCage(
    w && state !== 'menu' && state !== 'replay' && w.human.line === 'G' && camMode() === 'pro' ? -w.dir : 0,
  );
  stadium.grass(cam, list);
  stadium.update(dt, ex);
  sons(dt);
  const vueG = w && state === 'play' && w.human.line === 'G' && camMode() === 'pro',
    dG = w ? Math.min(DEVANT_CAMERA_M, Math.hypot(w.human.x - cam.position.x, w.human.z - cam.position.z)) : 0;
  if (w)
    for (let i = 0; i < figs.length; i++) {
      const r = figs[i].root.position,
        d = Math.hypot(r.x - cam.position.x, r.z - cam.position.z);
      figs[i].detail(d * Math.tan(cam.fov * 0.00873) < 1.5);
      /* vue du gardien : un joueur collé à la caméra cacherait tout */
      figs[i].root.visible = !(vueG && w.players[i] !== w.human && d < dG);
    }
  if (w) hud(dt);
  if (editing) $('pad').hidden = false;
  post.render(scene, cam, T);
  {
    const vu = state === 'play' || state === 'pause',
      souffle = 0.8 + 0.2 * Math.sin(T * 3.5);
    const pres = camMode() === 'pro' ? 0.72 : 1; // de près, le même flou cache davantage le jeu
    flou(
      vu ? Math.max(vit, FLOU_DEPART * pointe) * (camMode() === 'pro' ? 1 : 0.75) : 0,
      vu ? epuise * souffle * pres : 0,
      ql <= 2 && C.rendu !== '0',
    );
    st($('fat'), 'opacity', vu ? (epuise * souffle * VOILE_BORDS * pres).toFixed(2) : '0');
  }
}
/* Qualité automatique : cinq niveaux. On baisse si les images sont en retard, de préférence quand le ballon est arrêté ;
   on ne remonte jamais pendant un match (chaque changement coûte un à-coup). Le niveau est retenu pour le match suivant. */
let ql = cl(C.ql || 0, 0, 4),
  qf = C.qf || 0,
  qT = 0,
  qN = 0,
  qL = 0,
  qW = 0,
  mN = 0,
  mL = 0;
function setQ(k) {
  ql = k;
  const q = QL[Math.max(k, C.rendu === '0' ? 2 : 0)];
  dpr = Math.min(devicePixelRatio || 1, q.d, post.on && COARSE ? 1.75 : 9);
  R.setPixelRatio(dpr);
  R.setSize(innerWidth, innerHeight, false);
  stadium.bladeOK = !!q.b;
  fls.visible = !!q.f;
  if (key.shadow.mapSize.x !== q.s) {
    key.shadow.mapSize.set(q.s, q.s);
    if (key.shadow.map) {
      key.shadow.map.dispose();
      key.shadow.map = null;
    }
  }
}
/* Rendu : 2 réaliste (image en haute dynamique, halo des projecteurs, étalonnage, grain), 1 standard, 0 léger (aucun effet). */
/* Hors match, un seul joueur à dessiner : pleine définition de l'écran. */
function pleine() {
  const d = Math.min(devicePixelRatio || 1, 3, C.rendu === '0' ? 2 : post.on && COARSE ? 2.5 : 3);
  R.setPixelRatio(d);
  R.setSize(innerWidth, innerHeight, false);
  if (key.shadow.mapSize.x !== 2048) {
    key.shadow.mapSize.set(2048, 2048);
    if (key.shadow.map) {
      key.shadow.map.dispose();
      key.shadow.map = null;
    }
  }
  stadium.bladeOK = true;
}
/* Pendant un scan, le téléphone n'a pas la place pour le visage et pour le décor : l'équipe est retirée, l'image et les
   ombres passent en petite définition, et rien n'est redessiné. */
function repos(oui) {
  if (!oui) {
    if (state === 'menu') pleine();
    return;
  }
  equipe.vider();
  R.setPixelRatio(REPOS_SCAN.definition);
  R.setSize(innerWidth, innerHeight, false);
  key.shadow.mapSize.set(REPOS_SCAN.ombre, REPOS_SCAN.ombre);
  if (key.shadow.map) {
    key.shadow.map.dispose();
    key.shadow.map = null;
  }
  tick(0.016, true);
}
function rendu() {
  post.on = C.rendu === '2' && post.ok;
  $('vig').hidden = C.rendu !== '1';
  if (stadium.flashs) stadium.flashs.visible = C.rendu !== '0';
  setQ(ql);
  if (state === 'menu') pleine();
}
rendu();
let renduBaisse = false; // annoncé à la pause ou à la fin du match, jamais en pleine action
const avisRendu = () =>
  renduBaisse ? '<p>Le rendu réaliste ralentissait le jeu sur ce téléphone : rendu standard activé.</p>' : '';
function quality(raw) {
  const cap = capMs || 33.33;
  if (raw > 300) return;
  qT += raw;
  qN++;
  mN++;
  if (raw > cap * 1.45) {
    qL++;
    mL++;
  }
  if (qW > 0) qW += raw;
  if (qW > 0 && (w.mode !== 'play' || qW > 5000)) {
    qW = 0;
    if (post.on && COARSE) {
      C.rendu = '1';
      save();
      rendu();
      fillMenu();
      renduBaisse = true;
      qT = qN = qL = 0;
      return;
    }
    if (ql < 4) {
      setQ(ql + 1);
      if (C.up) {
        C.qf = qf = ql;
        C.up = 0;
      }
      C.ql = ql;
      save();
    }
    qT = qN = qL = 0;
    return;
  }
  if (qT < 2500) return;
  const bad = qT / qN > cap * 1.12 || qL / qN > 0.05;
  qT = qN = qL = 0;
  if (bad && !qW && ql < 4) qW = 1;
}
/* fin de match : si tout était fluide, on tentera un cran de mieux au prochain */
function qEnd() {
  if (mN > 1200 && mL / mN < 0.008 && ql > qf) {
    C.ql = ql - 1;
    C.up = 1;
    save();
  }
  mN = mL = 0;
}
/* Une image ratée ne compte pas ; plusieurs de suite : le jeu est cassé, on le dit au lieu de rester figé. */
let ratees = 0;
function essaie(action) {
  try {
    action();
    ratees = 0;
  } catch (e) {
    console.error(e);
    window.GARDE.note(e);
    if (++ratees >= PANNE.ERREURS_DE_SUITE) window.GARDE.arret(e, state === 'menu' && 'Le jeu s’est arrêté');
  }
}
const pr = [];
function loop(n) {
  if (ratees >= PANNE.ERREURS_DE_SUITE) return;
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (n - last) / 1000);
  const raw = n - last;
  last = n;
  if (VIS.occupe()) return;
  if (state === 'menu' && raw < 120) {
    pr.push(raw);
    if (pr.length >= 45) {
      let m = med(pr);
      if (page === 'menu') equipe.mesure(m);
      /* un écran à 60 images par seconde ralenti par l'équipe n'est pas un écran à 30 : quelques images courtes le trahissent */
      const courte = [...pr].sort((a, b) => a - b)[Math.floor(pr.length / 10)];
      if (m > ECRAN_60_MS * 1.12 && courte < ECRAN_60_MS * 1.2) m = ECRAN_60_MS;
      const k = [8.33, 11.1, 16.67, 33.33].find((v) => m < v * 1.12) || 33.33;
      capMs = Math.min(capMs || 99, k);
      pr.length = 0;
    }
  }
  if (!window.__hold) {
    /* avant l'image : changer la définition efface l'écran, il doit être redessiné aussitôt */
    if (state === 'play') quality(raw);
    const t = performance.now();
    essaie(() => tick(dt || 0.016, true));
    if (state === 'play') {
      measAdd(raw, performance.now() - t);
      measLive(dt);
    } else $('meas').hidden = true;
  }
}
let ready = false,
  stadeK = '',
  publicK = '';
/* Le stade du match et son public ; rien à refaire si l'on rejoue au même endroit contre le même club. */
function installe() {
  const chezNous = lieu !== EXTERIEUR;
  const eux = { ...foe, kit: kitAdverse };
  const [hote, visiteur] = chezNous ? [nous(), eux] : [foe, nous()];
  const plan = lieu === NEUTRE ? STADES.finale : chezNous ? MAISON : STADES[foe.id];
  const k = JSON.stringify([lieu, hote, visiteur]);
  if (k !== stadeK) {
    stadeK = k;
    stadium.recevoir(plan, hote, visiteur);
  }
  son.ambiance(plan.chants);
  dressCrowd(hote.kit);
}
function dressCrowd(a) {
  const c = lum(a.shirt) < 0.13 && gap(a.shirt, '#17181f') < 60 ? a.mot : a.shirt,
    k = c + a.mot;
  if (k === publicK) return;
  publicK = k;
  stadium.setCrowd(crowdAtlas(R, scene.environment, c, gap(c, a.mot) > 60 ? a.mot : '#f4f5f7'));
}
fillMenu();
window.__g = {
  pose1: (i, b, dt) => {
    const p = w.players[i];
    p.gk = p.line === 'G';
    p.slide = false;
    p.skv = null;
    p.stagv = p.chv = p.shv = p.tcv = p.tpv = p.apv = 0;
    pose(figs[i], p, b, dt, false);
  },
  son,
  post,
  scene,
  zone: ZONE,
  cam3: cam,
  stadium,
  tick,
  M,
  layout,
  measData,
  figs: () => figs,
  get w() {
    return w;
  },
  get state() {
    return state;
  },
  set cam(v) {
    C.cam = v;
    snap = true;
  },
  R,
  inp,
  start,
  /* contrôle des stades : match chez ce club, ou chez nous avec 'moi' ; rend la durée en ms et le nombre de spectateurs */
  visite: (id) => {
    start(null);
    lieu = id === 'moi' ? DOMICILE : id === 'finale' ? NEUTRE : EXTERIEUR;
    if (K.CUP.CLUBS[id]) foe = K.CUP.CLUBS[id];
    setKits();
    newFigs();
    const debut = performance.now();
    installe();
    stadium.deployer();
    return [performance.now() - debut, stadium.crowd];
  },
  menu: toMenu,
  startReplay,
  HIST,
  release,
  press,
};
const sonsPrets = son.preload();
loadPlayers('')
  .then(async () => {
    await Promise.all([VIS.charge(), chargeVisages()]);
    await preparation();
    ready = true;
    fillMenu();
    buildMenuFig();
    installe();
    chauffe();
    await Promise.race([sonsPrets, new Promise((r) => setTimeout(r, ATTENTE_SONS_MS))]);
    montreTout();
    window.GARDE.pret();
    await termine();
    $('go').disabled = $('bTrain').disabled = false;
    $('go').textContent = 'Jouer';
  })
  .catch((e) => {
    console.error(e);
    echec();
  });
requestAnimationFrame((n) => {
  last = n;
  loop(n);
});
