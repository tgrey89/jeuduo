/* Images des spectateurs. */
import * as THREE from 'three';
import { _v } from './calculs.js';
import { Figure } from './figure.js';

/* Public : huit vrais personnages 3D, deux attitudes, photographiés une fois dans une planche. */
export function crowdAtlas(R, env, col, trim) {
  const CW = 160,
    CH = 192,
    rt = new THREE.WebGLRenderTarget(CW * 8, CH * 2, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      samples: 4,
    }),
    sc = new THREE.Scene(),
    cam = new THREE.OrthographicCamera(-0.6, 0.6, 0.72, -0.72, 0.1, 10);
  sc.environment = env;
  sc.environmentIntensity = 0.8;
  const l = new THREE.DirectionalLight(0xfff6ea, 2.6);
  l.position.set(-2, 5, 4);
  sc.add(l, new THREE.HemisphereLight(0xcfdcff, 0x40352c, 0.5));
  cam.position.set(0, 1.62, 5);
  cam.lookAt(0, 1.62, 0);
  const old = R.getRenderTarget(),
    oc = R.getClearColor(new THREE.Color()),
    oa = R.getClearAlpha(),
    ax = R.autoClear,
    tm = R.toneMapping;
  R.autoClear = false;
  R.setRenderTarget(rt);
  R.setClearColor(0, 0);
  R.clear();
  const W = [
      [col, 1],
      [col, 0],
      ['#1c1f28', 1],
      [col, 1],
      ['#c9ccd2', 0],
      ['#2b3a55', 1],
      [col, 0],
      ['#4b4640', 0],
    ],
    tx = [];
  for (let i = 0; i < 8; i++) {
    const c = W[i][0],
      f = new Figure({
        char: 'abcd'[(i * 3 + (i >> 2)) % 4],
        mv: { build: 'svps'[i % 4], cad: 1, arm: 1, lean: 0 },
        kit: {
          shirt: c,
          pat: 'uni',
          sleeve: c,
          trim: c,
          num: c,
          shorts: '#222',
          socks: '#222',
          boots: '#222',
          name: '',
          number: '',
          sponsor: '',
        },
      });
    sc.add(f.root);
    if (W[i][1]) {
      const k = document.createElement('canvas');
      k.width = 64;
      k.height = 8;
      const g = k.getContext('2d');
      for (let q = 0; q < 8; q++) {
        g.fillStyle = q & 1 ? trim : col;
        g.fillRect(q * 8, 0, 8, 8);
      }
      const t = new THREE.CanvasTexture(k);
      t.colorSpace = THREE.SRGBColorSpace;
      tx.push(t);
      const m = new THREE.Mesh(
        new THREE.TorusGeometry(0.105, 0.042, 8, 24),
        new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }),
      );
      m.rotation.x = -1.25;
      m.position.set(0, f.H ? 1.5 : 1.5, 0.02);
      f.sc = m;
      sc.add(m);
    }
    for (let u = 0; u < 2; u++) {
      for (let n = 0; n < 50; n++) f.update({ x: 0, z: 0, vx: 0, vz: 0, fx: Math.sin(i * 0.9) * 0.35, fz: 1 }, 1 / 30);
      if (u) {
        f.arms(0.62, 1.05, 0.35, 0.62, 1.15, 0.3, 1);
      }
      f.root.updateMatrixWorld(true);
      if (f.sc) {
        f.bone('Neck', _v);
        f.sc.position.set(_v.x, _v.y + 0.0, _v.z + 0.03);
      }
      rt.viewport.set(i * CW, u * CH, CW, CH);
      rt.scissor.set(i * CW, u * CH, CW, CH);
      rt.scissorTest = true;
      R.setRenderTarget(rt);
      R.render(sc, cam);
    }
    sc.remove(f.root);
    if (f.sc) sc.remove(f.sc);
    f.meshes.forEach((m) => m.skeleton.dispose());
    f.kitMat.map.dispose();
    f.kitMat.dispose();
  }
  tx.forEach((t) => t.dispose());
  rt.viewport.set(0, 0, CW * 8, CH * 2);
  rt.scissorTest = false;
  R.setRenderTarget(old);
  R.setClearColor(oc, oa);
  R.autoClear = ax;
  return rt;
}
