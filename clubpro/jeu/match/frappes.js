/* Ordres du joueur, élan du geste et tirs. */
import { ATT, D2R, P, clamp, ev, gauss, rot, vOf } from './base.js';
import { ballonPour } from './possession.js';
import { nearestOppDist } from './deplacement.js';
import { crossBall, doKick, elevFor, flyTo, lobMate, lobTo, passTo, pickMate, shotAt, speedFor } from './passes.js';
import { lunge, tryCharge } from './duels.js';
import { isOffside } from './arrets.js';
import { skill } from './dribbles.js';
import { botKick } from './bots.js';
import { startDive } from './gardien.js';
import { DUREE, detourneAppel, entendAppel } from './appel.js';
import { fatigueDe } from './endurance.js';

/* ---------- Trajectoires calculées ---------- */
let _tp = 0;

/* Élan : le geste part tout de suite, le ballon quitte le pied à l'instant du contact. */
const WIND = { pass: 0.075, through: 0.08, cross: 0.12, shot: 0.16, clear: 0.1 };

const KICK = { pass: 1, through: 1, cross: 1, shoot: 1 };

function startWind(w, p, kind, ax, az, data) {
  const b = w.ball,
    d = Math.hypot(b.x - p.x, b.z - p.z),
    T = WIND[kind] + Math.max(0, d - 0.6) * 0.1 + (data && data.court > 0 ? (data.court < 1 ? data.court : 0.09) : 0);
  const lat = (b.x - p.x) * p.fz - (b.z - p.z) * p.fx;
  p.wind = { t: T, T, kind, ax, az, side: lat > 0 ? 1 : -1, data };
  ev(w, 'windup', { p, kind, T, mirror: lat > 0 });
}

function tickWind(w, dt) {
  const b = w.ball;
  for (const p of w.players) {
    const k = p.wind;
    if (!k) continue;
    const taking = w.restart && w.restart.taker === p;
    if (!taking && w.owner !== p) {
      p.wind = null;
      if (p.isHuman) {
        w.cmdStat.done--;
        w.cmdStat.cut++;
      }
      continue;
    } // ballon perdu pendant l'élan
    k.t -= dt;
    const f = 1 - Math.exp(-16 * dt);
    let fx = p.fx + (k.ax - p.fx) * f,
      fz = p.fz + (k.az - p.fz) * f;
    const l = Math.hypot(fx, fz);
    if (l > 1e-3) {
      p.fx = fx / l;
      p.fz = fz / l;
    }
    if (!taking) {
      // le ballon reste devant le pied d'appel
      const tx = p.x + p.fx * 0.42 + p.fz * 0.3 * k.side,
        tz = p.z + p.fz * 0.42 - p.fx * 0.3 * k.side,
        g = 12;
      b.vx = p.vx + (tx - b.x) * g;
      b.vz = p.vz + (tz - b.z) * g;
      b.spin = 0;
    }
    if (k.t <= 0) {
      if (p.isHuman) humanKick(w, p, k.data);
      else botKick(w, p, k.data);
      p.wind = null;
    }
  }
}

/* Un ordre donné trop tôt est gardé : tant qu'on a le ballon ou qu'il arrive sur nous, il attend le bon appui. */
/* Ordre donné juste avant que le partenaire lâche le ballon vers nous : il est gardé pour la réception. */
const AVANCE = 0.35; // secondes
/* Un ordre de frappe attend-il l'arrivée du ballon ? */
const ATTENTE_REMISE = 14; // secondes : durée maximale d'une remise en jeu laissée au joueur
const enAttente = (w) => {
  const c = w.cmd;
  if (!c || !KICK[c.type] || w.owner === w.human) return '';
  return !w.restart || w.restart.taker === w.human ? c.type : '';
};

