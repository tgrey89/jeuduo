/* Bouton TIR selon qui a le ballon : libellé, vignette du but, tir parti ou non.
   node vue.mjs tir.mjs <sortie> */
function essais() {
  const G = window.__g;
  window.__hold = 1;
  G.R.render = () => {};
  const lignes = [];
  const CAS = [
    'à moi',
    'adversaire',
    'libre, touché par adversaire',
    'libre, passe pour moi',
    'centre adverse en l’air',
    'perdu pendant l’appui',
    'demande au partenaire',
  ];
  for (const cas of CAS) {
    G.start(null);
    const w = G.w;
    for (let i = 0; i < 200; i++) G.tick(1 / 60);
    const h = w.human;
    const b = w.ball;
    const but = w.dir * 35;
    const avec = w.players.find((p) => p.team === 0 && p.line !== 'G' && p !== h);
    const contre = w.players.find((p) => p.team === 1 && p.line !== 'G');
    w.players.forEach((p, i) =>
      Object.assign(p, { x: i % 2 ? -20 : 20, z: (i - 8) * 1.2, vx: 0, vz: 0, wind: null, kickCd: 0 }),
    );
    Object.assign(h, { x: 0, z: but - w.dir * 14, fx: 0, fz: w.dir });
    Object.assign(w, {
      mode: 'play',
      restart: null,
      cmd: null,
      owner: null,
      passTarget: null,
      passFrom: null,
      shotLive: false,
    });
    Object.assign(b, { x: 0, y: 0.11, z: h.z + w.dir * 0.6, vx: 0, vy: 0, vz: 0 });
    const libre = (p, d) => {
      Object.assign(w, { owner: null, lastKicker: p, lastTouchTeam: p.team, possTeam: p.team });
      b.z = h.z + w.dir * d;
    };
    const tient = (p) => {
      Object.assign(p, { x: b.x + 0.5, z: b.z + w.dir * 0.3 });
      Object.assign(w, { owner: p, lastKicker: p, lastTouchTeam: p.team, possTeam: p.team });
    };
    if (cas === 'à moi' || cas === 'perdu pendant l’appui')
      (tient(h), Object.assign(h, { x: 0, z: b.z - w.dir * 0.6 }));
    if (cas === 'adversaire') ((b.z = h.z + w.dir * 3), tient(contre));
    if (cas === 'libre, touché par adversaire') libre(contre, 2.5);
    if (cas === 'libre, passe pour moi') (libre(avec, 2.5), (w.passTarget = h), (b.vz = -w.dir * 4));
    if (cas === 'centre adverse en l’air') (libre(contre, 3), Object.assign(b, { y: 2.2, vy: 2.6, vz: -w.dir * 4.5 }));
    if (cas === 'demande au partenaire') ((b.x = 6), tient(avec));
    const tirs = w.hs.shots;
    G.tick(1 / 60);
    G.press('shoot');
    const vus = new Set();
    let tete = 0;
    for (let i = 0; i < 150; i++) {
      if (cas === 'perdu pendant l’appui' && i === 8) libre(contre, 2.5);
      if (i === 24) G.release('shoot');
      const avant = h.jumpT;
      G.tick(1 / 60);
      if (h.jumpT > 0 && avant <= 0) tete++;
      if (i < 24)
        vus.add(
          document.querySelector('#bShoot span').textContent +
            (document.getElementById('gv').hidden ? '' : ' + viseur'),
        );
    }
    lignes.push(`${cas} : bouton ${[...vus].join(' puis ')} | tirs ${w.hs.shots - tirs} | sauts ${tete}`);
  }
  return lignes.join('\n');
}
export default async ({ page }) => {
  const p = await page(844, 390, { len: '120' });
  console.log(await p.ev(`(${essais})()`), '\nerreurs', JSON.stringify(p.err));
};
