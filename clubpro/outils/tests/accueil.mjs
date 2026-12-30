/* Écran de chargement et accueil, en portrait et en paysage, sur réseau lent puis en panne. node vue.mjs accueil.mjs <sortie> [portrait|paysage] */
const DEBIT_OCTETS_S = 2.5e6;
const LATENCE_MS = 60;
const ECART_POIDS_MAX = 0.05;

const ECRANS = [
  [390, 844, 'portrait'],
  [844, 390, 'paysage'],
];

export default async ({ page, args }) => {
  for (const [l, h, nom] of ECRANS.filter((e) => !args[0] || e[2] === args[0])) {
    const p = await page(l, h);
    await p.attendre(600);
    await p.ev(`document.getElementById('hClub').textContent = 'MMMMMMMMMMMM'`);
    await p.shot(nom + '_nom_long');
    await p.ev(`document.getElementById('hClub').textContent = 'LES POTES'`);
    await p.shot(nom + '_accueil');
    console.log(nom, 'version affichée :', await p.ev(`document.querySelector('.marque .ver').textContent`));
    if (nom === 'portrait') {
      const poids = await p.ev(`(async () => {
        const { POIDS } = await import('./jeu/chargement.js');
        const vus = {};
        for (const r of performance.getEntriesByType('resource')) {
          const n = r.name.split('/').pop();
          if (POIDS[n]) vus[n] = r.decodedBodySize / POIDS[n] - 1;
        }
        return [Object.keys(POIDS).length, vus];
      })()`);
      const faux = Object.entries(poids[1]).filter((e) => Math.abs(e[1]) > ECART_POIDS_MAX);
      console.log(
        'poids suivis :',
        Object.keys(poids[1]).length,
        'sur',
        poids[0],
        '; à corriger :',
        JSON.stringify(faux),
      );
    }
    await p.c('Network.enable');
    await p.c('Network.setCacheDisabled', { cacheDisabled: true });
    await p.c('Network.emulateNetworkConditions', {
      offline: false,
      latency: LATENCE_MS,
      downloadThroughput: DEBIT_OCTETS_S,
      uploadThroughput: DEBIT_OCTETS_S,
    });
    await p.c('Page.navigate', { url: await p.ev('location.href') });
    const suite = [];
    const debut = Date.now();
    let mi = false;
    let but = false;
    for (;;) {
      const [pour, classe, pret] = await p
        .ev(`[+document.querySelector('#intro .lg').getAttribute('aria-valuenow'), intro.className, !go.disabled]`)
        .catch(() => [0, '', false]);
      if (suite.at(-1) !== pour) suite.push(pour);
      if (!mi && pour > 45) {
        mi = true;
        await p.attendre(350);
        await p.shot(nom + '_charge');
      }
      if (!but && classe.includes('but')) {
        but = true;
        await p.attendre(330);
        await p.shot(nom + '_but');
      }
      if (pret || Date.now() - debut > 40000) break;
      await p.attendre(60);
    }
    const monte = suite.every((v, i) => !i || v >= suite[i - 1]);
    if (!monte || suite.at(-1) !== 100) console.log('RATÉ', nom, 'barre de chargement');
    console.log(nom, 'prêt en', Date.now() - debut, 'ms ; monte toujours :', monte, JSON.stringify(suite));
    await p.attendre(700);
    console.log(nom, 'écran retiré :', await p.ev('intro.hidden'), '; erreurs', JSON.stringify(p.err));
    if (nom === 'portrait') {
      if (p.err.length) console.log('RATÉ', nom, 'erreurs');
      p.tolere = true; // panne voulue
      await p.c('Network.setBlockedURLs', { urls: ['*players.json*'] });
      await p.c('Page.navigate', { url: await p.ev('location.href') });
      await p.attendre(6000);
      await p.shot('panne');
      const panne = await p.ev(`introTxt.textContent + ' | bouton ' + !introRe.hidden`);
      console.log(/échoué/.test(panne) && /true/.test(panne) ? 'ok   ' : 'RATÉ ', 'panne :', panne);
    }
    await p.fermer();
  }
};
