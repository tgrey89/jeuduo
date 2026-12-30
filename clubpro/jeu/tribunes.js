/* Tribunes d'un stade : gradins, sièges, murs, garde-corps et places du public. Les toits sont dans toits.js. */
import * as THREE from 'three';
import { tirage } from './atelier.js';
import { MARCHE, PIED, PROFONDEUR, poserToit } from './toits.js';
import { poserVirages, toitDroit } from './virages.js';

const PLACE = 0.62; // m, largeur d'une place
const ESCALIER = 13; // m entre deux escaliers
const VIDES = 0.07; // part de places vides
/* Le côté -z est le virage des supporters locaux : c'est le but que l'on attaque au coup d'envoi. */
const EMPLACEMENTS = [
  { nom: 'virage', type: 'bouts', longueur: 56, x: 0, z: -42, tour: 0 },
  { nom: 'visiteurs', type: 'bouts', longueur: 56, x: 0, z: 42, tour: Math.PI },
  { nom: 'gauche', type: 'cotes', longueur: 82, x: -29.5, z: 0, tour: Math.PI / 2 },
  { nom: 'droite', type: 'cotes', longueur: 82, x: 29.5, z: 0, tour: -Math.PI / 2 },
];
/* Coin des visiteurs, en m le long de leur tribune, et moitié de terrain en finale. */
const COIN_VISITEURS = 10;
export const LOCAL = 0;
export const VIRAGE = 1;
export const VISITEUR = 2;

const cube = new THREE.BoxGeometry(1, 1, 1);
const mat = (couleur, plus) => new THREE.MeshLambertMaterial({ color: couleur, ...plus });
/* Sièges sombres et peu colorés : la nuit, et presque tous occupés. */
const teinteSiege = (c) => new THREE.Color(c).lerp(new THREE.Color(0x2a2f38), 0.45).multiplyScalar(0.2);

function gradins(longueur, rangs) {
  const profil = new THREE.Shape();
  profil.moveTo(0, 0);
  profil.lineTo(0, PIED);
  for (let i = 0; i < rangs; i++) {
    profil.lineTo((i + 1) * PROFONDEUR, PIED + i * MARCHE);
    profil.lineTo((i + 1) * PROFONDEUR, PIED + (i + 1) * MARCHE);
  }
  profil.lineTo(rangs * PROFONDEUR + 2, PIED + rangs * MARCHE);
  profil.lineTo(rangs * PROFONDEUR + 2, 0);
  const forme = new THREE.ExtrudeGeometry(profil, { depth: longueur, bevelEnabled: false });
  forme.rotateY(Math.PI / 2);
  forme.translate(-longueur / 2, 0, 0);
  return forme;
}

const MOTIFS = {
  uni: () => false,
  rangs: (rang) => rang % 4 > 1,
  blocs: (rang, bloc) => bloc % 2 === 1,
  damier: (rang, bloc) => (((rang / 4) | 0) + bloc) % 2 === 1,
  diagonale: (rang, bloc) => (rang + bloc * 4) % 12 < 5,
};

/* Un siège long par rangée et par demi-bloc, pour que les motifs se lisent. */
function sieges(groupe, longueur, rangs, liste) {
  const blocs = Math.round(longueur / (ESCALIER / 2));
  const pas = longueur / blocs;
  const o = new THREE.Object3D();
  for (let rang = 0; rang < rangs; rang++)
    for (let bloc = 0; bloc < blocs; bloc++) {
      const x = -longueur / 2 + (bloc + 0.5) * pas;
      o.position.set(x, PIED + rang * MARCHE + 0.3, -(rang * PROFONDEUR + 0.72));
      o.rotation.set(-0.12, 0, 0);
      o.scale.set(pas - 0.3, 0.46, 0.06);
      o.updateMatrix();
      liste.push({ matrice: groupe.matrixWorld.clone().multiply(o.matrix), rang, bloc });
    }
}

/* camp d'une place : virage local, coin des visiteurs, ou public ordinaire */
function camp(tribune, x, z, partage) {
  if (partage) return z > 0 ? VISITEUR : VIRAGE;
  if (tribune.nom === 'virage') return VIRAGE;
  return tribune.nom === 'visiteurs' && x > COIN_VISITEURS ? VISITEUR : LOCAL;
}

function places(tribune, rangs, plan, hasard, liste) {
  const { longueur, x, z, tour } = tribune;
  const c = Math.cos(tour);
  const s = Math.sin(tour);
  for (let rang = 0; rang < rangs; rang++)
    for (let k = 0; k < longueur / PLACE - 1; k++) {
      const lx = -longueur / 2 + 0.5 + k * PLACE;
      const allee = Math.abs(((lx + longueur / 2) % ESCALIER) - ESCALIER / 2) < 0.45;
      if (allee || hasard() < VIDES) continue;
      const lz = -(rang * PROFONDEUR + 0.55);
      const px = x + lx * c + lz * s;
      const pz = z - lx * s + lz * c;
      liste.push({ x: px, y: PIED + rang * MARCHE + 0.42, z: pz, tour, camp: camp(tribune, px, pz, plan.partage) });
    }
}

function gardeCorps(groupe, longueur) {
  const barre = new THREE.Mesh(
    cube,
    new THREE.MeshStandardMaterial({ color: 0xb9c2cf, roughness: 0.4, metalness: 0.7 }),
  );
  barre.scale.set(longueur, 0.05, 0.05);
  barre.position.set(0, 1.95, 0.02);
  groupe.add(barre);
}

/* couleur : celle du club qui reçoit. Rend { toits, places, tribunes } ; tout est posé dans `arene`. */
export function batirTribunes(arene, plan, couleur) {
  const hasard = tirage(11);
  const rendu = { toits: [], places: [], tribunes: {} };
  const rangees = [];
  const beton = mat(plan.beton);
  for (const tribune of EMPLACEMENTS) {
    const { rangs, toit } = plan[tribune.type];
    const groupe = new THREE.Group();
    groupe.position.set(tribune.x, 0, tribune.z);
    groupe.rotation.y = tribune.tour;
    arene.add(groupe);
    groupe.updateMatrixWorld();
    groupe.add(new THREE.Mesh(gradins(tribune.longueur, rangs), beton));
    gardeCorps(groupe, tribune.longueur);
    rendu.toits.push(
      toit === 'anneau'
        ? toitDroit(arene, groupe, tribune, rangs, plan)
        : poserToit(groupe, tribune.longueur, rangs, toit, plan),
    );
    rendu.tribunes[tribune.nom] = { groupe, rangs, longueur: tribune.longueur };
    sieges(groupe, tribune.longueur, rangs, rangees);
    places(tribune, rangs, plan, hasard, rendu.places);
  }
  if (plan.anneau) {
    const campCoin = (x, z) => camp({ nom: z > 0 ? 'visiteurs' : 'coin' }, x, z, plan.partage);
    poserVirages(arene, plan, campCoin, hasard, rendu, rangees);
  }
  const { motif, seconde } = plan.sieges;
  const teintes = [teinteSiege(couleur), teinteSiege(seconde || couleur)];
  const bancs = new THREE.InstancedMesh(cube, mat(0xffffff), rangees.length);
  rangees.forEach(({ matrice, rang, bloc }, i) => {
    bancs.setMatrixAt(i, matrice);
    bancs.setColorAt(i, teintes[+MOTIFS[motif](rang, bloc)]);
  });
  bancs.frustumCulled = false;
  arene.add(bancs);
  return rendu;
}
