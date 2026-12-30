/* Empreinte des matchs : même code de jeu = mêmes lignes, au dernier chiffre près.
   node empreinte.js <sim.js> <graine début> <graine fin>
   Alterne joueur humain (tous les postes, commandes tirées au sort), bots seuls, coupe et entraînement, hors-jeu,
   gabarits, clubs et systèmes. Au moins 24 graines pour tout parcourir. */
const path = require('node:path');
const { createHash } = require('node:crypto');
require('../../jeu/clubs.js');

const [fichier, debut, fin] = process.argv.slice(2);
require(path.resolve(fichier));
const S = globalThis.SIM;
const PAS_PAR_SECONDE = 120;
const CLUBS = Object.values(globalThis.CLUBS);
const SYSTEMES = ['2-3-2', '3-3-1', '3-2-2', '2-4-1', '2-2-3'];
const STYLES = ['', 'possession', 'contre', 'pressing', 'direct', 'bloc', 'ailes', 'physique'];
const COMMANDES = ['pass', 'shoot', 'through', 'cross', 'clear', 'tackle', 'skill'];

function hasard(graine) {
  let a = graine >>> 0;
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

function etat(w) {
  const nombres = [w.ball.x, w.ball.y, w.ball.z, w.ball.vx, w.ball.vy, w.ball.vz, w.clock];
  for (const p of w.players) nombres.push(p.x, p.z, p.vx, p.vz, p.fx, p.fz);
  return Buffer.from(new Float64Array(nombres.map((n) => n ?? -1)).buffer);
}

function gabarits(graine) {
  const tire = hasard(graine * 104729);
  const G = S.gabarit;
  return [0, 1].map(() =>
    S.BOTMV.map((prof) => {
      const femme = tire() < 0.5;
      return { ...G.tireGabarit(prof, femme, tire), femme };
    }),
  );
}

function match(graine) {
  const tire = hasard(graine * 7919);
  const train = graine % 10 === 7;
  const humain = graine % 3 || train ? graine % 8 : -1;
  const options = { humanSlot: humain, half: 60, level: graine % 3, ko: graine % 4 === 0, train };
  if (graine % 2) options.offside = !train;
  if (graine % 4 > 1) options.gab = gabarits(graine);
  if (graine % 5) {
    const { r, sty, sys, vedette } = CLUBS[graine % CLUBS.length];
    options.foe = { r, sty, sys, vedette };
    options.nous = { sys: SYSTEMES[graine % 5], sty: STYLES[(graine >> 1) % 8] };
    options.attr = {
      speed: 2 + (graine % 5),
      stam: 6 - (graine % 5),
      drib: 2 + (graine % 4),
      pass: 5,
      shot: 4,
      def: 2,
    };
  }
  const w = S.create(graine * 31, options);
  const somme = createHash('sha256');
  const faits = {};
  const entree = { mx: 0, mz: 0, sprint: false, course: false };
  for (let i = 0; i < 260 * PAS_PAR_SECONDE && w.mode !== 'end'; i++) {
    if (humain >= 0 && i % 40 === 0) {
      const angle = tire() * 2 * Math.PI;
      Object.assign(entree, { mx: Math.cos(angle), mz: Math.sin(angle), sprint: tire() < 0.4, course: tire() < 0.5 });
      const type = COMMANDES[Math.floor(tire() * COMMANDES.length)];
      if (tire() < 0.5) w.cmd = { type, power: tire(), ax: entree.mx, az: entree.mz, ttl: 0.6 };
    }
    S.step(w, entree, 1 / PAS_PAR_SECONDE);
    for (const e of w.events) faits[e.type] = (faits[e.type] || 0) + 1;
    w.events.length = 0;
    if (i % 12 === 0) somme.update(etat(w));
  }
  somme.update(JSON.stringify([w.score, w.shots, w.hs, faits]));
  return `${graine} ${w.score.join('-')} ${somme.digest('hex').slice(0, 20)} ${Object.keys(faits).sort().join(',')}`;
}

for (let g = +debut; g < +fin; g++) console.log(match(g));
