/* Création du match et déroulement d’un pas de temps. */
import { NIVEAUX } from '../reglages/niveaux.js';
import { ATT, FORM, P, clamp, ev, rng, setDir } from './base.js';
import { TW, tactique, vedette } from './equipes.js';
import { _o, predict, stepBall } from './ballon.js';
import { checkBall, checkFouls, clearPlay, kickoff, setMode, stepArret, stepElan } from './arrets.js';
import { BMV, BOTMV, MV, goTo, move, separate, suisBallon } from './deplacement.js';
import { processCmd, startWind, tickWind } from './frappes.js';
import { tickPoke } from './duels.js';
import { anticipateJump, ownership } from './possession.js';
import { acrobatie, stepAcro } from './acrobaties.js';
import { closeControl, dribble } from './conduite.js';
import { controlHuman } from './humain.js';
import { finAppel } from './appel.js';
import { lecture, marquage, planRuns, tiersHomme } from './lecture.js';
import { aiField } from './bots.js';
import { aiKeeper, stepPlonge } from './gardien.js';
import { stepRestart } from './remises.js';
import { startShootout, stepShootout } from './tirs_au_but.js';
import { trainReset } from './entrainement.js';
import { humeurs } from './variete.js';
import { suitAttente } from './service.js';
import { neuve, respire } from './endurance.js';
import { POINTE_MAX, VIF_S, pointeBot, pointeHumain, useAllure } from './allure.js';
import { donneGabarit, neutre } from './gabarit.js';
import { poseSol } from './sol.js';

function mkPlayer(team, slot, w) {
  const f = FORM[slot];
  return {
    team,
    slot,
    post: f[0],
    line: f[1],
    bu: f[2],
    bv: f[3],
    isHuman: false,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    fx: 0,
    fz: ATT[team],
    sprinting: false,
    touchCd: 0,
    kickCd: 0,
    stamina: 1,
    ...neuve(),
    ...neutre(),
    beat: 0,
    burst: 0,
    stag: 0,
    sgx: 0,
    sgz: 0,
    sk: null,
    skT: 0,
    chT: 0,
    chg: 0,
    shield: false,
    seenK: '',
    seenT: -99,
    run: null,
    gg: 0,
    sx: null,
    sz: 0,
    supT: 0,
    phase: 0,
    kickAnim: 0,
    lean: 0,
    saving: false,
    hands: false,
    holdT: 0,
    holdMax: 2,
    thinkT: 0,
    intent: null,
    passScore: 0,
    runT: w.rnd() * 3,
    runDeep: false,
    fedBy: null,
    chestT: 0,
    jumpT: 0,
    down: 0,
    ix: 0,
    iz: 0,
    lk: false,
    still: 0,
    pokeT: 0,
    diveT: 0,
    diveS: 0,
    fallT: 0,
    ctlT: 0,
    yellow: 0,
    offK: -1,
    v0: 7.4,
    commitT: 0,
    recoverT: 0,
    cx: 0,
    cz: 0,
    reactT: 0,
    shotId: -1,
    ddx: 0,
    ddz: 0,
    vmax: pointeBot(w.rnd()),
    vif: VIF_S,
    num: slot + 1,
  };
}

function place(p, x, z) {
  p.x = x;
  p.z = z;
  p.vx = p.vz = 0;
  p.ix = p.iz = 0;
  p.still = 0;
  p.fx = 0;
  p.fz = ATT[p.team];
  p.touchCd = 0;
  p.kickCd = 0;
  p.kickAnim = 0;
  p.lean = 0;
  p.dv = null;
  p.sa = null;
  p.saving = false;
  p.hands = false;
  p.holdT = 0;
  p.commitT = 0;
  p.recoverT = 0;
  p.shotId = -1;
  p.ddx = p.ddz = 0;
  p.sprinting = false;
  p.intent = null;
  p.fedBy = null;
  p.wind = null;
  p.fallT = 0;
  p.pokeT = 0;
  p.diveT = 0;
  p.jumpT = 0;
  p.throwing = false;
  p.run = null;
  p.gg = 0;
  p.sx = null;
  p.beat = p.stag = p.chg = p.skT = 0;
  p.tap = p.tapT = p.ap = p.apT = 0;
  p.choc = null;
  p.sk = null;
  p.shield = false;
  p.acro = null;
}

