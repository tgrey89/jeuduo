/* Écran « Mon joueur » avec plusieurs tailles et poids, puis l'équipe et le match. node vue.mjs gabarits.mjs <sortie> [paysage|portrait] */
const TAILLES = { paysage: [844, 390], portrait: [390, 844] };
const CAS = [
  ['habituel', null, null],
  ['petit_leger', 163, 'min'],
  ['petit_lourd', 163, 'max'],
  ['grand_leger', 203, 'min'],
  ['grand_lourd', 203, 'max'],
];
const regle = (cm, bout) => `(() => {
  const change = (id, v) => {
    const e = document.getElementById(id);
    if (v !== undefined) e.value = v;
    e.oninput();
    e.onchange();
  };
  if (${cm}) { change('gTaille', ${cm}); const p = document.getElementById('gPoids'); change('gPoids', p['${bout}']); }
  else document.getElementById('gNeutre').click();
  for (let i = 0; i < 90; i++) __g.tick(1 / 60);
  return document.getElementById('gTailleV').textContent + ' ' + document.getElementById('gPoidsV').textContent + ' | '
    + [...document.querySelectorAll('#gStats .gl')].map((l) => l.innerText.replace(/\\s+/g, ' ')).join(', ');
})()`;

export default async ({ page, args }) => {
  const [sens = 'paysage'] = args;
  const p = await page(...TAILLES[sens], { v: 6, aide: false });
  await p.attendre(900);
  await p.ev(`window.__hold = 1; document.getElementById('bMoi').click(); 1`);
  for (const [nom, cm, bout] of CAS) {
    console.log(nom, await p.ev(regle(cm, bout)));
    await p.ev(`document.getElementById('gTaille').scrollIntoView({ block: 'center' }); 1`);
    await p.attendre(250);
    await p.ev('for (let i = 0; i < 90; i++) __g.tick(1 / 60)');
    await p.shot(`${sens}_${nom}`);
  }
  await p.ev(`__g.start(null); for (let i = 0; i < 90; i++) __g.tick(1 / 60); 1`);
  await p.shot(sens + '_match');
  console.log(
    await p.ev(
      `__g.w.players.map((q) => (q.team ? 'adv ' : 'eq ') + q.prof + ' ' + q.gab.cm + '/' + q.gab.kg).join(', ')`,
    ),
  );
  console.log('erreurs', JSON.stringify(p.err));
};
