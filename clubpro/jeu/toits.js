/* Toits et murs du fond des tribunes. Tout ce qui peut cacher le jeu à une caméra haute est dans le groupe `toit`. */
import * as THREE from 'three';
import { canvas } from './atelier.js';

export const PROFONDEUR = 0.9; // m, d'une rangée à la suivante
export const MARCHE = 0.56; // m, hauteur d'une rangée
export const PIED = 1.1; // m, sol de la première rangée
const TRAVEE = 6.5; // m entre deux poutres
const HAUT_TOIT = 5.2; // m au-dessus de la dernière rangée
export const HAUT_MUR = 3.4; // m, mur d'une tribune sans toit
/* Au-dessus, une caméra placée dans une tribune regarde forcément le terrain : le toit la gênerait. */
export const CAMERA_HAUTE = 6; // m
const cube = new THREE.BoxGeometry(1, 1, 1);

const mat = (couleur) => new THREE.MeshLambertMaterial({ color: couleur, side: THREE.DoubleSide });

function bloc(groupe, matiere, [lx, ly, lz], [x, y, z], pente = 0) {
  const m = new THREE.Mesh(cube, matiere);
  m.scale.set(lx, ly, lz);
  m.position.set(x, y, z);
  m.rotation.x = pente;
  groupe.add(m);
  return m;
}

/* Rampe de lumière au bord du toit. */
function rampe(groupe, longueur, y, z) {
  const lumiere = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.3, 6) });
  bloc(groupe, lumiere, [longueur, 0.25, 0.3], [0, y, z]);
}

const poteaux = (longueur, poser) => {
  for (let i = 0; i <= longueur / TRAVEE; i++) poser(-longueur / 2 + i * TRAVEE, i);
};

const FORMES = {
  plat({ groupe, longueur, h, fond, couverture, poutre }) {
    bloc(groupe, couverture, [longueur + 2, 0.35, fond + 3], [0, h + HAUT_TOIT, -fond / 2 - 0.4], 0.07);
    poteaux(longueur, (x) =>
      bloc(groupe, poutre, [0.22, 0.5, fond + 3], [x, h + HAUT_TOIT - 0.45, -fond / 2 - 0.4], 0.07),
    );
    rampe(groupe, longueur, h + 4.7, 1);
  },
  /* toile tendue entre des mâts : une voile par travée double */
  voiles({ groupe, longueur, h, fond, couverture, poutre }) {
    const n = Math.round(longueur / (TRAVEE * 2));
    const pas = longueur / n;
    const toile = new THREE.PlaneGeometry(pas, fond + 3, 12, 6).rotateX(-Math.PI / 2);
    const p = toile.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = Math.abs(p.getX(i)) / (pas / 2);
      const v = 0.5 + p.getZ(i) / (fond + 3);
      p.setY(i, 3.4 * u * u * (0.35 + 0.65 * v));
    }
    toile.computeVertexNormals();
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(toile, couverture);
      m.position.set(-longueur / 2 + (k + 0.5) * pas, h + 4.4, -fond / 2 - 0.4);
      groupe.add(m);
    }
    for (let k = 0; k <= n; k++)
      bloc(groupe, poutre, [0.3, h + 10.5, 0.3], [-longueur / 2 + k * pas, (h + 10.5) / 2, -fond - 1.6]);
    rampe(groupe, longueur, h + 4.2, 1);
  },
  /* toit bas en dents de scie, comme un atelier ou une halle en bois */
  crete({ groupe, longueur, h, fond, couverture, poutre }) {
    const n = Math.round(longueur / TRAVEE);
    const pas = longueur / n;
    for (let k = 0; k < n; k++) {
      const x = -longueur / 2 + (k + 0.5) * pas;
      const pan = bloc(groupe, couverture, [pas + 0.5, 0.25, fond + 3], [x, h + 4.5, -fond / 2 - 0.4], 0.05);
      pan.rotation.z = 0.22;
      bloc(groupe, poutre, [0.25, 1.6, fond + 3], [x + pas / 2, h + 4.5, -fond / 2 - 0.4], 0.05);
    }
    rampe(groupe, longueur, h + 3.6, 1);
  },
  aucun() {},
};

/* Mur d'arcades : ouvertures sombres peintes. */
export function arcades(longueur, hauteur, couleur) {
  const [toile, g] = canvas(128, 128);
  g.fillStyle = couleur;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(0,0,0,.18)';
  for (let y = 0; y < 128; y += 16) g.fillRect(0, y, 128, 1.5);
  g.fillStyle = '#170d10';
  g.beginPath();
  g.moveTo(34, 128);
  g.lineTo(34, 62);
  g.arc(64, 62, 30, Math.PI, 0);
  g.lineTo(94, 128);
  g.fill();
  const t = new THREE.CanvasTexture(toile);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.x = Math.round(longueur / hauteur);
  return new THREE.MeshLambertMaterial({ map: t });
}

function murOuvert(groupe, longueur, h, fond, plan) {
  const y = h + HAUT_MUR / 2;
  const matiere = plan.mur === 'arcades' ? arcades(longueur, HAUT_MUR, plan.toit) : mat(plan.toit);
  bloc(groupe, matiere, [longueur + 2, HAUT_MUR, 0.6], [0, y, -fond - 1.7]);
  if (plan.mur !== 'creneaux') return;
  const pierre = mat(plan.beton);
  for (let x = -longueur / 2; x <= longueur / 2; x += 2.4)
    bloc(groupe, pierre, [1.3, 1.1, 0.8], [x, h + HAUT_MUR + 0.5, -fond - 1.7]);
}

/* Rend { toit, tribune, hauteur } : au-dessus de `hauteur`, la caméra fait disparaître le toit. */
export function poserToit(tribune, longueur, rangs, nom, plan) {
  const groupe = new THREE.Group();
  tribune.add(groupe);
  const fond = rangs * PROFONDEUR;
  const h = PIED + rangs * MARCHE;
  if (nom === 'aucun') {
    murOuvert(groupe, longueur, h, fond, plan);
    return { toit: groupe, tribune, hauteur: CAMERA_HAUTE };
  }
  const couverture = mat(plan.toit);
  const poutre = mat(plan.poutres);
  const ombre = mat(new THREE.Color(plan.toit).multiplyScalar(0.55));
  bloc(groupe, ombre, [longueur + 2, h + 6, 0.1], [0, (h + 6) / 2, -fond - 2]);
  poteaux(longueur, (x) => bloc(groupe, poutre, [0.28, h + 5, 0.28], [x, (h + 5) / 2, -fond - 1.6]));
  FORMES[nom]({ groupe, longueur, h, fond, couverture, poutre });
  return { toit: groupe, tribune, hauteur: CAMERA_HAUTE };
}
