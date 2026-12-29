/* Attitudes à l'arrêt : sept joueurs côte à côte, à quatre instants, et mesure des pieds. node vue.mjs attentes.mjs <sortie> [veille 0-1] [f : femmes] */
function filme(veille) {
  const G = window.__g;
  const R = G.R;
  const rendu = R.render;
  window.__hold = 1;
  R.render = () => {};
  G.start(null);
  for (let i = 0; i < 10; i++) G.tick(1 / 60);
  const L = 1500;
  const H = 380;
  R.setPixelRatio(1);
  R.setSize(L, H, false);
  const cam = G.cam3.clone();
  Object.assign(cam, { fov: 7.4, aspect: L / H });
  cam.updateProjectionMatrix();
  const figs = G.figs();
  const F = figs.slice(1, 8);
  figs.forEach((f) => f.root.position.set(0, -50, 0));
  const o = document.createElement('canvas');
  o.width = L;
  o.height = H * 4;
  const g = o.getContext('2d');
  let glisse = 0;
  let bas = 9;
  let n = 0;
  const P = cam.position.clone();
  const avant = F.map(() => [null, null]);
  F.forEach((f) => {
    f.detail(true);
    f.act = null;
  });
  for (let i = 0; i < 1300; i++) {
    F.forEach((f, k) => {
      f.update(
        { x: (k - 3) * 1.15, z: 0, vx: 0, vz: 0, fx: 0, fz: 1, alert: veille, lookX: (k - 3) * 1.15, lookZ: 30 },
        1 / 60,
      );
      f.root.updateMatrixWorld(true);
      if (i < 60) return;
      ['LeftFoot', 'RightFoot'].forEach((s, m) => {
        f.bone(s, P);
        const a = avant[k][m];
        bas = Math.min(bas, P.y);
        if (a && f.ft[m].on && a[2]) {
          glisse = Math.max(glisse, Math.hypot(P.x - a[0], P.z - a[1]) * 60);
          n++;
        }
        avant[k][m] = [P.x, P.z, f.ft[m].on];
      });
    });
    const r = (i - 100) / 390;
    if (r < 0 || r % 1) continue;
    cam.position.set(4, 1.5, 15);
    cam.lookAt(0, 0.92, 0);
    rendu.call(R, G.scene, cam);
    g.drawImage(R.domElement, 0, r * H, L, H);
  }
  R.render = rendu;
  return [
    o.toDataURL('image/jpeg', 0.9),
    `pied posé le plus rapide ${glisse.toFixed(2)} m/s, cheville la plus basse ${bas.toFixed(3)} m, ${n} mesures`,
  ];
}
export default async ({ page, ecrire, args }) => {
  const [veille = 0, sexe = 'm'] = args;
  const p = await page(600, 600, sexe === 'f' ? { mix: 'f' } : null);
  const [image, texte] = await p.ev(`(${filme})(${+veille})`);
  ecrire('attentes.jpg', image);
  console.log(texte, '| erreurs', JSON.stringify(p.err));
};
