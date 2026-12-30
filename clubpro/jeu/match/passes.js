/* Coups de pied, passes, centres et lobs. */
import { ATT, D2R, P, clamp, ev, gauss, rot, segDist2, vOf } from './base.js';
import { stepBall } from './ballon.js';
import { offsideLine } from './arrets.js';
import { nearestOppDist } from './deplacement.js';
import { _tp } from './frappes.js';
import { TW } from './equipes.js';

/* ---------- Frappes ---------- */
function doKick(w, p, dx, dz, speed, elev, spin, kind) {
  const b = w.ball,
    thr = w.restart && w.restart.type === 'touche';
  if (thr) {
    speed = clamp(speed * 0.68, 6.5, 10.5);
    elev = 12 * D2R;
    kind = 'throw';
    b.y = 2;
    b.x = w.restart.x * 0.985;
    b.z = w.restart.z;
    w.pbx = b.x;
    w.pbz = b.z;
  }
  const c = Math.cos(elev),
    s = Math.sin(elev);
  b.vx = dx * speed * c;
  b.vz = dz * speed * c;
  b.vy = speed * s;
  b.spin = spin || 0;
  b.top = _tp;
  if (b.y < P.R) b.y = P.R;
  p.throwing = false;
  w.owner = null;
  w.lastKicker = p;
  w.lastTouchTeam = p.team;
  w.possTeam = p.team;
  w.kickId++;
  w.leve = false;
  p.kickCd = 0.45;
  p.kickAnim = 1;
  p.touchCd = 0.3;
  p.hands = false;
  w.wallK = w.restart && w.restart.wall && kind === 'shot' ? w.kickId : -1;
  w.penK = w.restart && w.restart.type === 'penalty' ? w.kickId : -1;
  if (w.penK > 0) w.keepers[1 - p.team].pen = w.rnd() < 0.1 ? 0 : w.rnd() < 0.56 ? 1 : -1; // 1 : bon côté
  if (kind === 'shot') {
    w.shots[p.team]++;
    w.shotLive = true;
    w.shotTeam = p.team;
    w.shotBy = p;
    w.shotAssist = p.fedBy;
    w.passTarget = null;
    w.passFrom = null;
    if (p === w.human) w.hs.shots++;
  } else w.shotLive = false;
  if (w.offside && kind !== 'shot') {
    const L = offsideLine(w, p.team),
      free = w.restart && (w.restart.type === 'touche' || w.restart.type === '6m' || w.restart.type === 'corner');
    for (const m of w.teams[p.team]) m.offK = !free && m !== p && vOf(p.team, m.z) > L + 0.25 ? w.kickId : -1;
  }
  w.retro = kind === 'shot' || kind === 'clear' ? -1 : p.team;
  if (p === w.human && !w.restart && kind !== 'throw') {
    const h = w.lec.h;
    for (const q in h) h[q] = 0.3 + (h[q] - 0.3) * 0.93;
    h[kind === 'shot' ? 'tir' : 'pas'] += kind === 'shot' ? 1.6 : 0.8;
  }
  const wound = !!p.wind;
  p.wind = null;
  ev(w, 'kick', { kind, speed, p, wound });
}

function passSpeed(d) {
  return clamp(Math.sqrt(90 + 5.6 * d), 9, 26);
}

function passTo(w, p, m, through, sigmaDeg) {
  const b = w.ball,
    att = ATT[p.team],
    lead = through === true ? 6 : +through || 0;
  through = lead > 0;
  let tx = m.x,
    tz = m.z,
    d = Math.hypot(tx - b.x, tz - b.z);
  for (let i = 0; i < 2; i++) {
    const tt = d / (passSpeed(d) * 0.8);
    tx = m.x + m.vx * tt * (through ? 1.1 : 0.9);
    tz = m.z + m.vz * tt * (through ? 1.1 : 0.9);
    if (through) tz += att * lead;
    tx = clamp(tx, -P.HW + 1.5, P.HW - 1.5);
    tz = clamp(tz, -P.HL + 3, P.HL - 3);
    d = Math.hypot(tx - b.x, tz - b.z);
  }
  if (d < 0.5) d = 0.5;
  const r = rot((tx - b.x) / d, (tz - b.z) / d, gauss(w) * sigmaDeg * D2R);
  if (d > 24) {
    const th = 24 * D2R,
      v = Math.min(27, Math.sqrt((d * P.G) / Math.sin(2 * th)) * 1.13);
    doKick(w, p, r[0], r[1], v, th, 0, 'pass');
  } // passe longue lobée
  else doKick(w, p, r[0], r[1], passSpeed(d) * (through ? TW.thr : 1), 1.5 * D2R, 0, 'pass');
  w.passTarget = m;
  w.passFrom = p;
}

