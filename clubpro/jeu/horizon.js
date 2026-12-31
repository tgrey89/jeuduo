/* Ce qui entoure le stade : ciel, silhouette au loin, tours d'angle, sapins. Propre à chaque club. */
import { HORIZON } from './reglages/stade.js';
import * as THREE from 'three';
import { canvas, tirage } from './atelier.js';

const { RAYON_CIEL, RAYON_HORIZON, HAUT_HORIZON } = HORIZON;
const L = 2048;
const H = 256;
const cube = new THREE.BoxGeometry(1, 1, 1);
const mat = (couleur) => new THREE.MeshLambertMaterial({ color: couleur });

/* Bruit doux en plusieurs tailles, raccordé d'un bord à l'autre en largeur. */
function bruit(hasard) {
  const N = 64;
  const grille = Array.from({ length: N * N }, hasard);
  const lisse = (t) => t * t * (3 - 2 * t);
  const une = (x, y, tour) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [lisse(x - i), lisse(y - j)];
    const g = (a, b) => grille[(b % N) * N + (a % tour)];
    const haut = g(i, j) * (1 - u) + g(i + 1, j) * u;
    return haut * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v;
  };
  return (x, y) =>
    0.52 * une(x * 16, y * 3, 16) + 0.28 * une(x * 32, y * 7, 32) + 0.17 * une(x * 64, y * 15, 64) + 0.03 * hasard();
}

/* Nuages : étirés et serrés près de l'horizon, comme vus d'en bas. */
function peindreNuages(g, l, h, { part, couleur }) {
  const im = g.getImageData(0, 0, l, h);
  const valeur = bruit(tirage(17));
  const bas = h / 2;
  for (let y = 0; y < bas; y++) {
    const hauteur = 1 - y / bas;
    const fond = 1 / (hauteur + 0.12);
    const voile = Math.min(1, hauteur * 9) * Math.min(1, (y / bas) * 3);
    for (let x = 0; x < l; x++) {
      const v = valeur(x / l, fond);
      const k = Math.max(0, Math.min(1, (v - (1 - part)) / 0.22)) * voile * 0.85;
      const i = (y * l + x) * 4;
      for (let c = 0; c < 3; c++) im.data[i + c] += (couleur[c] - im.data[i + c]) * k;
    }
  }
  g.putImageData(im, 0, 0);
}

export function creerCiel(couleurs, nuages, clarte = 1) {
  const l = nuages ? 1024 : 4;
  const [toile, g] = canvas(l, 256);
  const fondu = g.createLinearGradient(0, 0, 0, 256);
  [0, 0.3, 0.47, 0.5, 1].forEach((place, i) => fondu.addColorStop(place, couleurs[i]));
  g.fillStyle = fondu;
  g.fillRect(0, 0, l, 256);
  if (nuages) peindreNuages(g, l, 256, nuages);
  const t = new THREE.CanvasTexture(toile);
  t.colorSpace = THREE.SRGBColorSpace;
  const matiere = new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false });
  matiere.color.setScalar(clarte);
  return new THREE.Mesh(new THREE.SphereGeometry(RAYON_CIEL, 20, 12), matiere);
}

/* Relief continu, qui se referme sur lui-même au bout du tour. haut : hauteur du point en part de l'image */
function relief(g, haut) {
  g.beginPath();
  g.moveTo(0, H);
  for (let x = 0; x <= L; x += 4) g.lineTo(x, H - H * haut((x / L) * Math.PI * 2));
  g.lineTo(L, H);
  g.fill();
}

function immeubles(g, hasard, lumieres, haut, large) {
  for (let x = 0; x < L;) {
    const l = large * (0.5 + hasard());
    const h = H * haut * (0.35 + 0.65 * hasard() ** 1.6);
    g.fillRect(x, H - h, l, h);
    const fenetres = (l * h) / 260;
    for (let i = 0; i < fenetres; i++)
      if (hasard() < lumieres * 0.6) lampe(g, hasard, x + 3 + hasard() * (l - 6), H - h + 4 + hasard() * (h - 8));
    x += l + 2 + hasard() * 10;
  }
}

function lampe(g, hasard, x, y) {
  const encre = g.fillStyle;
  g.fillStyle = hasard() < 0.75 ? 'rgba(255,196,120,.75)' : 'rgba(190,215,255,.7)';
  g.fillRect(x, y, 2, 2);
  g.fillStyle = encre;
}