function processCmd(w, dt) {
  if (w.prevu) {
    if (w.cmd || w.t - w.prevu.t > AVANCE) w.prevu = null;
    else if (!w.owner && w.passTarget === w.human) {
      w.cmd = w.prevu.c;
      w.prevu = null;
      w.callT = 0;
    }
  }
  const c = w.cmd;
  if (!c || !w.human) {
    w.cmd = null;
    return;
  }
  const h = w.human,
    b = w.ball,
    o = w.owner,
    r = w.restart,
    S = w.cmdStat;
  if (!c.seen) {
    c.seen = 1;
    c.age = 0;
    S.given++;
  }
  c.age += dt;
  const mine = o === h || (!o && (w.passTarget === h || Math.hypot(b.x - h.x, b.z - h.z) < 4));
  const placement = !!r && r.taker === h; // il marche encore vers le ballon : l'ordre attend qu'il y soit
  const attente = placement ? ATTENTE_REMISE : w.passTarget === h ? 6 : mine ? 3 : Math.max(0.6, c.ttl);
  if (c.age > attente) {
    w.cmd = null;
    if (mine) S.lost++;
    else S.cut++;
    return;
  }
  if (r && r.taker !== h) {
    w.cmd = null;
    S.given--;
    return;
  }
  if (KICK[c.type] && !r && !w.so && !w.train && h.line !== 'G' && !ballonPour(w, h.team)) {
    // ballon à l'adversaire, même libre : on défend, aucune frappe ne reste en attente
    w.cmd = null;
    S.cut++;
    return;
  }
  if (c.type === 'skill' && c.coupe) {
    // feinte : la frappe déjà armée est retenue tant que le ballon n'est pas parti
    if (h.wind && h.wind.kind === 'shot') h.wind = null;
    h.skT = 0;
  }
  if (h.wind || h.commitT > 0 || h.recoverT > 0 || h.acro) return;
  if (c.type === 'dive') {
    w.cmd = null;
    S.done++;
    startDive(w, h, c);
    return;
  }
  if (c.type === 'skill') {
    w.cmd = null;
    if (o === h && !r && skill(w, h, c.power ? c.ax : 0, c.power ? c.az : 0, c.kind)) S.done++;
    else S.cut++;
    return;
  }
  if (c.type === 'charge') {
    w.cmd = null;
    S.done++;
    if (o !== h) tryCharge(w, h);
    return;
  }
  if (c.type === 'slide' || c.type === 'poke') {
    // défense ; ballon libre en l'air : on attend qu'il arrive pour le dégager de la tête
    if (c.type === 'poke' && !o && b.y > 1.2 && c.age < 0.7 && Math.hypot(b.x - h.x, b.z - h.z) < 4) return;
    w.cmd = null;
    S.done++;
    if (o === h || h.diveT > 0 || (o && (o.hands || o.team === h.team))) return;
    const dx = b.x + b.vx * 0.12 - h.x,
      dz = b.z + b.vz * 0.12 - h.z,
      d = Math.hypot(dx, dz) || 1;
    if (c.type === 'slide') {
      if (d < 5) lunge(h, b.x + b.vx * 0.2, b.z + b.vz * 0.2, 6.8, 0.5);
      else lunge(h, h.x + c.ax, h.z + c.az, 6.8, 0.5);
      h.slid = 1;
    } else {
      h.pokeT = 0.13;
      const k = d < 2.4 ? 1 : 0;
      const ux = k ? dx / d : c.ax,
        uz = k ? dz / d : c.az;
      h.vx += ux * 1.6;
      h.vz += uz * 1.6;
      h.fx = ux;
      h.fz = uz;
      ev(w, 'windup', { p: h, kind: 'pass', T: 0.11, mirror: false });
    }
    ev(w, 'lunge');
    return;
  }
  if (o && o.team !== h.team) {
    w.cmd = null;
    S.cut++;
    return;
  }
  if (o && o !== h && o.team === h.team) {
    w.callT = DUREE;
    w.callKind = c.type;
    w.callHaut = !!c.lob;
    if (c.type === 'pass' || c.type === 'through') detourneAppel(w, o);
    entendAppel(w, o);
    w.prevu = { c: { ...c, age: 0 }, t: w.t };
    w.cmd = null;
    S.done++;
    ev(w, 'call', { kind: c.type });
    return;
  }
  if (o && o !== h) {
    return;
  }
  if (h.kickCd > 0 || Math.hypot(b.x - h.x, b.z - h.z) > 1.35 || (b.y > 1.3 && !h.throwing)) return;
  if (!o && !r && isOffside(w, h)) return;
  w.cmd = null;
  S.done++;
  S.wait += c.age;
  S.waitMax = Math.max(S.waitMax, c.age);
  if (h.hands) {
    b.y = c.type === 'pass' ? 0.6 : 0.9;
    h.fx = c.ax;
    h.fz = c.az;
  }
  if (h.throwing || h.hands || (!o && !r))
    humanKick(w, h, c); // touche, ou reprise en une touche
  else startWind(w, h, c.type === 'shoot' ? 'shot' : c.type, c.ax, c.az, c);
}

