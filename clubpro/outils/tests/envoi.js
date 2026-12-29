/* Coup d'envoi : personne n'est collé à un autre, chacun est dans sa moitié. node envoi.js <chemin de jeu/sim.js> */
require(process.argv[2]);
const SIM = globalThis.SIM;
const DT = 1 / 120;
const ECART_MIN_M = 3;
const SYSTEMES = ['2-3-2', '3-3-1', '3-2-2', '2-4-1', '2-2-3'];
let essais = 0;
let rates = 0;

for (const sys of SYSTEMES) {
  for (const adverse of SYSTEMES) {
    for (let poste = 1; poste <= 7; poste++) {
      const w = SIM.create(poste * 17, {
        humanSlot: poste,
        half: 45,
        level: 1,
        nous: { sys, sty: '' },
        foe: { r: 70, sty: '', sys: adverse },
      });
      let pire = 99;
      let qui = '';
      for (let i = 0; i < 60; i++) {
        SIM.step(w, { mx: 0, mz: 0 }, DT);
        for (const p of w.players) {
          for (const q of w.players) {
            const d = Math.hypot(p.x - q.x, p.z - q.z);
            if (p === q || d >= pire) continue;
            pire = d;
            qui = p.team + ':' + p.slot + ' et ' + q.team + ':' + q.slot;
          }
        }
      }
      const hors = w.players.filter((p) => p !== w.restart?.taker && p.z * (p.team ? -w.dir : w.dir) > 0.5).length;
      essais++;
      if (pire >= ECART_MIN_M && !hors) continue;
      rates++;
      console.log(
        'RATÉ',
        sys,
        'contre',
        adverse,
        'poste',
        poste,
        ':',
        pire.toFixed(2),
        'm entre',
        qui,
        '| hors moitié',
        hors,
      );
    }
  }
}
console.log(rates ? 'ENVOI : ' + rates + ' ratés sur ' + essais : 'ENVOI OK sur ' + essais + ' positions');
process.exitCode = rates ? 1 : 0;
