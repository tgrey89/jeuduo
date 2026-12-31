/* Reflets d'un stade à ciel ouvert : ciel, soleil, tribunes et pelouse, vus depuis le rond central.
   La version de nuit, avec les quatre mâts, est dans post.js. */
import * as THREE from 'three';

const nue = (couleur, force) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(couleur).multiplyScalar(force), side: THREE.DoubleSide });

/* heure : fiche de reglages/lumiere.js. Rend l'image complète : c'est elle qu'il faut libérer, pas sa seule texture. */
export function refletsDuCiel(R, { reflets, projecteur }) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(reflets.ciel).multiplyScalar(reflets.force);
  const ajoute = (forme, matiere) => {
    const m = new THREE.Mesh(forme, matiere);
    s.add(m);
    return m;
  };
  const bord = ajoute(new THREE.CylinderGeometry(60, 60, 26, 24, 1, true), nue(reflets.horizon, reflets.force));
  bord.position.y = 12;
  ajoute(new THREE.CylinderGeometry(40, 40, 9, 24, 1, true), nue(reflets.tribunes, 1)).position.y = 4;
  ajoute(new THREE.CircleGeometry(39, 24).rotateX(-Math.PI / 2), nue(reflets.pelouse, 1)).position.y = -1.2;
  const soleil = ajoute(new THREE.SphereGeometry(4, 12, 8), nue(projecteur.couleur, reflets.soleil));
  soleil.position.set(...projecteur.place).setLength(50);
  const generateur = new THREE.PMREMGenerator(R);
  const carte = generateur.fromScene(s, 0.035, 0.1, 100);
  generateur.dispose();
  s.traverse((o) => {
    if (!o.geometry) return;
    o.geometry.dispose();
    o.material.dispose();
  });
  return carte;
}
