/* Saisie du scan avec de vrais fichiers : photos puis vidéo d'une tête du jeu qui tourne.
   node vue.mjs saisie.mjs <sortie>     vérifie les angles gardés, le recadrage et la place des points */
async function essai() {
  const G = window.__g;
  const R = G.R;
  const rendu = R.render;
  const { Figure } = await import('./jeu/players.js');
  const { depuisPhotos, depuisVideo, enDirect } = await import('./scan/saisie.js');
  const { ouvrir } = await import('./scan/repere.js');
  const { construire } = await import('./scan/tete.js');
  const repere = await ouvrir();
  window.__hold = 1;
  R.render = () => {};
  G.start(null);
  for (let i = 0; i < 10; i++) G.tick(1 / 60);
  const [W, H] = [1080, 1440];
  R.setPixelRatio(1);
  R.setSize(W, H, false);
  const cam = G.cam3.clone();
  Object.assign(cam, { fov: 14, aspect: W / H, near: 0.05 });
  cam.updateProjectionMatrix();
  const f = G.figs()[3];
  G.figs().forEach((x) => x.root.position.set(0, -50, 0));
  f.root.position.set(0, 0, 0);
  f.detail(true);
  const p = cam.position.clone();
  const bouge = () => {
    for (let i = 0; i < 60; i++) f.update({ x: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: 1 }, 1 / 60);
    f.root.updateMatrixWorld(true);
    f.bone('Head', p);
  };
  const toile = document.createElement('canvas');
  toile.width = W;
  toile.height = H;
  const g = toile.getContext('2d');
  let recul = 3;
  let biais = 0;
  let hausse = 0.033;
  const pose = (angle) => {
    const a = angle + biais;
    cam.position.set(p.x + Math.sin(a) * recul, p.y + hausse * recul, p.z + Math.cos(a) * recul);
    cam.lookAt(p.x, p.y, p.z);
    rendu.call(R, G.scene, cam);
    g.drawImage(R.domElement, 0, 0);
  };
  /* le joueur regarde où il veut : on place la caméra bien en face de lui avant de commencer */
  const RAD = Math.PI / 180;
  const releve = () => (pose(0), repere.voir(toile));
  const enFace = () => {
    biais = 0;
    hausse = 0.033;
    for (let i = 0; i < 8; i++) {
      const v = releve();
      if (!v) return null;
      if (Math.abs(v.lacet) < 3 && Math.abs(v.tangage + 4) < 4) return v;
      biais += v.lacet * RAD * 0.8;
      hausse += (v.tangage + 4) * RAD * 0.8;
    }
    return null;
  };
  let depart = null;
  for (let i = 0; i < 10 && !depart; i++) {
    bouge();
    depart = enFace();
  }
  if (!depart) throw Error('tête jamais de face');
  const juge = (tri) => {
    const vues = tri.vues();
    const c = document.createElement('canvas');
    return vues.map((v) => {
      c.width = v.img.width;
      c.height = v.img.height;
      c.getContext('2d').putImageData(v.img, 0, 0);
      const r = repere.voir(c);
      let e = 0;
      for (let i = 0; i < 468; i++) e += Math.hypot(r.p[i * 3] - v.p[i * 3], r.p[i * 3 + 1] - v.p[i * 3 + 1]) / 468;
      return {
        lacet: Math.round(v.lacet),
        taille: Math.round(v.taille),
        image: `${c.width}x${c.height}`,
        ecart: +e.toFixed(1),
      };
    });
  };
  const fichiers = [];
  for (const a of [0, -0.25, 0.25, -0.5, 0.5, -0.8, 0.8]) {
    pose(a);
    fichiers.push(new File([await new Promise((r) => toile.toBlob(r, 'image/jpeg', 0.95))], 'a.jpg'));
  }
  const photos = await depuisPhotos(fichiers, () => {});
  const flux = toile.captureStream(15);
  const prise = new MediaRecorder(flux, { mimeType: 'video/webm', videoBitsPerSecond: 12e6 });
  const bouts = [];
  prise.ondataavailable = (e) => bouts.push(e.data);
  prise.start();
  const t0 = performance.now();
  for (let t = 0; t < 5; t = (performance.now() - t0) / 1000) {
    pose(0.85 * Math.sin((t / 5) * 2 * Math.PI));
    await new Promise((r) => setTimeout(r, 60));
  }
  await new Promise((r) => {
    prise.onstop = r;
    prise.stop();
  });
  /* caméra simulée : la tête reste de face, puis tourne d'un côté et de l'autre */
  navigator.mediaDevices.getUserMedia = async () => toile.captureStream(15);
  const textes = [];
  const stop = { on: false };
  recul = 2; // le guide demande un visage plus grand dans l'image
  const debut = performance.now();
  const droite = hausse;
  const tourne = setInterval(() => {
    /* d'abord vue de trop haut, comme un téléphone levé : le guide doit demander de lever le menton */
    const t = (performance.now() - debut) / 1000 - 4;
    hausse = t < 0 ? droite + 0.55 : droite;
    pose(t < 4 ? 0 : 0.85 * Math.sin(((t - 4) / 12) * 2 * Math.PI));
    if (t > 40) stop.on = true;
  }, 80);
  const dit = (m) => textes.at(-1) !== m && textes.push(m);
  const direct = await enDirect(
    Object.assign(document.createElement('video'), { muted: true }),
    document.createElement('canvas'),
    dit,
    stop,
  );
  clearInterval(tourne);
  R.render = rendu;
  const video = await depuisVideo(
    new File(bouts, 'v.webm', { type: 'video/webm' }),
    () => {},
    () => {},
  );
  const vuesVideo = juge(video); // avant construire, qui rend les images
  const o = construire(video.vues(), [60, 46, 36], 1024, 'm');
  return JSON.stringify({
    photos: juge(photos),
    video: vuesVideo,
    direct: direct && juge(direct),
    depart: [depart.lacet, depart.tangage].map(Math.round),
    textes,
    fiche: Object.keys(o.forme),
    octets: o.forme.l.length,
  });
}
export default async ({ page }) => {
  const p = await page(600, 600);
  const r = JSON.parse(await p.ev(`(${essai})()`));
  console.log('tête au départ : lacet, tangage', r.depart.join(', '));
  console.table(r.photos);
  console.table(r.video);
  if (r.direct) console.table(r.direct);
  console.log('messages :', r.textes.join(' | '));
  if (!r.textes.some((m) => /Levez un peu le menton/.test(m))) console.log('RATÉ, tête baissée non signalée');
  if (r.photos.length < 5 || r.video.length < 5) console.log('RATÉ, angles manquants');
  if (!r.direct || r.direct.length < 5) console.log('RATÉ, caméra en direct');
  console.log('fiche', r.fiche, r.octets, 'caractères');
  console.log('erreurs', JSON.stringify(p.err));
};
