/* Gardiens : placement, plongeon, arrêt. */
import { ATT, D2R, KR, P, clamp, ev, gauss, rot, vOf, zOf } from './base.js';
import { intercept, stepBall } from './ballon.js';
import { elan } from './arrets.js';
import { face, goTo, inArea, move, nearestOpp } from './deplacement.js';
import { _b, bestPass, doKick, passTo } from './passes.js';
import { startWind } from './frappes.js';
import { retrait, setOwner } from './possession.js';

/* ---------- Gardiens ---------- */
function aiKeeper(w, k, dt) {
  const T = k.team,
    att = ATT[T],
    gz = -att * P.HL,
    b = w.ball,
    free = !w.owner;
  k.saving = false;
  if (k.dv) return;
  if (w.owner === k && !k.hands) {
    // ballon au pied : contrôle, regard, relance ; il dégage si on le presse
    k.holdT += dt;
    k.lk = false;
    if (k.wind) {
      move(k, k.ddx * 0.3, k.ddz * 0.3, 4, dt);
      return;
    }
    nearestOpp(w, k);
    const pr = k._nd;
    k.ddx = clamp(-k.x * 0.05, -0.3, 0.3);
    k.ddz = att;
    move(k, k.ddx * 0.35, 0.35 * att, 5, dt);
    if (k.holdT > (pr < 5 ? 0.12 : 0.75)) {
      const m = pr > 2.5 ? bestPass(w, k, true) : null;
      if (m && m.line !== 'G') {
        const l = Math.hypot(m.x - k.x, m.z - k.z) || 1;
        startWind(w, k, 'pass', (m.x - k.x) / l, (m.z - k.z) / l, { t: 'pass', m });
      } else {
        const l = Math.hypot(0.35, 1);
        startWind(w, k, 'clear', (k.x > 0 ? 0.35 : -0.35) / l, att / l, { t: 'clear' });
      }
    }
    return;
  }
  if (w.owner === k) {
    // ballon en main : il le serre, avance dans sa surface en levant la tête, puis relance
    k.holdT += dt;
    const av = k.holdT > 0.45 && k.holdT < 1.75 && vOf(T, k.z) < P.PAD - 2.5 ? 1 : 0;
    move(k, clamp(-k.x * 0.04, -0.25, 0.25) * av, att * av, 2.3, dt);
    face(k, k.x, k.z + att * 10, dt);
    k.lean *= 1 - Math.min(1, 6 * dt);
    b.x = k.x + k.fx * 0.32;
    b.z = k.z + k.fz * 0.32;
    b.y = 1.05;
    b.vx = b.vy = b.vz = 0;
    if (k.holdT > 2) {
      const m = bestPass(w, k, true);
      b.y = 0.35;
      if (m) passTo(w, k, m, false, 2);
      else {
        const r = rot(0, att, gauss(w) * 8 * D2R);
        doKick(w, k, r[0], r[1], 25, 32 * D2R, 0, 'clear');
        w.passFrom = null;
        w.passTarget = null;
      }
    }
    return;
  }
  if (free && retrait(w, k) && (w.passTarget === k || Math.hypot(b.x - k.x, b.z - k.z) < 9 || (b.z - gz) * att < 9)) {
    // passe en retrait : il vient à la rencontre, au pied
    const t = intercept(w, k, 5.6),
      d = Math.hypot(t.x - k.x, t.z - k.z);
    k.cours = false;
    goTo(k, t.x, t.z, d > 1.2 ? 5.8 : 3.2, dt, false);
    face(k, b.x, b.z, dt);
    return;
  }
  const toward = -b.vz * att,
    L = (T === 1 ? [1.25, 1, 0.88][w.lv] : 1) * (1 - 0.06 * w.q[T]) * w.tw[T].main;
  if (
    free &&
    toward > (w.shotLive && w.shotTeam !== T ? 2 : 5) &&
    Math.hypot(b.vx, b.vz) > (w.shotLive && w.shotTeam !== T ? 2.5 : 8) &&
    (b.z - k.z) * att > 0.2
  ) {
    if (k.shotId !== w.kickId && w.t >= (k.luT || 0)) {
      k.luT = w.t + 0.05;
      const p = lire(w, k);
      if (p && Math.abs(p.x) < P.GW / 2 + 0.9 && p.y < P.GH + 0.45) {
        k.shotId = w.kickId;
        const u = w.rnd(),
          cv = clamp(Math.abs(b.spin) / 130 + (b.top || 0) / 110, 0, 1.4),
          sp = Math.hypot(b.vx, b.vz),
          e = 0.12 * L * (1 + Math.max(0, sp - 18) / 24) * (1 + 0.55 * cv);
        k.reactT =
          (u < 0.42 ? 0.05 + w.rnd() * 0.06 : u < 0.85 ? 0.13 + w.rnd() * 0.12 : 0.3 + w.rnd() * 0.1) * L + cv * 0.075;
        k.ks = (5.1 + w.rnd() * 1.0) / L;
        k.ex = gauss(w) * e;
        k.ey = gauss(w) * e;
        if (cv > 0.25 && w.rnd() < 0.75) {
          if (b.spin) k.ex -= Math.sign(b.spin * b.vz) * 0.15 * cv * L * (0.4 + w.rnd());
          if (b.top > 0) k.ey += 0.28 * cv * L * (0.4 + w.rnd());
        } // trompé par la courbe : il part d'abord là où le ballon semblait aller
        {
          const dk = Math.hypot(b.x - k.x, b.z - k.z);
          if (dk < 7) k.reactT *= dk < 4.5 ? 0.25 : 0.5;
          k.rfx = w.rnd() < 0.78 / L;
        }
        if (w.penK === w.kickId) {
          k.reactT = 0;
          const s = k.pen > 0 ? p.x - k.x : k.pen ? -(Math.sign(p.x - k.x) || 1) * (1.5 + w.rnd() * 0.6) : 0;
          plonge(
            w,
            k,
            k.x + s + (k.pen > 0 ? k.ex * PE : 0),
            k.pen > 0 ? p.y + k.ey * PE : 0.35 + w.rnd() * 0.8,
            k.ks,
            0.2,
            0,
            p.t + 0.16,
          );
          return;
        } // penalty : il choisit un côté et part tôt
        if (w.wallK === w.kickId) k.reactT = w.rnd() < 0.32 ? 0.62 : 0.36;
      }
    } // vue masquée par le mur
    if (k.shotId === w.kickId) {
      k.saving = true;
      if (k.reactT > 0) {
        k.reactT -= dt;
        move(k, 0, 0, 3, dt);
        face(k, b.x, b.z, dt);
        return;
      }
      const p = lire(w, k);
      if (p) {
        const tx = p.x + k.ex,
          dx = tx - k.x,
          ax = Math.abs(dx),
          need = 0.1 + Math.max(0, ax - 0.3) / k.ks;
        if (k.rfx && ax >= 0.45 && ax < Math.min(1.3, 0.5 + 6 * p.t) && p.y < 1.9 && p.t < 0.3 && p.t <= need + 0.02) {
          plonge(w, k, tx, p.y + k.ey, k.ks, 0, 'face');
          k.dv.D = clamp(p.t - 0.01, 0.05, 0.17);
          k.dv.reflexe = 1;
          return;
        } // de près : parade réflexe, bras ou jambe écartés
        if (ax < 0.45 ? p.t < 0.22 : p.t <= need + 0.02) {
          plonge(w, k, tx, p.y + k.ey, k.ks, 0);
          return;
        }
        const st = clamp(dx, -3.6 * dt, 3.6 * dt) * (ax < 0.45 ? 0.5 : 1);
        k.x += st;
        k.vx = st / dt;
        k.vz = 0;
        face(k, b.x, b.z, dt);
        return;
      } // pas chassés, puis détente au dernier moment
    }
  }
  /* sortie aérienne : il va chercher le centre s'il peut y être avant le ballon */
  if (k.sa && (k.sa.k !== w.kickId || w.owner || w.t > k.sa.T + 0.3)) k.sa = null;
  if (free && !w.shotLive && k.saK !== w.kickId && b.vy > 1.5 && w.lastTouchTeam !== T) {
    k.saK = w.kickId;
    if (w.rnd() < 0.3 / L) {
      Object.assign(_b, b);
      for (let s = 0; s < 2.4; s += 1 / 60) {
        stepBall(_b, 1 / 60);
        const v = (_b.z - gz) * att;
        if (v < 0.3 || Math.abs(_b.x) > 8) continue;
        if (
          v < 7.2 &&
          Math.abs(_b.x) < 5.5 &&
          _b.y > 1.3 &&
          _b.y < 2.62 &&
          _b.vy < 2 &&
          s > 0.2 + Math.hypot(_b.x - k.x, _b.z - k.z) / 5.6
        ) {
          k.sa = { k: w.kickId, x: _b.x, z: _b.z, y: _b.y, T: w.t + s };
          break;
        }
      }
    }
  }
  if (k.sa) {
    const s = k.sa,
      d = Math.hypot(s.x - k.x, s.z - k.z);
    k.saving = true;
    goTo(k, s.x, s.z, 5.9, dt, true);
    face(k, b.x, b.z, dt);
    if (s.T - w.t < 0.24 && d < 1.6) {
      k.sa = null;
      plonge(w, k, s.x, Math.max(1.5, s.y), 5.5, 0, 'haut');
      k.dv.D = Math.max(0.12, s.T - w.t);
      k.dv.vz = clamp((s.z - k.z) / Math.max(0.1, s.T - w.t), -6, 6);
    }
    return;
  }
  /* dans les pieds : l'attaquant pousse trop loin */
  {
    const o = w.owner;
    if (o && o.team !== T && !o.wind && (b.z - gz) * att < 8 && Math.hypot(b.x - o.x, b.z - o.z) > 0.7) {
      const d = Math.hypot(b.x - k.x, b.z - k.z);
      if (d < 1.8 && d < Math.hypot(b.x - o.x, b.z - o.z) + 1.5 && w.rnd() < (dt * 6) / L) {
        plonge(w, k, b.x + b.vx * 0.18, 0.16, 6, 0, 'pieds');
        k.dv.vz = clamp((b.z + b.vz * 0.2 - k.z) / 0.3, -6, 6);
        return;
      }
    }
  }
  if (!k.saving) {
    k.lean *= 1 - Math.min(1, 6 * dt);
    const dx = b.x,
      dz = (b.z - gz) * att,
      d = Math.hypot(dx, dz) || 1;
    let closest = true;
    const dk = Math.hypot(b.x - k.x, b.z - k.z);
    if (free && inArea(T, b.x, b.z) && Math.hypot(b.vx, b.vz) < 7) {
      for (const q of w.players)
        if (q !== k && Math.hypot(b.x - q.x, b.z - q.z) < dk - 0.5) {
          closest = false;
          break;
        }
    } else closest = false;
    const tireur = w.owner && w.owner.team !== T && w.owner.wind && w.owner.wind.kind === 'shot' && dk < 26;
    k.fixe = tireur ? 1 : 0;
    if (tireur)
      move(k, 0, 0, 7, dt); // l'adversaire arme : il se fixe sur ses appuis
    else if ((closest && ((k.cours = false), 1)) || (T === 0 && w.rush && Math.hypot(b.x, b.z - gz) < 22))
      goTo(k, b.x + b.vx * 0.15, b.z + b.vz * 0.15, 6, dt, false);
    else {
      let out = clamp(d * 0.14, 1, 3.2);
      const face1 = w.owner && w.owner.team !== T && d < 12;
      if (face1) out = d < 9.5 && inArea(T, b.x, b.z) ? clamp(d - 2.4, 1, 6.5) : clamp(d * 0.45, 1, 5.5);
      /* loin du jeu il marche et se replace par à-coups ; ballon proche : petits pas chassés, toujours sur ses appuis ; grand écart : il se retourne et court */
      const X = clamp((dx / d) * out, -2.5, 2.5),
        Z = gz + att * Math.max(0.6, (dz / d) * out),
        e = Math.hypot(X - k.x, Z - k.z),
        loin = !face1 && d > 30,
        mi = !face1 && d > 19;
      k.tol = loin ? 1.1 : mi ? 0.6 : 0.3;
      k.cours = e > (k.cours ? 2.2 : 4.2) && !face1 && d > 16;
      goTo(
        k,
        X,
        Z,
        face1
          ? d < 9.5
            ? 6.2
            : 5.6
          : k.cours
            ? 6
            : loin
              ? 1.6 + Math.max(0, e - 1.5)
              : mi
                ? 2.6 + Math.max(0, e - 1) * 1.2
                : 4.6,
        dt,
        true,
      );
    }
    if (!k.cours) face(k, b.x, b.z, dt);
  }
  if (
    !k.dv &&
    free &&
    !w.shotLive &&
    !(k.kickCd > 0) &&
    w.lastKicker !== k &&
    w.mode === 'play' &&
    inArea(T, k.x, k.z)
  ) {
    const t = 0.15,
      px = b.x + b.vx * t,
      pz = b.z + b.vz * t,
      py = Math.max(P.R, b.y + b.vy * t - 4.9 * t * t);
    if (Math.abs(pz - k.z) < 0.5 && Math.abs(px - k.x) < 0.5 && py < 2.2 && Math.hypot(b.vx, b.vz) < 16) {
      plonge(w, k, px, py, 5, 0, 'face');
      k.dv.D = 0.15;
      return;
    }
  }
  if (!k.dv) keeperTouch(w, k, k.kickCd > 0 || w.shotLive ? 0 : KR);
}

