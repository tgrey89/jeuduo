/* Jauge et match entier dans le vrai jeu : l'appui protège le ballon, sa perte s'affiche, aucune erreur jusqu'au bout.
   node vue.mjs jauge.mjs <sortie> */
const appuie = (type) => `document.getElementById('bShoot').dispatchEvent(
  new PointerEvent('${type}', { bubbles: true, pointerId: 7 }));`;

export default async ({ page }) => {
  const p = await page(844, 390);
  await p.ev(`document.querySelector('#sAide [data-v="0"]').click(); window.__hold = 1; __g.start(null);
    for (let i = 0; i < 300; i++) __g.tick(1 / 60); 1`);
  await p.ev(`(() => {
    const { w } = __g;
    const h = w.human;
    w.mode = 'play';
    w.restart = null;
    w.owner = h;
    Object.assign(h, { x: 0, z: 0 });
    Object.assign(w.ball, { x: 0, y: 0.11, z: 0, vx: 0, vz: 0 });
    for (const q of w.teams[1]) Object.assign(q, { x: q.x, z: w.dir * 30 });
    __g.tick(1 / 60);
  })()`);
  await p.attendre(600); // juste après une récupération, l'appui est ignoré exprès
  const tenu = await p.ev(`(() => {
    const { w } = __g;
    ${appuie('pointerdown')}
    for (let i = 0; i < 6; i++) __g.tick(1 / 60);
    const pendant = w.appuiT;
    w.owner = w.teams[1][5];
    Object.assign(w.ball, { x: w.owner.x, z: w.owner.z });
    w.lastTouchTeam = w.possTeam = 1;
    for (let i = 0; i < 3; i++) __g.tick(1 / 60);
    const texte = document.body.innerText.includes('BALLON PRIS');
    ${appuie('pointerup')}
    __g.tick(1 / 60);
    return [pendant, w.appuiT, texte, w.shots[0]];
  })()`);
  console.log(tenu[0] > 0 && tenu[1] === 0 && tenu[2] ? 'JAUGE OK' : 'JAUGE RATÉE', JSON.stringify(tenu));
  await p.shot('pris');
  /* match joué sans dessiner, par morceaux de vingt secondes de jeu */
  await p.ev(`__g.R.render = () => {}; __g.w.events.push({ type: 'chaine', team: 0, n: 6 }); 1`);
  let fin = null;
  for (let n = 0; n < 40 && !(fin && fin[0] === 'end'); n++) {
    fin = await p.ev(`(() => {
      const { w } = __g;
      for (let i = 0; i < 1200 && w.mode !== 'end'; i++) __g.tick(1 / 60);
      return [w.mode, w.score, w.shots];
    })()`);
  }
  console.log(fin[0] === 'end' ? 'MATCH ENTIER OK' : 'MATCH PAS FINI', JSON.stringify(fin));
  console.log('erreurs', JSON.stringify(p.err));
};
