/* Coiffures de près : devant, trois quarts, dessus, derrière. node vue.mjs coiffures.mjs <sortie> [codes de coupe séparés par des virgules] [visage 0-15] [1 : modèle de loin] [1 : cheveux complets du joueur] */
async function filme(codes, no, loin, moi) {
  const G = window.__g;
  const R = G.R;
  const rendu = R.render;
  const { preparer, Figure } = await import('./jeu/players.js');
  const u = './donnees/visages/';
  const im = (s) =>
    new Promise((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = ko;
      i.src = s;
    });
  const f0 = (await (await fetch(u + 'visages.json')).json())[no];
  const commun = {
    ...f0,
    m: 2,
    forme: f0.forme || { c: f0.c, e: f0.e },
    cote: f0.cote || 512,
    tk: 'p',
    img: await im(`${u}v${no}.jpg`),
    dens: await im(f0.dens),
  };
  window.__hold = 1;
  R.render = () => {};
  G.start(null);
  for (let i = 0; i < 10; i++) G.tick(1 / 60);
  const N = 380;
  R.setPixelRatio(1);
  R.setSize(N, N, false);
  const cam = G.cam3.clone();
  Object.assign(cam, { fov: 9, aspect: 1, near: 0.05 });
  cam.updateProjectionMatrix();
  G.figs().forEach((f) => f.root.position.set(0, -50, 0));
  const vues = [
    [0, 0.1],
    [0.8, 0.35],
    [0, 1.1],
    [3.14, 0.4],
  ];
  const o = document.createElement('canvas');
  o.width = N * vues.length;
  o.height = N * codes.length;
  const g = o.getContext('2d');
  g.font = '18px sans-serif';
  g.fillStyle = '#fff';
  codes.forEach((k, r) => {
    const v = preparer({ ...commun, cheveux: k });
    v.bot = !moi;
    const f = new Figure({
      char: 'a',
      visage: v,
      kit: {
        shirt: '#b01020',
        shorts: '#111',
        socks: '#b01020',
        trim: '#eeb',
        num: '#fff',
        boots: '#111',
        small: true,
        number: 9,
        name: '',
      },
      mv: { build: 's', cad: 1, arm: 1, lean: 0 },
    });
    G.scene.add(f.root);
    f.detail(!loin);
    for (let i = 0; i < 60; i++) f.update({ x: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: 1 }, 1 / 60);
    f.root.updateMatrixWorld(true);
    const p = f.bone('Head', cam.position.clone());
    p.y += 0.07;
    vues.forEach(([a, h], c) => {
      const d = 3;
      cam.position.set(p.x + Math.sin(a) * Math.cos(h) * d, p.y + Math.sin(h) * d, p.z + Math.cos(a) * Math.cos(h) * d);
      cam.lookAt(p);
      rendu.call(R, G.scene, cam);
      g.drawImage(R.domElement, c * N, r * N, N, N);
    });
    g.fillText(k || 'rasé', 8, r * N + 22);
    G.scene.remove(f.root);
  });
  R.render = rendu;
  return o.toDataURL('image/jpeg', 0.9);
}
export default async ({ page, ecrire, args }) => {
  const [codes = 'l,q,h,r', no = 9, loin = 0, moi = 0] = args;
  const p = await page(600, 600);
  ecrire('coiffures.jpg', await p.ev(`(${filme})(${JSON.stringify(codes.split(','))}, ${+no}, ${+loin}, ${+moi})`));
  console.log('erreurs', JSON.stringify(p.err));
};
