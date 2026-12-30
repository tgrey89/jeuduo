/* Endurance du joueur humain : durée d'un sprint, recharge, réserve en fin de match selon la façon de jouer, tir fatigué.
   node endurance.js <sim.js> [matchs par façon de jouer] */
const path = require('node:path');

const [fichier, nombre = '4'] = process.argv.slice(2);
require(path.resolve(fichier));
const S = globalThis.SIM;
const DT = 1 / 120;
const DEMI_S = 120;
let rates = 0;
const controle = (nom, ok, detail) => {
  if (!ok) rates++;
  console.log(ok ? 'ok   ' : 'RATÉ ', nom, detail);
};
const cree = (graine) => S.create(graine, { humanSlot: 7, half: DEMI_S, level: 1, offside: true });

/* Va-et-vient sur 40 m, ballon loin, pour ne mesurer que la course. */
function court(w, secondes, ordre, jusqua) {
  const h = w.human;
  let sens = 1;
  for (let t = 0; t < secondes; t += DT) {
    if (Math.abs(h.z) > 20) sens = -Math.sign(h.z);
    w.mode = 'play';
    w.restart = null;
    w.owner = null;
    Object.assign(w.ball, { x: 22, y: 0.11, z: 30, vx: 0, vy: 0, vz: 0 });
    h.x = -18;
    S.step(w, { mx: 0, mz: ordre.pas ? 0.2 * sens : ordre.arret ? 0 : sens, sprint: !!ordre.sprint }, DT);
    w.events.length = 0;
    if (jusqua && jusqua(h)) return t;
  }
  return secondes;
}

{
  const w = cree(5);
  const h = w.human;
  const duree = court(w, 30, { sprint: true }, (p) => p.aBout);
  controle('un sprint dure de 6 à 10 s', duree > 6 && duree < 10, duree.toFixed(1) + ' s');
  court(w, 1.5, { sprint: true });
  const lente = Math.hypot(h.vx, h.vz);
  controle('vide, sprint demandé : trot léger', !h.sprinting && lente < 5, lente.toFixed(1) + ' m/s');
  Object.assign(h, { jus: 0, aBout: true });
  const reprise = court(w, 30, {}, (p) => !p.aBout);
  controle('sprint de nouveau permis en 2 à 6 s de trot', reprise > 1 && reprise < 6, reprise.toFixed(1) + ' s');
  h.jus = 0;
  const plein = court(w, 60, { arret: true }, (p) => p.jus > 0.85);
  controle('presque pleine en 6 à 12 s au calme', plein > 6 && plein < 12, plein.toFixed(1) + ' s');
}
{
  const depart = (repos) => {
    const w = cree(5);
    court(w, 2, { arret: true });
    Object.assign(w.human, { vx: 0, vz: 0, z: 0, reposT: repos });
    return court(w, 5, { sprint: true }, (p) => Math.hypot(p.vx, p.vz) > 6.5);
  };
  const [vif, mou] = [depart(9), depart(0)];
  controle('pointe au départ', vif < mou, `6,5 m/s en ${vif.toFixed(2)} s, ${mou.toFixed(2)} s sans repos`);
}
{
  const w = cree(5);
  const h = w.human;
  Object.assign(h, { x: 0, z: 18 * S.ATT[0], vx: 0, vz: 0 });
  Object.assign(w.ball, { x: 0, y: 0.11, z: h.z });
  w.mode = 'play';
  w.restart = null;
  w.owner = h;
  const plan = () => S.shotPlan(w, h, { power: 0.5, ax: 0, az: S.ATT[0], u: 0.5, h: 1 });
  h.jus = 1;
  const frais = plan();
  h.jus = 0;
  const las = plan();
  controle(
    'tir fatigué : moins précis, moins fort',
    las.rx > frais.rx * 1.3 && las.v < frais.v,
    [frais.rx, las.rx, frais.v, las.v].map((x) => x.toFixed(2)).join(' '),
  );
}
/* Matchs entiers : il suit le ballon, et sprinte selon son caractère. */
const FACONS = {
  econome: (d, h) => d > 9 && h.jus > 0.5,
  normal: (d, h) => d > 6 && h.jus > 0.25,
  toujours: () => true,
};
const bilan = {};
for (const [nom, sprinte] of Object.entries(FACONS)) {
  let fin = 0;
  let part = 0;
  let vide = 0;
  let pas = 0;
  for (let g = 1; g <= +nombre; g++) {
    const w = cree(g * 17);
    const h = w.human;
    for (let i = 0; i < 400 * 120 && w.mode !== 'end'; i++) {
      const dx = w.ball.x - h.x;
      const dz = w.ball.z - h.z;
      const d = Math.hypot(dx, dz) || 1;
      if (w.owner === h && h.holdT > 1.6 && !w.cmd) w.cmd = { type: 'pass', power: 0.2, ax: 0, az: S.ATT[0], ttl: 0.5 };
      const va = d > 3 ? 1 : 0.3;
      S.step(w, { mx: (dx / d) * va, mz: (dz / d) * va, sprint: sprinte(d, h) }, DT);
      w.events.length = 0;
      if (w.mode !== 'play') continue;
      pas++;
      part += h.sprinting;
      vide += h.aBout;
    }
    fin += h.stamina;
  }
  bilan[nom] = fin / nombre;
  console.log(
    nom,
    'fin de match',
    (fin / nombre).toFixed(2),
    '| sprint',
    ((100 * part) / pas).toFixed(0) + ' %',
    '| à bout',
    ((100 * vide) / pas).toFixed(0) + ' %',
  );
}
controle('économe finit plus frais', bilan.econome > bilan.normal && bilan.normal >= bilan.toujours, '');
controle(
  'réserve de fin de match entre 0,25 et 0,75',
  Object.values(bilan).every((x) => x > 0.25 && x < 0.75),
  '',
);
console.log(rates ? rates + ' RATÉS' : 'ENDURANCE OK');
process.exitCode = rates ? 1 : 0;