function create(seed, opts) {
  opts = opts || {};
  const w = {
    t: 0,
    rnd: rng(seed || 1),
    ball: { x: 0, y: P.R, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 },
    players: [],
    teams: [[], []],
    keepers: [],
    owner: null,
    lastKicker: null,
    lastTouchTeam: 0,
    possTeam: 0,
    kickId: 0,
    passTarget: null,
    passFrom: null,
    cmd: null,
    callT: 0,
    callHaut: false,
    appuiT: 0,
    mode: 'restart',
    modeT: 0,
    restart: null,
    inGoal: 0,
    shotLive: false,
    shotTeam: 0,
    shotBy: null,
    shotAssist: null,
    presser: [null, null],
    cover: [null, null],
    chaser: [null, null],
    score: [0, 0],
    clock: 0,
    half: 1,
    halfLen: opts.half || 180,
    poss: [0, 0],
    shots: [0, 0],
    onTarget: [0, 0],
    hs: {
      goals: 0,
      assists: 0,
      shots: 0,
      onTarget: 0,
      passes: 0,
      passOk: 0,
      tackles: 0,
      losses: 0,
      skills: 0,
      beat: 0,
      duels: 0,
      inter: 0,
      aimed: 0,
      hit: 0,
      fouls: 0,
      sprintM: 0,
      distM: 0,
      ballM: 0,
      saves: 0,
      catches: 0,
      dives: 0,
      conceded: 0,
    },
    callKind: 'pass',
    rush: false,
    train: !!opts.train,
    ko: !!opts.ko,
    so: null,
    win: -1,
    trainT: 0,
    dir: -1,
    offside: !!opts.offside,
    meteo: opts.meteo || 'sec', // 'sec', 'mouille' ou 'pluie'
    cards: [0, 0],
    fouls: [0, 0],
    foulT: 0,
    cmdStat: { given: 0, done: 0, lost: 0, cut: 0, wait: 0, waitMax: 0 },
    aimedAt: null,
    events: [],
    ia: opts.ia || [1, 1],
    menace: [null, null],
    duoT: [0, 0],
    lec: {
      c: [
        [0, 0, 0],
        [0, 0, 0],
      ],
      h: { pas: 1, dri: 1, tir: 1 },
    },
    retro: -1,
    pbx: 0,
    pby: 0,
    pbz: 0,
  };
  w.tw = [Object.create(TW), Object.create(TW)];
  w.q = [0, 0];
  if (opts.foe) {
    w.q[1] = clamp((opts.foe.r - 72) / 10, -1.5, 1.5);
  }
  if (opts.nous && opts.nous.r) w.q[0] = clamp((opts.nous.r - 72) / 10, -1.5, 1.5);
  w.sys = ['2-3-2', '2-3-2'];
  w.sty = ['', ''];
  w.elan = [0, 0];
  w.perte = [-9, -9];
  w.mom = [0, 0];
  w.feu = [0, 0];
  w.chaine = [0, 0];
  w.q0 = [...w.q];
  w.ent = opts.ent || {};
  w.errT = [0, 0];
  w.hum = ['pose', 'pose'];
  w.humT = [0, 0];
  w.courtes = [0, 0];
  w.nonVu = null;
  w.appel = null;
  w.attente = 0;
  setDir(w);
  for (let T = 0; T < 2; T++)
    for (let s = 0; s < 8; s++) {
      const p = mkPlayer(T, s, w);
      p.prof = BOTMV[s];
      p.mv = BMV[p.prof];
      if (opts.gab) donneGabarit(p, opts.gab[T][s]);
      w.players.push(p);
      w.teams[T].push(p);
      if (s === 0) w.keepers[T] = p;
    }
  const hs = opts.humanSlot == null ? 7 : opts.humanSlot;
  w.attr = Object.assign(
    { speed: 3, pass: 3, shot: 3, def: 3, stam: 3, drib: 3, ref: 3, dive: 3, hand: 3 },
    opts.attr || {},
  );
  w.human = hs < 0 ? null : w.teams[0][hs];
  if (w.human) {
    w.human.isHuman = true;
    w.human.prof = MV[opts.prof] ? opts.prof : BOTMV[hs];
    w.human.mv = MV[w.human.prof];
    if (opts.gab) donneGabarit(w.human, opts.gab[0][hs]);
    w.human.vmax = pointeHumain(w.attr.speed, w.human.mv.top);
  }
  tactique(w, 0, { sys: (opts.nous || {}).sys || '2-3-2', sty: (opts.nous || {}).sty });
  tactique(w, 1, { sys: (opts.foe || {}).sys || '2-3-2', sty: (opts.foe || {}).sty });
  const lv = opts.level == null ? 1 : opts.level;
  w.lv = lv;
  if (opts.foe && opts.foe.vedette != null) vedette(w, 1, opts.foe.vedette);
  for (const p of w.teams[1]) p.vmax += NIVEAUX.pointe[lv];
  for (const p of w.players) {
    if (!p.isHuman) p.vmax += p.mv.top * 0.7 + 0.4 * w.q[p.team];
    p.vmax = Math.min(p.vmax, POINTE_MAX);
    p.v0 = p.vmax;
  }
  if (w.train) trainReset(w);
  else kickoff(w, 0);
  return w;
}

