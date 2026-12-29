/* Jambes croisées : joue un match et mesure l'écart des chevilles, de gauche à droite du bassin, selon la vitesse.
   node vue.mjs croise.mjs <sortie> [secondes de jeu] [f : femmes]
   Image à regarder : les cas les plus croisés à l'arrêt et à petite vitesse, vus de dos. */
function mesure(secondes) {
  const G = window.__g;
  const R = G.R;
  const rendu = R.render;
  window.__hold = 1;
  R.render = () => {};
  G.start(null);
  const COTE = 300;
  const COLONNES = 6;
  const VITESSES = [0, 0.4, 1.5, 3, 5, 20]; // m/s : bornes des classes
  const CROISE = 0.03; // m : au-dessous, les jambes se touchent ou se croisent
  const classes = VITESSES.slice(1).map(() => ({ n: 0, croise: 0, l: [] }));
  const cas = [];
  const cam = G.cam3.clone();
  Object.assign(cam, { fov: 24, aspect: 1 });
  cam.updateProjectionMatrix();
  const planche = document.createElement('canvas');
  planche.width = COTE * COLONNES;
  planche.height = COTE * 2;
  const g = planche.getContext('2d');
  g.font = '14px sans-serif';
  const A = cam.position.clone();
  const B = A.clone();
  const C = A.clone();
  const D = A.clone();
  const suivi = new Map();
  let n = 0;
  R.setPixelRatio(1);
  for (let i = 0; i < secondes * 60; i++) {
    G.tick(1 / 60);
    const { w } = G;
    if (i < 60 || i % 3) continue;
    G.figs().forEach((f, k) => {
      const p = w.players[k];
      if (!p || f.act || p.line === 'G' || p.fallT > 0 || p.dv || w.mode === 'goal' || f.gk > 0.3 || p.slideT > 0)
        return;
      f.root.updateMatrixWorld(true);
      f.bone('LeftFoot', A);
      f.bone('RightFoot', B);
      f.bone('LeftUpLeg', C);
      f.bone('RightUpLeg', D);
      const e = ((A.x - B.x) * (C.x - D.x) + (A.z - B.z) * (C.z - D.z)) / Math.hypot(C.x - D.x, C.z - D.z);
      const v = Math.hypot(p.vx, p.vz);
      const c = classes[VITESSES.findIndex((q, j) => v >= q && v < VITESSES[j + 1])];
      c.n++;
      c.l.push(e);
      if (e < CROISE) c.croise++;
      const duree = e < CROISE ? (suivi.get(k) || 0) + 1 : 0;
      suivi.set(k, duree);
      if (e < 0 && v < 3 && duree === 4 && n < COLONNES * 2) {
        f.detail(true);
        R.setSize(COTE, COTE, false);
        cam.position.set(p.x - Math.sin(f.yaw) * 5.5, 1.5, p.z - Math.cos(f.yaw) * 5.5);
        cam.lookAt(p.x, 0.85, p.z);
        rendu.call(R, G.scene, cam);
        const x = (n % COLONNES) * COTE;
        const y = Math.floor(n / COLONNES) * COTE;
        g.drawImage(R.domElement, x, y, COTE, COTE);
        g.fillStyle = '#fff';
        const prise = f.wm > 0.5 && f.mm && f.mm.i >= 0 ? f.mm.B.clips[f.mm.B.cd[f.mm.i]].f.split('/').pop() : 'arrêt';
        g.fillText(
          `${v.toFixed(1)} m/s ${(e * 100).toFixed(0)} cm ${prise} wm ${f.wm.toFixed(1)} d ${f.devie.toFixed(1)}`,
          x + 4,
          y + 16,
        );
        cas.push([k, w.mode, +v.toFixed(2), +e.toFixed(3)]);
        n++;
      }
    });
  }
  R.render = rendu;
  const lignes = classes.map((c, j) => {
    c.l.sort((a, b) => a - b);
    const q = (r) => (c.n ? (c.l[Math.floor(c.n * r)] * 100).toFixed(0) : '-');
    return `${VITESSES[j]} à ${VITESSES[j + 1]} m/s : ${c.n} mesures, croisées ${((100 * c.croise) / (c.n || 1)).toFixed(1)} %, écart cm p1 ${q(0.01)} p5 ${q(0.05)} médiane ${q(0.5)}`;
  });
  return [planche.toDataURL('image/jpeg', 0.88), lignes.join('\n')];
}
export default async ({ page, ecrire, args }) => {
  const [secondes = 60, sexe = 'm'] = args;
  const p = await page(600, 600, sexe === 'f' ? { mix: 'f' } : null);
  const [image, texte] = await p.ev(`(${mesure})(${+secondes})`);
  ecrire('croise.jpg', image);
  console.log(texte, '\nerreurs', JSON.stringify(p.err));
};