/* Contact du gardien avec le ballon : claquette si la frappe est forte, prise sinon. reach : envergure utile. */
/* ----- Plongeon -----
 dv : {ph 0 vol, 1 au sol, 2 se relève ; s côté ; gx, gy bassin (écart latéral, hauteur) ; A angle du corps ; ext extension des bras ; hx, hy gants}.
 Les gants affichés sont ceux du calcul : si le ballon passe à côté des doigts, il passe à côté. */
const LB = 1.12,
  LARGE = 2.55,
  PE = 3.2;

function lire(w, k) {
  // où et quand le ballon franchira le plan du gardien
  Object.assign(_b, w.ball);
  const s = Math.sign(k.z - _b.z);
  if (!s || _b.vz * s <= 1) return null;
  for (let t = 0; t < 1.7; t += 1 / 90) {
    stepBall(_b, 1 / 90);
    if ((_b.z - k.z) * s >= 0) return { x: _b.x, y: _b.y, t };
    if (_b.vz * s < 1) return null;
  }
  return null;
}

function plonge(w, k, tx, ty, V, av, type, T0) {
  const dx = tx - k.x,
    s = Math.sign(dx) || 1,
    ax = Math.min(Math.abs(dx), LARGE),
    y = clamp(ty, 0.12, type === 'haut' ? 2.6 : 2.45),
    d = (k.dv = {
      ph: 0,
      t: av || 0,
      s,
      type: type || (ax < 0.45 ? 'face' : 'vol'),
      X: s * ax,
      Y: y,
      gx: 0,
      gy: 0.9,
      A: 0,
      ext: 0,
      hx: 0,
      hy: 1.1,
      x: 0,
      pris: false,
      vz: 0,
    });
  let sn = Math.min(1, ax / LB),
    g = clamp(y - LB * Math.sqrt(1 - sn * sn), 0.32, 1.0),
    c = clamp((y - g) / LB, -0.2, 1);
  if (ax > LB * 0.9) {
    g = clamp(0.34 + 0.34 * y, 0.34, 1.05);
    c = clamp((y - g) / LB, -0.2, 1);
  }
  d.A1 = Math.acos(c);
  d.G = g;
  d.GX = s * Math.max(0, ax - LB * Math.sin(d.A1));
  d.D = Math.max(T0 || 0, d.type === 'face' || d.type === 'haut' ? 0.17 : 0.1 + Math.max(0, ax - 0.3) / V);
  k.vx = k.vz = k.ix = k.iz = 0;
  k.lean = 0;
  k.saving = true;
}