const DESSINS = {
  ville: (g, hasard, lum) => immeubles(g, hasard, lum, 0.62, 44),
  usine(g, hasard, lum) {
    immeubles(g, hasard, lum, 0.34, 90);
    for (let x = 60; x < L; x += 190 + hasard() * 120) {
      const h = H * (0.6 + 0.3 * hasard());
      g.beginPath();
      g.moveTo(x, H);
      g.lineTo(x + 5, H - h);
      g.lineTo(x + 19, H - h);
      g.lineTo(x + 24, H);
      g.fill();
      const fumee = g.createRadialGradient(x + 40, H - h - 14, 2, x + 40, H - h - 14, 46);
      fumee.addColorStop(0, 'rgba(150,110,95,.45)');
      fumee.addColorStop(1, 'rgba(150,110,95,0)');
      const encre = g.fillStyle;
      g.fillStyle = fumee;
      g.fillRect(x - 10, 0, 110, H);
      g.fillStyle = '#ff4a2a';
      g.fillRect(x + 10, H - h + 2, 4, 4);
      g.fillStyle = encre;
    }
  },
  beffrois(g, hasard, lum) {
    immeubles(g, hasard, lum, 0.3, 34);
    for (let x = 140; x < L; x += 400 + hasard() * 160) {
      const h = H * 0.62;
      g.fillRect(x, H - h, 34, h);
      g.fillRect(x - 4, H - h, 42, 8);
      g.beginPath();
      g.moveTo(x, H - h);
      g.lineTo(x + 17, H - h - 62);
      g.lineTo(x + 34, H - h);
      g.fill();
      for (let i = 0; i < 4; i++) lampe(g, hasard, x + 8 + i * 6, H - h + 18);
    }
  },
  montagnes(g) {
    const pic = (a, n, p) => Math.abs((((((a * n) / (2 * Math.PI) + p) % 1) + 1) % 1) - 0.5) * 2;
    g.globalAlpha = 0.55;
    relief(g, (a) => 0.36 + 0.42 * pic(a, 7, 0.2) + 0.08 * pic(a, 31, 0));
    g.globalAlpha = 1;
    relief(g, (a) => 0.2 + 0.3 * pic(a, 9, 0.6) + 0.07 * pic(a, 61, 0) + 0.05 * pic(a, 170, 0));
  },
  collines(g, hasard, lum) {
    relief(g, (a) => 0.3 + 0.12 * Math.sin(a * 3) + 0.05 * Math.sin(a * 8 + 1));
    for (let i = 0; i < 400 * lum; i++) lampe(g, hasard, hasard() * L, H * (0.78 + 0.2 * hasard()));
  },
  rochers(g) {
    relief(g, (a) => {
      const plateau =
        Math.min(0.3, Math.max(0, Math.sin(a * 5) * 0.9)) + Math.min(0.2, Math.max(0, Math.sin(a * 11 + 2)));
      return 0.18 + plateau + 0.02 * Math.sin(a * 60);
    });
  },
  mer(g, hasard, lum) {
    g.fillRect(0, H * 0.72, L, H);
    for (const x of [300, 1320]) {
      g.beginPath();
      g.moveTo(x, H * 0.75);
      g.lineTo(x + 5, H * 0.24);
      g.lineTo(x + 19, H * 0.24);
      g.lineTo(x + 24, H * 0.75);
      g.fill();
      if (!lum) continue; // phare éteint le jour
      const encre = g.fillStyle;
      const halo = g.createRadialGradient(x + 12, H * 0.2, 2, x + 12, H * 0.2, 60);
      halo.addColorStop(0, 'rgba(255,240,200,1)');
      halo.addColorStop(0.12, 'rgba(255,235,190,.5)');
      halo.addColorStop(1, 'rgba(255,235,190,0)');
      g.fillStyle = halo;
      g.fillRect(x - 60, 0, 150, H * 0.6);
      g.fillStyle = encre;
    }
    for (let i = 0; i < 600 * lum; i++) lampe(g, hasard, hasard() * L, H * (0.73 + 0.05 * hasard()));
  },
};

function creerHorizon({ dessin, couleur, lumieres }) {
  const [toile, g] = canvas(L, H);
  g.fillStyle = couleur;
  DESSINS[dessin](g, tirage(91), lumieres);
  const t = new THREE.CanvasTexture(toile);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(RAYON_HORIZON, RAYON_HORIZON, HAUT_HORIZON, 48, 1, true),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false }),
  );
  m.position.y = HAUT_HORIZON / 2 - 4;
  return m;
}

/* Tours de pierre crénelées aux quatre coins. */
function tours(arene, couleur) {
  const pierre = mat(couleur);
  const fut = new THREE.CylinderGeometry(4.2, 4.8, 19, 14);
  const o = new THREE.Object3D();
  const dents = new THREE.InstancedMesh(cube, pierre, 40);
  let n = 0;
  for (const x of [-37, 37])
    for (const z of [-50, 50]) {
      const tour = new THREE.Mesh(fut, pierre);
      tour.position.set(x, 9.5, z);
      arene.add(tour);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        o.position.set(x + Math.cos(a) * 4.1, 19.7, z + Math.sin(a) * 4.1);
        o.rotation.y = -a;
        o.scale.set(0.8, 1.5, 1.5);
        o.updateMatrix();
        dents.setMatrixAt(n++, o.matrix);
      }
    }
  dents.frustumCulled = false;
  arene.add(dents);
}

/* Sapins derrière une tribune. Rend un groupe que la caméra peut effacer. */
function sapins(tribune, hasard) {
  const groupe = new THREE.Group();
  const parBout = 46;
  const vert = new THREE.InstancedMesh(new THREE.ConeGeometry(2.6, 9, 7), mat(0x16301f), parBout * 2);
  const o = new THREE.Object3D();
  for (let i = 0; i < parBout; i++) {
    const x = (hasard() - 0.5) * (tribune.longueur + 40);
    const z = -(tribune.rangs * 0.9 + 6 + hasard() ** 1.4 * 30);
    const taille = 0.9 + hasard() * 0.8;
    for (const etage of [0, 1]) {
      o.position.set(x, (5 + etage * 5) * taille, z);
      o.scale.set(taille * (1 - etage * 0.3), taille, taille * (1 - etage * 0.3));
      o.updateMatrix();
      vert.setMatrixAt(i * 2 + etage, o.matrix);
    }
  }
  vert.frustumCulled = false;
  groupe.add(vert);
  tribune.groupe.add(groupe);
  return { toit: groupe, tribune: tribune.groupe, hauteur: 0 };
}

/* batie : rendu de batirTribunes ; ses toits reçoivent aussi ce qui peut cacher le jeu. */
export function poserHorizon(arene, plan, batie) {
  arene.add(creerCiel(plan.ciel, plan.nuages, plan.clarteCiel), creerHorizon(plan.horizon));
  if (plan.tours) tours(arene, plan.beton);
  if (plan.sapins) {
    const hasard = tirage(131);
    for (const tribune of Object.values(batie.tribunes)) batie.toits.push(sapins(tribune, hasard));
  }
}
