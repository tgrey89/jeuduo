/* Stades en anneau : quatre virages arrondis qui relient les tribunes droites, et un seul toit ondulé tout autour.
   Un point de l'anneau est repéré par `u` (0 à 1 le long du morceau) et `d` (m, du bord du terrain vers l'extérieur). */
import * as THREE from 'three';
import { CAMERA_HAUTE, MARCHE, PIED, PROFONDEUR, HAUT_MUR, arcades } from './toits.js';

const COIN = [28, 41]; // m, centre des quatre virages : là où s'arrêtent les tribunes droites
const DEPART = [1.5, 1]; // m, du centre à la première marche, côté touche puis côté but
const PANS = 14; // facettes d'un virage
const PLACE = 0.62; // m, largeur d'une place
const VIDES = 0.07; // part de places vides
const SIEGE_MAX = 2.6; // m, au-delà un siège droit s'écarte trop de la courbe
const AVANCEE = 1; // m, le toit dépasse au-dessus de la pelouse
const DEBORD = 2.2; // m, derrière la dernière rangée
const TOIT = { bord: 4.8, bosse: 1.2, houle: 4.6, bossesHoule: 4 }; // m, m, m, nombre de vagues par tour
const LUEUR = 0.16; // la toile claire laisse passer la lumière du stade
const NERVURE = 6.5; // m entre deux arcs du toit

/* ----- repères ----- */
function virage(sx, sz) {
  const rayon = (a, d) => d + DEPART[0] * Math.sin(a) ** 2 + DEPART[1] * Math.cos(a) ** 2;
  const point = (u, d) => {
    const a = (u * Math.PI) / 2;
    const r = Math.max(0, rayon(a, d));
    return [sx * (COIN[0] + r * Math.sin(a)), sz * (COIN[1] + r * Math.cos(a))];
  };
  const tour = (u) => Math.atan2(-sx * Math.sin((u * Math.PI) / 2), -sz * Math.cos((u * Math.PI) / 2));
  return { point, tour, pans: PANS, longueur: (d) => ((d + 1.25) * Math.PI) / 2 };
}

function droit({ x, z, tour, longueur }) {
  const c = Math.cos(tour);
  const s = Math.sin(tour);
  const point = (u, d) => {
    const lx = (u - 0.5) * longueur;
    return [x + lx * c - d * s, z - lx * s - d * c];
  };
  return { point, tour: () => tour, pans: Math.round(longueur / 2), longueur: () => longueur };
}

