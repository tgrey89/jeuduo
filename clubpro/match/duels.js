/* Contacts, épaule, protection et tacle debout. */
import { clamp, ev } from './base.js';
import { foul } from './arrets.js';
import { face, move, nearestOpp } from './deplacement.js';
import { setOwner } from './possession.js';
import { strength } from './dribbles.js';

function lunge(p, tx, tz, sp, T) {
  const lx = tx - p.x,
    lz = tz - p.z,
    ll = Math.hypot(lx, lz) || 1;
  p.ix = (lx / ll) * sp;
  p.iz = (lz / ll) * sp;
  p.commitT = T;
  p.cx = p.x + (lx / ll) * 4;
  p.cz = p.z + (lz / ll) * 4;
  p.vx = (lx / ll) * sp;
  p.vz = (lz / ll) * sp;
}

/* Tacle debout du joueur humain : court, sans se jeter. Réussi si l'on est bien placé, peu coûteux si l'on rate. */
function tickPoke(w, dt) {
  const h = w.human;
  if (!h || h.pokeT <= 0) return;
  h.pokeT -= dt;
  if (h.pokeT > 0) return;
  const o = w.owner,
    b = w.ball,
    d = Math.hypot(b.x - h.x, b.z - h.z);
  if (o && o.team !== h.team && !o.hands && d < 1.45 + 0.03 * w.attr.def) {
    const od = Math.hypot(b.x - o.x, b.z - o.z) || 1,
      sh = ((h.x - o.x) * (b.x - o.x) + (h.z - o.z) * (b.z - o.z)) / (od * (Math.hypot(h.x - o.x, h.z - o.z) || 1)); // 1 : face au ballon, -1 : dans le dos
    if (
      w.rnd() <
      clamp(0.68 + 0.32 * sh + (h.mv.duel - 1) * 0.7 + 0.03 * (w.attr.def - 3) - (d > 1 ? 0.15 : 0), 0.08, 0.95)
    ) {
      b.vx = h.vx * 0.5;
      b.vz = h.vz * 0.5;
      h.kickCd = 0;
      setOwner(w, h, true);
      return;
    }
  }
  h.recoverT = 0.32;
}

/* ---------- Duels ----------
 Les corps ne se traversent plus : au contact, le plus costaud garde sa ligne et l'autre est décalé. */
/* Demi-épaisseur du corps dans la direction (nx,nz) : large aux épaules, plus court de face, un peu plus long en course (jambes). */
const LARG = { v: 0.235, s: 0.25, p: 0.275 };

function epais(p, nx, nz) {
  const f = nx * p.fx + nz * p.fz,
    l2 = 1 - f * f,
    a = LARG[p.mv.build] || 0.25,
    b = 0.225 + 0.012 * Math.min(6, Math.hypot(p.vx, p.vz));
  return Math.sqrt(a * a * l2 + b * b * f * f);
}

function contact(w, a, c, nx, nz, d) {
  const D = epais(a, nx, nz) + epais(c, nx, nz) + 0.05,
    M = 0.09,
    duel = a.team !== c.team;
  if (d > D + M) return;
  const sa = strength(w, a),
    sc = strength(w, c),
    fa = sc / (sa + sc),
    fc = 1 - fa,
    rx = a.vx - c.vx,
    rz = a.vz - c.vz,
    rel = rx * nx + rz * nz;
  if (d < D) {
    const m = Math.min(0.02, (D - d) * 0.22);
    a.x -= nx * m * fa;
    a.z -= nz * m * fa;
    c.x += nx * m * fc;
    c.z += nz * m * fc;
  } // on se repousse en quelques images, sans saut
  if (rel > 0) {
    const k = rel * clamp((D + M - d) / M, 0, 1.4) * 0.3;
    a.vx -= nx * k * fa;
    a.vz -= nz * k * fa;
    c.vx += nx * k * fc;
    c.vz += nz * k * fc;
  } // les corps s'écrasent un peu : le choc dure cinq à dix images
  const fr = 0.012 * clamp((D + M - d) / M, 0, 1),
    tx = rx - rel * nx,
    tz = rz - rel * nz;
  a.vx -= tx * fr * fa;
  a.vz -= tz * fr * fa;
  c.vx += tx * fr * fc;
  c.vz += tz * fr * fc; // maillots et bras qui frottent
  if (!duel) return;
  a.apT = c.apT = 0.12;
  a.apx = nx;
  a.apz = nz;
  c.apx = -nx;
  c.apz = -nz;
  const neuf = a.choc !== c || w.t - (a.chocT || -9) > 0.35;
  a.choc = c;
  c.choc = a;
  a.chocT = c.chocT = w.t;
  if (neuf && rel > 2.4 && !(a.chg > 0 || c.chg > 0)) {
    // un choc, une réaction : dosée par la vitesse et le gabarit
    for (const [p, q, s, f] of [
      [a, c, -1, fa],
      [c, a, 1, fc],
    ]) {
      const j = rel * f * 2;
      if (p.stag <= 0 && p.beat <= 0 && j > 2.6 && w.rnd() < 0.75)
        stagger(p, nx * s, nz * s, clamp(0.05 * (j - 1), 0.1, 0.3));
      if (j > 7.4 && p.fallT <= 0 && p !== w.owner && !p.isHuman && p.line !== 'G' && w.rnd() < 0.3) {
        p.fallT = 2.2;
        p.recoverT = 2;
      }
    }
    ev(w, 'choc', { p: a, q: c, f: rel });
  }
  for (const p of [a, c])
    if (p.chg > 0) {
      charge(w, p, p === a ? c : a);
      p.chg = 0;
    }
}

