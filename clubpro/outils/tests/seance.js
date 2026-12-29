/* Séance du gardien : part des tirs arrêtés selon le temps de réaction du joueur, et durée de vol du ballon.
   node seance.js <sim.js> [tirs] */
const path = require('node:path');

const [fichier, nombre = '150'] = process.argv.slice(2);
require(path.resolve(fichier));
const S = globalThis.SIM;
const DT = 1 / 120;

for (const reaction of [0.2, 0.3, 0.4, 0.5]) {
  const w = S.create(7, { humanSlot: 0, half: 1e5, level: 1, train: true });
  const r = { tirs: 0, arrets: 0, buts: 0, dehors: 0, vol: [], debut: [0, 0] };
  let tir = null;
  for (let i = 0; i < 3e6 && r.tirs < +nombre; i++) {
    const k = w.kickId;
    if (tir && !tir.plonge && w.t - tir.t > reaction) {
      const b = w.ball;
      const t = Math.max(0, (w.human.z - b.z) / (b.vz || 1));
      const x = b.x + b.vx * t;
      if (Math.abs(x) < 3.6)
        w.cmd = { type: 'dive', power: 0, ax: Math.sign(x - w.human.x), az: 0, raw: true, ttl: 0.4 };
      tir.plonge = true;
    }
    S.step(w, { mx: 0, mz: 0 }, DT);
    if (w.kickId !== k && w.shotLive && w.shotTeam === 1) {
      const d = Math.hypot(w.ball.x, w.human.z - w.ball.z);
      r.vol.push(d / Math.hypot(w.ball.vx, w.ball.vz));
      tir = { t: w.t, n: ++r.tirs };
    }
    for (const e of w.events) {
      if (!tir) continue;
      const pris = e.type === 'arret' || e.type === 'parade';
      if (!pris && e.type !== 'but' && e.type !== 'serie') continue;
      if (pris) r.arrets++;
      else if (e.type === 'but') r.buts++;
      else r.dehors++;
      if (tir.n <= 10) r.debut[pris ? 0 : 1] += e.type === 'serie' ? 0 : 1;
      tir = null;
    }
    w.events.length = 0;
  }
  r.vol.sort((a, b) => a - b);
  const cadres = r.arrets + r.buts;
  console.log(
    `réaction ${reaction} s : ${Math.round((100 * r.arrets) / cadres)} % des ${cadres} tirs cadrés arrêtés,`,
    `à côté ${r.dehors} | dix premiers tirs : ${r.debut[0]} arrêts, ${r.debut[1]} buts`,
    `| vol médian ${r.vol[r.vol.length >> 1].toFixed(2)} s, le plus court ${r.vol[0].toFixed(2)} s`,
  );
}