/* Double appui : PASSE part légèrement levée au-dessus d'une jambe, PROF. part lobée par-dessus la défense. */
function leve(w, h, m, prof, pw, sig, ax, az) {
  const b = w.ball,
    att = ATT[h.team],
    el = prof ? 33 : 25;
  let tx,
    tz,
    D = 0;
  if (m) {
    tx = m.x;
    tz = m.z;
    for (let i = 0; i < 3; i++) {
      D = Math.hypot(tx - b.x, tz - b.z);
      const t = prof ? 0.35 + D / 15 : D / 13;
      tx = clamp(m.x + m.vx * t * 0.85, -P.HW + 1.2, P.HW - 1.2);
      tz = clamp(m.z + m.vz * t * 0.85 + (prof ? att * (3.5 + 8 * pw) : 0), -P.HL + 3.5, P.HL - 3.5);
    }
  } else {
    const d = prof ? 14 + 22 * pw : 7 + 12 * pw;
    tx = b.x + ax * d;
    tz = b.z + az * d;
  }
  D = Math.max(4, Math.hypot(tx - b.x, tz - b.z));
  const l = Math.hypot(tx - b.x, tz - b.z) || 1,
    r = rot((tx - b.x) / l, (tz - b.z) / l, gauss(w) * sig * 0.85 * D2R),
    land = Math.max(3.5, D * (prof ? 0.96 : 0.84));
  doKick(
    w,
    h,
    r[0],
    r[1],
    speedFor(b.y, el * D2R, land, 0.25) * (1 + gauss(w) * 0.01 * sig),
    el * D2R,
    prof ? 0 : 0,
    'pass',
  );
  w.passTarget = m || null;
  w.passFrom = h;
  w.leve = true;
}

function humanKick(w, h, c) {
  const b = w.ball;
  let ax = c.ax,
    az = c.az;
  const ps = Math.hypot(h.vx, h.vz),
    fp = Math.acos(clamp(ax * h.fx + az * h.fz, -1, 1)),
    A = w.attr;
  const thr = h.throwing,
    first = !w.owner && !w.restart;
  if (c.type !== 'shoot' || thr) {
    w.hs.passes++;
    const pw = clamp(c.power, 0, 1),
      sig = (0.8 + 0.3 * ps + fp * 2) * (1.15 - 0.05 * A.pass) + (first ? 1 : 0),
      m = pickMate(w, ax, az, pw),
      T = h.team;
    if (c.type === 'cross' && !thr) {
      if ((w.restart && w.restart.type === 'corner') || (vOf(T, b.z) > 46 && Math.abs(b.x) > 7)) {
        crossBall(w, h, pw, sig * 0.8);
        w.aimedAt = null;
      } else if (m) {
        lobMate(w, h, m, sig * 0.8, pw * 4);
        w.hs.aimed++;
        w.aimedAt = m;
      } else {
        const d = 12 + 26 * pw;
        lobTo(w, h, b.x + ax * d, b.z + az * d, sig);
        w.passTarget = null;
        w.passFrom = h;
        w.aimedAt = null;
      }
    } else if (c.lob && !thr) {
      leve(w, h, m, c.type === 'through', pw, sig, ax, az);
      if (m) w.hs.aimed++;
      w.aimedAt = m;
    } else if (m) {
      passTo(w, h, m, c.type === 'through' && !thr ? 4 + 7 * pw : 0, sig);
      w.hs.aimed++;
      w.aimedAt = m;
    } else {
      const rr = rot(ax, az, gauss(w) * sig * D2R);
      doKick(w, h, rr[0], rr[1], 9 + 16 * pw, 1.5 * D2R, 0, 'pass');
      w.passTarget = null;
      w.passFrom = h;
      w.aimedAt = null;
    }
  } else humanShot(w, h, c);
}

/* Tir : la jauge règle vitesse ET hauteur à l'arrivée. Autour de la moitié, le ballon est cadré ; dans le rouge, il passe au-dessus. */
const HT = [
  [0, 0.12],
  [0.2, 0.2],
  [0.45, 1.0],
  [0.62, 1.55],
  [0.76, 2.0],
  [1, 4.6],
];

