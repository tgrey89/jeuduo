/* Le même match le jour, le soir et la nuit : vues de jeu, joueurs de près, accueil et réglage.
   node vue.mjs heures.mjs <sortie> [paysage|portrait] [club] [heures séparées par des virgules] */
const TAILLES = { paysage: [844, 390], portrait: [390, 844] };
const controle = (nom, ok, detail) => console.log(ok ? 'ok   ' : 'RATÉ ', nom, JSON.stringify(detail));
const IMAGE = `__g.R.setRenderTarget(null); __g.R.render(__g.scene, c); return __g.R.domElement.toDataURL('image/jpeg', 0.9);`;
/* caméra à hauteur d'homme, de `cote` par rapport à votre joueur */
const pres = (dx, dz) => `(() => {
  const c = __g.cam3.clone(), h = __g.w.human;
  c.position.set(h.x + ${dx}, 1.6, h.z + ${dz}); c.fov = 40; c.lookAt(h.x, 1.05, h.z);
  c.updateProjectionMatrix(); c.updateMatrixWorld(); ${IMAGE}
})()`;

export default async ({ page, ecrire, args }) => {
  const [sens = 'paysage', club = 'moi', liste = 'jour,soir,nuit'] = args;
  const p = await page(...TAILLES[sens], { v: 6, aide: false, len: '120', heure: 'jour' });
  await p.ev('window.__hold = 1');
  const vus = {};
  for (const heure of liste.split(',')) {
    await p.ev(`__g.visite('${club}', '${heure}'); 1`);
    for (const vue of ['tele', 'pro', 'large']) {
      await p.ev(`__g.cam = '${vue}'; for (let i = 0; i < 90; i++) __g.tick(1 / 60, true); 1`);
      await p.shot(`${sens}_${club}_${heure}_${vue}`);
    }
    ecrire(`${sens}_${club}_${heure}_face.jpg`, await p.ev(pres(1.6, 2.4)));
    ecrire(`${sens}_${club}_${heure}_dos.jpg`, await p.ev(pres(-1.8, -2.4)));
    vus[heure] = await p.ev('__g.R.info.memory.textures');
  }
  await p.ev('__g.menu(); 1');
  for (const heure of ['nuit', 'soir', 'jour']) {
    await p.ev(`document.querySelector('#sHeure [data-v=${heure}]').click(); 1`);
    await p.ev('for (let i = 0; i < 60; i++) __g.tick(1 / 60, true); 1');
    const choisi = await p.ev(`[JSON.parse(localStorage.clubpro).heure, __g.heure()]`);
    controle(
      'réglage ' + heure,
      choisi.every((v) => v === heure),
      choisi,
    );
    await p.shot(`${sens}_accueil_${heure}`);
  }
  await p.ev(`bOpt.click(); sHeure.scrollIntoView({ block: 'center' }); 1`);
  await p.shot(`${sens}_reglage`);
  const avant = await p.ev('__g.R.info.memory.textures');
  for (let i = 0; i < 6; i++) {
    await p.ev(`document.querySelector('#sHeure [data-v=${['jour', 'soir', 'nuit'][i % 3]}]').click(); 1`);
    await p.ev('for (let i = 0; i < 8; i++) __g.tick(1 / 60, true); 1');
  }
  await p.ev(
    `document.querySelector('#sHeure [data-v=jour]').click(); for (let i = 0; i < 8; i++) __g.tick(1 / 60, true); 1`,
  );
  const apres = await p.ev('__g.R.info.memory.textures');
  controle('changer d’heure ne remplit pas la mémoire', apres <= avant, [avant, apres]);
  controle('aucune erreur', !p.err.length, p.err);
};
