/* Écran du championnat : saison neuve, journées, abandon, fin de saison, ancienne sauvegarde.
   node vue.mjs championnat.mjs <sortie> [portrait|paysage] */
const ECRANS = [
  [390, 844, 'portrait'],
  [844, 390, 'paysage'],
];
const texte = (id) => `document.getElementById('${id}').textContent`;
const clic = (id) => `document.getElementById('${id}').click()`;
const sauvegarde = `JSON.parse(localStorage.getItem('clubpro')).lig`;
/* un match du championnat, terminé tout de suite avec ce score */
const joue = (a, b) => `(async () => {
  const dessin = __g.R.render;
  __g.R.render = () => {};
  window.__hold = 1;
  ${clic('ligGo')};
  for (let i = 0; i < 30; i++) __g.tick(1 / 60);
  __g.w.score[0] = ${a};
  __g.w.score[1] = ${b};
  for (let i = 0; i < 60 * 400 && __g.state !== 'end'; i++) {
    __g.w.clock = Math.max(__g.w.clock, 1e4);
    __g.tick(1 / 60);
  }
  __g.R.render = dessin;
  window.__hold = 0;
  await new Promise((r) => setTimeout(r, 2000));
  return [__g.state, document.querySelector('#end .enj')?.textContent, __g.w.score.join('-')];
})()`;

export default async ({ page, args }) => {
  for (const [l, h, nom] of ECRANS.filter((e) => !args[0] || e[2] === args[0])) {
    const dit = (bon, ...m) => console.log(bon ? 'ok   ' : 'RATÉ ', nom, ...m);
    const p = await page(l, h, { v: 6, aide: false, len: '45' });
    await p.attendre(1200); // fondu de l'écran de chargement
    await p.ev(clic('bLig'));
    await p.shot(nom + '_debut');
    dit((await p.ev(`document.querySelectorAll('.cl tbody tr').length`)) === 8, 'huit clubs au classement');

    const fin = await p.ev(joue(3, 0));
    dit(fin[0] === 'end' && /Journée 1 sur 7/.test(fin[1]), 'fin de match', JSON.stringify(fin));
    await p.shot(nom + '_fin_match');
    await p.ev(clic('x1'));
    await p.attendre(500);
    await p.shot(nom + '_journee2');
    await p.ev(`document.getElementById('lig').scrollTop = 1e4`);
    await p.shot(nom + '_bas');
    await p.ev(`window.__hold = 1`);

    await p.ev(`${clic('ligGo')}; for (let i = 0; i < 60; i++) __g.tick(1 / 60); ${clic('bPause')}; ${clic('x2')}; 1`);
    const avis = await p.ev(texte('x2'));
    dit(/défaite 0-3/.test(avis), 'abandon annoncé :', avis);
    await p.shot(nom + '_abandon');
    await p.ev(clic('x2'));
    const s = await p.ev(`${sauvegarde}.saison.resultats[1].find((m) => m.includes('moi'))`);
    dit((s[0] === 'moi' ? s[3] - s[2] : s[2] - s[3]) === 3, 'abandon compté', JSON.stringify(s));

    for (let j = 2; j < 7; j++) {
      await p.ev(joue(4, 0));
      await p.ev(clic('x1'));
    }
    await p.shot(nom + '_saison_finie');
    const apres = await p.ev(sauvegarde);
    dit(
      apres.saison.issue && apres.d === (apres.saison.issue === 'montee' ? 4 : 5),
      'fin :',
      await p.ev(texte('ligP')),
    );
    dit((await p.ev(texte('ligGo'))) === 'Nouvelle saison', 'bouton de nouvelle saison');
    await p.ev(clic('ligGo'));
    dit((await p.ev(`${sauvegarde}.saison.resultats.length`)) === 0, 'nouvelle saison :', await p.ev(texte('ligH')));
    dit(!p.err.length, 'erreurs', JSON.stringify(p.err));

    const lig = { d: 3, j: 5, pts: 9, r: Array(5).fill(['Rivage', '2-1', 1]), best: 3, titres: 0 };
    const q = await page(l, h, { v: 6, aide: false, lig });
    await q.ev(clic('bLig'));
    await q.shot(nom + '_ancienne');
    dit(/9 points en 5 matchs/.test(await q.ev(texte('ligP'))), 'ancienne saison gardée :', await q.ev(texte('ligP')));
    const fin3 = await q.ev(joue(0, 2));
    dit(/maintien en Division 3/.test(fin3[1]), 'ancienne saison finie avec ses règles :', fin3[1]);
    await q.ev(clic('x1'));
    dit((await q.ev(`document.querySelectorAll('.cl .bas').length`)) === 2, 'division 3 : deux places de descente');
    await q.shot(nom + '_division3');
    dit(!q.err.length, 'erreurs', JSON.stringify(q.err));
  }
};