function roles(w) {
  const b = w.ball;
  predict(b, 0.4, _o);
  const bx = _o.x,
    bz = _o.z;
  for (let T = 0; T < 2; T++) {
    let a = null,
      c = null,
      da = 1e9,
      dc = 1e9;
    for (const p of w.teams[T]) {
      if (p.line === 'G' || p.isHuman || p.recoverT > 0) continue;
      const d = Math.hypot(p.x - bx, p.z - bz) - (p === w.presser[T] ? 2 : 0);
      if (d < da) {
        c = a;
        dc = da;
        a = p;
        da = d;
      } else if (d < dc) {
        c = p;
        dc = d;
      }
    }
    w.presser[T] = a;
    w.chaser[T] = a;
    w.cover[T] = c;
  }
}

/* ---------- Pas de temps ---------- */
function step(w, inp, dt) {
  setDir(w);
  w.t += dt;
  const b = w.ball;
  suisBallon(b);
  poseSol(w.meteo);
  for (const p of w.players)
    p.lk = p !== w.owner && ((p.line === 'G' && !p.cours) || (p.line !== 'G' && !p.isHuman)) && w.mode !== 'goal';
  for (const p of w.players) {
    if (p.touchCd > 0) p.touchCd -= dt;
    if (p.kickCd > 0) p.kickCd -= dt;
    if (p.chestT > 0) p.chestT -= dt;
    if (p.jumpT > 0) p.jumpT -= dt;
    if (p.fallT > 0) p.fallT -= dt;
    if (p.ctlT > 0) p.ctlT -= dt;
    if (p.beat > 0) p.beat -= dt;
    if (p.stag > 0) p.stag -= dt;
    if (p.burst > 0) p.burst -= dt;
    if (p.skT > 0) p.skT -= dt;
    if (p.chT > 0) p.chT -= dt;
    if (p.chg > 0) {
      p.chg -= dt;
      p.x += p.sgx * 1.9 * dt;
      p.z += p.sgz * 1.9 * dt;
    }
    if (p.chA > 0) p.chA -= dt;
    if (p.sk && (p.sk.t -= dt) <= 0) p.sk = null;
    p.shield = false;
    p.tap = clamp((p.tap || 0) + ((p.tapT || 0) > 0 ? 14 : -8) * dt, 0, 1);
    if (p.tapT > 0) p.tapT -= dt;
    p.ap = clamp((p.ap || 0) + ((p.apT || 0) > 0 ? 9 : -5) * dt, 0, 1);
    if (p.apT > 0) p.apT -= dt;
    if (!p.isHuman && w.mode === 'play') {
      p.stamina = Math.max(0.35, p.stamina - ((dt / (2 * w.halfLen)) * 0.85 * p.usure * Math.hypot(p.vx, p.vz)) / 6);
      p.vmax = p.v0 * (0.87 + 0.13 * p.stamina);
    }
    if (p.isHuman) respire(w, p, dt);
    useAllure(p, dt);
    if (p.kickAnim > 0) p.kickAnim = Math.max(0, p.kickAnim - dt * 3.2);
  }
  if (w.callT > 0) {
    w.callT -= dt;
    if (w.callT <= 0) finAppel(w);
  }
  for (const k of w.keepers) if (k.dv) stepPlonge(w, k, dt);
  for (const p of w.players) if (p.acro) stepAcro(w, p, dt);
  w.pbx = b.x;
  w.pby = b.y;
  w.pbz = b.z;
  if (w.mode === 'end') return;
  if (w.so) {
    stepShootout(w, inp, dt);
    return;
  }
  if (w.mode === 'goal' || w.mode === 'half') {
    w.modeT -= dt;
    const cel = w.mode === 'goal',
      sc = cel ? (w.shotBy && w.shotBy.team === w.scoredBy ? w.shotBy : w.teams[w.scoredBy][6]) : null;
    for (const p of w.players) {
      p.commitT = p.recoverT = 0;
      if (p === sc) goTo(p, (p.x < 0 ? -1 : 1) * (P.HW - 2), ATT[p.team] * (P.HL - 6), 5.5, dt, true);
      else if (cel && p.team === w.scoredBy && p.line !== 'G' && w.modeT < 3.2)
        goTo(p, sc.x + (((p.slot * 37) % 5) - 2) * 0.9, sc.z - ATT[p.team] * (1.5 + (p.slot % 3)), 6, dt, true);
      else move(p, 0, 0, 3, dt);
    }
    if (cel) separate(w);
    if (w.mode === 'goal') {
      stepBall(b, dt);
      checkBall(w);
    }
    if (w.modeT <= 0 && w.train) {
      trainReset(w);
      return;
    }
    if (w.modeT <= 0) {
      if (w.mode === 'goal') kickoff(w, 1 - w.scoredBy);
      else {
        w.dir = -w.dir;
        setDir(w);
        kickoff(w, 1);
      }
    }
    return;
  }
  /* le chronomètre attend le joueur humain qui doit remettre le ballon en jeu */
  if (w.train || w.mode !== 'restart' || !w.restart || w.restart.taker !== w.human) w.clock += dt;
  if (w.train) {
    const o = w.owner;
    w.trainT =
      w.mode === 'restart' ||
      (o && o.team === (w.human.line === 'G' ? 0 : 1)) ||
      (!o && Math.hypot(b.vx, b.vz) < 1.5 && w.kickId !== w.trainK)
        ? w.trainT + dt
        : 0;
    w.trainI = o && o.team === 0 && o !== w.human && w.human.line !== 'G' ? (w.trainI || 0) + dt : 0;
    if (w.trainT > 0.9 || w.trainI > 2.2) {
      w.trainI = 0;
      trainReset(w);
      return;
    }
    if (w.mode === 'restart') {
      for (const p of w.players) move(p, 0, 0, 3, dt);
      return;
    }
  } else if (w.clock >= w.halfLen * w.half && w.mode !== 'arret' && (w.mode === 'restart' || !w.shotLive)) {
    if (w.half === 1) {
      w.half = 2;
      clearPlay(w);
      setMode(w, 'half', 3.5);
      ev(w, 'mitemps');
    } else if (w.ko && w.score[0] === w.score[1]) startShootout(w);
    else {
      w.win = w.score[0] > w.score[1] ? 0 : w.score[1] > w.score[0] ? 1 : -1;
      clearPlay(w);
      setMode(w, 'end');
      ev(w, 'fin');
    }
    return;
  }
  if (w.mode === 'restart') {
    stepRestart(w, inp, dt);
    return;
  }
  if (w.mode === 'arret') {
    stepArret(w, dt);
    return;
  }
  w.poss[w.possTeam] += dt;
  stepElan(w, dt);
  if ((w.gT = (w.gT || 0) - dt) <= 0) {
    w.gT = 1;
    const f = clamp((w.clock / (2 * w.halfLen) - 0.62) / 0.3, 0, 1),
      d = w.score[0] - w.score[1];
    w.elan[0] = clamp(-d, -1, 1) * f;
    w.elan[1] = clamp(d, -1, 1) * f;
  }
  humeurs(w);
  suitAttente(w, dt);
  lecture(w, dt);
  roles(w);
  tiersHomme(w);
  if ((w.mkT = (w.mkT || 0) - dt) <= 0) {
    w.mkT = w.tw[1 - w.possTeam].relu;
    for (let T = 0; T < 2; T++) if (w.ia[T] && w.possTeam !== T) marquage(w, T);
  }
  w.planT = (w.planT || 0) - dt;
  if (w.planT <= 0) {
    w.planT = 0.15;
    planRuns(w, w.possTeam);
    for (const p of w.teams[1 - w.possTeam]) {
      p.run = null;
      p.gg = 0;
      p.sx = null;
    }
  }
  controlHuman(w, inp, dt);
  for (const p of w.players) {
    if (p.isHuman) continue;
    if (w.train && w.human.line === 'G') {
      if (p === w.owner) {
        p.x += 0;
        move(p, 0, ATT[1], w.trainWait < 0.5 ? 3 : 0, dt);
        p.ddx = 0;
        p.ddz = ATT[1];
        w.trainWait -= dt;
        if (w.trainWait <= 0 && !p.wind) startWind(w, p, 'shot', 0, ATT[1], { t: 'shoot' });
      }
      continue;
    }
    if (w.train && p.team === 1 && p.line !== 'G') continue;
    if (p.line === 'G') aiKeeper(w, p, dt);
    else aiField(w, p, dt);
  }
  separate(w);
  acrobatie(w);
  anticipateJump(w);
  ownership(w);
  if (w.mode === 'play') tickPoke(w, dt);
  if (w.mode === 'play' && !w.train) checkFouls(w, dt);
  if (w.mode !== 'play') return;
  processCmd(w, dt);
  tickWind(w, dt);
  const o = w.owner;
  if (o && o.isHuman) o.holdT += dt;
  if (o && !o.hands && !o.wind && !closeControl(w, o, o.ddx, o.ddz, dt)) dribble(w, o, o.ddx, o.ddz);
  if (!(o && o.hands)) {
    stepBall(b, dt);
    checkBall(w);
  }
}

function rating(w) {
  const s = w.hs;
  return clamp(
    6 +
      1.2 * s.goals +
      0.7 * s.assists +
      0.04 * s.passOk -
      0.06 * (s.passes - s.passOk) +
      0.15 * (s.tackles + s.duels) +
      0.08 * s.beat +
      0.1 * s.inter -
      0.1 * s.losses +
      0.1 * s.onTarget -
      0.25 * (s.fouls || 0) +
      (w.human && w.human.line === 'G' ? 0.55 * s.saves - 0.45 * s.conceded + 0.4 : 0),
    3,
    10,
  );
}

export { create, place, rating, step };
