/* Zone conseillée : trois caméras, réglage coupé, et place selon la consigne. node vue.mjs zone.mjs <sortie> [portrait|paysage] */
const ECRANS = [
  [390, 844, 'portrait'],
  [844, 390, 'paysage'],
];
const ECART_M = 8;

/* un partenaire garde le ballon, le joueur est mis à ECART_M de la zone : elle doit être nette, et la pointe la montrer */
const montrer = (camera) => `(() => {
  const { w } = __g;
  const h = w.human;
  __g.cam = '${camera}';
  const dessin = __g.R.render;
  __g.R.render = () => {};
  const mate = w.players.find((p) => p.team === 0 && p !== h && p.line === 'M');
  for (let i = 0; i < 150; i++) {
    w.mode = 'play';
    w.restart = null;
    w.owner = mate;
    w.possTeam = 0;
    Object.assign(mate, { x: 0, z: -4 * w.dir, vx: 0, vz: 0 });
    if (i === 60) {
      const z = __g.zone.disque.position;
      h.x = z.x - Math.sign(z.x || 1) * ${ECART_M};
      h.z = z.z - 2 * w.dir;
    }
    if (i > 146) __g.R.render = dessin;
    __g.tick(1 / 60);
  }
  const { disque, pointe } = __g.zone;
  const loin = Math.hypot(disque.position.x - h.x, disque.position.z - h.z);
  return [+disque.material.opacity.toFixed(2), +pointe.material.opacity.toFixed(2), +loin.toFixed(1), w.mode];
})()`;

export default async ({ page, args }) => {
  for (const [l, h, nom] of ECRANS.filter((e) => !args[0] || e[2] === args[0])) {
    const p = await page(l, h, { v: 6, aide: false });
    const lance = () => p.ev(`window.__hold = 1; __g.start(null); for (let i = 0; i < 300; i++) __g.tick(1 / 60); 1`);
    await lance();
    for (const camera of ['pro', 'tele', 'large']) {
      let vu = await p.ev(montrer(camera));
      // faute, ou ballon pour lui : la zone se cache exprès, on refait la prise dans un autre match
      for (let essai = 0; essai < 4 && vu[0] < 0.5; essai++) {
        await lance();
        vu = await p.ev(montrer(camera));
      }
      console.log(
        vu[0] > 0.5 && vu[1] > 0.55 ? 'ok   ' : 'RATÉ ',
        nom,
        camera,
        'zone, pointe, distance :',
        JSON.stringify(vu),
      );
      await p.shot(nom + '_' + camera);
    }
    await p.ev(`document.querySelector('#sZone [data-v="0"]').click(); __g.tick(1 / 60); 1`);
    const vus = await p.ev(`(() => { let n = 0;
      for (let i = 0; i < 240; i++) { __g.tick(1 / 60); if (__g.zone.disque.visible || __g.zone.pointe.visible) n++; }
      return n; })()`);
    console.log(vus ? 'RATÉ ' : 'ok   ', nom, 'réglage coupé, images avec zone :', vus);
    console.log(p.err.length ? 'RATÉ ' : 'ok   ', nom, 'erreurs', JSON.stringify(p.err));
  }
};
