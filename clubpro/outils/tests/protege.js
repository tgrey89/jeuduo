/* Le joueur protège son ballon : comment finit le duel ? node protege.js <chemin absolu de jeu/sim.js> [duels] [niveau]
   Deux cas : protection tenue dès le début, ou lancée quand l'adversaire est tout près. */
require(process.argv[2]);
const SIM = globalThis.SIM;
const DUELS = +process.argv[3] || 300;
const NIVEAU = +(process.argv[4] ?? 1);
const DT = 1 / 120;
const DUREE_S = 6;
const PRES_M = 1.8;

const ecart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function prepare(graine) {
  const w = SIM.create(graine, { humanSlot: 6, half: 600, level: NIVEAU });
  const entree = { mx: 0, mz: 0, sprint: false, shield: false };
  for (let i = 0; i < 6 / DT; i++) SIM.step(w, entree, DT);
  const h = w.human;
  w.mode = 'play';
  w.restart = null;
  Object.assign(h, {
    x: ((graine * 7) % 24) - 12,
    z: ((graine * 5) % 20) - 10,
    vx: 0,
    vz: 0,
    fallT: 0,
    recoverT: 0,
    stag: 0,
  });
  Object.assign(w.ball, { x: h.x, y: 0.11, z: h.z + 0.3 * w.dir, vx: 0, vy: 0, vz: 0 });
  w.owner = h;
  w.possTeam = w.lastTouchTeam = 0;
  h.holdT = 0;
  w.events.length = 0;
  return w;
}

function duel(graine, tot) {
  const w = prepare(graine);
  const h = w.human;
  const r = { bousculades: 0 };
  let protege = tot;
  for (let t = 0; t < DUREE_S; t += DT) {
    if (!protege) protege = w.teams[1].some((q) => ecart(q, h) < PRES_M);
    SIM.step(w, { mx: 0, mz: 0, sprint: false, shield: protege }, DT);
    for (const e of w.events) {
      if (e.type === 'epaule' && e.q === h) r.bousculades++;
      if (e.type === 'faute' && e.on === h) return { ...r, fin: h.fallT > 0 ? 'faute et chute' : 'faute debout', t };
    }
    w.events.length = 0;
    if (w.owner && w.owner.team === 1) return { ...r, fin: 'perdu sans faute', t };
    if (w.mode !== 'play') return { ...r, fin: 'autre', t };
  }
  return { ...r, fin: 'gardé', t: DUREE_S };
}

for (const [nom, tot] of [
  ['protège tout de suite', true],
  ["protège à l'arrivée", false],
]) {
  const fins = {};
  let bousculades = 0;
  let temps = 0;
  for (let g = 1; g <= DUELS; g++) {
    const r = duel(g, tot);
    fins[r.fin] = (fins[r.fin] || 0) + 1;
    bousculades += r.bousculades;
    temps += r.t;
  }
  const parts = Object.entries(fins).map(([k, n]) => `${k} ${Math.round((100 * n) / DUELS)} %`);
  console.log(
    `${nom.padEnd(22)} ${parts.sort().join(', ')} | bousculades par duel ${(bousculades / DUELS).toFixed(1)}`,
    `| durée ${(temps / DUELS).toFixed(1)} s`,
  );
}
