/* Tirs au but : chaque tireur part de derrière le ballon et frappe face au but ; part de tirs marqués.
   node tirs_au_but.js <sim.js> [séances] */
const path = require('node:path');

const [fichier, nombre = '100'] = process.argv.slice(2);
require(path.resolve(fichier));
const S = globalThis.SIM;
const DT = 1 / 120;
const r = { seances: 0, tirs: 0, buts: 0, malTournes: 0, duree: 0, bloquees: 0 };

for (let s = 0; s < +nombre; s++) {
  const w = S.create(s * 17 + 3, { humanSlot: -1, half: 1, level: 1, ko: true });
  w.ko = true;
  w.half = 2;
  w.clock = 1e4;
  let debut = 0;
  for (let i = 0; i < 400 * 120 && w.mode !== 'end'; i++) {
    const tir = w.restart && w.restart.type === 'penalty' ? w.restart : null;
    const avant = tir && { x: w.ball.x, z: w.ball.z, tireur: tir.taker, k: w.kickId };
    S.step(w, { mx: 0, mz: 0 }, DT);
    if (w.so && !debut) debut = w.t;
    if (w.so && avant && w.kickId !== avant.k) {
      const p = avant.tireur;
      if (p.z < avant.z || p.fz > -0.8) r.malTournes++;
    }
    for (const e of w.events) {
      if (e.type !== 'tab') continue;
      r.tirs++;
      if (e.goal) r.buts++;
    }
    w.events.length = 0;
  }
  if (w.mode !== 'end') r.bloquees++;
  if (!w.so) continue;
  r.seances++;
  r.duree += w.t - debut;
}
console.log(
  r,
  'marqués',
  ((100 * r.buts) / r.tirs).toFixed(0) + ' %',
  'durée moyenne',
  (r.duree / r.seances).toFixed(0),
  's',
);
const ok = r.tirs > 0 && !r.malTournes && !r.bloquees;
console.log(ok ? 'TIRS AU BUT OK' : 'RATÉ');
process.exitCode = ok ? 0 : 1;