const crise = (w, k, b) => {
  const T = k.team,
    shot = w.shotLive && w.shotTeam !== T;
  if (shot) {
    elan(w, T, 0.16);
    w.mom[1 - T] = Math.min(0.99, w.mom[1 - T] + 0.14);
    w.onTarget[1 - T]++;
    if (w.shotBy === w.human) w.hs.onTarget++;
    if (k.isHuman) {
      w.hs.saves++;
      w.hs.dives++;
    }
  }
  return shot;
};

function stepPlonge(w, k, dt) {
  const d = k.dv,
    b = w.ball,
    T = k.team,
    att = ATT[T];
  d.t += dt;
  k.vx = k.vz = k.ix = k.iz = 0;
  k.lean = 0;
  if (d.vz && d.ph === 0) k.z += d.vz * dt;
  if (d.ph === 0) {
    const q = clamp(d.t / d.D, 0, 1),
      e = Math.pow(q, 1.25),
      up = d.type === 'face' || d.type === 'haut';
    if (up) {
      d.gx = d.X * 0.5 * e;
      d.gy = 0.92 + ((d.Y < 0.75 ? 0.52 : d.Y > 1.75 ? 1.0 + 0.32 * Math.min(1, (d.Y - 1.75) / 0.6) : 0.86) - 0.92) * e;
      d.A = 0;
      d.ext = e;
      d.hx = d.X * e;
      d.hy = 1.05 + (d.Y - 1.05) * e;
    } else {
      d.gx = d.GX * e;
      d.gy = 0.92 + (d.G - 0.92) * e - 0.13 * Math.sin(Math.PI * Math.min(1, q * 1.8));
      d.A = d.A1 * Math.pow(q, 0.85);
      d.ext = 0.2 + 0.8 * e;
      d.hx = d.gx + d.s * LB * d.ext * Math.sin(d.A);
      d.hy = d.gy + LB * d.ext * Math.cos(d.A);
    }
    if (
      !d.pris &&
      !w.owner &&
      w.mode === 'play' &&
      w.lastKicker !== k &&
      Math.abs(b.z - k.z) < (d.type === 'vol' ? 0.42 : 0.6)
    ) {
      const ex = b.x - k.x - d.hx,
        ey = b.y - d.hy,
        m = Math.hypot(ex, ey),
        lx = d.hx - d.gx,
        ly = d.hy - d.gy,
        ll = lx * lx + ly * ly || 1,
        u = clamp(((b.x - k.x - d.gx) * lx + (b.y - d.gy) * ly) / ll, -0.7, 1),
        corps = Math.hypot(b.x - k.x - d.gx - lx * u, b.y - d.gy - ly * u);
      if (m < (d.type === 'pieds' ? 0.48 : d.type === 'haut' ? 0.42 : 0.26) || corps < (up ? 0.31 : 0.23)) {
        const sp = Math.hypot(b.vx, b.vy, b.vz),
          shot = crise(w, k, b),
          ax = Math.abs(d.X);
        if (
          d.type === 'pieds' ||
          (sp < 9 && d.type !== 'haut') ||
          (sp < (up ? 22 : ax < 1.5 ? 18 : 13) + (k.isHuman ? 0.4 * w.attr.hand : 0) &&
            (d.type === 'haut' ? w.rnd() < 0.62 : m < 0.23))
        ) {
          d.pris = true;
          d.bo = [b.x - k.x - d.hx, b.y - d.hy, b.z - k.z - att * 0.16];
          d.bt = 0;
          b.vx = b.vy = b.vz = 0;
          w.passFrom = null;
          setOwner(w, k, false);
          k.hands = true;
          if (k.isHuman) w.hs.catches++;
          ev(w, shot ? 'arret' : 'capte', { team: T, human: k.isHuman });
        } else {
          const s = Math.abs(ex) > 0.05 && up ? Math.sign(ex) : d.s,
            h = b.y > 1.7 && d.type !== 'haut';
          if (d.type === 'haut') {
            b.vx = s * (3 + w.rnd() * 4);
            b.vz = att * (8 + w.rnd() * 4);
            b.vy = 4 + w.rnd() * 2;
          } // boxé
          else if (h) {
            b.vx = b.vx * 0.4 + s * 1.5;
            b.vz *= 0.42;
            b.vy = 4.2 + w.rnd() * 1.4;
          } // claquette au-dessus
          else {
            b.vx = b.vx * 0.3 + s * (2.2 + 0.14 * sp + w.rnd() * 2.6);
            b.vz = att * (0.6 + w.rnd() * 0.17 * sp);
            b.vy = clamp(b.vy * 0.2 + ey * 11, -0.6, 3.4) + 0.4 + w.rnd() * 1.2;
          } // sur le dessus du gant il monte, sur le côté il file
          b.spin = 0;
          w.lastKicker = k;
          w.lastTouchTeam = T;
          k.kickCd = 0.5;
          w.shotLive = false;
          w.passTarget = null;
          w.passFrom = null;
          ev(w, 'parade', { team: T, human: k.isHuman, haut: h });
          d.touche = true;
        }
      }
    }
    if (d.t > d.D + (up ? 0.22 : 0.09)) {
      d.ph = 1;
      d.t = 0;
    }
  } else if (d.ph === 1) {
    const up = d.type === 'face' || d.type === 'haut';
    if (up) {
      const q = Math.min(1, 10 * dt);
      d.gy += (0.92 - d.gy) * q;
      if (d.pris) {
        const q2 = Math.min(1, 7 * dt);
        d.hx += (d.gx - d.hx) * q2;
        d.hy += (1.08 - d.hy) * q2;
      } else d.ext *= 1 - Math.min(1, 6 * dt);
      if (d.t > (d.pris ? 0.42 : 0.3)) {
        k.x += d.gx;
        k.dv = null;
      }
    } else {
      d.gy = Math.max(0.17, d.gy - Math.max(1.2, d.t * 9.8) * dt * (d.gy > 0.17 ? 1 : 0) - 0.004);
      d.A += (1.62 - d.A) * Math.min(1, 11 * dt);
      d.gx += d.s * 1.7 * Math.exp(-7 * d.t) * dt;
      if (!d.pris) d.ext += (0.72 - d.ext) * Math.min(1, 5 * dt);
      else d.ext += (0.42 - d.ext) * Math.min(1, 6 * dt);
      if (d.t > (d.pris ? 0.55 : 0.3)) {
        d.ph = 2;
        d.t = 0;
        k.x += d.gx;
        d.gx = 0;
      }
    }
    if (k.dv && !up) {
      d.hx = d.gx + d.s * LB * d.ext * Math.sin(d.A);
      d.hy = Math.max(0.14, d.gy + LB * d.ext * Math.cos(d.A));
    }
  } else {
    const u = clamp(d.t / 0.5, 0, 1),
      e = u * u * (3 - 2 * u);
    d.r = u;
    d.A = 1.62 * (1 - e);
    d.gy = 0.17 + 0.75 * Math.pow(e, 0.8);
    d.ext = (d.pris ? 0.42 : 0.72) * (1 - e);
    d.hx = d.s * LB * d.ext * Math.sin(d.A);
    d.hy = d.gy + 0.3;
    if (u >= 1) k.dv = null;
  }
  k.x = clamp(k.x, -P.HW, P.HW);
  if (d.pris && k.dv && w.owner === k) {
    d.bt += dt;
    const f = d.bo ? Math.max(0, 1 - d.bt / 0.1) : 0,
      o = d.bo || [0, 0, 0];
    b.x = k.x + d.hx + o[0] * f;
    b.y = Math.max(P.R, d.hy + o[1] * f);
    b.z = k.z + att * 0.16 + o[2] * f;
    b.vx = b.vy = b.vz = 0;
    k.holdT = 0;
  }
}

