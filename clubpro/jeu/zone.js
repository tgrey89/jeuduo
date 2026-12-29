/* Zone conseillée : un disque au sol là où la tactique attend le joueur, et une pointe autour de lui pour la trouver. */
import * as THREE from 'three';

const COULEUR = 0x4fc3ff; // bleu : ni le jaune du joueur, ni le vert et le rouge du ballon
const RAYON_M = 2.6;
const DEDANS_M = 3.4; // arrivé : la zone s'efface presque
const DEHORS_M = 5; // reparti : elle revient
const RYTHME_S = 0.3; // la place est recalculée à ce rythme
const BOUGE_M = 1.5; // en dessous, la zone ne se déplace pas : elle ne doit pas trembler
const SUIVI = 3; // 1/s
const SAUT_M = 14; // plus loin, elle réapparaît ailleurs au lieu de traverser le terrain
const APPARITION = 5; // 1/s
const POINTE_M = 1.15; // de la pointe au joueur
const FORCE = { dehors: 0.6, dedans: 0.12, pointe: 0.7 };

function motif() {
  const n = 256;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  const m = n / 2;
  const fond = g.createRadialGradient(m, m, 0, m, m, m - 6);
  // bord fondu, sans trait : la zone se devine et ne se confond pas avec les lignes du terrain
  fond.addColorStop(0, 'rgba(255,255,255,.55)');
  fond.addColorStop(0.7, 'rgba(255,255,255,.42)');
  fond.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = fond;
  g.beginPath();
  g.arc(m, m, m - 6, 0, 7);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

function matiere(plus) {
  return new THREE.MeshBasicMaterial({
    color: COULEUR,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    ...plus,
  });
}

/* conseil(w, zone montrée) : { x, z } ou null, calculé par les règles du match */
export function creerZone(scene, conseil) {
  const disque = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * RAYON_M, 2 * RAYON_M).rotateX(-Math.PI / 2),
    matiere({ map: motif() }),
  );
  disque.position.y = 0.02;
  const forme = new THREE.BufferGeometry();
  const h = POINTE_M;
  forme.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [0, 0, h + 0.42, -0.3, 0, h, 0, 0, h + 0.12, 0, 0, h + 0.42, 0, 0, h + 0.12, 0.3, 0, h],
      3,
    ),
  );
  const pointe = new THREE.Mesh(forme, matiere());
  pointe.position.y = 0.035;
  for (const m of [disque, pointe]) {
    m.visible = false;
    m.renderOrder = 1;
    scene.add(m);
  }
  let but = null;
  let attente = 0;
  let dedans = false;

  function cherche(w) {
    const z = conseil(w, but);
    if (z && but && Math.hypot(z.x - but.x, z.z - but.z) < BOUGE_M) return;
    but = z;
  }

  function suit(dt) {
    const p = disque.position;
    const saut = disque.material.opacity < 0.03 || Math.hypot(but.x - p.x, but.z - p.z) > SAUT_M;
    const k = saut ? 1 : 1 - Math.exp(-SUIVI * dt);
    p.x += (but.x - p.x) * k;
    p.z += (but.z - p.z) * k;
    if (saut) disque.material.opacity = 0;
  }

  return {
    disque,
    pointe,
    cacher() {
      disque.visible = pointe.visible = false;
      disque.material.opacity = pointe.material.opacity = 0;
      but = null;
      attente = 0;
    },
    /* place actuelle pour la mini-carte, ou null */
    place: () => (disque.visible && but ? disque.position : null),
    image(w, dt) {
      attente -= dt;
      if (attente <= 0) {
        attente = RYTHME_S;
        cherche(w);
      }
      if (but) suit(dt);
      const joueur = w.human;
      const dx = disque.position.x - joueur.x;
      const dz = disque.position.z - joueur.z;
      const loin = Math.hypot(dx, dz);
      dedans = loin < (dedans ? DEHORS_M : DEDANS_M);
      const k = 1 - Math.exp(-APPARITION * dt);
      const d = disque.material;
      const p = pointe.material;
      d.opacity += ((but ? (dedans ? FORCE.dedans : FORCE.dehors) : 0) - d.opacity) * k;
      p.opacity += ((but && !dedans ? FORCE.pointe : 0) - p.opacity) * k;
      disque.visible = d.opacity > 0.01;
      pointe.visible = p.opacity > 0.01;
      pointe.position.x = joueur.x;
      pointe.position.z = joueur.z;
      pointe.rotation.y = Math.atan2(dx, dz);
    },
  };
}
