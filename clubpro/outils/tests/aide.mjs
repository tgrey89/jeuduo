/* Conseils du premier match : ordre, bouton allumé, validation, réglage. node vue.mjs aide.mjs <sortie> [paysage|portrait] */
const ECRANS = [
  [844, 390, 'paysage'],
  [390, 844, 'portrait'],
];
let rates = 0;
const controle = (nom, ok, detail) => {
  if (!ok) rates++;
  console.log(ok ? 'ok   ' : 'RATÉ ', nom, JSON.stringify(detail));
};

/* tient une situation pendant quelques secondes de jeu ; s'arrête dès qu'un conseil s'affiche */
const tient = (situation, secondes) => `(() => {
  const { w } = __g;
  const h = w.human;
  for (let i = 0; i < ${secondes} * 60; i++) {
    w.mode = 'play';
    w.restart = null;
    ${situation}
    __g.tick(1 / 60);
    if (document.getElementById('aide').matches('.on:not(.fait)')) break;
  }
  const e = document.getElementById('aide');
  return [e.classList.contains('on') && !e.hidden ? e.textContent : '', document.querySelector('.conseil')?.id || ''];
})()`;
const BALLON = `w.owner = h; Object.assign(h, { x: 0, z: ZZ * w.dir }); Object.assign(w.ball, { x: 0, y: 0.11, z: ZZ * w.dir });`;
const ADVERSAIRE = `w.owner = w.players.find((p) => p.team === 1 && p.line === 'D');
  Object.assign(w.ball, { x: w.owner.x, y: 0.11, z: w.owner.z, vx: 0, vz: 0 });
  w.lastTouchTeam = w.possTeam = 1;`;
const PARTENAIRE = `w.owner = w.players.find((p) => p.team === 0 && p !== h && p.line === 'D');
  Object.assign(w.ball, { x: w.owner.x, y: 0.11, z: w.owner.z, vx: 0, vz: 0 });
  w.lastTouchTeam = w.possTeam = 0;`;

const HORLOGE = `window.__hold = 1;
  { let instant = 1e6; performance.now = () => instant; window.__horloge = (ms) => (instant += ms); }`;

export default async ({ page, args }) => {
  for (const [l, h, nom] of ECRANS.filter((e) => !args[0] || e[2] === args[0])) {
    /* le temps n'avance que par tick, et l'horloge des boutons (double appui, appui trop tôt) que par __horloge :
       lue sur le PC, elle faisait échouer une validation de temps en temps quand il était chargé */
    const p = await page(l, h, null, HORLOGE);
    const etape = async (titre, situation, mot, bouton) => {
      const r = await p.ev(tient(situation, 14));
      controle(nom + ' ' + titre, r[0].startsWith(mot) && r[1] === bouton, r);
      await p.shot(nom + '_' + titre);
      if (!bouton) return;
      /* situation remise juste avant l'appui : le match a continué pendant la photo */
      await p.ev(`{ __horloge(1000); const { w } = __g; const h = w.human; ${situation} }
        document.getElementById('${bouton}').dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, pointerId: 5 })); __g.tick(1 / 60); 1`);
      const fait = await p.ev(`document.getElementById('aide').classList.contains('fait')`);
      await p.ev(`document.getElementById('${bouton}').dispatchEvent(
        new PointerEvent('pointerup', { bubbles: true, pointerId: 5 })); 1`);
      controle(nom + ' ' + titre + ' validé', fait, fait);
      await p.ev(`for (let i = 0; i < 70; i++) __g.tick(1 / 60); 1`);
    };
    await p.ev(`document.querySelector('#sAide [data-v="1"]').click(); __g.start(null); 1`);
    await etape('deplacement', '', 'Pouce gauche', '');
    /* pouce gauche tenu : le premier conseil est compris */
    const doigt = (type, x, y) => p.c('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y, id: 1 }] : [] });
    await doigt('touchStart', 100, h - 110);
    await doigt('touchMove', 145, h - 110);
    const couru =
      await p.ev(`(() => { const { classList } = document.getElementById('aide');
      /* arrêt dès la réussite : une sortie de balle juste après effacerait le conseil */
      for (let i = 0; i < 100 && !classList.contains('fait'); i++) {
        __g.w.mode = 'play'; __g.w.restart = null; __g.tick(1 / 60);
      }
      return document.getElementById('aide').className; })()`);
    controle(nom + ' deplacement validé', /fait/.test(couru), couru);
    await doigt('touchEnd');
    await p.ev(`for (let i = 0; i < 70; i++) __g.tick(1 / 60); 1`);
    await etape('passe', BALLON.replaceAll('ZZ', '-12'), 'PASSE', 'bPass');
    await etape('tir', BALLON.replaceAll('ZZ', '20'), 'TIR', 'bShoot');
    await etape('appel', PARTENAIRE, 'APPEL', 'bPass');
    await etape('zone', PARTENAIRE, 'Zone bleue', '');
    /* le ballon change de camp : ce conseil s'efface de lui-même */
    await p.ev(`(() => { const { w } = __g; const h = w.human;
      for (let i = 0; i < 120; i++) { w.mode = 'play'; w.restart = null; ${ADVERSAIRE} __g.tick(1 / 60); } })()`);
    await etape('defense', ADVERSAIRE, 'DEBOUT', 'bShoot');
    await p.ev(
      `document.getElementById('bPause').onclick({ detail: 0 }); document.querySelector('#end details').open = true; 1`,
    );
    controle(
      nom + ' commandes dans la pause',
      await p.ev(`document.querySelector('#end details p').offsetHeight > 10`),
      '',
    );
    await p.shot(nom + '_pause');
    /* terrain mouillé : dit une fois, une fois les commandes comprises, puis plus jamais */
    const rejoue = (choix) => p.ev(`document.getElementById('x2').click();
      document.querySelector('${choix}').click(); __g.start(null);
      for (let i = 0; i < 3; i++) __g.tick(1 / 60); 1`); // le coup d'envoi efface le conseil resté affiché
    await rejoue('#sMeteo [data-v="mouille"]');
    const mouille = await p.ev(tient(ADVERSAIRE, 14));
    controle(nom + ' terrain mouillé', mouille[0].startsWith('Terrain mouillé'), mouille);
    await p.shot(nom + '_mouille');
    await p.ev(`document.getElementById('bPause').onclick({ detail: 0 }); 1`);
    await rejoue('#sMeteo [data-v="mouille"]');
    const encore = await p.ev(tient(ADVERSAIRE, 6));
    controle(nom + ' terrain mouillé dit une seule fois', !encore[0].startsWith('Terrain'), encore);
    await p.ev(`document.getElementById('bPause').onclick({ detail: 0 }); 1`);
    await rejoue('#sAide [data-v="0"]');
    const muet = await p.ev(tient('', 4));
    controle(nom + ' réglage Non', muet[0] === '' && muet[1] === '', muet);
    console.log(nom, 'erreurs', JSON.stringify(p.err));
    rates += p.err.length;
    await p.fermer();
  }
  console.log(rates ? 'AIDE : ' + rates + ' raté(s)' : 'AIDE OK');
};