function bestPass(w, p, restart) {
  let best = null,
    bs = -1e9;
  const T = p.team,
    att = ATT[T],
    press = nearestOppDist(w, p),
    OL = w.offside && !(w.restart && w.restart.type !== 'cf' && w.restart.type !== 'kickoff') ? offsideLine(w, T) : 0;
  for (const m of w.teams[T]) {
    if (m === p) continue;
    const dx = m.x - p.x,
      dz = m.z - p.z,
      d = Math.hypot(dx, dz);
    if (d < 5 || d > 38) continue;
    if (OL && vOf(T, m.z) > OL - 0.1) continue;
    if (m.line === 'G' && (restart || press > 3.5 || p.line !== 'D')) continue;
    const lane = segDist2(w, T, p.x, p.z, m.x, m.z);
    const thrw = w.restart && w.restart.type === 'touche';
    if (lane < (thrw ? 0.8 : 1.3 + d * 0.07) && d <= 24) continue;
    if (thrw && d > 14) continue;
    const open = Math.min(nearestOppDist(w, m), 7);
    if (restart && open < 2.5) continue;
    let s = clamp((dz * att) / 14, -1, 1.2) * 0.9 + open * 0.13 + Math.min(lane, 5) * 0.16 - Math.abs(d - 12) * 0.03;
    if (d > 24) s -= 1.6;
    if (Math.abs(m.x) > 17 && d > 14) s -= 0.3;
    if (Math.hypot(m.x, m.z - att * P.HL) < 18) s += 0.3;
    if (m.isHuman) {
      s += 0.15;
      if (w.callT > 0) s += 1.6;
    }
    s += (w.rnd() - 0.5) * 0.2;
    if (s > bs) {
      bs = s;
      best = m;
    }
  }
  p.passScore = bs;
  return best;
}

const _b = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 };

function flyTo(y0, v, el, D) {
  // hauteur du ballon à la distance D (gravité + traînée)
  _b.x = 0;
  _b.z = 0;
  _b.y = Math.max(P.R + 0.021, y0);
  _b.vx = v * Math.cos(el);
  _b.vy = v * Math.sin(el);
  _b.vz = 0;
  _b.spin = 0;
  _b.top = _tp;
  for (let i = 0; i < 300 && _b.x < D; i++) {
    const vy = _b.vy;
    stepBall(_b, 1 / 90);
    if (vy < 0 && _b.vy >= 0 && _b.x < D) return -1;
  }
  return _b.x < D ? -1 : _b.y;
}

function endAt(y0, v, el, a, D, spin) {
  // point d'arrivée à la distance D : écart latéral et hauteur
  const r = rot(1, 0, a);
  _b.x = 0;
  _b.z = 0;
  _b.y = Math.max(P.R + 0.001, y0);
  _b.vx = r[0] * v * Math.cos(el);
  _b.vz = r[1] * v * Math.cos(el);
  _b.vy = v * Math.sin(el);
  _b.spin = spin || 0;
  _b.top = _tp;
  for (let i = 0; i < 360 && _b.x < D; i++) stepBall(_b, 1 / 120);
  return _b.x < D ? null : { lat: _b.z, y: _b.y };
}

function elevFor(y0, v, D, ty) {
  let a = 0.2 * D2R,
    c = 40 * D2R;
  for (let i = 0; i < 9; i++) {
    const m = (a + c) / 2;
    if (flyTo(y0, v, m, D) < ty) a = m;
    else c = m;
  }
  return (a + c) / 2;
}

function speedFor(y0, el, D, ty) {
  let a = 6,
    c = 36;
  for (let i = 0; i < 9; i++) {
    const m = (a + c) / 2;
    if (flyTo(y0, m, el, D) < ty) a = m;
    else c = m;
  }
  return (a + c) / 2;
}

