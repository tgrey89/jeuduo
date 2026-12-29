/* Façons de courir : les sept profils côte à côte, même vitesse, à plusieurs instants. node vue.mjs profils.mjs <sortie> [vitesse] [angle en degrés] */
function filme(vitesse, angle) {
  const G = window.__g;
  const R = G.R;
  const toile = R.domElement;
  const rendu = R.render;
  window.__hold = 1;
  R.render = () => {};
  G.start(null);
  for (let i = 0; i < 10; i++) G.tick(1 / 60);
  const L = 1500;
  const H = 300;
  const rangs = 4;
  R.setPixelRatio(1);
  R.setSize(L, H, false);
  const cam = G.cam3.clone();
  Object.assign(cam, { fov: 6.6, aspect: L / H });
  cam.updateProjectionMatrix();
  const noms = ['finisseur', 'ailier', 'meneur', 'recuperateur', 'central', 'lateral', 'gardien'];
  const figs = G.figs();
  const F = noms.map((n, i) => {
    const f = figs[i + 1];
    f.detail(true);
    f.act = null;
    f.allure = new f.allure.constructor(n);
    return f;
  });
  figs.forEach((f) => f.root.position.set(0, -50, 0));
  const planche = document.createElement('canvas');
  planche.width = L;
  planche.height = H * rangs;
  const g = planche.getContext('2d');
  g.font = '15px sans-serif';
  g.fillStyle = '#fff';
  const a = (angle * Math.PI) / 180;
  const ux = Math.cos(a);
  const uz = Math.sin(a);
  for (let i = 0; i < 150; i++) {
    const z = i * (vitesse / 60);
    F.forEach((f, k) => {
      const e = (k - 3) * 1.45;
      f.update(
        {
          x: e * uz,
          z: z - e * ux,
          vx: 0,
          vz: vitesse,
          ix: 0,
          iz: vitesse,
          fx: 0,
          fz: 1,
          lookX: e * uz,
          lookZ: z + 30,
        },
        1 / 60,
      );
    });
    const r = (i - 108) / 11;
    if (r < 0 || r >= rangs || r % 1) continue;
    F.forEach((f) => f.root.updateMatrixWorld(true));
    cam.position.set(18 * ux, 1.5, z + 18 * uz);
    cam.lookAt(0, 0.95, z);
    rendu.call(R, G.scene, cam);
    g.drawImage(toile, 0, r * H, L, H);
    if (!r) noms.forEach((n, k) => g.fillText(n, L / 2 + (k - 3) * 195 - 40, 18));
  }
  R.render = rendu;
  return planche.toDataURL('image/jpeg', 0.88);
}
export default async ({ page, ecrire, args }) => {
  const [vitesse = 6.5, angle = 0] = args.map(Number);
  const p = await page(600, 600);
  ecrire('profils.jpg', await p.ev(`(${filme})(${vitesse}, ${angle})`));
  console.log('erreurs', JSON.stringify(p.err));
};
