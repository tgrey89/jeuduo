/* Cheveux en mouvement : arrêt, course, virage, freinage, vus de trois quarts dos. node vue.mjs balance.mjs <sortie> [codes de coupe] [visage 0-15] [1 : modèle de loin] [1 : cheveux complets du joueur] */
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
  const N = 260;
  R.setPixelRatio(1);
  R.setSize(N, N, false);
  const cam = G.cam3.clone();
  Object.assign(cam, { fov: 9, aspect: 1, near: 0.05 });
  cam.updateProjectionMatrix();
  G.figs().forEach((f) => f.root.position.set(0, -50, 0));
  /* temps de chaque image : arrêt, course, virage, freinage */
  const TEMPS = [0.2, 1.4, 1.52, 1.64, 1.76, 2.35, 2.9, 3.05];
  const o = document.createElement('canvas');
  o.width = N * TEMPS.length;
  o.height = N * codes.length;
  const g = o.getContext('2d');
  g.font = '16px sans-serif';
  g.fillStyle = '#fff';
  const mesures = [];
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
    const s = { x: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: 1 };
    const amp = [0, 1, 2].map(() => [9, -9]);
    let c = 0;
    for (let i = 0; i < 200; i++) {
      const t = i / 60;
      const cap = Math.max(0, Math.min(1.4, (t - 2) * 3));
      const v = t < 0.4 || t > 2.7 ? 0 : 7;
      const e = 1 / 9;
      s.vx += (v * Math.sin(cap) - s.vx) * e;
      s.vz += (v * Math.cos(cap) - s.vz) * e;
      Object.assign(s, { fx: Math.sin(cap), fz: Math.cos(cap), ix: v * Math.sin(cap), iz: v * Math.cos(cap) });
      s.x += s.vx / 60;
      s.z += s.vz / 60;
      f.update(s, 1 / 60);
      if (f.ba && t > 1 && t < 2)
        amp.forEach((q, k2) => ((q[0] = Math.min(q[0], f.ba[k2])), (q[1] = Math.max(q[1], f.ba[k2]))));
      if (c < TEMPS.length && t >= TEMPS[c]) {
        f.root.updateMatrixWorld(true);
        const p = f.bone('Head', cam.position.clone());
        p.y -= 0.05;
        const a = f.yaw + 2.5;
        cam.position.set(p.x + Math.sin(a) * 4.5, p.y + 0.6, p.z + Math.cos(a) * 4.5);
        cam.lookAt(p);
        rendu.call(R, G.scene, cam);
        g.drawImage(R.domElement, c * N, r * N, N, N);
        g.fillText(`${k} ${t.toFixed(2)} s`, c * N + 6, r * N + 18);
        c++;
      }
    }
    mesures.push(k + ' ' + (f.ba ? amp.map((q) => q.map((x) => (x * 100).toFixed(1)).join('/')).join('  ') : 'fixe'));
    G.scene.remove(f.root);
  });
  R.render = rendu;
  return [o.toDataURL('image/jpeg', 0.9), mesures.join('\n')];
}
export default async ({ page, ecrire, args }) => {
  const [codes = 'l,q,h,r', no = 9, loin = 0, moi = 0] = args;
  const p = await page(600, 600);
  const [image, texte] = await p.ev(`(${filme})(${JSON.stringify(codes.split(','))}, ${+no}, ${+loin}, ${+moi})`);
  ecrire('balance.jpg', image);
  console.log('cm en course (côté, haut, avant)\n' + texte);
  console.log('erreurs', JSON.stringify(p.err));
};
