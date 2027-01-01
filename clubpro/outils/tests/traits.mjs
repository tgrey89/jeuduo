/* Curseurs du visage : nez, pommettes, oreilles, au plus bas, au milieu, au plus haut ; de trois quarts et de profil.
   node vue.mjs traits.mjs <sortie> [visage] */
async function filme(no) {
  const G = window.__g;
  const R = G.R;
  const rendu = R.render;
  const { preparer, Figure } = await import('./jeu/players.js');
  const u = './donnees/visages/';
  const im = async (s) => {
    const i = new Image();
    i.src = s;
    await i.decode();
    return i;
  };
  const f0 = (await (await fetch(u + 'visages.json')).json())[no];
  const base = { ...f0, m: 2, forme: f0.forme || { c: f0.c, e: f0.e }, cote: f0.cote || 512, tk: 'p' };
  Object.assign(base, { img: await im(`${u}v${no}.jpg`), dens: await im(f0.dens), cheveux: 'c' });
  window.__hold = 1;
  R.render = () => {};
  G.start(null);
  for (let i = 0; i < 10; i++) G.tick(1 / 60);
  const N = 340;
  R.setPixelRatio(1);
  R.setSize(N, N, false);
  const cam = G.cam3.clone();
  Object.assign(cam, { fov: 8, aspect: 1, near: 0.05 });
  cam.updateProjectionMatrix();
  G.figs().forEach((f) => f.root.position.set(0, -50, 0));
  const essais = [{}, { nez: -1 }, { nez: 1 }, { pommettes: -1 }, { pommettes: 1 }, { oreilles: -1 }, { oreilles: 1 }];
  const angles = [0, 0.7, 1.57];
  const o = document.createElement('canvas');
  o.width = N * essais.length;
  o.height = N * angles.length;
  const g = o.getContext('2d');
  g.font = '18px sans-serif';
  g.fillStyle = '#fff';
  const kit = { shirt: '#b01020', shorts: '#111', socks: '#b01020', trim: '#eeb', num: '#fff', boots: '#111' };
  essais.forEach((e, k) => {
    const f = new Figure({
      char: base.sexe === 'f' ? 'f' : 'a',
      visage: preparer({ ...base, ...e }),
      kit: { ...kit, small: true, number: 9, name: '' },
      mv: { build: 's', cad: 1, arm: 1, lean: 0 },
    });
    G.scene.add(f.root);
    f.detail(true);
    for (let i = 0; i < 60; i++) f.update({ x: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: 1 }, 1 / 60);
    f.root.updateMatrixWorld(true);
    const p = f.bone('Head', cam.position.clone());
    p.y += 0.06;
    angles.forEach((a, l) => {
      cam.position.set(p.x + Math.sin(a) * 3, p.y + 0.1, p.z + Math.cos(a) * 3);
      cam.lookAt(p);
      rendu.call(R, G.scene, cam);
      g.drawImage(R.domElement, N * k, N * l);
      if (!l) g.fillText(JSON.stringify(e), N * k + 8, 22);
    });
    G.scene.remove(f.root);
  });
  R.render = rendu;
  return o.toDataURL('image/jpeg', 0.9);
}
export default async ({ page, ecrire, args }) => {
  const p = await page(600, 600);
  ecrire('traits.jpg', await p.ev(`(${filme})(${+(args[0] || 0)})`));
  console.log('erreurs', JSON.stringify(p.err));
};
