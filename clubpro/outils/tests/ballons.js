/* Activité du joueur humain sur un match : ballons reçus, demandés ou non, et tirs cadrés que son gardien affronte.
   node ballons.js <sim.js> [matchs] [niveau 0-2] [secondes par mi-temps] [première graine] [cas 0-3]
   Le joueur simulé se démarque autour de son poste, appelle quand il est seul et rend vite le ballon. */
const path = require('node:path');

const [fichier, nombre = '40', niveau = '1', duree = '45', debut = '0', cas = ''] = process.argv.slice(2);
require(path.resolve(fichier));
const S = globalThis.SIM;
const DT = 1 / 120;
const ENTRE_APPELS_S = 4;
const SEUL_M = 3;

const ecart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const vers = (h, x, z) => {
  const d = Math.hypot(x - h.x, z - h.z);
  return d < 0.8 ? { mx: 0, mz: 0 } : { mx: (x - h.x) / d, mz: (z - h.z) / d, sprint: d > 7 };
};

/* Où aller sans le ballon : vers une passe qui arrive, sinon à son poste, décalé vers le ballon. */
function deplacement(w, h) {
  const b = w.ball;
  if (w.passTarget === h && !w.owner) return { mx: 0, mz: 0 }; // joystick lâché : l'aide au contrôle fait la course
  const proche = w.teams[0].filter((p) => p.line !== 'G').every((p) => p === h || ecart(p, b) > ecart(h, b));
  if (proche && (!w.owner || w.owner.team === 1)) return vers(h, b.x, b.z);
  const avance = w.possTeam === 0 ? 7 : -5;
  const z = Math.max(-31, Math.min(31, b.z * 0.65 + w.dir * (avance + (h.bv - 35) * 0.45)));
  return vers(h, h.bu + b.x * 0.3 + 3 * Math.sin(w.t * 0.7), z);
}

function match(graine, slot, appelle, r) {
  const w = S.create(graine, { humanSlot: slot, half: +duree, level: +niveau, offside: true });
  const h = w.human;
  let dernier = null;
  let appel = -9;
  const cede = { t: -9, k: -1 };
  for (let i = 0; i < 900 / DT && w.mode !== 'end'; i++) {
    let entree = { mx: 0, mz: 0 };
    if (slot) entree = w.owner === h ? { mx: 0, mz: w.dir * 0.7 } : deplacement(w, h);
    if (w.mode === 'play' && w.owner === h && !w.cmd && !h.wind && h.holdT > 0.9) {
      const but = Math.hypot(h.x, h.z - w.dir * 35);
      const type = but < 17 ? 'shoot' : 'pass';
      w.cmd = { type, power: type === 'shoot' ? 0.5 : 0.05, ax: h.fx, az: h.fz, ttl: 0.6 };
    } else if (w.restart && w.restart.taker === h && w.restart.t > 1.2 && !w.cmd && !h.wind) {
      w.cmd = { type: 'pass', power: 0.05, ax: -Math.sign(h.x || 1), az: 0, ttl: 0.6 };
    } else if (appelle && slot && w.mode === 'play' && w.owner && w.owner.team === 0 && w.owner !== h) {
      const seul = w.teams[1].every((q) => ecart(q, h) > SEUL_M);
      if (seul && w.t - appel > ENTRE_APPELS_S && w.owner.line !== 'G' && ecart(w.owner, h) < 26 && !w.cmd) {
        w.cmd = { type: 'pass', power: 0.05, ax: h.fx, az: h.fz, ttl: 0.6 };
        appel = w.t;
        r.appels++;
      }
    }
    const k = w.kickId;
    S.step(w, entree, DT);
    if (w.kickId !== k && w.passTarget === h && w.lastKicker !== h && w.lastKicker.team === 0) {
      cede.k = w.kickId;
      r.visees++;
    }
    w.events.length = 0;
    const o = w.owner;
    if (o && o !== dernier && o.team === 0 && o.line !== 'G') r.equipe++;
    if (o && o !== dernier && o === h) {
      r.ballons++;
      if (cede.k === w.kickId) r.recus++;
    }
    if (o) dernier = o;
  }
  r.min += w.t / 60;
  r.tirs += w.shots[1];
  r.cadres += w.onTarget[1];
  r.buts[0] += w.score[0];
  r.buts[1] += w.score[1];
}

const CAS = [
  ['attaquant, sans appel', 7, false],
  ['attaquant, avec appels', 7, true],
  ['milieu, avec appels', 4, true],
  ['gardien', 0, false],
];
for (const [nom, slot, appelle] of cas ? [CAS[+cas]] : CAS) {
  const r = { ballons: 0, recus: 0, visees: 0, equipe: 0, appels: 0, min: 0, tirs: 0, cadres: 0, buts: [0, 0] };
  for (let g = 0; g < +nombre; g++) match((+debut + g) * 17 + 5, slot, appelle, r);
  const par = (n) => (n / +nombre).toFixed(1);
  console.log(
    `${nom.padEnd(23)} par match : ballons ${par(r.ballons)}, passes vers lui ${par(r.visees)}, reçues ${par(r.recus)}`,
    `| part de l'équipe ${Math.round((100 * r.ballons) / r.equipe)} % | appels ${par(r.appels)}`,
    `| tirs subis ${par(r.tirs)}, cadrés ${par(r.cadres)} | buts ${par(r.buts[0])} à ${par(r.buts[1])}`,
  );
}
