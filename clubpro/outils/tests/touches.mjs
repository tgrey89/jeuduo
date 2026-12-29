/* Ballon vers une touche, écran vertical : voit-on le joueur, le ballon et la ligne ? node vue.mjs touches.mjs <sortie> [paysage]
   Places à l'écran : -1 bord gauche, 1 bord droit. Images à regarder. */
/* ligne, ballon : doit être visible ; vue joueur, un ballon à 9 m sur le côté ne tient pas dans la largeur */
const ATTENDU = { moi: ['ballon', 'ligne'], partenaire: ['ballon'], hauteur: [] };
const CAS = {
  moi: { avance: 0, ecart: 0, place: 3 }, // ballon au pied, à 3 m de la ligne
  partenaire: { avance: 7, ecart: 9, place: 12 }, // partenaire le long de la ligne, devant
  hauteur: { avance: 1, ecart: 9, place: 12 }, // partenaire à ma hauteur
};
let rates = 0;
const joue = (
  camera,
  cote,
  { avance, ecart, place },
) => `(() => { const { w, cam3 } = __g; const h = w.human; __g.cam = '${camera}';
  const HW = SIM.P.HW, dr = -w.dir * ${cote};
  const x = dr * (HW - ${place}), z = -4 * w.dir, bx = x + dr * ${ecart}, bz = z + (${avance} + .6) * w.dir;
  const m = w.players.find((p) => p.team === 0 && !p.isHuman && p.line !== 'G');
  for (let i = 0; i < 150; i++) { w.mode = 'play'; w.restart = null; w.owner = ${ecart} ? m : h;
    Object.assign(h, { x, z, vx: 0, vz: 0, fx: 0, fz: w.dir }); if (${ecart}) Object.assign(m, { x: bx, z: bz - .6 * w.dir, vx: 0, vz: 0 });
    Object.assign(w.ball, { x: bx, y: .11, z: bz, vx: 0, vz: 0 }); __g.tick(1 / 60); }
  const e = (a, b) => +cam3.position.clone().set(a, 0, b).project(cam3).x.toFixed(2);
  return { joueur: e(h.x, h.z), ballon: e(bx, bz), ligne: e(dr * HW, bz) }; })()`;

export default async ({ page, args }) => {
  const [l, h] = args[0] === 'paysage' ? [844, 390] : [390, 844];
  const p = await page(l, h);
  await p.ev(`window.__hold = 1; __g.start(null); for (let i = 0; i < 260; i++) __g.tick(1 / 60); 1`);
  for (const camera of ['pro', 'tele', 'large'])
    for (const [nom, cas] of Object.entries(CAS))
      for (const cote of [-1, 1]) {
        const r = await p.ev(joue(camera, cote, cas));
        const ok = Math.abs(r.joueur) < 0.85 && (camera === 'large' ? ATTENDU.moi : ATTENDU[nom]).every((q) => Math.abs(r[q]) < 1.02);
        if (!ok) rates++;
        console.log(ok ? 'ok   ' : 'RATÉ ', camera, nom, cote < 0 ? 'gauche' : 'droite', JSON.stringify(r));
        await p.shot(`${camera}_${nom}_${cote < 0 ? 'g' : 'd'}`);
      }
  console.log(rates ? rates + ' RATÉS' : 'TOUCHES OK', JSON.stringify(p.err));
};
