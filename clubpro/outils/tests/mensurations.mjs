/* Tours et largeurs du corps en cm, comparés à ceux d'un footballeur et d'une footballeuse.
   node vue.mjs mensurations.mjs <sortie> [gabarits, par défaut a_s,a_v,a_p,f_s] */
async function mesure(gabarits) {
  const { geo } = await import('./jeu/joueurs/corps.js');
  const { BI, D } = await import('./jeu/joueurs/donnees.js');
  const { carrure } = await import('./jeu/joueurs/silhouette.js');
  const NA = 24;
  const sortie = {};
  for (const k of gabarits) {
    carrure(k);
    const J = D.h.chars[k].joints;
    const r = {};
    /* tour d'une tranche : plus grand rayon par secteur autour du centre */
    const tour = (part, A, B, t0, os) => {
      const g = geo(k, part);
      const P = g.attributes.position.array;
      const I = g.attributes.skinIndex.array;
      const W = g.attributes.skinWeight.array;
      const d = [0, 1, 2].map((i) => B[i] - A[i]);
      const L = Math.hypot(...d);
      const u = d.map((x) => x / L);
      const v = Math.abs(u[1]) > 0.5 ? [1, 0, 0] : [0, 1, 0];
      const s = v.reduce((a, x, i) => a + x * u[i], 0);
      const e = v.map((x, i) => x - s * u[i]);
      const l = Math.hypot(...e);
      const x1 = e.map((x) => x / l);
      const x2 = [u[1] * x1[2] - u[2] * x1[1], u[2] * x1[0] - u[0] * x1[2], u[0] * x1[1] - u[1] * x1[0]];
      const pts = [];
      for (let i = 0; i < P.length / 3; i++) {
        let w = 0;
        for (let z = 0; z < 4; z++) if (os.includes(I[i * 4 + z])) w += W[i * 4 + z] / 255;
        if (w < 0.5) continue;
        const p = [0, 1, 2].map((z) => P[i * 3 + z] - A[z]);
        const t = p.reduce((a, x, z) => a + x * u[z], 0) / L;
        if (Math.abs(t - t0) * L > 0.018) continue;
        pts.push([p.reduce((a, x, z) => a + x * x1[z], 0), p.reduce((a, x, z) => a + x * x2[z], 0)]);
      }
      if (pts.length < 6) return null;
      const bornes = [0, 1].map((z) => [Math.min(...pts.map((q) => q[z])), Math.max(...pts.map((q) => q[z]))]);
      const c = bornes.map(([a, b]) => (a + b) / 2);
      const R = Array(NA).fill(0);
      for (const q of pts) {
        const a = Math.floor(((Math.atan2(q[1] - c[1], q[0] - c[0]) / (2 * Math.PI) + 1) * NA) % NA);
        R[a] = Math.max(R[a], Math.hypot(q[0] - c[0], q[1] - c[1]));
      }
      const S = R.map((x, a) => [x, (a * 2 * Math.PI) / NA]).filter(([x]) => x);
      let per = 0;
      S.forEach(([x, a], i) => {
        const [y, b] = S[(i + 1) % S.length];
        per += Math.sqrt(x * x + y * y - 2 * x * y * Math.cos(b - a));
      });
      return [per * 100, ...bornes.map(([a, b]) => (b - a) * 100)].map((x) => +x.toFixed(1));
    };
    const j = (n) => J[BI(n)];
    const bras = [BI('LeftArm'), BI('LeftForeArm')];
    const jambe = [BI('LeftUpLeg'), BI('LeftLeg'), BI('LeftFoot')];
    const tronc = ['Hips', 'Spine', 'Spine1', 'Spine2', 'LeftShoulder', 'RightShoulder', 'LeftUpLeg', 'RightUpLeg'].map(
      BI,
    );
    for (const [nom, part, a, b, t, os] of [
      ['deltoide', 'kit', 'LeftArm', 'LeftForeArm', 0.12, bras],
      ['biceps', 'skin', 'LeftArm', 'LeftForeArm', 0.62, bras],
      ['coude', 'skin', 'LeftArm', 'LeftForeArm', 0.98, bras],
      ['avant-bras', 'skin', 'LeftForeArm', 'LeftHand', 0.25, bras],
      ['avant-bras bas', 'skin', 'LeftForeArm', 'LeftHand', 0.7, bras],
      ['cuisse haut', 'skin', 'LeftUpLeg', 'LeftLeg', 0.45, jambe],
      ['cuisse milieu', 'skin', 'LeftUpLeg', 'LeftLeg', 0.6, jambe],
      ['cuisse bas', 'skin', 'LeftUpLeg', 'LeftLeg', 0.8, jambe],
      ['genou', 'skin', 'LeftUpLeg', 'LeftLeg', 1, jambe],
      ['mollet', 'kit', 'LeftLeg', 'LeftFoot', 0.3, jambe],
      ['mollet bas', 'kit', 'LeftLeg', 'LeftFoot', 0.55, jambe],
      ['cheville', 'kit', 'LeftLeg', 'LeftFoot', 0.88, jambe],
    ])
      r[nom] = tour(part, j(a), j(b), t, os);
    const H = [0, j('LeftUpLeg')[1], j('Spine1')[2]];
    const C = [0, j('Neck')[1], j('Spine1')[2]];
    for (const [nom, t] of [
      ['bassin', 0.05],
      ['taille', 0.35],
      ['torse', 0.7],
    ])
      r[nom] = tour('kit', H, C, t, tronc);
    r.articulations = +((j('LeftArm')[0] - j('RightArm')[0]) * 100).toFixed(1);
    r.taille_debout = +((j('Head')[1] + 0.22) * 100).toFixed(0);
    sortie[k] = r;
  }
  return JSON.stringify(sortie);
}
/* tours réels en cm (joueurs d'environ 1,82 m et 77 kg, joueuses d'environ 1,68 m et 61 kg) ; maillot et chaussettes compris */
export default async ({ page, args }) => {
  const p = await page(400, 400);
  const r = JSON.parse(await p.ev(`(${mesure})(${JSON.stringify((args[0] || 'a_s,a_v,a_p,f_s').split(','))})`));
  console.log('tour, largeur 1, largeur 2 (cm)');
  for (const n of Object.keys(Object.values(r)[0]))
    console.log(
      n.padEnd(15),
      Object.keys(r)
        .map((k) => `${k} ${r[k][n]}`.padEnd(24))
        .join(''),
    );
};
