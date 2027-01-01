/* Scan complet sur des visages générés : on photographie la tête du jeu sous une lumière donnée, on la scanne, on compare.
   node vue.mjs scan.mjs <sortie> [visages séparés par des virgules] [video : tête filmée de -50 à 50°]
   Une ligne par visage et par lumière : photo, puis tête obtenue de face, de trois quarts et de profil. */
async function filme(nos, video) {
  const G = window.__g;
  const R = G.R;
  const rendu = R.render;
  const { preparer, Figure } = await import('./jeu/players.js');
  const { construire } = await import('./scan/tete.js');
  const { ouvrir } = await import('./scan/repere.js');
  const { trieur } = await import('./scan/saisie.js');
  const u = './donnees/visages/';
  const im = async (s) => {
    const i = new Image();
    i.src = s;
    await i.decode();
    return i;
  };
  const liste = await (await fetch(u + 'visages.json')).json();
  const repere = await ouvrir();
  window.__hold = 1;
  R.render = () => {};
  G.start(null);
  for (let i = 0; i < 10; i++) G.tick(1 / 60);
  const N = 480;
  R.setPixelRatio(1);
  R.setSize(N, N, false);
  const cam = G.cam3.clone();
  Object.assign(cam, { fov: 7, aspect: 1, near: 0.05 });
  cam.updateProjectionMatrix();
  G.figs().forEach((f) => f.root.position.set(0, -50, 0));
  const kit = {
    shirt: '#b01020',
    shorts: '#111',
    socks: '#b01020',
    trim: '#eeb',
    num: '#fff',
    boots: '#111',
    small: true,
  };
  const tourne = (fiche, angles) => {
    const v = preparer(fiche);
    const f = new Figure({
      char: fiche.sexe === 'f' ? 'f' : 'a',
      visage: v,
      kit: { ...kit, number: 9, name: '' },
      mv: { build: 's', cad: 1, arm: 1, lean: 0 },
    });
    G.scene.add(f.root);
    f.detail(true);
    for (let i = 0; i < 60; i++) f.update({ x: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: 1 }, 1 / 60);
    f.root.updateMatrixWorld(true);
    const p = f.bone('Head', cam.position.clone());
    p.y += 0.05;
    /* la caméra se met dans l'axe du regard : pendant le scan on regarde l'appareil, alors qu'au repos le joueur
       baisse la tête et ses paupières cachent le blanc des yeux */
    const regard = f.bn.Head.getWorldDirection(cam.position.clone());
    const haut = Math.atan2(regard.y, Math.hypot(regard.x, regard.z));
    const face = Math.atan2(regard.x, regard.z);
    const images = angles.map((a) => {
      const cote = Math.cos(haut) * 3;
      cam.position.set(p.x + Math.sin(face + a) * cote, p.y + Math.sin(haut) * 3, p.z + Math.cos(face + a) * cote);
      cam.lookAt(p);
      rendu.call(R, G.scene, cam);
      const c = document.createElement('canvas');
      c.width = c.height = N;
      c.getContext('2d').drawImage(R.domElement, 0, 0);
      return c;
    });
    G.scene.remove(f.root);
    return images;
  };
  /* lumières de pièce : fenêtre à gauche, lampe jaune au plafond */
  const LUMIERES = [
    [0, 0, N, 0, 'rgb(255,250,245)', 'rgb(95,95,120)'],
    [0, 0, 0, N, 'rgb(255,225,170)', 'rgb(110,85,60)'],
  ];
  const o = document.createElement('canvas');
  o.width = N * 4;
  o.height = N * nos.length * LUMIERES.length;
  const g = o.getContext('2d');
  const bilan = [];
  let ligne = 0;
  for (const no of nos) {
    const f0 = liste[no];
    const commun = { m: 2, sexe: f0.sexe, cheveux: f0.cheveux, teinte: f0.teinte, cote: f0.cote || 512, tk: 'p' };
    const modele = {
      ...f0,
      ...commun,
      forme: f0.forme || { c: f0.c, e: f0.e },
      img: await im(`${u}v${no}.jpg`),
      dens: await im(f0.dens),
    };
    const angles = video ? [0, -0.87, -0.7, -0.5, -0.35, -0.2, 0.2, 0.35, 0.5, 0.7, 0.87] : [0];
    const poses = tourne(modele, angles);
    for (const [x0, y0, x1, y1, a, b] of LUMIERES) {
      const tri = trieur();
      const y = N * ligne++;
      const prises = [];
      for (const pose of poses) {
        const photo = document.createElement('canvas');
        photo.width = photo.height = N * 2;
        const h = photo.getContext('2d');
        h.drawImage(pose, 0, 0, N * 2, N * 2);
        const d = h.createLinearGradient(x0 * 2, y0 * 2, x1 * 2, y1 * 2);
        d.addColorStop(0, a);
        d.addColorStop(1, b);
        h.globalCompositeOperation = 'multiply';
        h.fillStyle = d;
        h.fillRect(0, 0, N * 2, N * 2);
        if (pose === poses[0]) g.drawImage(photo, 0, y, N, N);
        const v = repere.voir(photo);
        if (!v) continue;
        v.img = h.getImageData(0, 0, N * 2, N * 2);
        prises.push(v);
        tri.ajoute(v, v.img);
      }
      const vues = video ? tri.vues() : prises;
      const v = vues[0];
      if (!v) {
        bilan.push(no + ' : visage non trouvé');
        continue;
      }
      const t0 = performance.now();
      const r = construire(vues, f0.teinte, 1024, f0.sexe);
      bilan.push(
        `${no} : ${vues.length} vue(s), lacet ${v.lacet.toFixed(0)}°, ${Math.round(performance.now() - t0)} ms, teint ${r.ton.map(Math.round)} (modèle ${f0.ton}), gain ${r.gain}`,
      );
      tourne({ ...commun, ...r }, [0, 0.8, -1.5]).forEach((c, k) => g.drawImage(c, N * (k + 1), y));
    }
  }
  R.render = rendu;
  return [o.toDataURL('image/jpeg', 0.9), bilan.join('\n')];
}
export default async ({ page, ecrire, args }) => {
  const p = await page(600, 600);
  const [img, bilan] = await p.ev(
    `(${filme})(${JSON.stringify((args[0] || '1,9').split(',').map(Number))}, ${args[1] === 'video'})`,
  );
  ecrire('scan.jpg', img);
  console.log(bilan);
  console.log('erreurs', JSON.stringify(p.err));
};