function stagger(p, x, z, t) {
  p.stag = Math.max(p.stag, t);
  p.stagT = p.stag;
  p.sgx = x;
  p.sgz = z;
}

/* Coup d'épaule. Régulier de côté ou de face quand le ballon est à portée ; dans le dos ou loin du ballon, c'est faute. */
function charge(w, p, q) {
  const b = w.ball,
    rx = p.x - q.x,
    rz = p.z - q.z,
    d = Math.hypot(rx, rz) || 1,
    back = (rx * q.fx + rz * q.fz) / d < -0.62 && !(q.shield && w.rnd() < 0.93),
    far = Math.hypot(b.x - q.x, b.z - q.z) > 2.6,
    sp = strength(w, p),
    sq = strength(w, q);
  const dur = ((p.vx - q.vx) * -rx) / d + ((p.vz - q.vz) * -rz) / d; // vitesse du choc : bousculer passe, percuter non
  if (((back || far) && !q.isHuman) || (back && q.isHuman)) {
    if (w.rnd() < (far ? 0.45 : dur > 4 ? 0.45 : 0.14) && !w.train) {
      ev(w, 'epaule', { p, q, win: false });
      foul(w, p, q, false);
      return;
    }
  }
  const nx = -rx / d,
    nz = -rz / d,
    f = (1.9 * sp) / sq;
  q.vx += nx * f;
  q.vz += nz * f;
  q.x += nx * 0.05;
  q.z += nz * 0.05;
  p.vx -= nx * 0.4;
  p.vz -= nz * 0.4;
  const own = w.owner === q,
    P = clamp(
      0.44 + 1.15 * (sp - sq) + (q.isHuman ? -0.035 * (w.attr.drib - 3) : 0) - (back ? 0.2 : 0) - (q.shield ? 0.24 : 0),
      0.08,
      0.88,
    ),
    win = w.rnd() < P;
  stagger(q, nx, nz, win ? 0.5 : 0.2);
  if (!win) p.recoverT = Math.max(p.recoverT, 0.22);
  if (win && own) {
    w.owner = null;
    b.vx = q.vx * 0.75 + p.vx * 0.25 - nx * 0.6 + q.fx * 1.1;
    b.vz = q.vz * 0.75 + p.vz * 0.25 - nz * 0.6 + q.fz * 1.1;
    q.kickCd = 0.5;
    q.wind = null;
    q.sk = null;
    w.lastTouchTeam = q.team;
    w.lastKicker = q;
    w.passFrom = null;
    w.passTarget = null;
    if (p.isHuman) w.hs.duels++;
  }
  ev(w, 'epaule', { p, q, win: win && own, human: p.isHuman, lost: q.isHuman && win && own });
}

function tryCharge(w, p) {
  // vise le porteur, sinon l'adversaire qui court au même ballon
  if (p.chT > 0 || p.stag > 0 || p.recoverT > 0) return false;
  let t = null,
    bd = 1.5;
  for (const q of w.teams[1 - p.team]) {
    if (q.line === 'G' && q.hands) continue;
    const d = Math.hypot(q.x - p.x, q.z - p.z) - (q === w.owner ? 0.35 : 0);
    if (d < bd) {
      bd = d;
      t = q;
    }
  }
  p.chT = 0.85;
  if (!t) return false;
  const dx = t.x - p.x,
    dz = t.z - p.z,
    d = Math.hypot(dx, dz) || 1;
  p.sgx = dx / d;
  p.sgz = dz / d;
  p.vx += (dx / d) * 1.7;
  p.vz += (dz / d) * 1.7;
  p.chg = 0.26;
  p.chA = 0.34;
  return true;
}

/* Protéger le ballon : le corps entre l'adversaire et le ballon. Renvoie faux si personne n'est proche. */
function shieldMove(w, p, dx, dz, dt) {
  const q = nearestOpp(w, p);
  if (!q || p._nd > 4) {
    p.shield = false;
    return false;
  }
  p.shield = true;
  p.sprinting = false;
  const ux = (p.x - q.x) / (p._nd || 1),
    uz = (p.z - q.z) / (p._nd || 1);
  move(p, dx, dz, 2.5, dt);
  face(p, p.x + ux * 4, p.z + uz * 4, dt * 1.6);
  p.ddx = ux * 0.5;
  p.ddz = uz * 0.5;
  return true;
}

export { charge, contact, lunge, shieldMove, stagger, tickPoke, tryCharge };
