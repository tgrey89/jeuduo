/* Appels de balle du joueur humain : qui est servi, dans quel sens, et le ballon arrive-t-il devant lui ?
   node appel.js <sim.js> [matchs par cas] [niveau 0-2] [boutons séparés par des virgules]
   Chaque cas croise un bouton (APPEL, APPEL PROF.) et une situation du joueur. */
const path = require('node:path');

const [fichier, nombre = '12', niveau = '1', seul = ''] = process.argv.slice(2);
require(path.resolve(fichier));
const S = globalThis.SIM;
const DT = 1 / 120;
const SUIVI = 4; // secondes : au-delà, l'appel est resté sans réponse, ou la passe n'a trouvé personne
const PAUSE = 5; // secondes entre deux appels

/* place : avance sur le porteur (m) avant l'appel ; course : ce qu'il fait ensuite (avant, côté). */
const SITUATIONS = {
  'court vers l’avant': { place: 1, avant: 1, cote: 0 },
  'à l’arrêt devant': { place: 8, avant: 0, cote: 0 },
  'court sur le côté': { place: 5, avant: 0, cote: 1 },
  'placé derrière': { place: -9, avant: 0, cote: 0 },
};
const BOUTONS = { APPEL: 'pass', 'APPEL PROF.': 'through', 'APPEL x2': 'pass', 'PROF. x2': 'through' };

const vers = (h, x, z) => {
  const dx = x - h.x;
  const dz = z - h.z;
  const d = Math.hypot(dx, dz);
  return d < 1 ? { mx: 0, mz: 0 } : { mx: dx / d, mz: dz / d, sprint: d > 6 };
};

/* Servi : il court vers le premier point où il peut rejoindre le ballon. Ballon en l'air : il court au point de
   chute, puis lâche le joystick, l'aide au contrôle fait le reste. */
function auBallon(w, h) {
  const b = w.ball;
  if (b.y > 1 || b.vy > 2.5) {
    const t = (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 19.6 * (b.y - 0.5)))) / 9.8;
    const dx = b.x + b.vx * t * 0.95 - h.x;
    const dz = b.z + b.vz * t * 0.95 - h.z;
    const d = Math.hypot(dx, dz);
    return d < 1.5 ? { mx: 0, mz: 0 } : { mx: dx / d, mz: dz / d, sprint: true };
  }
  let x = b.x;
  let z = b.z;
  for (let t = 0; t < 3; t += 0.1) {
    const f = t * (1 - 0.12 * t);
    x = b.x + b.vx * f;
    z = b.z + b.vz * f;
    if (Math.hypot(x - h.x, z - h.z) < 6.6 * t + 0.4) break;
  }
  const d = Math.hypot(x - h.x, z - h.z);
  return d < 0.3 ? { mx: 0, mz: 0 } : { mx: (x - h.x) / d, mz: (z - h.z) / d, sprint: true };
}

/* Écart entre le ballon et le joueur au point de rencontre, le long de la course (ou vers le but s'il est arrêté). */
function devance(w, h) {
  const b = w.ball;
  const v = Math.hypot(h.vx, h.vz);
  const ux = v > 1.5 ? h.vx / v : 0;
  const uz = v > 1.5 ? h.vz / v : w.dir;
  const v0 = Math.hypot(b.vx, b.vz) || 1;
  const frein = b.vy > 2 ? 0 : 2 / v0; // au sol, le ballon perd environ 4 m/s par seconde
  let ecart = 1e9;
  let long = 0;
  for (let t = 0; t < 3; t += 0.05) {
    const f = Math.max(0.5 * t, t - frein * t * t);
    const dx = b.x + b.vx * f - h.x - h.vx * t;
    const dz = b.z + b.vz * f - h.z - h.vz * t;
    const d = Math.hypot(dx, dz);
    if (d < ecart) {
      ecart = d;
      long = dx * ux + dz * uz;
    }
  }
  return long;
}

function sens(w) {
  const b = w.ball;
  const c = (b.vz * w.dir) / (Math.hypot(b.vx, b.vz) || 1);
  return c > 0.4 ? 'avant' : c < -0.4 ? 'arrière' : 'côté';
}

/* Hors situation d'appel : le joueur se place par rapport au porteur, défend mollement et rend le ballon. */
function placement(w, h, cas, bord) {
  const o = w.owner;
  if (o === h) {
    if (!w.cmd && !h.wind && h.holdT > 0.6) {
      w.cmd = { type: 'pass', power: 0.05, ax: h.fx, az: h.fz, ttl: 0.6 };
    }
    return { mx: 0, mz: w.dir * 0.6 };
  }
  if (!o || o.team !== 0) return vers(h, w.ball.x * 0.7, w.ball.z * 0.8);
  const x = Math.max(-19, Math.min(19, o.x + bord * 10));
  const z = Math.max(-31, Math.min(31, o.z + w.dir * cas.place));
  return vers(h, x, z);
}

