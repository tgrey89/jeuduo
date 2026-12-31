/* Chaque stade vu du terrain, de haut, du virage et en vue télé. node vue.mjs stades.mjs <sortie> [clubs séparés par des virgules] [paysage|portrait] [jour|soir|nuit] */
const TAILLES = { paysage: [844, 390], portrait: [390, 844] };
const VUES = [
  ['virage', [3, 1.8, -8], [0, 6, -46], 52],
  ['large', [22, 24, 46], [0, 0, -14], 50],
  ['coin', [-6, 3, 6], [34, 8, 44], 60],
];
const photo = (de, vers, angle) => `(() => {
  const c = __g.cam3.clone();
  c.position.set(${de});
  c.fov = ${angle};
  c.lookAt(${vers});
  c.updateProjectionMatrix();
  c.updateMatrixWorld();
  __g.R.setRenderTarget(null);
  __g.R.render(__g.scene, c);
  return __g.R.domElement.toDataURL('image/jpeg', 0.88);
})()`;

export default async ({ page, ecrire, args }) => {
  const [liste = 'moi,calanque,garrigue,corons,beffroi,rivage,granit,sapins', sens = 'paysage', heure = 'nuit'] = args;
  const p = await page(...TAILLES[sens], { v: 6, aide: false, len: '120', rendu: '1' });
  await p.ev('window.__hold = 1');
  for (const id of liste.split(',')) {
    const [ms, places] = await p.ev(`__g.visite('${id}', '${heure}')`);
    await p.ev('for (let i = 0; i < 150; i++) __g.tick(1 / 60, true)');
    for (const [nom, de, vers, angle] of VUES) ecrire(`${id}_${nom}.jpg`, await p.ev(photo(de, vers, angle)));
    console.log(id, 'bâti en', ms.toFixed(0), 'ms,', places, 'spectateurs');
  }
  console.log('erreurs', JSON.stringify(p.err));
};