/* Surface tendue le long d'un morceau. profil(u) rend une liste de [d, hauteur]. */
function nappe({ point, pans }, profil, de = 0, a = 1) {
  const n = de === 0 && a === 1 ? pans : 1;
  const sommets = [];
  const uv = [];
  const index = [];
  let k = 0;
  for (let i = 0; i <= n; i++) {
    const u = de + ((a - de) * i) / n;
    const coupe = profil(u);
    k = coupe.length;
    coupe.forEach(([d, y], j) => {
      const [x, z] = point(u, d);
      sommets.push(x, y, z);
      uv.push(u, j / (k - 1));
    });
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < k - 1; j++) {
      const p = i * k + j;
      index.push(p, p + 1, p + k, p + 1, p + k + 1, p + k);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(sommets, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/* Facettes nettes, pour les marches. */
function vive(g) {
  const nette = g.toNonIndexed();
  g.dispose();
  nette.computeVertexNormals();
  return nette;
}

function lisse(g) {
  g.computeVertexNormals();
  return g;
}

/* Une seule forme pour tous les arcs d'un morceau : un seul dessin par image. */
function reunir(formes) {
  const g = new THREE.BufferGeometry();
  for (const nom of ['position', 'normal']) {
    const tout = formes.flatMap((f) => Array.from(f.attributes[nom].array));
    g.setAttribute(nom, new THREE.Float32BufferAttribute(tout, 3));
  }
  formes.forEach((f) => f.dispose());
  return g;
}

const mat = (couleur, plus) => new THREE.MeshLambertMaterial({ color: couleur, side: THREE.DoubleSide, ...plus });

/* ----- gradins des virages ----- */
function gradins(rangs) {
  const profil = [
    [0, 0],
    [0, PIED],
  ];
  for (let i = 0; i < rangs; i++) {
    const d = (i + 1) * PROFONDEUR;
    profil.push([d, PIED + i * MARCHE], [d, PIED + (i + 1) * MARCHE]);
  }
  const h = PIED + rangs * MARCHE;
  profil.push([rangs * PROFONDEUR + 2, h], [rangs * PROFONDEUR + 2, 0]);
  return profil;
}

function siegesVirage(repere, rangs, liste) {
  const o = new THREE.Object3D();
  for (let rang = 0; rang < rangs; rang++) {
    const d = rang * PROFONDEUR + 0.72;
    const long = repere.longueur(d);
    const n = Math.ceil(long / SIEGE_MAX);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const [x, z] = repere.point(u, d);
      o.position.set(x, PIED + rang * MARCHE + 0.3, z);
      o.rotation.set(0, repere.tour(u), 0);
      o.scale.set(long / n - 0.15, 0.46, 0.06);
      o.updateMatrix();
      liste.push({ matrice: o.matrix.clone(), rang, bloc: (u * 4) | 0 });
    }
  }
}

function placesVirage(repere, rangs, camp, hasard, liste) {
  for (let rang = 0; rang < rangs; rang++) {
    const d = rang * PROFONDEUR + 0.55;
    const n = Math.floor(repere.longueur(d) / PLACE);
    for (let i = 0; i < n; i++) {
      if (hasard() < VIDES) continue;
      const u = (i + 0.5) / n;
      const [x, z] = repere.point(u, d);
      liste.push({ x, y: PIED + rang * MARCHE + 0.42, z, tour: repere.tour(u), camp });
    }
  }
}

function murVirage(groupe, repere, rangs, plan) {
  const h = PIED + rangs * MARCHE;
  const d = rangs * PROFONDEUR + 1.45;
  const haut = h + HAUT_MUR;
  const long = repere.longueur(d);
  const matiere = plan.mur === 'arcades' ? arcades(long, HAUT_MUR, plan.toit) : mat(plan.toit);
  matiere.side = THREE.DoubleSide;
  const face = (ecart) =>
    lisse(
      nappe(repere, () => [
        [d + ecart, h],
        [d + ecart, haut],
      ]),
    );
  groupe.add(new THREE.Mesh(face(0), matiere), new THREE.Mesh(face(0.6), matiere));
  const dessus = nappe(repere, () => [
    [d, haut],
    [d + 0.6, haut],
  ]);
  groupe.add(new THREE.Mesh(lisse(dessus), mat(plan.toit)));
}

/* ----- toit de l'anneau ----- */
/* Hauteur du bord extérieur : une houle continue qui fait le tour du stade. */
function houle([x, z]) {
  const angle = Math.atan2(z / 1.35, x);
  return TOIT.houle * (0.5 + 0.5 * Math.cos(angle * TOIT.bossesHoule));
}

function toitAnneau(groupe, repere, rangs, plan) {
  const fond = rangs * PROFONDEUR + DEBORD;
  const h = PIED + rangs * MARCHE;
  const coupe = (dy) => (u) => {
    const vague = houle(repere.point(u, fond));
    return Array.from({ length: 9 }, (_, j) => {
      const v = j / 8;
      const y = h + TOIT.bord + v * vague + (TOIT.bosse + 0.5 * vague) * Math.sin(Math.PI * v);
      return [-AVANCEE + v * (fond + AVANCEE), y + dy];
    });
  };
  const toile = new THREE.Color(plan.toit);
  const matiere = mat(toile, { emissive: toile, emissiveIntensity: LUEUR });
  groupe.add(new THREE.Mesh(lisse(nappe(repere, coupe(0))), matiere));
  const mur = nappe(repere, (u) => [
    [fond, 0],
    [fond, h + TOIT.bord + houle(repere.point(u, fond))],
  ]);
  groupe.add(new THREE.Mesh(lisse(mur), mat(toile.clone().multiplyScalar(0.4))));
  const arc = mat(plan.poutres);
  const long = repere.longueur(fond);
  const n = Math.round(long / NERVURE);
  const demi = 0.17 / long;
  const arcs = [];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    for (const dy of [0.12, -0.12]) arcs.push(vive(nappe(repere, coupe(dy), u - demi, u + demi)));
  }
  groupe.add(new THREE.Mesh(reunir(arcs), arc));
  const lumiere = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.3, 6), side: THREE.DoubleSide });
  const y = h + TOIT.bord;
  const rampe = nappe(repere, () => [
    [-AVANCEE, y + 0.1],
    [-AVANCEE, y - 0.15],
    [-AVANCEE + 0.3, y - 0.15],
  ]);
  groupe.add(new THREE.Mesh(rampe, lumiere));
}

/* tribune : { x, z, tour, longueur } d'une tribune droite, posée dans `support`. Rend l'entrée de `toits`. */
export function toitDroit(arene, support, tribune, rangs, plan) {
  const toit = new THREE.Group();
  arene.add(toit);
  toitAnneau(toit, droit(tribune), rangs, plan);
  return { toit, tribune: support, hauteur: CAMERA_HAUTE };
}

/* Les quatre virages. camp(x, z) : à qui sont les places ; rendu et sieges sont complétés. */
export function poserVirages(arene, plan, camp, hasard, rendu, sieges) {
  const { rangs, toit } = plan.bouts;
  const beton = mat(plan.beton);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const repere = virage(sx, sz);
      arene.add(new THREE.Mesh(vive(nappe(repere, () => gradins(rangs))), beton));
      siegesVirage(repere, rangs, sieges);
      placesVirage(repere, rangs, camp(sx * COIN[0], sz * COIN[1]), hasard, rendu.places);
      const support = new THREE.Group();
      support.position.set(sx * COIN[0], 0, sz * COIN[1]);
      support.rotation.y = repere.tour(0.5);
      const groupe = new THREE.Group();
      arene.add(support, groupe);
      support.updateMatrixWorld();
      if (toit === 'anneau') toitAnneau(groupe, repere, rangs, plan);
      else murVirage(groupe, repere, rangs, plan);
      rendu.toits.push({ toit: groupe, tribune: support, hauteur: CAMERA_HAUTE });
    }
}
