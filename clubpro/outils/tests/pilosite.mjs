/* Barbes et corpulences sur un visage généré. node vue.mjs pilosite.mjs <sortie> [visage] [1 : modèle de loin]
   barbes.jpg : une ligne par barbe. poids.jpg : une ligne par corpulence, en course. */
async function filme(no, loin) {
  const G = window.__g;
  const R = G.R;
  const rendu = R.render;
  const { Figure, preparer } = await import('./jeu/players.js');
  const { BARBES } = await import('./scan/barbe.js');
  window.__hold = 1;
  R.render = () => {};
  G.start(null);
  for (let i = 0; i < 10; i++) G.tick(1 / 60);
  const u = './donnees/visages/';
  const liste = await (await fetch(u + 'visages.json')).json();
  const image = async (s) => {
    const i = new Image();
    i.src = s;
    await i.decode();
    return i;
  };
  const f = liste[no];
  const base = { ...f, forme: f.forme || { c: f.c, e: f.e }, cote: f.cote || 512, tk: 'p', cheveux: 'c' };
  base.img = await image(u + 'v' + no + '.jpg');
  base.dens = await image(f.dens);
  G.figs().forEach((q) => q.root.position.set(0, -50, 0));
  const kit = { shirt: '#b01020', shorts: '#111', socks: '#b01020', trim: '#eeb', num: '#fff', boots: '#111' };
  const cam = G.cam3.clone();
  const angles = [0, 0.7, 1.57, 3.14, -0.7];
  const planche = (cas, l, h, champ, distance, hauteur, vitesse) => {
    R.setPixelRatio(1);
    R.setSize(l, h, false);
    Object.assign(cam, { fov: champ, aspect: l / h, near: 0.05 });
    cam.updateProjectionMatrix();
    const c = document.createElement('canvas');
    c.width = l * angles.length;
    c.height = h * cas.length;
    const g = c.getContext('2d');
    g.font = '18px sans-serif';
    g.fillStyle = '#fff';
    cas.forEach(([nom, o], r) => {
      const q = new Figure({
        char: 'a',
        visage: preparer({ ...base, ...o }),
        kit: { ...kit, number: 9, name: '' },
        mv: { build: 's', cad: 1, arm: 1, lean: 0 },
      });
      G.scene.add(q.root);
      q.detail(!loin);
      let z = 0;
      for (let i = 0; i < 70; i++) {
        z += vitesse / 60;
        q.update({ x: 0, z, vx: 0, vz: vitesse, fx: 0, fz: 1, lookX: 0, lookZ: z + 30 }, 1 / 60);
      }
      q.root.updateMatrixWorld(true);
      const but = hauteur ? cam.position.clone().set(0, hauteur, z) : q.bone('Head', cam.position.clone());
      if (!hauteur) but.y += 0.05;
      angles.forEach((a, k) => {
        cam.position.set(but.x + Math.sin(a) * distance, but.y + 0.1, but.z + Math.cos(a) * distance);
        cam.lookAt(but);
        rendu.call(R, G.scene, cam);
        g.drawImage(R.domElement, k * l, r * h);
      });
      g.fillText(nom, 8, r * h + 22);
      G.scene.remove(q.root);
    });
    return c.toDataURL('image/jpeg', 0.9);
  };
  const barbes = planche(
    Object.entries(BARBES).map(([k, b]) => [b.nom, { barbe: k }]),
    320,
    320,
    8,
    3,
    0,
    0,
  );
  const poids = planche(
    [-1, 0, 0.6, 1].map((p) => ['poids ' + p, { poids: p, barbe: 'photo' }]),
    320,
    480,
    21,
    5.6,
    0.93,
    5,
  );
  R.render = rendu;
  return [barbes, poids];
}
export default async ({ page, ecrire, args }) => {
  const p = await page(600, 600);
  const [barbes, poids] = await p.ev(`(${filme})(${+(args[0] || 0)}, ${!!+args[1]})`);
  ecrire('barbes.jpg', barbes);
  ecrire('poids.jpg', poids);
  console.log('erreurs', JSON.stringify(p.err));
};
