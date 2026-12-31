/* Météo à l'image : réglage suivi, pluie, eau soulevée, effets retirés en basse qualité, mémoire, coût d'une image.
   node vue.mjs meteo.mjs <sortie> [paysage|portrait] */
const TAILLES = { paysage: [844, 390], portrait: [390, 844] };
const controle = (nom, ok, detail) => console.log(ok ? 'ok   ' : 'RATÉ ', nom, JSON.stringify(detail));
const TOURNE = (n) => `for (let i = 0; i < ${n}; i++) __g.tick(1 / 60, true); 1`;
/* calques visibles, dans l'ordre : gouttes, éclats au sol, eau soulevée */
const CALQUES = `(() => {
  const l = __g.scene.children.filter((m) => m.renderOrder === 4 || (m.renderOrder === 5 && m.geometry.attributes.graine));
  return l.map((m) => m.visible);
})()`;
/* gouttes en l'air au plus fort d'une course balle au pied */
const EAU_SOULEVEE = `(async () => {
  const eau = __g.scene.children.find((m) => m.isPoints && m.renderOrder === 4);
  let plus = 0;
  for (let i = 0; i < 420; i++) {
    __g.tick(1 / 60, true);
    plus = Math.max(plus, eau.geometry.attributes.vie.array.filter((v) => v > 0).length);
  }
  return plus;
})()`;
/* caméra à hauteur d'homme, tout près de votre joueur */
const PRES = `(() => {
  const c = __g.cam3.clone(), h = __g.w.human;
  c.position.set(h.x + 1.8, 0.9, h.z + 3); c.fov = 36; c.lookAt(h.x, 0.6, h.z);
  c.updateProjectionMatrix(); c.updateMatrixWorld();
  __g.R.setRenderTarget(null); __g.R.render(__g.scene, c); return __g.R.domElement.toDataURL('image/jpeg', 0.9);
})()`;

export default async ({ page, ecrire, args }) => {
  const [sens = 'paysage'] = args;
  const p = await page(...TAILLES[sens], { v: 6, aide: false, len: '120', heure: 'nuit' });
  await p.ev('window.__hold = 1');
  const attendus = { sec: [false, false, false], mouille: [false, false, true], pluie: [true, true, true] };
  for (const [meteo, attendu] of Object.entries(attendus)) {
    await p.ev(`document.querySelector('#sMeteo [data-v=${meteo}]').click(); 1`);
    await p.ev(TOURNE(20));
    await p.shot(`${sens}_accueil_${meteo}`);
    await p.ev('__g.start(); 1');
    await p.ev(`__g.cam = 'pro'; ${TOURNE(200)}`);
    const vu = await p.ev(`[JSON.parse(localStorage.clubpro).meteo, __g.meteo(), __g.w.meteo]`);
    controle(
      'réglage suivi : ' + meteo,
      vu.every((v) => v === meteo),
      vu,
    );
    const calques = await p.ev(CALQUES);
    controle('effets affichés : ' + meteo, calques.join() === attendu.join(), calques);
    await p.shot(`${sens}_match_${meteo}`);
    ecrire(`${sens}_pres_${meteo}.jpg`, await p.ev(PRES));
    if (meteo !== 'sec') controle('eau soulevée : ' + meteo, (await p.ev(EAU_SOULEVEE)) > 3, '');
    await p.ev('__g.menu(); 1');
  }
  /* téléphone à la peine : il ne reste que la pluie, moins dense */
  const bas = await p.ev(`(async () => {
    const { setQ } = await import('./jeu/affichage/qualite.js');
    __g.visite('moi', 'nuit', 'pluie');
    setQ(4); ${TOURNE(5).replace(/ 1$/, '')}
    const vus = ${CALQUES};
    setQ(0);
    return vus;
  })()`);
  controle('basse qualité : la pluie seule', bas.join() === 'true,false,false', bas);
  const memoire = [];
  for (let i = 0; i < 6; i++) {
    await p.ev(`__g.visite('moi', '${['jour', 'soir', 'nuit'][i % 3]}', '${i % 2 ? 'pluie' : 'sec'}'); ${TOURNE(8)}`);
    memoire.push(await p.ev('__g.R.info.memory.textures'));
  }
  controle('changer de temps ne remplit pas la mémoire', memoire[5] <= Math.max(...memoire.slice(0, 3)) + 1, memoire);
  await p.ev(`__g.menu(); bOpt.click(); sMeteo.scrollIntoView({ block: 'center' }); 1`);
  await p.shot(`${sens}_reglage`);
  controle('aucune erreur', !p.err.length, p.err);
};