function keeperTouch(w, k, reach) {
  const T = k.team,
    att = ATT[T],
    b = w.ball,
    hu = k.isHuman;
  if (
    !reach ||
    w.owner ||
    retrait(w, k) ||
    w.lastKicker === k ||
    !inArea(T, k.x, k.z) ||
    Math.abs(b.x - k.x) >= (b.y > 1.7 ? reach - 0.14 : reach) ||
    Math.abs(b.z - k.z) >= 0.55 ||
    b.y >= 2.4
  )
    return;
  const sp = Math.hypot(b.vx, b.vy, b.vz),
    shot = w.shotLive && w.shotTeam !== T;
  if (shot) {
    w.onTarget[1 - T]++;
    if (w.shotBy === w.human) w.hs.onTarget++;
  }
  if (hu && shot) {
    w.hs.saves++;
    if (k.diveT > 0) w.hs.dives++;
  }
  if (sp > (hu ? 16.2 + 0.5 * w.attr.hand : 17)) {
    b.vz = att * (Math.abs(b.vz) * 0.22 + 1);
    b.vx = (b.x >= k.x ? 1 : -1) * (3 + w.rnd() * 5);
    b.vy = 1.5 + w.rnd() * 3;
    b.spin = 0;
    w.lastKicker = k;
    w.lastTouchTeam = T;
    k.kickCd = 0.6;
    w.shotLive = false;
    w.passTarget = null;
    w.passFrom = null;
    ev(w, 'parade', { team: T, human: hu });
  } else {
    b.vx = b.vy = b.vz = 0;
    if (shot) ev(w, 'arret', { team: T, human: hu });
    if (hu) w.hs.catches++;
    w.passFrom = shot ? null : w.passFrom;
    setOwner(w, k, false);
    k.hands = true;
  }
}

