/* Corps de près : un joueur par ligne, tourné sous tous les angles. node vue.mjs corps.mjs <sortie> [vitesse] [f : femmes] [lignes] [premier joueur] */
function filme(vitesse, lignes, premier) {
  const G = window.__g;
  const R = G.R;
  const toile = R.domElement;
  const rendu = R.render;
  window.__hold = 1;
  R.render = () => {};
  G.start(null);
  for (let i = 0; i < 10; i++) G.tick(1 / 60);
  const L = 400;
  const H = 640;
  const vues = [0, 45, 90, 180, 270];
  R.setPixelRatio(1);
  R.setSize(L, H, false);
  const cam = G.cam3.clone();
  Object.assign(cam, { fov: 21, aspect: L / H });
  cam.updateProjectionMatrix();
  const figs = G.figs();
  figs.forEach((f) => f.root.position.set(0, -50, 0));
  const planche = document.createElement('canvas');
  planche.width = L * vues.length;
  planche.height = H * lignes;
  const g = planche.getContext('2d');
  g.font = '18px sans-serif';
  g.fillStyle = '#fff';
  for (let r = 0; r < lignes; r++) {
    const f = figs[premier + r];
    f.detail(true);
    f.act = null;
    let z = 0;
    for (let i = 0; i < 100; i++) {
      z += vitesse / 60;
      f.update({ x: 0, z, vx: 0, vz: vitesse, ix: 0, iz: vitesse, fx: 0, fz: 1, lookX: 0, lookZ: z + 30 }, 1 / 60);
    }
    f.root.updateMatrixWorld(true);
    vues.forEach((d, k) => {
      const a = (d * Math.PI) / 180;
      cam.position.set(5.6 * Math.sin(a), 1.25, z + 5.6 * Math.cos(a));
      cam.lookAt(0, 0.93, z);
      rendu.call(R, G.scene, cam);
      g.drawImage(toile, k * L, r * H, L, H);
    });
    g.fillText(`${premier + r} ${f.char}`, 8, r * H + 22);
    f.root.position.set(0, -50, 0);
    f.root.updateMatrixWorld(true);
  }
  R.render = rendu;
  return planche.toDataURL('image/jpeg', 0.9);
}
export default async ({ page, ecrire, args }) => {
  const [vitesse = 0, sexe = 'm', lignes = 3, premier = 1] = args;
  const p = await page(600, 600, sexe === 'f' ? { mix: 'f' } : null);
  ecrire('corps.jpg', await p.ev(`(${filme})(${+vitesse}, ${+lignes}, ${+premier})`));
  console.log('erreurs', JSON.stringify(p.err));
};
