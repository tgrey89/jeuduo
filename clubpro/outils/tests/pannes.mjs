/* Pannes provoquées : le joueur voit toujours un message et un bouton. node vue.mjs pannes.mjs <sortie> [paysage|portrait] */
const TAILLES = { paysage: [844, 390], portrait: [390, 844] };
const controle = (nom, ok, detail) => console.log(ok ? 'ok   ' : 'RATÉ ', nom, JSON.stringify(detail));
const CHARGEMENT = `[introTxt.textContent, !introRe.hidden, intro.hidden]`;
const PANNEAU = `[!panne.hidden, panneT.textContent, panneD.textContent]`;

export default async function ({ page, args }) {
  const nom = args[0] || 'portrait';
  const taille = TAILLES[nom];
  const p = await page(...taille, { v: 6, aide: false });
  p.tolere = true; // pannes voulues
  controle('jeu normal : aucun panneau', !(await p.ev(PANNEAU))[0] && !p.err.length, p.err);

  /* fichier de code absent, puis données absentes */
  for (const [cas, bloque] of [
    ['three.js absent', '*three.module*'],
    ['module absent', '*jeu/zone.js*'],
    ['joueurs absents', '*players.json*'],
  ]) {
    await p.c('Network.setBlockedURLs', { urls: [bloque] });
    await p.c('Page.navigate', { url: await p.ev('location.href') });
    let vu = [];
    for (let i = 0; i < 60 && !vu[1]; i++) {
      await p.attendre(250);
      vu = await p.ev(CHARGEMENT).catch(() => []);
    }
    controle(cas, /échoué/.test(vu[0]) && vu[1] && !vu[2], vu);
    await p.attendre(2200);
    controle(cas + ', bouton toujours là', await p.ev(`!introRe.hidden`), '');
    if (cas === 'module absent') await p.shot(nom + '_chargement');
  }
  /* le bouton relit tout et le jeu repart */
  await p.c('Network.setBlockedURLs', { urls: [] });
  await p.ev(`introRe.click(); 1`);
  let reparti = false;
  for (let i = 0; i < 100 && !reparti; i++) {
    await p.attendre(200);
    reparti = await p.ev(`!!window.__g && !go.disabled`).catch(() => false);
  }
  controle('Recharger : le jeu repart', reparti, reparti);

  /* une image ratée : rien ; erreurs de suite : panneau */
  await p.ev(`__g.start(null); window.vrai = __g.w.players; 1`);
  await p.ev(
    `new Promise((r) => { const w = __g.w, v = w.ball; w.ball = null; requestAnimationFrame(() => { w.ball = v; r(1); }); })`,
  );
  await p.attendre(300);
  controle('une seule image ratée : le match continue', !(await p.ev(PANNEAU))[0], await p.ev('GARDE.erreurs.length'));
  await p.ev(`__g.w.ball = null; 1`);
  let vu = [false];
  for (let i = 0; i < 60 && !vu[0]; i++) {
    await p.attendre(200);
    vu = await p.ev(PANNEAU);
  }
  controle(
    'erreurs de suite : panneau',
    vu[0] && /arrêté/.test(vu[1]) && /version/.test(vu[2]) && /TypeError/.test(vu[2]),
    vu,
  );
  await p.shot(nom + '_match');

  /* page relancée pendant un scan : la trace est retrouvée une seule fois */
  const lance = async () => {
    await p.c('Page.navigate', { url: await p.ev('location.href') });
    for (let i = 0; i < 100; i++) {
      await p.attendre(200);
      if (await p.ev(`!!window.__g && !go.disabled`).catch(() => false)) return p.ev(PANNEAU);
    }
    return [];
  };
  controle('après un rechargement normal : rien', !(await lance())[0], '');
  await p.ev(
    `GARDE.etape('scan, essai'); addEventListener('pagehide', () => localStorage.setItem('clubpro-etape', 'scan, essai')); 1`,
  );
  const trace = await lance();
  controle('relance pendant un scan : expliquée', trace[0] && /scan, essai/.test(trace[2]), trace);
  await p.shot(nom + '_relance');
  await p.ev(`panneR.click(); 1`);
  controle('le bouton ferme le panneau', !(await p.ev(PANNEAU))[0], '');
  controle('une seule fois', !(await lance())[0], '');
}
