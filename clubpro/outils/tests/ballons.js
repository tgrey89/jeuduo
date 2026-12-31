/* Activité du joueur humain sur un match : ballons reçus, demandés ou non, et tirs cadrés que son gardien affronte.
   node ballons.js <sim.js> [matchs] [niveau 0-2] [secondes par mi-temps] [première graine] [cas 0-4]
   Le joueur simulé se démarque autour de son poste, appelle quand il est seul et rend vite le ballon.
   « De passage » : il découvre le jeu, n'appelle jamais, trottine derrière le ballon et réagit en retard.
   Libre : porteur à portée, personne près de lui ni sur le trajet, pas hors jeu. */
const path = require('node:path');

const [fichier, nombre = '40', niveau = '1', duree = '45', debut = '0', cas = ''] = process.argv.slice(2);
require(path.resolve(fichier));
const S = globalThis.SIM;
const DT = 1 / 120;
const ENTRE_APPELS_S = 4;
const SEUL_M = 3;
/* Joueur de passage, au moins 20 matchs. v91 : 1,4 à 1,5 ballon par minute, servi 28 à 30 % du temps quand il est libre. */
const MINI = { parMinute: 1.8, servi: 60 };

const ecart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const vers = (h, x, z) => {
  const d = Math.hypot(x - h.x, z - h.z);
  return d < 0.8 ? { mx: 0, mz: 0 } : { mx: (x - h.x) / d, mz: (z - h.z) / d, sprint: d > 7 };
};

function libre(w, h) {
  const o = w.owner;
  const D = ecart(o, h);
  if (D < 5 || D > 26 || S.offsideNow(w, h)) return false;
  return w.teams[1].every((q) => {
    if (ecart(q, h) < SEUL_M) return false;
    const le = ((q.x - o.x) * (h.x - o.x) + (q.z - o.z) * (h.z - o.z)) / D;
    const cote = Math.abs((q.x - o.x) * (h.z - o.z) - (q.z - o.z) * (h.x - o.x)) / D;
    return le < 0 || le > D || cote > 1.6;
  });
}

/* De passage : une décision toutes les 1,5 s, vers le ballon mais à quelques mètres, au trot. */
function dePassage(w, h, memo) {
  if (w.passTarget === h && !w.owner) return { mx: 0, mz: 0 };
  if (w.t > memo.t) {
    memo.t = w.t + 1.5;
    const recul = w.possTeam === 0 ? 8 : 0;
    memo.x = h.x * 0.5 + w.ball.x * 0.5;
    memo.z = Math.max(-31, Math.min(31, w.ball.z + w.dir * recul));
  }
  return { ...vers(h, memo.x, memo.z), sprint: false };
}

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

function match(graine, slot, appelle, r, passage) {
  const w = S.create(graine, { humanSlot: slot, half: +duree, level: +niveau, offside: true });
  const h = w.human;
  let dernier = null;
  let appel = -9;
  let fini = w.t;
  const memo = { t: 0, x: 0, z: 0 };
  const cede = { t: -9, k: -1 };
  for (let i = 0; i < 900 / DT && w.mode !== 'end'; i++) {
    let entree = { mx: 0, mz: 0 };
    if (slot) entree = w.owner === h ? { mx: 0, mz: w.dir * 0.7 } : passage ? dePassage(w, h, memo) : deplacement(w, h);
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
    const donneur = w.owner;
    if (w.mode === 'play' && donneur) r.temps[donneur.team] += DT;
    const etaitLibre = w.mode === 'play' && slot && donneur && donneur.team === 0 && donneur !== h && libre(w, h);
    if (etaitLibre) r.libre += DT;
    S.step(w, entree, DT);
    if (w.kickId !== k && w.passTarget === h && w.lastKicker !== h && w.lastKicker.team === 0) {
      cede.k = w.kickId;
      r.visees++;
    }
    if (
      w.kickId !== k &&
      w.lastKicker &&
      w.lastKicker.team === 0 &&
      w.lastKicker !== h &&
      w.passTarget &&
      w.passTarget.team === 0
    ) {
      r.passes++;
      if (etaitLibre) r.choix[w.passTarget === h ? 0 : 1]++;
    }
    w.events.length = 0;
    const o = w.owner;
    if (o && o !== dernier && o.team === 0 && o.line !== 'G') r.equipe++;
    if (o && o !== dernier && o === h) {
      r.ballons++;
      if (cede.k === w.kickId) r.recus++;
      r.attentes.push(w.t - fini);
    }
    if (o === h) fini = w.t;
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
  ['attaquant de passage', 7, false, true],
];
for (const [nom, slot, appelle, passage] of cas ? [CAS[+cas]] : CAS) {
  const r = { ballons: 0, recus: 0, visees: 0, equipe: 0, appels: 0, min: 0, tirs: 0, cadres: 0, buts: [0, 0] };
  Object.assign(r, { temps: [0, 0], libre: 0, passes: 0, choix: [0, 0], attentes: [] });
  for (let g = 0; g < +nombre; g++) match((+debut + g) * 17 + 5, slot, appelle, r, passage);
  r.attentes.sort((a, b) => a - b);
  const quantile = (q) => (r.attentes[Math.floor((r.attentes.length - 1) * q)] || 0).toFixed(0);
  const par = (n) => (n / +nombre).toFixed(1);
  console.log(
    `${nom.padEnd(23)} par match : ballons ${par(r.ballons)}, passes vers lui ${par(r.visees)}, reçues ${par(r.recus)}`,
    `| part de l'équipe ${Math.round((100 * r.ballons) / r.equipe)} % | appels ${par(r.appels)}`,
    `| tirs subis ${par(r.tirs)}, cadrés ${par(r.cadres)} | buts ${par(r.buts[0])} à ${par(r.buts[1])}`,
  );
  if (!slot) continue;
  console.log(
    `${' '.repeat(23)} ballons par minute ${(r.ballons / r.min).toFixed(2)}, attente entre deux : médiane ${quantile(0.5)} s, longue ${quantile(0.9)} s`,
    `| possession ${Math.round((100 * r.temps[0]) / (r.temps[0] + r.temps[1]))} %`,
    `| libre ${par(r.libre)} s par match, servi alors ${Math.round((100 * r.choix[0]) / (r.choix[0] + r.choix[1]))} % des ${r.choix[0] + r.choix[1]} passes`,
    `| passes de l'équipe ${par(r.passes)}`,
  );
  if (!passage) continue;
  const servi = (100 * r.choix[0]) / (r.choix[0] + r.choix[1]);
  const assez = r.ballons / r.min >= MINI.parMinute && servi >= MINI.servi;
  console.log(assez ? 'ok   ' : 'RATÉ ', 'le joueur qui n’appelle pas reçoit assez de ballons');
}
