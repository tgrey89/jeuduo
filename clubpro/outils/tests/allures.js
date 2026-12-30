/* Les trois allures du joueur humain : trot, mi-sprint (joystick à fond), sprint (bouton).
   node allures.js <sim.js> */
const path = require('path');
require(path.resolve(process.argv[2]));
const S = globalThis.SIM;
const DT = 1 / 60;
let rates = 0;
const controle = (nom, ok, detail) => {
  if (!ok) rates++;
  console.log(ok ? 'ok   ' : 'RATÉ ', nom, detail);
};
const ORDRES = { trot: {}, mi: { course: true }, sprint: { sprint: true, course: true } };

/* Course tout droit pendant 4 s, avec ou sans ballon : pointe en km/h, énergie perdue, ballon au plus loin. */
function court(ordre, ballon) {
  const w = S.create(5, { humanSlot: 7, half: 120, level: 1, offside: true });
  const h = w.human;
  let pointe = 0;
  let loin = 0;
  Object.assign(h, { x: 0, z: -30 * w.dir, vx: 0, vz: 0, fx: 0, fz: w.dir, jus: 0.8 });
  for (let i = 0; i < 240; i++) {
    w.mode = 'play';
    w.restart = null;
    for (const p of w.players) if (p !== h) Object.assign(p, { x: 20, z: 30 * w.dir, vx: 0, vz: 0 });
    if (ballon && i === 0) {
      Object.assign(w.ball, { x: 0, z: h.z + 0.5 * w.dir, y: 0.11, vx: 0, vy: 0, vz: 0 });
      w.owner = h;
    }
    if (!ballon) {
      Object.assign(w.ball, { x: -20, z: 0, vx: 0, vy: 0, vz: 0 });
      w.owner = null;
    }
    S.step(w, { mx: 0, mz: w.dir, ...ordre }, DT);
    pointe = Math.max(pointe, Math.hypot(h.vx, h.vz) * 3.6);
    if (i > 60) loin = Math.max(loin, Math.hypot(w.ball.x - h.x, w.ball.z - h.z));
  }
  return { pointe, energie: h.jus - 0.8, loin };
}

const r = {};
for (const [nom, ordre] of Object.entries(ORDRES)) {
  const sans = court(ordre, false);
  const avec = court(ordre, true);
  r[nom] = { v: sans.pointe, e: sans.energie, loin: avec.loin };
  console.log(
    nom,
    `${sans.pointe.toFixed(1)} km/h, énergie ${sans.energie.toFixed(2)}, ballon à ${avec.loin.toFixed(2)} m`,
  );
}
controle('trot vers 12 km/h', r.trot.v > 11 && r.trot.v < 13, '');
controle('mi-sprint entre 16 et 18 km/h', r.mi.v > 16 && r.mi.v < 18, '');
controle('sprint au-dessus de 23 km/h', r.sprint.v > 23, '');
controle('ballon de plus en plus loin', r.trot.loin < r.mi.loin && r.mi.loin < r.sprint.loin, '');
controle('seul le sprint vide l’énergie', r.trot.e > 0 && r.mi.e > 0 && r.sprint.e < -0.4, '');
process.exitCode = rates ? 1 : 0;
