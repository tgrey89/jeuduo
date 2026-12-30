/* Sprint, fatigue, vue du gardien, coup franc, engagement en vue tactique, textes. node vue.mjs effort.mjs <sortie> [paysage|portrait] [m|g]
   m : joueur de champ, g : gardien. Images à regarder ; les mesures vérifient que le joueur reste dans l'image. */
const TAILLES = { paysage: [844, 390], portrait: [390, 844] };
let rates = 0;
const controle = (nom, ok, detail) => {
  if (!ok) rates++;
  console.log(ok ? 'ok   ' : 'RATÉ ', nom, JSON.stringify(detail));
};
const OU = `(() => { const { w, cam3 } = __g; const h = w.human;
  const v = cam3.position.clone().set(h.x, 1, h.z).project(cam3); return [+v.x.toFixed(2), +v.y.toFixed(2)]; })()`;
const dedans = (p, bord = 0.9) => Math.abs(p[0]) < bord && Math.abs(p[1]) < 0.98;
/* court tout droit pendant n images, avec le souffle voulu */
const court = (camera, vitesse, souffle, n) => `(() => { const { w } = __g; const h = w.human; __g.cam = '${camera}';
  Object.assign(h, { x: -4, z: -18 * w.dir, fx: 0, fz: w.dir, aBout: false });
  for (let i = 0; i < ${n}; i++) { w.mode = 'play'; w.restart = null; w.owner = w.players.find((p) => p.team === 0 && p !== h);
    h.jus = ${souffle}; Object.assign(h, { vx: 0, vz: ${vitesse} * w.dir, fx: 0, fz: w.dir });
    if (h.z * w.dir > 14) h.z = 14 * w.dir;
    Object.assign(w.ball, { x: 2, y: .11, z: h.z + 7 * w.dir, vx: 0, vz: 0 }); __g.tick(1 / 60); } return 1; })()`;

/* clavier : avancer en sprintant, ou tout relâcher */
const touches = (appui) => `for (const code of ['KeyW', 'ShiftLeft'])
  dispatchEvent(new KeyboardEvent('${appui ? 'keydown' : 'keyup'}', { code, bubbles: true })); 1`;

async function champ(p, nom) {
  await p.ev(`__g.start(null); for (let i = 0; i < 30; i++) __g.tick(1 / 60); 1`);
  await p.shot(nom + '_presentation');
  for (const camera of ['pro', 'tele', 'large']) {
    for (const [cas, v, s, n] of [
      ['trot', 5, 0.9, 100],
      ['sprint', 7.7, 0.9, 70],
      ['sprintlong', 7.7, 0.5, 300],
      ['fatigue', 4.3, 0.02, 100],
    ]) {
      await p.ev(touches(cas.startsWith('sprint')));
      await p.ev(court(camera, v, s, n));
      await p.ev(touches(false));
      const ou = await p.ev(OU);
      controle(`${nom} ${camera} ${cas} : joueur visible`, dedans(ou), ou);
      await p.shot(`${nom}_${camera}_${cas}`);
    }
  }
  /* engagement, vue tactique, joueur sur l'aile */
  const ou = await p.ev(`(() => { const { w } = __g; __g.cam = 'large'; const h = w.human;
    for (let i = 0; i < 90; i++) { w.mode = 'play'; w.restart = null; w.owner = null; Object.assign(h, { x: -9, z: -12 * w.dir, vx: 0, vz: 0 });
      Object.assign(w.ball, { x: 0, y: .11, z: 0, vx: 0, vz: 0 }); __g.tick(1 / 60); } return ${OU}; })()`);
  controle(nom + ' engagement tactique', dedans(ou), ou);
  await p.shot(nom + '_engagement');
  /* coup franc pour le joueur, après une faute */
  const cf = await p.ev(`(() => { const { w } = __g; __g.cam = 'pro'; const h = w.human;
    const t0 = w.clock; w.events.length = 0;
    const by = w.players.find((q) => q.team === 1 && q.line === 'D');
    w.mode = 'restart'; w.modeT = 0; w.owner = null; w.cmd = null;
    w.restart = { type: 'cf', team: 0, x: 3, z: 6 * w.dir, t: 0, taker: h, kickId: w.kickId };
    w.events.push({ type: 'faute', by, card: true }, { type: 'restart', rtype: 'cf', team: 0, human: true });
    for (let i = 0; i < 360; i++) __g.tick(1 / 60);
    return { texte: document.getElementById('ban').textContent, vu: document.getElementById('ban').className,
      geste: document.getElementById('bSkill').hidden, chrono: +(w.clock - t0).toFixed(2), mode: w.mode }; })()`);
  controle(
    nom + ' coup franc : consigne',
    /À vous/.test(cf.texte) && /on/.test(cf.vu) && cf.geste && cf.chrono < 0.1,
    cf,
  );
  await p.shot(nom + '_coupfranc');
  await p.ev(
    `document.getElementById('bPause').onclick({ detail: 0 }); document.querySelector('#end details').open = true; 1`,
  );
  await p.shot(nom + '_pause');
  const q =
    await p.ev(`(() => { const b = document.getElementById('x2'); b.click(); const e = !document.getElementById('end').hidden;
    return [b.textContent, e]; })()`);
  controle(nom + ' quitter demande confirmation', /encore/.test(q[0]) && q[1], q);
}

async function gardien(p, nom) {
  await p.ev(`__g.start(null); for (let i = 0; i < 260; i++) __g.tick(1 / 60); 1`);
  for (const [cas, x, bx] of [
    ['centre', 0, 0],
    ['gauche', -2.6, -12],
    ['droite', 2.6, 12],
    ['oppose', 2.6, -14],
  ]) {
    const ou = await p.ev(`(() => { const { w } = __g; const h = w.human;
      for (let i = 0; i < 90; i++) { w.mode = 'play'; w.restart = null; w.owner = w.players.find((q) => q.team === 1 && q.line === 'A') || null;
        Object.assign(h, { x: ${x}, z: -w.dir * 31.2, vx: 0, vz: 0, dv: null }); if (w.owner) Object.assign(w.owner, { x: ${bx}, z: -w.dir * 12 });
        Object.assign(w.ball, { x: ${bx}, y: .11, z: -w.dir * 12, vx: 0, vz: 0 }); __g.tick(1 / 60); } return ${OU}; })()`);
    controle(`${nom} gardien ${cas}`, dedans(ou, 0.75), ou);
    await p.shot(`${nom}_gardien_${cas}`);
  }
}

export default async ({ page, args }) => {
  const [seul = '', qui = 'm'] = args;
  for (const [nom, [l, h]] of Object.entries(TAILLES).filter(([n]) => !seul || n === seul)) {
    const p = await page(l, h, qui === 'g' ? { prof: 'gardien', pos: '0' } : null);
    await p.ev('window.__hold = 1');
    await (qui === 'g' ? gardien : champ)(p, nom);
    controle(nom + ' aucune erreur', p.err.length === 0, p.err);
    await p.fermer();
  }
  console.log(rates ? rates + ' RATÉS' : 'EFFORT OK');
};