/* Gardien joué par l'humain. Joystick relâché : placement automatique sur l'angle. Le plongeon, lui, est à déclencher. */
function humanKeeper(w, h, inp, dt) {
  const T = h.team,
    att = ATT[T],
    gz = -att * P.HL,
    b = w.ball,
    A = w.attr,
    m = Math.hypot(inp.mx, inp.mz),
    mx = m > 0.12 ? inp.mx / Math.max(1, m) : 0,
    mz = m > 0.12 ? inp.mz / Math.max(1, m) : 0;
  h.sprinting = false;
  if (h.commitT > 0) {
    h.commitT -= dt;
    goTo(h, h.cx, h.cz, 7.2, dt, false);
    if (h.commitT <= 0) h.recoverT = 0.6;
    return;
  }
  if (h.diveT > 0) h.diveT -= dt;
  if (h.dv) {
    h.recoverT = 0.12;
    return;
  }
  h.lean *= 1 - Math.min(1, 6 * dt);
  if (w.owner === h && h.hands) {
    // ballon en main : se déplacer dans la surface, puis relancer
    h.holdT += dt;
    move(h, mx, mz, 3.2, dt);
    h.x = clamp(h.x, -P.PAW + 0.6, P.PAW - 0.6);
    h.z = zOf(T, clamp(vOf(T, h.z), 0.6, P.PAD - 0.7));
    if (m < 0.2) face(h, h.x, h.z + att * 10, dt);
    b.x = h.x + h.fx * 0.32;
    b.z = h.z + h.fz * 0.32;
    b.y = 1.05;
    b.vx = b.vy = b.vz = 0;
    if (h.holdT > 9 && !w.cmd) w.cmd = { type: 'pass', power: 0.1, ax: 0, az: att, ttl: 0.6 };
    return;
  }
  if (h.recoverT > 0) {
    h.recoverT -= dt;
    move(h, mx, mz, 2, dt);
    keeperTouch(w, h, 0.4);
    return;
  }
  const pen = w.restart && w.restart.type === 'penalty' && w.restart.team !== T;
  if (pen) {
    goTo(h, 0, gz + att * 0.25, 4.5, dt, true);
    face(h, b.x, b.z, dt);
    return;
  }
  if (inp.rush && w.mode === 'play' && Math.hypot(b.x, b.z - gz) < 24)
    goTo(h, b.x + b.vx * 0.15, b.z + b.vz * 0.15, 6.2 + 0.05 * A.speed, dt, false);
  else if (m > 0.12) {
    move(h, mx, mz, inp.sprint ? 6.6 : 4.8, dt);
    h.ddx = mx;
    h.ddz = mz;
    if (w.owner !== h) face(h, b.x, b.z, dt * 1.5);
  } else if (w.owner !== h) {
    const dx = b.x,
      dz = (b.z - gz) * att,
      d = Math.hypot(dx, dz) || 1,
      near = !w.owner && inArea(T, b.x, b.z) && Math.hypot(b.vx, b.vz) < 7 && Math.hypot(b.x - h.x, b.z - h.z) < 5;
    const tw = -b.vz * att,
      tt = tw > 1 ? ((b.z - h.z) * att) / tw : 9,
      qx = b.x + b.vx * tt; // ballon qui file au but sans être un tir : interception automatique
    if (!w.owner && !w.shotLive && tt > 0 && tt < 2.2 && Math.abs(qx) < P.GW / 2 + 0.8) goTo(h, qx, h.z, 5.2, dt, true);
    else if (near) goTo(h, b.x, b.z, 5.4, dt, false);
    else {
      let out = clamp(d * 0.14, 1, 3.2);
      if (w.owner && w.owner.team !== T && d < 11) out = clamp(d * 0.4, 1, 4.5);
      goTo(h, clamp((dx / d) * out, -2.5, 2.5), gz + att * Math.max(0.6, (dz / d) * out), 4.8, dt, true);
    }
    face(h, b.x, b.z, dt);
    h.ddx = h.ddz = 0;
  } else {
    move(h, 0, 0, 4, dt);
    h.ddx = h.ddz = 0;
  }
  keeperTouch(w, h, 0.44);
}

