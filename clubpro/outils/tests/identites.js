/* Façon de jouer des sept clubs, mesurée : chacun joue N matchs de bots contre la même équipe neutre.
   node identites.js <sim.js> <clubs.js> [matchs par club] [clé d'un club] [vrai : niveaux réels]
   Sans « vrai », tous les clubs ont le même niveau : seule la façon de jouer les distingue. */
const path = require('node:path');

const [sim, fichierClubs, nombre = '30', seul = '', vrai = ''] = process.argv.slice(2);
require(path.resolve(sim));
require(path.resolve(fichierClubs));
const S = globalThis.SIM;
const DT = 1 / 120;
const MI_TEMPS = 120; // secondes
const LEVE = 3; // m/s vers le haut : au-delà, le ballon est dit levé
const NEUTRE = 72;

const profondeur = (z) => S.P.HL + z * S.ATT[1]; // 0 : son but, 2 x HL : but adverse

/* Relevé d'une image : possession, hauteur de la ligne, pression, largeur. */
function image(w, r) {
  const o = w.owner;
  if (!o || w.mode !== 'play') return;
  r.images++;
  if (o.team === 1) {
    r.ballon++;
    r.largeur += Math.abs(o.x);
    return;
  }
  const defense = w.teams[1].filter((p) => p.line === 'D');
  r.sans++;
  r.ligne += defense.reduce((s, p) => s + profondeur(p.z), 0) / defense.length;
  r.pression += Math.min(...w.teams[1].map((p) => Math.hypot(p.x - o.x, p.z - o.z)));
}

function match(club, graine, r) {
  const foe = { r: vrai ? club.r : NEUTRE, sty: club.sty, sys: club.sys, vedette: club.vedette };
  const w = S.create(graine, { humanSlot: -1, half: MI_TEMPS, level: 1, foe });
  let passe = null;
  for (let i = 0; i < 500 * 120 && w.mode !== 'end'; i++) {
    S.step(w, { mx: 0, mz: 0 }, DT);
    for (const e of w.events) {
      if (e.type === 'faute' && e.team === 1) r.fautes++;
      if (e.type === 'epaule' && e.p.team === 1 && e.win) r.epaules++;
      if (e.type === 'geste' && e.p.team === 1) r.gestes++;
      if (e.type === 'but' && e.team === 1) {
        r.butVedette += e.num === w.teams[1][club.vedette].num;
        r.numeros[e.num] = (r.numeros[e.num] || 0) + 1;
      }
      if (e.type !== 'kick' || !e.p || e.p.team !== 1) continue;
      if (e.kind === 'shot') r.tirLoin += Math.hypot(e.p.x, S.P.HL * 2 - profondeur(e.p.z));
      else {
        r.passes++;
        r.levees += w.ball.vy > LEVE;
        passe = { x: e.p.x, z: e.p.z };
      }
    }
    w.events.length = 0;
    if (passe && w.owner) {
      r.longueur += Math.hypot(w.owner.x - passe.x, w.owner.z - passe.z);
      passe = null;
    }
    if (i % 12 === 0) image(w, r);
  }
  r.tirs += w.shots[1];
  r.pour += w.score[1];
  r.contre += w.score[0];
  r.points += w.score[1] > w.score[0] ? 3 : w.score[1] === w.score[0] ? 1 : 0;
}

const CHAMPS =
  'images ballon largeur sans ligne pression fautes epaules gestes butVedette tirLoin passes levees longueur tirs pour contre points';
for (const [id, club] of Object.entries(globalThis.CLUBS)) {
  if (seul && id !== seul) continue;
  const r = Object.fromEntries(CHAMPS.split(' ').map((c) => [c, 0]));
  r.numeros = {};
  const n = +nombre;
  for (let i = 0; i < n; i++) match(club, 1000 + i * 17, r);
  const f = (v, d = 1) => v.toFixed(d).padStart(5);
  console.log(
    `${club.name.padEnd(12)}${club.sty.padEnd(11)}` +
      `ballon ${f((100 * r.ballon) / r.images, 0)} % | passes ${f(r.passes / n, 0)}, ${f(r.longueur / r.passes)} m, levées ${f((100 * r.levees) / r.passes, 0)} %` +
      ` | largeur ${f(r.largeur / r.ballon)} | gestes ${f(r.gestes / n)} | tirs ${f(r.tirs / n)} de ${f(r.tirLoin / r.tirs)} m` +
      ` | ligne ${f(r.ligne / r.sans)} | pression ${f(r.pression / r.sans)} m | fautes ${f(r.fautes / n)} épaules ${f(r.epaules / n)}` +
      ` | buts ${f(r.pour / n, 2)}-${f(r.contre / n, 2)} pts ${f(r.points / n, 2)} vedette ${f((100 * r.butVedette) / (r.pour || 1), 0)} % ${JSON.stringify(r.numeros)}`,
  );
}