function heightFor(p) {
  for (let i = 1; i < HT.length; i++)
    if (p <= HT[i][0]) {
      const a = HT[i - 1],
        c = HT[i];
      return a[1] + ((c[1] - a[1]) * (p - a[0])) / (c[0] - a[0]);
    }
  return 4.6;
}

/* Coup franc direct : vitesse la plus forte qui passe le mur (2,05 m à 6,4 m) et retombe à la hauteur demandée. */
function wallPower(w, h, tx, p, far, th) {
  const b = w.ball,
    D = Math.hypot(tx - b.x, ATT[h.team] * P.HL - b.z),
    ty = th !== undefined ? Math.max(0.3, th) : Math.max(0.3, heightFor(p) * far);
  let v = 27;
  if (p < 0.8)
    for (; v > 14; v -= 0.75) {
      const el = elevFor(b.y, v, D, ty);
      if (flyTo(b.y, v, el, 6.4) > 2.05) break;
    }
  return { v: v + p, ty, spin: 0 };
}

/* Plan de tir : même calcul pour l'aperçu à l'écran et pour la frappe, donc le cercle affiché dit la vérité.
 c.u, c.h : point visé au doigt (-1 à 1 d'un poteau à l'autre vu du tireur, hauteur en m) ; sans eux, visée classique au joystick. */
/* Angle qui restera à la frappe : le corps se tourne pendant l'élan (même calcul que tickWind). */
function turnLeft(a) {
  let x = Math.cos(a),
    y = Math.sin(a);
  const f = 1 - Math.exp(-16 / 120);
  for (let i = 0; i < 19; i++) {
    x += (1 - x) * f;
    y -= y * f;
    const l = Math.hypot(x, y) || 1;
    x /= l;
    y /= l;
  }
  return Math.abs(Math.atan2(y, x));
}

const HDX = 1.5; // le cercle couvre 1,5 écart-type : environ deux tirs sur trois

function shotPlan(w, h, c) {
  const b = w.ball,
    A = w.attr,
    ras = c.style === 'ras',
    p = clamp(c.power, 0.03, 1),
    ax = c.ax,
    az = c.az,
    gz = ATT[h.team] * P.HL,
    gx = -b.x,
    gd = gz - b.z,
    D = Math.hypot(gx, gd) || 1,
    near = nearestOppDist(w, h),
    sd = gd < 0 ? 1 : -1;
  const ps = Math.hypot(h.vx, h.vz),
    set = !!w.restart,
    las = fatigueDe(h),
    first = !w.owner && !set,
    aimed = c.u !== undefined;
  let fp = Math.acos(clamp(ax * h.fx + az * h.fz, -1, 1));
  if (c.pre && w.owner === h) fp = turnLeft(fp);
  const off = Math.atan2(ax * gd - az * gx, ax * gx + az * gd) * (gd < 0 ? -1 : 1);
  if (D > 45 || (!aimed && Math.abs(off) > 60 * D2R)) return { out: true, p, D };
  const over = clamp((p - 0.74) / 0.26, 0, 1); // zone rouge de la jauge
  const E = [
    ['En pleine course', set ? 0 : 0.15 * ps],
    ['Corps mal orienté', set ? 0 : fp * 1.6],
    ['Sous pression', !set && near < 1.6 ? 0.9 : 0],
    ['Trop fort', 0.7 * p + over * 2.4],
    ['Reprise directe', first ? 1.3 : 0],
    ['À bout de souffle', set ? 0 : 1.7 * las],
  ];
  let err = 0.75;
  for (const e of E) err += e[1];
  err *= 1.2 - 0.06 * A.shot;
  let style = c.style || (aimed && p < 0.45 && D > 9 ? 'fin' : null);
  if (style === 'fin') err *= 0.8;
  if (aimed) err *= c.man ? 0.95 : 1.15;
  err *= clamp(0.55 + D / 22, 0.7, 1); // de près, le geste est plus sûr
  let u, ty;
  const far = 0.6 + 0.4 * Math.min(D / 16, 1.7);
  if (aimed) {
    const m = c.man ? 1.35 : 1 - 0.4 / (P.GW / 2);
    u = clamp(c.u, -m, m);
    ty = clamp(c.h, 0.12, c.man ? P.GH + 0.9 : P.GH - 0.28) + over * 0.5;
  } else {
    u = clamp(off / (22 * D2R), -1, 1) * (1 - 0.4 / (P.GW / 2));
    ty = Math.max(0.12, heightFor(p) * far);
  }
  const tx = (aimed ? sd * u : (gd < 0 ? -1 : 1) * -u) * (P.GW / 2);
  let v = (10.5 + 21 * Math.pow(p, 0.8) + 0.25 * A.shot + h.tirPlus) * (set ? 1 : 1 - 0.14 * las);
  if (style === 'fin') v *= 0.86;
  if (ras) {
    ty = 0.13;
    v = v * 1.02 + 0.4;
    err *= 1.45;
  }
  if (c.eff) {
    v *= 0.95 - 0.03 * Math.abs(c.eff);
    err *= 1.12 + 0.14 * Math.abs(c.eff);
  }
  if (style === 'chip') ty = aimed ? Math.max(0.8, ty) : 0.6 + 2.2 * p;
  /* risque de dévisser : appui trop long surtout, aggravé par la course, la pression, un corps mal placé, une reprise */
  if (w.feu && w.feu[h.team] > 0) err *= 0.78;
  const dev =
    clamp(
      (over * over * 0.34 + over * 0.12) * (1 + (set ? 0 : 0.05 * ps) + (near < 1.6 && !set ? 0.35 : 0)) +
        (set ? 0 : Math.max(0, fp - 0.9) * 0.07) +
        (first ? 0.05 : 0),
      0,
      0.7,
    ) *
    (1.25 - 0.07 * A.shot);
  const why = E.filter((e) => e[1] > 0.55).sort((a, b) => b[1] - a[1])[0];
  return {
    p,
    D,
    tx,
    ty,
    over,
    dev,
    eff: c.eff || 0,
    u: (tx * sd) / (P.GW / 2),
    err,
    v,
    style,
    rx: HDX * D * err * D2R,
    ry: HDX * 0.6 * D * err * D2R,
    why: why ? why[0] : '',
  };
}