/* Tir vers un point du but (tx,ty). err : écart-type angulaire en degrés. */
function shotAt(w, p, tx, ty, speed, err, spin, chip) {
  const b = w.ball,
    gz = ATT[p.team] * P.HL;
  if (!p.isHuman) speed += p.tirPlus; // le plan de tir du joueur humain l'a déjà compté
  let dx = tx - b.x,
    dz = gz - b.z;
  const D = Math.hypot(dx, dz) || 1;
  dx /= D;
  dz /= D;
  let el;
  if (chip) {
    el = 36 * D2R;
    speed = speedFor(b.y, el, D, ty);
  } else el = ty < 0.3 ? 0.8 * D2R : elevFor(b.y, speed, D, ty);
  /* correction par simulation : l'effet et la traînée sont ceux du vrai ballon, le tir sans erreur arrive sur le point visé */
  if (ty >= 0.3 || spin) {
    let a = 0;
    for (let k = 0; k < 4; k++) {
      const e = endAt(b.y, speed, el, a, D, spin);
      if (!e) break;
      a -= e.lat / D;
      if (!chip) el = Math.max(0.2 * D2R, el - (e.y - ty) / D);
      else speed -= (e.y - ty) * 0.45;
    }
    const r0 = rot(dx, dz, a);
    dx = r0[0];
    dz = r0[1];
  }
  const r = rot(dx, dz, gauss(w) * err * D2R);
  doKick(w, p, r[0], r[1], speed, Math.max(0.2 * D2R, el + gauss(w) * err * 0.6 * D2R), spin || 0, 'shot');
}

/* Ballon levé qui redescend à hauteur de tête sur (tx,tz). */
function lobTo(w, p, tx, tz, sigma, el) {
  const b = w.ball;
  let dx = tx - b.x,
    dz = tz - b.z;
  const D = Math.max(5, Math.hypot(dx, dz));
  const l = Math.hypot(dx, dz) || 1;
  el = (el || (D > 16 ? 31 : 38)) * D2R;
  const v = speedFor(b.y, el, D, 1.5),
    r = rot(dx / l, dz / l, gauss(w) * sigma * D2R);
  doKick(w, p, r[0], r[1], v * (1 + gauss(w) * 0.012 * sigma), el, 0, 'pass');
}

function lobMate(w, p, m, sigma, lead, box) {
  const b = w.ball,
    att = ATT[p.team];
  let tx = m.x,
    tz = m.z;
  for (let i = 0; i < 2; i++) {
    const t = Math.hypot(tx - b.x, tz - b.z) / 14 + 0.25;
    tx = clamp(m.x + m.vx * t * 0.8, -P.HW + 1, P.HW - 1);
    tz = clamp(m.z + m.vz * t * 0.8 + att * (lead || 0), -P.HL + 4, P.HL - 4);
  }
  if (box) tz = att * (P.HL - clamp(P.HL - tz * att, 6.5, 11));
  lobTo(w, p, tx, tz, sigma);
  w.passTarget = m;
  w.passFrom = p;
}

/* Centre : choix du receveur dans la surface selon la puissance (premier poteau -> second poteau). */
function crossBall(w, p, pow, sigma) {
  const T = p.team,
    g = ATT[T] * P.HL,
    b = w.ball,
    side = b.x >= 0 ? 1 : -1,
    want = side * (3 - 7 * clamp(pow, 0, 1));
  let m = null,
    bs = 7;
  for (const q of w.teams[T]) {
    if (q === p || q.line === 'G' || Math.hypot(q.x, q.z - g) > 17) continue;
    const s = Math.abs(q.x - want);
    if (s < bs) {
      bs = s;
      m = q;
    }
  }
  if (m) lobMate(w, p, m, sigma, 0, true);
  else {
    lobTo(w, p, want, g - ATT[T] * 7.5, sigma);
    w.passTarget = null;
    w.passFrom = p;
  }
}

function pickMate(w, ax, az, pow) {
  const h = w.human;
  let best = null,
    bs = 9;
  for (const m of w.teams[h.team]) {
    if (m === h) continue;
    const dx = m.x - h.x,
      dz = m.z - h.z,
      d = Math.hypot(dx, dz);
    if (d < 2.5 || d > 45) continue;
    const an = Math.acos(clamp((dx * ax + dz * az) / d, -1, 1));
    if (an > 38 * D2R) continue;
    const a = an + (pow > 0.2 ? Math.abs(d - (5 + 30 * pow)) * 0.012 : d * 0.004);
    if (a < bs) {
      bs = a;
      best = m;
    }
  }
  return best;
}

export {
  _b,
  bestPass,
  crossBall,
  doKick,
  elevFor,
  flyTo,
  lobMate,
  lobTo,
  passSpeed,
  passTo,
  pickMate,
  shotAt,
  speedFor,
};
