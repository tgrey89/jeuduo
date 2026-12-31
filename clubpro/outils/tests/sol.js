/* Terrain sec, mouillé et sous la pluie : règles du ballon et des appuis, temps de chaque match, matchs complets.
   node sol.js <sim.js> [matchs par temps] */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { meteoAccueil, meteoDuMatch } from '../../jeu/meteo.js';
import { CALENDRIER_METEO, SOLS } from '../../jeu/reglages/meteo.js';

const [fichier, nombre = '6'] = process.argv.slice(2);
await import(pathToFileURL(path.resolve(fichier)));
const { SIM } = globalThis;
const DT = 1 / 120;
const TIRAGES = 20000;
let rates = 0;
const controle = (nom, ok, detail) => {
  if (!ok) rates++;
  console.log(ok ? 'ok   ' : 'RATÉ ', nom, JSON.stringify(detail));
};

/* Un ballon seul sur la pelouse, tous les joueurs loin de lui. */
function lacher(meteo, depart, fin) {
  const w = SIM.create(5, { humanSlot: -1, half: 300, meteo });
  Object.assign(w, { mode: 'goal', modeT: 60, scoredBy: 0, inGoal: 0, restart: null });
  w.players.forEach((p, i) => Object.assign(p, { x: -20, z: -30 + i * 4 }));
  Object.assign(w.ball, { x: 0, y: SIM.P.R, z: -20, vx: 0, vy: 0, vz: 0, spin: 0, top: 0 }, depart);
  for (let i = 0; i < 1200; i++) {
    SIM.step(w, { mx: 0, mz: 0 }, DT);
    if (fin(w.ball)) break;
  }
  return w.ball;
}
const roule = (meteo) => lacher(meteo, { vz: 11 }, (b) => Math.abs(b.vz) < 0.05).z + 20;
const apresRebond = (meteo) => lacher(meteo, { y: 1.5, vy: -4, vz: 14 }, (b) => b.vy > 0);

/* Distance pour s'arrêter depuis 7 m/s. */
function freine(meteo) {
  const w = SIM.create(5, { humanSlot: -1, half: 300, meteo });
  SIM.step(w, { mx: 0, mz: 0 }, DT);
  const p = w.teams[0][4];
  Object.assign(p, { x: 0, z: 0, vx: 0, vz: 7, ix: 0, iz: 7, still: 0 });
  for (let i = 0; i < 400; i++) SIM.bouge(p, w.ball, 0, 0, 7, DT);
  return p.z;
}

const temps = ['sec', 'mouille', 'pluie'];
const croit = (v, mini) => v[1] > v[0] * mini && v[2] > v[1];
const m = temps.map(roule);
controle('le ballon roule plus loin', croit(m, 1.08), m);
const r = temps.map((t) => apresRebond(t).vz);
controle('le ballon file au rebond', croit(r, 1.01), r);
const f = temps.map(freine);
controle('on freine sur une plus longue distance', croit(f, 1.03), f);
const reste = Object.values(SOLS.sec);
controle('sec : valeurs de référence', reste.join() === '1.9,2.8,1,1,1,1,0', reste);

let graine = 5;
const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
for (const t of temps) {
  const vus = [{}, { train: true }, { tour: 1 }, { journee: 3 }].map((q) => meteoDuMatch(t, q, hasard));
  controle('réglage ' + t + ' : toujours suivi', vus.every((v) => v === t) && meteoAccueil(t) === t, vus);
}
const { coupe, championnat, libre } = CALENDRIER_METEO;
const ligue = Array.from({ length: 14 }, (_, journee) => meteoDuMatch('a', { journee }, hasard));
controle(
  'coupe et championnat : temps connus',
  [...coupe, ...championnat, ...ligue].every((t) => SOLS[t]),
  ligue,
);
controle('entraînement au sec', meteoDuMatch('a', { train: true }, hasard) === 'sec', '');
const compte = {};
for (let i = 0; i < TIRAGES; i++) {
  const t = meteoDuMatch('a', {}, hasard);
  compte[t] = (compte[t] || 0) + 1 / TIRAGES;
}
controle(
  'match libre : parts respectées',
  temps.every((t) => Math.abs(compte[t] - libre[t]) < 0.02),
  compte,
);

/* Matchs entiers : rien ne casse, les passes arrivent encore. */
for (const meteo of temps) {
  let [buts, tirs, casse] = [0, 0, 0];
  for (let g = 0; g < +nombre; g++) {
    const w = SIM.create(g * 17 + 3, { humanSlot: -1, half: 60, level: 1, meteo, ko: g % 2 === 0 });
    for (let i = 0; i < 400 * 120 && w.mode !== 'end'; i++) {
      SIM.step(w, { mx: 0, mz: 0 }, DT);
      w.events.length = 0;
      if (!Number.isFinite(w.ball.x + w.ball.y + w.ball.z)) casse++;
    }
    if (w.mode !== 'end') casse++;
    buts += w.score[0] + w.score[1];
    tirs += w.shots[0] + w.shots[1];
  }
  controle('matchs entiers, ' + meteo, !casse && tirs > 0, { buts, tirs, casse });
}
process.exit(rates ? 1 : 0);