const ATTENTE_VOL = 0.7; // s : parti trop tôt du bon côté, il retient son plongeon jusqu'au ballon
const DETENTE = 6.4; // m/s : vitesse de base du plongeon du joueur
function startDive(w, h, c) {
  const b = w.ball,
    T = h.team,
    att = ATT[T],
    A = w.attr;
  if (h.dv || h.diveT > 0 || h.recoverT > 0 || w.owner === h) return;
  if (!w.owner && retrait(w, h)) {
    ev(w, 'retrait', { q: h });
    return;
  }
  const V = DETENTE + 0.13 * A.dive + 0.06 * A.ref + h.plongeon,
    p = !w.owner && -b.vz * att > 5 && (b.z - h.z) * att > 0 ? lire(w, h) : null,
    st = c.raw && Math.abs(c.ax) > 0.45,
    pen = w.penK === w.kickId || (w.restart && w.restart.type === 'penalty');
  h.diveT = 0.55;
  ev(w, 'dive');
  const s = st ? Math.sign(c.ax) : pen ? (w.rnd() < 0.5 ? -1 : 1) : p ? Math.sign(p.x - h.x) || 1 : b.x > h.x ? 1 : -1;
  h.diveS = s;
  if (p && Math.abs(p.x) < P.GW / 2 + 1.2 && (p.x - h.x) * s >= -0.25) {
    const e = 0.12 - 0.012 * A.hand,
      ax = Math.abs(p.x - h.x);
    plonge(
      w,
      h,
      p.x + gauss(w) * e,
      p.y + gauss(w) * e,
      V,
      pen ? 0.12 : 0,
      null,
      Math.min(p.t, 0.1 + Math.max(0, ax - 0.3) / V + ATTENTE_VOL),
    );
  } // bon côté : il vise le ballon, et l'attend un peu s'il est parti tôt
  else plonge(w, h, h.x + s * 1.8, 0.55, V, 0);
}

export { aiKeeper, humanKeeper, startDive, stepPlonge };
