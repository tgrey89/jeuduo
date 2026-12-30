/* Aucun fichier introuvable : menu, match, sons et moteur du scan. node vue.mjs fichiers.mjs <sortie> */
export default async ({ page }) => {
  const p = await page(844, 390);
  await p.ev('__g.start(null)');
  await p.ev('__g.son.preload()');
  await p.ev(`import('./scan/repere.js').then((m) => m.ouvrir(() => {})).then(() => 'ok')`);
  await p.attendre(2500);
  const liste = await p.ev(
    `performance.getEntriesByType('resource').map((r) => [r.responseStatus, new URL(r.name).pathname, r.name.startsWith(location.origin)])`,
  );
  const locaux = liste.filter((r) => r[2]);
  const perdus = liste.filter((r) => r[0] >= 400);
  console.log(`${locaux.length} fichiers du jeu chargés, introuvables : ${JSON.stringify(perdus)}`);
  if (perdus.length) console.log('RATÉ, fichiers introuvables');
  for (const n of ['sons.json', 'pas.json', 'anims.json', 'moteur.json', 'modele.json', 'visages.json']) {
    if (!locaux.some((r) => r[1].endsWith('/' + n))) console.log('RATÉ, jamais demandé :', n);
  }
  console.log('erreurs', JSON.stringify(p.err));
};
