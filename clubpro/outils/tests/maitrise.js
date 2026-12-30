/* Conduite de balle selon la note de contrôle du joueur humain, et vitesses atteintes.
   node maitrise.js <sim.js> [duels par cas] */
const path = require('node:path');

const [fichier, nombre = '150'] = process.argv.slice(2);
require(path.resolve(fichier));
const S = globalThis.SIM;
const DT = 1 / 120;
const KMH = 3.6;
let rates = 0;
const controle = (nom, ok, detail) => {
  if (!ok) rates++;
  console.log(ok ? 'ok   ' : 'RATÉ ', nom, detail);
};

function prepare(graine, drib, options = {}) {
  const w = S.create(graine, { humanSlot: 7, half: 1e5, level: 1, attr: { drib, speed: 3 }, ...options });
  const h = w.human;
  w.mode = 'play';
  w.restart = null;
  Object.assign(h, { x: ((graine * 7) % 20) - 10, z: -12 * w.dir, vx: 0, vz: 0, fz: w.dir, fx: 0 });
  Object.assign(w.ball, { x: h.x, y: 0.11, z: h.z + 0.4 * w.dir, vx: 0, vy: 0, vz: 0 });
  w.owner = h;
  w.possTeam = w.lastTouchTeam = 0;
  return w;
}

/* Seul sur le terrain : écart entre le joueur et le ballon. */
function conduite(drib, sprint) {
  const w = prepare(3, drib);
  const h = w.human;
  const ecarts = [];
  for (let i = 0; i < 360; i++) {
    for (const p of w.players) if (p !== h) Object.assign(p, { x: 24, z: -48 * w.dir, vx: 0, vz: 0 });
    S.step(w, { mx: 0, mz: w.dir, sprint }, DT);
    if (i > 100) ecarts.push(Math.hypot(w.ball.x - h.x, w.ball.z - h.z));
  }
  const moyen = ecarts.reduce((a, b) => a + b, 0) / ecarts.length;
  return { moyen, max: Math.max(...ecarts), min: Math.min(...ecarts), garde: w.owner === h };
}

/* Il avance vers le but au milieu des adversaires : temps avant de perdre le ballon, 6 s au plus. */
function pertes(drib, sprint) {
  let temps = 0;
  let perdus = 0;
  for (let g = 1; g <= +nombre; g++) {
    const w = prepare(g, drib);
    let t = 0;
    for (; t < 6; t += DT) {
      const vire = Math.sin(t * 2.2 + g) * 0.7;
      S.step(w, { mx: vire, mz: w.dir * Math.sqrt(1 - vire * vire), sprint }, DT);
      w.events.length = 0;
      if (w.mode !== 'play' || (w.owner && w.owner !== w.human)) break;
    }
    temps += t;
    perdus += !!w.owner && w.owner.team === 1;
  }
  return { temps: temps / nombre, part: perdus / nombre };
}

/* Délai entre l'ordre de passe et le départ du ballon, en plein sprint. */
function delaiPasse(drib) {
  let total = 0;
  let pire = 0;
  for (let k = 0; k < 40; k++) {
    const w = prepare(3, drib);
    const h = w.human;
    let t = 0;
    for (let i = 0; i < 400; i++) {
      for (const p of w.players) if (p.team === 1) Object.assign(p, { x: 24, z: -48 * w.dir });
      if (i === 150 + k * 2) w.cmd = { type: 'pass', power: 0.3, ax: 0, az: w.dir, ttl: 0.6 };
      S.step(w, { mx: 0, mz: w.dir, sprint: true }, DT);
      if (i >= 150 + k * 2) {
        t += DT;
        if (w.owner !== h) break;
      }
    }
    total += t;
    pire = Math.max(pire, t);
  }
  return { moyen: total / 40, pire };
}

const f = (x) => x.toFixed(2);
const cas = {};
for (const drib of [2, 3, 4, 6]) {
  const [trot, sprint] = [conduite(drib, false), conduite(drib, true)];
  const [pt, ps] = [pertes(drib, false), pertes(drib, true)];
  const passe = delaiPasse(drib);
  cas[drib] = { trot, sprint, pt, ps, passe };
  console.log(
    `contrôle ${drib} | trot ${f(trot.min)}-${f(trot.max)} m | sprint ${f(sprint.min)}-${f(sprint.max)} m, moyenne ${f(sprint.moyen)}`,
    `| gardé ${f(pt.temps)} s au trot, ${f(ps.temps)} s en sprint | pris ${f(pt.part)} / ${f(ps.part)}`,
    `| passe ${f(passe.moyen)} s, au pire ${f(passe.pire)}`,
  );
}
controle(
  'ballon jamais abandonné seul',
  Object.values(cas).every((c) => c.trot.garde && c.sprint.garde),
  '',
);
controle(
  'sprint : ballon plus loin qu’au trot',
  Object.values(cas).every((c) => c.sprint.max > c.trot.max + 0.1),
  '',
);
controle('bon contrôle : ballon plus près', cas[6].sprint.max < cas[2].sprint.max - 0.3, '');
controle('bon contrôle : gardé plus longtemps en sprint', cas[6].ps.temps > cas[2].ps.temps, '');

function vitesses() {
  let pointe = 0;
  let vite = 0;
  let pas = 0;
  for (let g = 1; g <= 4; g++) {
    const w = S.create(g * 17, { humanSlot: -1, half: 60, level: 2 });
    for (let i = 0; i < 150 * 120 && w.mode !== 'end'; i++) {
      S.step(w, { mx: 0, mz: 0 }, DT);
      w.events.length = 0;
      if (w.mode !== 'play') continue;
      for (const p of w.players) {
        if (p.line === 'G' || p.commitT > 0 || p.fallT > 0 || p.acro) continue;
        const v = Math.hypot(p.vx, p.vz) * KMH;
        pointe = Math.max(pointe, v);
        pas++;
        vite += v > 21.5;
      }
    }
  }
  return { pointe, part: vite / pas };
}
const v = vitesses();
controle(
  'pointe des bots sous 30 km/h',
  v.pointe < 30,
  `${f(v.pointe)} km/h, au-dessus de 21,5 : ${f(100 * v.part)} %`,
);
const ailier = S.create(5, { humanSlot: 5, prof: 'ailier', attr: { speed: 5.9 } }).human;
controle('le plus rapide : 28 km/h', Math.abs(ailier.vmax * KMH - 28) < 0.3, f(ailier.vmax * KMH));
console.log(rates ? rates + ' RATÉS' : 'MAITRISE OK');
process.exitCode = rates ? 1 : 0;
