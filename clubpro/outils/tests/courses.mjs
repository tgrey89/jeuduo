/* Courses : film de trajets imposés (vue de côté qui suit le joueur) et mesures.
   node vue.mjs courses.mjs <sortie> [trajets séparés par des virgules] [f : femmes] [taille des images]
   Mesures : changements de prise par seconde, à-coups des jambes, écart entre vitesse de la prise et vitesse du joueur, pieds qui glissent. */
function filme(noms, sexe, cote) {
  const G = window.__g;
  const R = G.R;
  const toile = R.domElement;
  const rendu = R.render;
  window.__hold = 1;
  R.render = () => {};
  G.start(null);
  for (let i = 0; i < 20; i++) G.tick(1 / 60);
  const colonnes = 12;
  R.setPixelRatio(1);
  R.setSize(cote, cote, false);
  const cam = G.cam3.clone();
  Object.assign(cam, { fov: 24, aspect: 1 });
  cam.updateProjectionMatrix();
  /* t : temps ; rend vitesse voulue (vx, vz) et regard (fx, fz) */
  const TRAJETS = {
    marche: () => [0, 1.5, 0, 1],
    trot: () => [0, 3.2, 0, 1],
    course: () => [0, 5.4, 0, 1],
    sprint: () => [0, 7.6, 0, 1],
    depart: (t) => (t < 0.3 ? [0, 0, 0, 1] : [0, 7.4, 0, 1]),
    arret: (t) => (t < 0.5 ? [0, 6.4, 0, 1] : [0, 0, 0, 1]),
    virage90: (t) => (t < 0.5 ? [0, 5.6, 0, 1] : [5.6, 0, 1, 0]),
    demitour: (t) => (t < 0.5 ? [0, 5.6, 0, 1] : [0, -5.6, 0, -1]),
    courbe: (t) => [5.4 * Math.sin(t * 1.3), 5.4 * Math.cos(t * 1.3), Math.sin(t * 1.3), Math.cos(t * 1.3)],
    recul: () => [0, -2.6, 0, 1],
    chasse: () => [2.8, 0, 0, 1],
    chasseG: () => [-2.8, 0, 0, 1],
    chasseL: () => [1.6, 0, 0, 1],
    chasseV: () => [3.8, 0, 0, 1],
    recul45: () => [2, -2.4, 0, 1],
  };
  const liste = noms ? noms.split(',') : Object.keys(TRAJETS);
  const planche = document.createElement('canvas');
  planche.width = cote * colonnes;
  planche.height = cote * liste.length;
  const g = planche.getContext('2d');
  g.font = '13px sans-serif';
  const P = G.w.players;
  const figs = G.figs();
  const n = P.findIndex((p, i) => p.line !== 'G' && !p.isHuman && (figs[i].char[0] === 'f') === (sexe === 'f'));
  figs.forEach((f) => f.root.position.set(0, -50, 0));
  const f = figs[n];
  f.detail(true);
  const lignes = [];
  liste.forEach((nom, r) => {
    const va = TRAJETS[nom];
    const s = { x: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: 1, lookX: 0, lookZ: 40 };
    [s.vx, s.vz, s.fx, s.fz] = va(0);
    f.act = null;
    f.wm = 0;
    f.yaw = Math.atan2(s.fx, s.fz);
    if (f.mm) f.mm.i = -1;
    const dt = 1 / 60;
    const duree = 2.4;
    const m = { sauts: 0, acoup: [], ecart: [], glisse: [], tire: [], rompu: 0 };
    const prises = {};
    let avant = null;
    let vAvant = null;
    let nt = 0;
    let vues = 0;
    const pieds = {};
    for (let i = -40; i < duree / dt; i++) {
      const [wx, wz, fx, fz] = va(Math.max(0, i * dt));
      const dx = wx - s.vx;
      const dz = wz - s.vz;
      const e = Math.min(1, (11 * dt) / (Math.hypot(dx, dz) || 1));
      s.vx += dx * e;
      s.vz += dz * e;
      Object.assign(s, { ix: wx, iz: wz, fx, fz, lookX: s.x + fx * 20, lookZ: s.z + fz * 20 });
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      f.update(s, dt);
      f.root.updateMatrixWorld(true);
      if (i < 0) {
        nt = f.mm ? f.mm.nt : 0;
        continue;
      }
      const v = Math.hypot(s.vx, s.vz);
      if (f.mm && f.mm.i >= 0 && f.wm > 0.5) {
        const M = f.mm;
        const vc = Math.hypot(M.B.v[M.i * 2], M.B.v[M.i * 2 + 1]) * f.scale * f.hipK;
        m.ecart.push(Math.abs(vc - v));
        const c = M.B.clips[M.B.cd[M.i]].f;
        prises[c] = (prises[c] || 0) + 1;
      }
      for (const q of f.ft) {
        if (q.on) m.tire.push(Math.hypot(q.ox, q.oz) * 100);
        if (q.sw > 0.12 && !(q.vu > 0.12)) m.rompu++;
        q.vu = q.sw;
      }
      const os = ['LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftArm', 'RightArm', 'Spine1'].map((b) =>
        f.bn[b].quaternion.clone(),
      );
      if (avant) {
        const vit = os.map((q, k) => q.angleTo(avant[k]) / dt);
        if (vAvant) m.acoup.push(Math.max(...vit.map((q, k) => Math.abs(q - vAvant[k]) / dt)));
        vAvant = vit;
      }
      avant = os;
      for (const b of ['LeftToeBase', 'RightToeBase']) {
        const q = f.bn[b].getWorldPosition(cam.position.clone());
        const a = pieds[b];
        if (a && q.y < 0.05 && a.y < 0.05) m.glisse.push(Math.hypot(q.x - a.x, q.z - a.z) / dt);
        pieds[b] = q;
      }
      const debut = /arret|virage|demi|depart/.test(nom) ? 18 : 30;
      const pas = /arret|virage|demi|depart/.test(nom) ? 7 : 4;
      if (i >= debut && (i - debut) % pas === 0 && vues < colonnes) {
        const biais = /virage|demi|courbe|chasse|recul/.test(nom) ? 0.75 : 0;
        cam.position.set(s.x + 6 * Math.cos(biais), 1.25, s.z + 6 * Math.sin(biais));
        cam.lookAt(s.x, 0.92, s.z);
        rendu.call(R, G.scene, cam);
        g.drawImage(toile, vues * cote, r * cote, cote, cote);
        g.fillStyle = '#fff';
        g.fillText(`${vues ? '' : nom} ${v.toFixed(1)} m/s`, vues * cote + 4, r * cote + 14);
        vues++;
      }
    }
    m.sauts = (f.mm ? f.mm.nt - nt : 0) / duree;
    const tri = (l, q) => (l.length ? l.sort((a, b) => a - b)[Math.floor(l.length * q)] : 0);
    const top = Object.entries(prises)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([k, q]) => k.split('/').pop() + ':' + q);
    lignes.push(
      `${nom.padEnd(9)} prises/s ${m.sauts.toFixed(1)} | à-coup p95 ${tri(m.acoup, 0.95).toFixed(0)} | écart vitesse ${tri(m.ecart, 0.5).toFixed(2)} p90 ${tri(m.ecart, 0.9).toFixed(2)} | glisse p90 ${tri(m.glisse, 0.9).toFixed(2)} | pied retenu cm ${tri(m.tire, 0.5).toFixed(0)} p90 ${tri(m.tire, 0.9).toFixed(0)} rompu ${m.rompu} | ${top.join(' ')}`,
    );
  });
  R.render = rendu;
  return [planche.toDataURL('image/jpeg', 0.86), lignes.join('\n')];
}
export default async ({ page, ecrire, args }) => {
  const [noms = '', sexe = 'm', cote = 200] = args;
  const p = await page(600, 600, sexe === 'f' ? { mix: 'f' } : null);
  const [image, texte] = await p.ev(`(${filme})(${JSON.stringify(noms)}, ${JSON.stringify(sexe)}, ${+cote})`);
  ecrire('courses.jpg', image);
  ecrire('courses.txt', texte);
  console.log(texte, '\nerreurs', JSON.stringify(p.err));
};