function ouvrir(w, h) {
  const o = w.owner;
  if (!o || o === h || o.team !== 0 || o.line === 'G' || o.wind || w.mode !== 'play') return false;
  const d = Math.hypot(h.x - o.x, h.z - o.z);
  return d > 7 && d < 24;
}

function match(graine, type, cas, r, lob) {
  const w = S.create(graine, { humanSlot: 7, half: 120, level: +niveau, offside: true });
  const h = w.human;
  let appel = null;
  let repos = 0;
  let bord = 1;
  for (let i = 0; i < 700 / DT && w.mode !== 'end'; i++) {
    let entree = placement(w, h, cas, bord);
    if (appel && appel.servi && w.owner !== h) {
      entree = auBallon(w, h);
    } else if (appel && w.owner !== h) {
      if (Math.abs(h.x) > 19) appel.bord = -Math.sign(h.x);
      const enJeu = S.vOf(0, h.z) < S.offsideLine(w, 0) - 0.5; // sur la ligne, il la longe
      const avant = enJeu ? cas.avant : 0;
      entree = { mx: (cas.cote || cas.avant - avant) * appel.bord, mz: avant * w.dir, sprint: !!cas.avant };
    } else if (!appel && w.t > repos && ouvrir(w, h) && Math.abs(h.z - w.owner.z - w.dir * cas.place) < 4) {
      appel = { t: w.t, k: w.kickId, bord, servi: false, parti: false };
      repos = w.t + PAUSE;
      bord = -bord;
      r.appels++;
      if (type) w.cmd = { type, power: 0.05, ax: h.fx, az: h.fz, ttl: 0.6, lob };
    } else if (w.restart && w.restart.taker === h && w.restart.t > 1.5 && !w.cmd && !h.wind) {
      w.cmd = { type: 'pass', power: 0.05, ax: -Math.sign(h.x || 1), az: 0, ttl: 0.6 };
    }
    S.step(w, entree, DT);
    w.events.length = 0;
    if (!appel) continue;
    if (!appel.parti && w.kickId !== appel.k) {
      appel.parti = true;
      appel.servi = w.passTarget === h;
      if (w.shotLive) r.tirs++;
      else r[sens(w)]++;
      if (appel.servi) {
        r.servis++;
        r.delais.push(w.t - appel.t);
        if (devance(w, h) > -0.6) r.devant++;
        if (sens(w) === 'arrière') r.serviArriere++;
      }
      appel.fin = w.t + SUIVI;
    }
    const prise = w.owner && (w.owner.team === 1 || (appel.parti && w.owner !== null));
    if (prise && w.owner.team === 1) r.pertes++;
    if (prise && w.owner === h && appel.servi) {
      r.recus++;
      appel.recu = w.t;
    }
    if (prise || w.mode !== 'play' || w.t > (appel.fin || appel.t + SUIVI)) {
      if (!appel.parti && !prise && w.mode === 'play') r.garde++;
      appel = null;
    }
  }
}

const pour = (n, sur) => `${Math.round((100 * n) / Math.max(1, sur))} %`.padStart(5);
const total = {};
for (const [bouton, type] of [...Object.entries(BOUTONS), ['sans appel', null]]) {
  if (seul && !seul.split(',').includes(bouton)) continue;
  for (const [nom, cas] of Object.entries(SITUATIONS)) {
    const r = { appels: 0, servis: 0, recus: 0, devant: 0, serviArriere: 0, pertes: 0, garde: 0, tirs: 0, delais: [] };
    Object.assign(r, { avant: 0, côté: 0, arrière: 0 });
    for (let g = 0; g < +nombre; g++) match(g * 13 + 3, type, cas, r, bouton.endsWith('x2') ? 1 : 0);
    r.delais.sort((a, b) => a - b);
    const delai = (r.delais[r.delais.length >> 1] || 0).toFixed(2);
    console.log(
      `${bouton.padEnd(12)} ${nom.padEnd(19)} ${String(r.appels).padStart(4)} appels | servi ${pour(r.servis, r.appels)}`,
      `reçu ${pour(r.recus, r.appels)} | passes vers l'arrière ${pour(r.arrière, r.appels)}`,
      `| devant lui ${pour(r.devant, r.servis)} des servis | ballon perdu ${pour(r.pertes, r.appels)}`,
      `| gardé ${pour(r.garde, r.appels)} | délai ${delai} s`,
    );
    const t = (total[bouton] = total[bouton] || { appels: 0, servis: 0, recus: 0, devant: 0, arrière: 0, pertes: 0 });
    for (const k in t) t[k] += r[k];
  }
}
for (const [bouton, t] of Object.entries(total)) {
  console.log(
    `TOTAL ${bouton} : servi ${pour(t.servis, t.appels)}, reçu ${pour(t.recus, t.appels)}, vers l'arrière ${pour(t.arrière, t.appels)},`,
    `devant lui ${pour(t.devant, t.servis)}, ballon perdu ${pour(t.pertes, t.appels)}`,
  );
}
