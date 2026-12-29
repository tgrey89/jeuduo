/* Mains de très près : à l'arrêt puis en course, gauche et droite, trois angles. node vue.mjs mains.mjs <sortie> [f : femmes] [premier joueur] */
function filme(premier) {
  const G = window.__g;
  const R = G.R;
  const rendu = R.render;
  window.__hold = 1;
  R.render = () => {};
  G.start(null);
  for (let i = 0; i < 10; i++) G.tick(1 / 60);
  const N = 320;
  R.setPixelRatio(1);
  R.setSize(N, N, false);
  const cam = G.cam3.clone();
  Object.assign(cam, { fov: 8, aspect: 1, near: 0.05 });
  cam.updateProjectionMatrix();
  const figs = G.figs();
  figs.forEach((f) => f.root.position.set(0, -50, 0));
  const o = document.createElement('canvas');
  o.width = N * 6;
  o.height = N * 3;
  const g = o.getContext('2d');
  [
    [premier, 0],
    [premier + 1, 0],
    [premier, 6],
  ].forEach(([j, v], r) => {
    const f = figs[j];
    f.detail(true);
    f.act = null;
    let z = 0;
    for (let i = 0; i < 100; i++) {
      z += v / 60;
      f.update({ x: 0, z, vx: 0, vz: v, ix: 0, iz: v, fx: 0, fz: 1, lookX: 0, lookZ: z + 30 }, 1 / 60);
    }
    f.root.updateMatrixWorld(true);
    ['LeftHand', 'RightHand'].forEach((n, k) => {
      const p = f.bone(n, cam.position.clone());
      const m = k ? -1 : 1;
      p.y -= v ? 0 : 0.07;
      [
        [0, 1],
        [m, 0.3],
        [-m * 0.35, 1],
      ].forEach(([x, y], c) => {
        const d = 2.6 / Math.hypot(x, y);
        cam.position.set(p.x + x * d, p.y + 0.35, p.z + y * d);
        cam.lookAt(p);
        rendu.call(R, G.scene, cam);
        g.drawImage(R.domElement, (k * 3 + c) * N, r * N, N, N);
      });
    });
    f.root.position.set(0, -50, 0);
    f.root.updateMatrixWorld(true);
  });
  R.render = rendu;
  return o.toDataURL('image/jpeg', 0.9);
}
export default async ({ page, ecrire, args }) => {
  const [sexe = 'm', premier = 3] = args;
  const p = await page(600, 600, sexe === 'f' ? { mix: 'f' } : null);
  ecrire('mains.jpg', await p.ev(`(${filme})(${+premier})`));
  console.log('erreurs', JSON.stringify(p.err));
};
