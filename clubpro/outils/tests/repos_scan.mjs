/* Pendant un scan, la carte graphique est vidée et un voile cache le stade ; après, l'accueil revient comme avant.
   node vue.mjs repos_scan.mjs <sortie> [paysage|portrait] */
const TAILLES = { paysage: [844, 390], portrait: [390, 844] };
const controle = (nom, ok, detail) => console.log(ok ? 'ok   ' : 'RATÉ ', nom, JSON.stringify(detail));
const MEMOIRE = `[__g.R.info.memory.textures, __g.R.info.memory.geometries]`;
const PART_GARDEE = 0.7; // le reste (images calculées sur la carte, réserves hors de la scène) pèse peu : 13 Mo contre 170 rendus

export default async ({ page, args }) => {
  const sens = args[0] || 'portrait';
  const p = await page(...TAILLES[sens], { v: 6, aide: false, heure: 'jour' });
  await p.attendre(3500);
  const avant = await p.ev(MEMOIRE);
  await p.shot(sens + '_avant');
  await p.ev(`document.getElementById('bFace')?.click(); 1`);
  await p.ev(`window.__hold = 1; sVoile.hidden = false; import('./jeu/affichage/repos.js').then((m) => m.rendreCarte(__g.R, __g.scene))`);
  const pendant = await p.ev(MEMOIRE);
  await p.attendre(400);
  await p.shot(sens + '_pendant');
  controle('textures rendues', pendant[0] <= avant[0] * PART_GARDEE, [avant[0], pendant[0]]);
  controle('formes rendues', pendant[1] <= avant[1] * PART_GARDEE, [avant[1], pendant[1]]);
  await p.ev(`window.__hold = 0; sVoile.hidden = true; 1`);
  await p.attendre(2500);
  const apres = await p.ev(MEMOIRE);
  await p.shot(sens + '_apres');
  controle('rien de plus qu’avant', apres[0] <= avant[0] && apres[1] <= avant[1] && apres[0] > pendant[0], [avant, apres]);
  controle('aucune erreur', !p.err.length, p.err);
};