function humanShot(w, h, c) {
  const b = w.ball,
    s = shotPlan(w, h, c),
    p = s.p;
  w.aimedAt = null;
  if (s.out) {
    const r = rot(c.ax, c.az, gauss(w) * 2 * D2R);
    doKick(w, h, r[0], r[1], 16 + 15.5 * p + 0.25 * w.attr.shot, (2 + 22 * p * p) * D2R, 0, 'shot');
    return;
  } // frappe hors du but
  if (s.dev > 0 && w.rnd() < s.dev) {
    // dévissé : le ballon part de travers, mou, avec un effet parasite
    const sg = w.rnd() < 0.5 ? -1 : 1,
      l = Math.hypot(s.tx - b.x, ATT[h.team] * P.HL - b.z) || 1,
      r = rot((s.tx - b.x) / l, (ATT[h.team] * P.HL - b.z) / l, sg * (8 + w.rnd() * 13) * D2R);
    doKick(
      w,
      h,
      r[0],
      r[1],
      s.v * (0.55 + w.rnd() * 0.25),
      (s.style === 'ras' ? 1 + w.rnd() * 5 : 4 + w.rnd() * 22) * D2R,
      sg * (40 + w.rnd() * 60),
      'shot',
    );
    ev(w, 'devisse', { p: h, human: true, fort: s.over > 0.15 });
    return;
  }
  if (s.style === 'chip') {
    shotAt(w, h, s.tx, s.ty, 14, s.err, 0, true);
    return;
  }
  if (w.restart && w.restart.type === 'cf' && w.restart.wall) {
    const g = wallPower(w, h, s.tx, p, 1, s.ty);
    shotAt(w, h, s.tx, g.ty, g.v, s.err * 0.75, s.eff * 70 * ATT[h.team], false);
    return;
  }
  if (c.plonge && s.style !== 'ras') {
    _tp = 95 * c.plonge;
    shotAt(w, h, s.tx, Math.max(0.7, s.ty), s.v, s.err * 1.15, 0, false);
    _tp = 0;
    return;
  } // plongeante : elle monte, puis tombe
  shotAt(
    w,
    h,
    s.tx,
    s.ty,
    s.v,
    s.err,
    s.eff ? s.eff * 165 * ATT[h.team] : s.style === 'fin' ? (s.tx > b.x ? 1 : -1) * (ATT[h.team] < 0 ? 1 : -1) * 55 : 0,
    false,
  );
}

export { KICK, enAttente, _tp, processCmd, shotPlan, startWind, tickWind, wallPower };
