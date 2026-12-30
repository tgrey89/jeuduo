/* Un ami scanné devient coéquipier avec sa taille et son poids : réglage, carte, équipe du match, relecture.
   node vue.mjs coequipier.mjs <sortie> [paysage|portrait] */
const TAILLES = { paysage: [844, 390], portrait: [390, 844] };
const CM = 196;
const KG = 101;
const verifie = (nom, ok, detail) => console.log(ok ? 'ok   ' : 'RATÉ ', nom, JSON.stringify(detail ?? ''));

/* photo de face de votre joueur, donnée à l'écran du scan comme si on l'avait choisie */
async function donnePhoto() {
  const G = window.__g;
  const [L, H] = [900, 1200];
  const toile = document.createElement('canvas');
  [toile.width, toile.height] = [L, H];
  const cam = G.cam3.clone();
  Object.assign(cam, { fov: 14, aspect: L / H, near: 0.05 });
  cam.updateProjectionMatrix();
  const tete = cam.position.clone();
  G.scene.updateMatrixWorld(true);
  G.scene.traverse(
    (o) =>
      o.isBone &&
      o.name === 'Head' &&
      Math.abs(o.matrixWorld.elements[12]) < 0.3 &&
      Math.abs(o.matrixWorld.elements[14]) < 0.3 &&
      tete.setFromMatrixPosition(o.matrixWorld),
  );
  cam.position.set(tete.x + 0.35, tete.y + 0.1, tete.z + 2);
  cam.lookAt(tete.x, tete.y + 0.05, tete.z);
  G.R.setPixelRatio(1);
  G.R.setSize(L, H, false);
  G.R.render(G.scene, cam);
  toile.getContext('2d').drawImage(G.R.domElement, 0, 0);
  const image = await new Promise((fini) => toile.toBlob(fini, 'image/jpeg', 0.95));
  document
    .getElementById('fChoix')
    .onchange({ target: { files: [new File([image], 'a.jpg', { type: 'image/jpeg' })] } });
}
const clic = (id) => `document.getElementById('${id}').click(); 1`;
const curseur = (id, v) =>
  `(() => { const e = document.getElementById('${id}'); e.value = ${v};
    e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change')); })()`;
const lus = `[document.getElementById('sTailleV').textContent, document.getElementById('sPoidsV').textContent,
  document.getElementById('sEffet').textContent]`;
const attends = async (p, quoi, essais = 160) => {
  for (let i = 0; i < essais; i++) {
    if (await p.ev(quoi)) return true;
    await p.attendre(250);
  }
  return false;
};

export default async ({ page, args }) => {
  const [sens = 'paysage'] = args;
  const p = await page(...TAILLES[sens], { v: 6, aide: false, name: 'TIM', prof: 'meneur', pos: '4' });
  await p.attendre(900);
  await p.ev(clic('bMoi'));
  await p.ev(clic('bScan'));
  await p.ev(clic('pAdd'));
  await p.ev(`(${donnePhoto})()`);
  const pris = await attends(p, `!document.getElementById('sRes').hidden`);
  verifie('visage fabriqué', pris, await p.ev(`document.getElementById('sMsg').textContent`));
  if (!pris) return;
  await p.ev(`document.querySelector('#sRole [data-v="eq"]').click(); 1`);
  await p.ev(`(() => { const e = document.getElementById('sNom'); e.value = 'LEO'; e.oninput({ target: e }); })()`);
  await p.ev(curseur('sTaille', CM));
  await p.ev(curseur('sPoids', KG));
  const affiche = await p.ev(lus);
  verifie(
    'réglage affiché',
    affiche[0] === '1,96 m' && affiche[1] === KG + ' kg' && /Force \+/.test(affiche[2]),
    affiche,
  );
  await p.ev(`document.getElementById('sTaille').scrollIntoView({ block: 'center' }); 1`);
  await p.attendre(700);
  await p.shot(sens + '_reglage');
  await p.ev(curseur('sOrei', 1));
  await p.ev(`document.getElementById('sNez').scrollIntoView({ block: 'center' }); 1`);
  await p.attendre(1500);
  await p.shot(sens + '_traits');
  await p.ev(clic('sOk'));
  await attends(p, `!!document.querySelector('.carte small')`);
  const carte = await p.ev(`document.querySelector('.carte small').textContent`);
  verifie('carte', carte === `1,96 m, ${KG} kg`, carte);
  await p.attendre(500);
  await p.shot(sens + '_cartes');
  await p.ev(`document.querySelector('.carte .tete').click(); 1`);
  const relu = await p.ev(lus);
  verifie('fiche rouverte', relu[0] === affiche[0] && relu[1] === affiche[1], relu);
  const oreilles = await p.ev(`document.getElementById('sOrei').value`);
  verifie('oreilles gardées', oreilles === '1', oreilles);
  await p.ev(clic('sRet'));
  await p.ev(`document.querySelector('#prof .ok').click(); 1`);
  const moi = await p.ev(`document.getElementById('gTailleV').textContent`);
  verifie('votre taille ne change pas', moi === '1,73 m', moi);
  await p.ev(`window.__hold = 1; __g.start(null); for (let i = 0; i < 30; i++) __g.tick(1 / 60); 1`);
  const ami = await p.ev(`(() => { const q = __g.w.players.find((j) => j.label === 'LEO');
    return q && [q.team, q.gab.cm, q.gab.kg]; })()`);
  verifie('au match', ami && ami[0] === 0 && ami[1] === CM && Math.abs(ami[2] - KG) <= 2, ami);
  console.log('erreurs', JSON.stringify(p.err));
};
