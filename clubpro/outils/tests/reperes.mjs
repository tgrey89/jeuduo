/* Mini-carte, point du ballon, boutons du haut et nom du club. node vue.mjs reperes.mjs <sortie> [paysage|portrait]
   Images à regarder : les trois caméras, le point au bord, la vue du gardien. */
const ECRANS = [
  [844, 390, 'paysage'],
  [390, 844, 'portrait'],
];
/* place du ballon autour du joueur, en mètres : à droite, à gauche, devant, derrière (caméra dans le dos) */
const COTES = { droite: [18, 0], gauche: [-18, 0], devant: [0, 20], derriere: [0, -20] };
const IMAGES_CAMERA = 150;
let rates = 0;
const controle = (nom, ok, detail) => {
  if (!ok) rates++;
  console.log(ok ? 'ok   ' : 'RATÉ ', nom, detail === undefined ? '' : JSON.stringify(detail));
};

/* fige joueur et ballon le temps que la caméra se pose, puis lit le point */
const place = (camera, x, z, bx, bz, equipe) => `(() => {
  const { w } = __g;
  __g.cam = '${camera}';
  for (let i = 0; i < ${IMAGES_CAMERA}; i++) {
    w.owner = w.restart = null; // un coup de sifflet déplacerait le ballon
    w.mode = 'play';
    w.lastTouchTeam = ${equipe};
    w.possTeam = ${equipe};
    Object.assign(w.human, { x: ${x}, z: ${z} * w.dir, vx: 0, vz: 0 });
    Object.assign(w.ball, { x: ${x} - (${bx}) * w.dir, y: 0.11, z: (${z} + (${bz})) * w.dir, vx: 0, vy: 0, vz: 0 });
    __g.tick(1 / 60);
  }
  const e = document.getElementById('bal');
  const m = new DOMMatrix(getComputedStyle(e).transform);
  const v = w.human && __g.cam3.position.clone().set(w.human.x, 1, w.human.z).project(__g.cam3);
  return {
    vu: !e.hidden, bord: e.classList.contains('bord'), nous: e.classList.contains('nous'),
    x: m.e / innerWidth, y: m.f / innerHeight, joueur: [(v.x + 1) / 2, (1 - v.y) / 2], mode: w.mode,
    aNous: (w.owner ? w.owner.team : w.lastTouchTeam) === 0, // un joueur a pu toucher le ballon entre-temps
  };
})()`;

async function repere(p, nom) {
  for (const [cote, [bx, bz]] of Object.entries(COTES)) {
    const equipe = cote === 'droite' || cote === 'devant' ? 0 : 1;
    const r = await p.ev(place('pro', 0, -5, bx, bz, equipe));
    const juste =
      cote === 'droite' ? r.x > 0.55 : cote === 'gauche' ? r.x < 0.45 : cote === 'devant' ? r.y < 0.5 : r.y > 0.5;
    controle(nom + ' point à ' + cote, r.vu && juste && r.nous === r.aNous, r);
    await p.shot(nom + '_' + cote);
  }
}

async function doigts(p, nom) {
  const touche = (type, points) => p.c('Input.dispatchTouchEvent', { type, touchPoints: points });
  const joystick = nom === 'paysage' ? { x: 150, y: 280, id: 1 } : { x: 90, y: 700, id: 1 };
  const centre = (id) =>
    p.ev(`(() => { const r = document.getElementById('${id}').getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, id: 2 }; })()`);
  await touche('touchStart', [joystick]);
  const avant = await p.ev(`document.querySelector('#ban .big').textContent = ''; 1`);
  await touche('touchStart', [joystick, await centre('bCam')]);
  const titre = await p.ev(`document.querySelector('#ban .big').textContent`);
  controle(nom + ' caméra, joystick tenu', avant && /Caméra/.test(titre), titre);
  await touche('touchEnd', []);
  await touche('touchStart', [joystick]);
  await touche('touchStart', [joystick, await centre('bPause')]);
  await touche('touchEnd', []);
  controle(nom + ' pause, joystick tenu', await p.ev(`!document.getElementById('end').hidden`));
}

async function club(p, nom) {
  await p.ev(`document.getElementById('x2').click(); document.getElementById('bClub').click(); 1`);
  const memes = await p.ev(`(() => {
    const champ = document.getElementById('cName');
    const bouton = document.querySelector('#cPat button:last-child');
    if (!bouton) return 'pas de bouton';
    champ.value = 'essai fc';
    champ.oninput({ target: champ });
    champ.onchange();
    return [bouton.isConnected, champ.value];
  })()`);
  controle(nom + ' premier appui gardé dans Mon club', memes[0] === true, memes);
}

export default async ({ page, args }) => {
  for (const [l, h, nom] of ECRANS.filter((e) => !args[0] || e[2] === args[0])) {
    const p = await page(l, h);
    await p.ev(`__g.start(null); for (let i = 0; i < 240; i++) __g.tick(1 / 60);`);
    await repere(p, nom);
    for (const z of [-33, -15]) {
      const r = await p.ev(place('large', 6, z, 0, 45, 0));
      const [x, y] = r.joueur;
      controle(nom + ' tactique, gardien à ' + z, x > 0.05 && x < 0.95 && y > 0.1 && y < 0.86, r);
      await p.shot(nom + '_tactique' + z);
    }
    await p.ev(place('tele', 4, 0, 5, 6, 1));
    await p.shot(nom + '_tele');
    await doigts(p, nom);
    await club(p, nom);
    console.log(nom, 'erreurs', JSON.stringify(p.err));
    rates += p.err.length;
    await p.fermer();
  }
  console.log(rates ? 'REPÈRES : ' + rates + ' raté(s)' : 'REPÈRES OK');
  if (rates) process.exitCode = 1;
};
