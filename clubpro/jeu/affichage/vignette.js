/* Petite image d’un visage pour les menus. */
import * as THREE from 'three';
import { Figure } from '../players.js';
import { SIM } from '../partie/base.js';
import { C } from '../partie/sauvegarde.js';
import { R } from './scene.js';
import { KIT } from '../partie/tenues.js';

/* Vignette d'un visage : tête et épaules, rendues à part. */
export function vignette(v) {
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
