/* Tourner le téléphone pendant un match : chaque bouton, le joystick et l'image doivent continuer à répondre.
   node vue.mjs rotation.mjs <sortie> [droitier|gaucher]
   Les doigts posés au moment de tourner ne sont jamais relevés : c'est le cas le plus dur. */
const TAILLES = { portrait: [390, 844], paysage: [844, 390] };
const BOUTONS = ['bPass', 'bShoot', 'bThru', 'bCross', 'bSprint', 'bSkill', 'bCam', 'bPause'];
let rates = 0;
const controle = (nom, ok, detail) => {
  if (!ok) rates++;
  console.log(ok ? 'ok   ' : 'RATÉ ', nom, JSON.stringify(detail));
};

/* Événement de doigt envoyé au bon élément, comme le ferait l'écran. */
const OUTIL = `window.__doigt = (type, x, y, id) => { const e = document.elementFromPoint(x, y);
  if (e) e.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch' }));
  return e && (e.closest('.btn') || e).id; }; 1`;
const ETAT = `(() => { const { w, inp } = __g; return { mx: Math.hypot(inp.mx, inp.mz), sprint: inp.sprint, cmd: w.cmd && w.cmd.type }; })()`;

const taille = (p, sens) =>
  p.c('Emulation.setDeviceMetricsOverride', {
    width: TAILLES[sens][0],
    height: TAILLES[sens][1],
    deviceScaleFactor: 2,
    mobile: true,
  });
const centre = (p, id) =>
  p.ev(`(() => { const q = document.getElementById('${id}').getBoundingClientRect();
    return [q.left + q.width / 2, q.top + q.height / 2, q.width]; })()`);

async function boutons(p, nom) {
  const places = {};
  for (const id of BOUTONS) {
    const [x, y, d] = await centre(p, id);
    places[id] = [x, y, d];
    const touche = await p.ev(
      `(() => { const e = document.elementFromPoint(${x}, ${y}); return e && (e.closest('#${id}') || e).id; })()`,
    );
    controle(`${nom} : ${id} sous le doigt`, touche === id, touche);
  }
  const ids = BOUTONS.slice(0, 6);
  for (const a of ids)
    for (const b of ids) {
      if (a >= b) continue;
      const jeu =
        Math.hypot(places[a][0] - places[b][0], places[a][1] - places[b][1]) - (places[a][2] + places[b][2]) / 2;
      if (jeu < 0) controle(`${nom} : ${a} et ${b} séparés`, false, +jeu.toFixed(1));
    }
}

async function reponses(p, nom, cote) {
  const [l, h] = TAILLES[nom.split(' ')[0]];
  const x = cote === 'gaucher' ? l * 0.8 : l * 0.2;
  const y = h * 0.7;
  await p.ev(`__g.w.mode = 'play'; __g.w.restart = null; __g.w.cmd = null; __g.tick(1 / 60); 1`);
  let e = await p.ev(ETAT);
  controle(`${nom} : rien d'appuyé`, e.mx < 0.05 && !e.sprint, e);
  await p.ev(
    `__doigt('pointerdown', ${x}, ${y}, 41); __doigt('pointermove', ${x + 40}, ${y}, 41); __g.tick(1 / 60); 1`,
  );
  e = await p.ev(ETAT);
  controle(`${nom} : joystick`, e.mx > 0.5, e);
  const [sx, sy] = await centre(p, 'bSprint');
  await p.ev(`__doigt('pointerdown', ${sx}, ${sy}, 42); __g.tick(1 / 60); 1`);
  e = await p.ev(ETAT);
  controle(`${nom} : sprint`, e.sprint === true, e);
  await p.ev(`__doigt('pointerup', ${sx}, ${sy}, 42); 1`);
  for (const [id, type] of [
    ['bPass', 'pass'],
    ['bThru', 'through'],
    ['bCross', 'cross'],
    ['bShoot', 'shoot'],
  ]) {
    const [bx, by] = await centre(p, id);
    const cmd =
      await p.ev(`(() => { const { w } = __g, h = w.human; w.mode = 'play'; w.owner = h; w.cmd = null; h.wind = null;
      Object.assign(w.ball, { x: h.x + h.fx * .5, z: h.z + h.fz * .5, y: .11, vx: 0, vy: 0, vz: 0 });
      __doigt('pointerdown', ${bx}, ${by}, 43); __doigt('pointerup', ${bx}, ${by}, 43); return w.cmd && w.cmd.type; })()`);
    controle(`${nom} : ${id}`, cmd === type, cmd);
    await p.attendre(400);
  }
  await p.ev(`__doigt('pointerup', ${x + 40}, ${y}, 41); __g.tick(1 / 60); 1`);
}

export default async function ({ page, args }) {
  const cote = args[0] || 'droitier';
  const p = await page(...TAILLES.portrait, { v: 6, aide: false }, 'window.__hold=1');
  await p.ev(OUTIL);
  if (cote === 'gaucher') await p.ev(`document.getElementById('eSide').click(); 1`);
  await p.ev(`__g.start(null); for (let i = 0; i < 260; i++) __g.tick(1 / 60); 1`);
  await boutons(p, 'portrait');
  await reponses(p, 'portrait', cote);
  await p.shot('portrait_' + cote);
  let avant = 'portrait';
  for (const sens of ['paysage', 'portrait', 'paysage']) {
    /* tous les doigts posés, puis on tourne sans qu'aucun relâchement n'arrive */
    const [l, h] = TAILLES[avant];
    await p.ev(`__doigt('pointerdown', ${l * (cote === 'gaucher' ? 0.8 : 0.2)}, ${h * 0.7}, 11); 1`);
    for (const [i, id] of BOUTONS.slice(0, 6).entries()) {
      const [x, y] = await centre(p, id);
      await p.ev(`__doigt('pointerdown', ${x}, ${y}, ${20 + i}); 1`);
    }
    await taille(p, sens);
    await p.attendre(900);
    const nom = `${sens} après ${avant}`;
    const image = await p.ev(`[__g.cam3.aspect, innerWidth / innerHeight]`);
    controle(`${nom} : image`, Math.abs(image[0] - image[1]) < 0.01, image);
    await boutons(p, nom);
    await reponses(p, nom, cote);
    await p.ev(`__g.tick(1 / 60); 1`);
    await p.shot(`${sens}_${cote}_apres_${avant}`);
    avant = sens;
  }
  controle('aucune erreur', !p.err.length, p.err);
  if (rates) throw new Error(rates + ' contrôle(s) raté(s)');
}
