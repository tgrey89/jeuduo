/* Mâts d'éclairage, les mêmes pour tous les stades. Le ciel et l'horizon sont dans horizon.js. */
import * as THREE from 'three';
import { canvas } from './atelier.js';

/* Rend un réglage : ({ lampes, halo }) => clarté des lampes et de leur halo, 1 la nuit. */
export function creerMats(scene) {
  const LAMPE = [16, 16.5, 18];
  const lampe = new THREE.MeshBasicMaterial();
  const halos = [];
  const dark = new THREE.MeshLambertMaterial({ color: 0x181c22, side: THREE.DoubleSide });
  /* projecteurs */
  const [fc, fg] = canvas(128, 128),
    r = fg.createRadialGradient(64, 64, 2, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.12, 'rgba(240,246,255,.75)');
  r.addColorStop(0.4, 'rgba(170,200,255,.16)');
  r.addColorStop(1, 'rgba(120,160,255,0)');
  fg.fillStyle = r;
  fg.fillRect(0, 0, 128, 128);
  const ft = new THREE.CanvasTexture(fc);
  const [lc, lg] = canvas(112, 64);
  lg.fillStyle = '#090a0c';
  lg.fillRect(0, 0, 112, 64);
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 4; j++) {
      const q = lg.createRadialGradient(i * 16 + 8, j * 16 + 8, 1, i * 16 + 8, j * 16 + 8, 8);
      q.addColorStop(0, '#fff');
      q.addColorStop(0.55, '#cfd6e6');
      q.addColorStop(1, '#090a0c');
      lg.fillStyle = q;
      lg.fillRect(i * 16, j * 16, 16, 16);
    }
  const lampT = new THREE.CanvasTexture(lc);
  lampT.colorSpace = THREE.SRGBColorSpace;
  lampe.map = lampT;
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 31, 8), dark);
      p.position.set(x * 48, 15.5, z * 58);
      scene.add(p);
      const h = new THREE.Mesh(new THREE.BoxGeometry(7, 4, 0.6), lampe);
      h.position.set(x * 48, 32, z * 58);
      h.lookAt(0, 0, 0);
      scene.add(h);
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: ft, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
      );
      sp.scale.set(46, 46, 1);
      sp.position.set(x * 47, 32, z * 57);
      scene.add(sp);
      halos.push(sp);
    }
  return ({ lampes, halo }) => {
    lampe.color.setRGB(...LAMPE).multiplyScalar(lampes);
    for (const sp of halos) {
      sp.visible = halo > 0;
      sp.material.opacity = halo;
    }
  };
}
