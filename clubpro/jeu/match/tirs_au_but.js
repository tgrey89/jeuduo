/* Séance de tirs au but. */
import { P, ev, setDir } from './base.js';
import { place } from './match.js';
import { stepBall } from './ballon.js';
import { checkBall, clearPlay, setMode, setRestart } from './arrets.js';
import { move } from './deplacement.js';
import { processCmd } from './frappes.js';
import { controlHuman } from './humain.js';
import { aiKeeper } from './gardien.js';
import { stepRestart } from './remises.js';

/* ---------- Tirs au but (match à élimination directe) : cinq chacun, puis mort subite ---------- */
function startShootout(w) {
  clearPlay(w);
  w.so = { r: [[], []], i: 0, first: w.rnd() < 0.5 ? 0 : 1, wait: 2.6, live: false, t: 0, keep: null };
  setMode(w, 'play');
  ev(w, 'tabdebut');
}

function nextKick(w) {
  const so = w.so,
    T = (so.i + so.first) % 2,
    n = so.r[T].length,
    h = w.human;
  so.i++;
  so.live = true;
  so.t = 0;
  so.T = T;
  w.dir = T === 0 ? -1 : 1;
  setDir(w); // même but pour tous les tirs
  for (const p of w.players) {
    place(p, (p.slot - 3.5) * 1.1 + (p.team ? 6 : -6), -4);
    p.fz = -1; // les deux équipes regardent le but des tirs
  }
  place(w.keepers[1 - T], 0, -P.HL + 0.3);
  place(w.keepers[T], 16, -P.HL + 14);
  const list = w.teams[T].filter((p) => p.line !== 'G' && !p.isHuman).sort((a, b) => b.slot - a.slot),
    hu = h && h.team === T && h.line !== 'G' && n % 4 === 0,
    tk = hu ? h : list[n % list.length];
  so.keep = { score: [...w.score], shots: [...w.shots], on: [...w.onTarget], hs: { ...w.hs } };
  setRestart(w, 'penalty', T, 0, -P.HL + 9);
  w.events = w.events.filter((e) => e.type !== 'restart');
  w.restart.taker = tk;
  if (tk === h) place(tk, 0, -P.HL + 9.8);
  else place(tk, -0.8, -P.HL + 11.8); // il prend son élan
  ev(w, 'restart', {
    rtype: 'penalty',
    team: T,
    human: tk === h,
    tireur: tk,
    so: true,
    dive: !!h && h.team !== T && h.line === 'G',
  });
}

function stepShootout(w, inp, dt) {
  const so = w.so,
    b = w.ball,
    T = so.T,
    h = w.human;
  if (!so.live) {
    so.wait -= dt;
    for (const p of w.players) {
      p.lean *= 1 - Math.min(1, 3 * dt);
      move(p, 0, 0, 3, dt);
    }
    if (w.inGoal) {
      stepBall(b, dt);
      checkBall(w);
    }
    if (so.wait <= 0) {
      if (w.win >= 0) {
        clearPlay(w);
        setMode(w, 'end');
        ev(w, 'fin');
      } else nextKick(w);
    }
    return;
  }
  if (w.mode === 'restart') {
    stepRestart(w, inp, dt);
    return;
  }
  so.t += dt;
  const k = w.keepers[1 - T];
  let res = null;
  if (k.isHuman) {
    controlHuman(w, inp, dt);
    processCmd(w, dt);
  } else aiKeeper(w, k, dt);
  for (const p of w.players) if (p !== k) move(p, 0, 0, 3, dt);
  const vz = b.vz;
  if (!w.owner) {
    stepBall(b, dt);
    checkBall(w);
  }
  if (w.mode === 'goal') res = 'but';
  else if (w.mode === 'restart') res = 'rate';
  else if (w.owner || !w.shotLive) res = 'arret';
  else if (b.vz * vz < 0) res = 'poteau';
  else if (so.t > 2.6) res = 'rate';
  if (!res) return;
  const g = res === 'but';
  so.r[T].push(g);
  w.score = so.keep.score;
  w.shots = so.keep.shots;
  w.onTarget = so.keep.on;
  const sv = w.hs.saves;
  Object.assign(w.hs, so.keep.hs);
  w.hs.saves = sv;
  w.events = w.events.filter((e) => !/^(but|restart|sortie|arret|capte|parade)$/.test(e.type));
  w.restart = null;
  w.shotLive = false;
  if (w.owner) {
    w.owner = null;
  }
  setMode(w, 'play');
  so.live = false;
  so.wait = 1.9;
  const s = so.r.map((r) => r.filter((x) => x).length),
    n = so.r.map((r) => r.length),
    left = [Math.max(0, 5 - n[0]), Math.max(0, 5 - n[1])];
  if (n[0] >= 5 && n[1] >= 5 ? n[0] === n[1] && s[0] !== s[1] : s[0] > s[1] + left[1] || s[1] > s[0] + left[0])
    w.win = s[0] > s[1] ? 0 : 1;
  ev(w, 'tab', { team: T, goal: g, why: res, s, human: g ? w.lastKicker === h : k === h && res === 'arret' });
}

export { startShootout, stepShootout };
