/* Remises en jeu. */
import { ATT, D2R, P, ev, gauss, rot, vOf, zOf } from './base.js';
import { _h } from './ballon.js';
import { setMode } from './arrets.js';
import { face, goTo, home, move, separate } from './deplacement.js';
import { bestPass, doKick, passTo, shotAt } from './passes.js';
import { processCmd, tickWind, wallPower } from './frappes.js';
import { controlHuman } from './humain.js';
import { pace } from './bots.js';

/* ---------- Remises en jeu ---------- */
const CAMP_M = 0.4; // distance à la ligne médiane au coup d'envoi
/* penalty tiré par un bot : il recule, attend, prend son élan */
const RECUL_M = 2.8;
const DECALAGE_M = 0.8; // de côté, pour arriver en biais sur le ballon
const ATTENTE_ELAN_S = 2.3;
const VITESSE_ELAN = 5; // m/s
const ARMER_M = 1.35; // distance au ballon où la jambe part en arrière
const ARMER_S = 0.18;

function elanPenalty(w, p, r, dt) {
  const s = ATT[r.team];
  p.still = 0;
  if (!r.elan) {
    const x = r.x - DECALAGE_M;
    const z = r.z - s * RECUL_M;
    goTo(p, x, z, 6, dt, true);
    p.still = 0;
    face(p, r.x, r.z, dt);
    r.elan = r.t > ATTENTE_ELAN_S && Math.hypot(p.x - x, p.z - z) < 0.5;
    return;
  }
  goTo(p, r.x - 0.15, r.z - s * 0.4, VITESSE_ELAN, dt, false);
  face(p, r.x, r.z + s * 6, dt);
  if (!p.wind) {
    if (Math.hypot(p.x - r.x, p.z - r.z) > ARMER_M) return;
    p.wind = { t: ARMER_S, T: ARMER_S, kind: 'shot', ax: 0, az: s, side: 1 };
    ev(w, 'windup', { p, kind: 'shot', T: ARMER_S, mirror: false });
  }
  p.wind.t -= dt;
  if (p.wind.t > 0) return;
  restartKick(w, p, r);
  p.wind = null;
}

function stepRestart(w, inp, dt) {
  const r = w.restart,
    b = w.ball;
  r.t += dt;
  if (w.kickId !== r.kickId) {
    w.restart = null;
    setMode(w, 'play');
    return;
  }
  b.x = r.x;
  b.z = r.z;
  b.y = P.R;
  b.vx = b.vy = b.vz = 0;
  if (r.type === 'touche' && r.taker) {
    const k = r.taker,
      ex = r.x + Math.sign(r.x) * 0.35 - k.x,
      ez = r.z - k.z,
      near = Math.hypot(ex, ez) < 1.1;
    k.throwing = near;
    if (near) {
      const q = 1 - Math.exp(-9 * dt);
      k.x += ex * q;
      k.z += ez * q;
      k.vx = k.vz = 0;
      b.x = k.x + k.fx * 0.05;
      b.z = k.z + k.fz * 0.05;
      b.y = 2.08;
    }
  }
  const keep = r.type === 'touche' ? 4 : 6;
  if (r.taker === w.human && r.t > 14) {
    let bd = 1e9,
      n = null;
    for (const p of w.teams[r.team]) {
      if (p.isHuman || p.line === 'G') continue;
      const d = Math.hypot(p.x - r.x, p.z - r.z);
      if (d < bd) {
        bd = d;
        n = p;
      }
    }
    r.taker = n;
    ev(w, 'restart', { rtype: r.type, team: r.team, human: false });
  }
  /* votre joueur va seul au ballon et se place ; le joystick ne sert plus qu'à viser. Un ordre donné en chemin est gardé. */
  const hh = w.human;
  let route = false;
  if (hh && r.taker === hh && !(hh.fallT > 0.1) && (r.type === 'touche' || r.type === 'corner')) {
    const cx = -r.x,
      cz = -r.z,
      cl = Math.hypot(cx, cz) || 1,
      tx = r.type === 'touche' ? r.x + Math.sign(r.x) * 0.35 : r.x - (cx / cl) * 0.55,
      tz = r.type === 'touche' ? r.z : r.z - (cz / cl) * 0.55,
      d = Math.hypot(tx - hh.x, tz - hh.z);
    if (r.la) route = false;
    else if (d > 0.3) {
      route = true;
      goTo(hh, tx, tz, 6.2, dt, d < 1.2);
      if (w.cmd) w.cmd.ttl = 0.6;
    } else {
      r.la = true;
      hh.vx = hh.vz = 0;
      const l = Math.hypot(hh.x, hh.z) || 1;
      hh.fx = r.type === 'touche' ? -Math.sign(r.x) : -hh.x / l;
      hh.fz = r.type === 'touche' ? 0 : -hh.z / l;
    }
  }
  if (!route && !(hh && hh.fallT > 0.1)) controlHuman(w, inp, dt);
  /* coup d'envoi : on reste dans son camp, sinon la première passe part au milieu des adversaires */
  if (hh && r.type === 'kickoff' && vOf(hh.team, hh.z) > P.HL - CAMP_M) {
    hh.z = zOf(hh.team, P.HL - CAMP_M);
    hh.vz = 0;
  }
  for (const p of w.players) {
    if (p.isHuman || p.dv) {
    } else if (p.fallT > 0.1) {
      move(p, 0, 0, 3, dt);
      continue;
    } else if (p === r.taker && r.type === 'penalty') {
      elanPenalty(w, p, r, dt);
    } else if (p === r.taker) {
      /* on se place derrière le ballon : par rapport au but visé sur coup franc, au milieu du terrain sinon */
      const versBut = r.type === 'cf',
        cx = -r.x,
        cz = versBut ? ATT[r.team] * P.HL - r.z : -r.z,
        cl = Math.hypot(cx, cz) || 1,
        ox = r.type === 'kickoff' ? 0.2 : r.x - (cx / cl) * 0.55,
        oz = r.type === 'kickoff' ? -ATT[r.team] * 0.6 : r.z - (cz / cl) * 0.55;
      p.still = 0;
      goTo(p, ox, oz, 6, dt, true);
      p.still = 0;
      face(p, 0, ATT[r.team] * (versBut ? P.HL : 10), dt);
      if (
        r.t > (r.type === 'kickoff' ? 1.2 : r.type === 'cf' && r.wall ? 2.6 : r.type === 'corner' ? 1.9 : 1.2) &&
        Math.hypot(p.x - b.x, p.z - b.z) < 1
      ) {
        restartKick(w, p, r);
      }
    } else if (p.line === 'G') {
      goTo(p, 0, zOf(p.team, r.type === 'penalty' && p.team !== r.team ? 0.25 : 1.5), 4.5, dt, true);
      face(p, b.x, b.z, dt);
    } else if (w.so) move(p, 0, 0, 3, dt);
    else if (r.type === 'penalty') {
      const s = ATT[r.team],
        i = p.slot;
      goTo(p, (i - 4) * 3.4 + (p.team ? 1.4 : 0), s * (P.HL - 15 - (i % 3) * 1.6), 6.5, dt, true);
    } else if (r.type === 'cf' && p.team !== r.team && r.wall && r.wall.indexOf(p) >= 0) {
      // mur
      const g = ATT[r.team] * P.HL,
        dx = -r.x,
        dz = g - r.z,
        l = Math.hypot(dx, dz) || 1,
        k = (r.wall.indexOf(p) - 1) * 0.62;
      p.still = 0;
      goTo(p, r.x + (dx / l) * 6.4 - (dz / l) * k, r.z + (dz / l) * 6.4 + (dx / l) * k, 6.5, dt, true);
      face(p, r.x, r.z, dt);
    } else if (r.type === 'corner' && p.line !== 'D') {
      // dans la surface sur corner
      const s = ATT[r.team],
        i = p.slot,
        ax = ((i * 37) % 9) - 4,
        dp = 4 + ((i * 53) % 6);
      const tx = p.team === r.team ? ax : ax * 0.8 + 0.6,
        tz = s * P.HL - s * (p.team === r.team ? dp : dp - 1.3);
      goTo(p, tx, tz, 6.5, dt, true);
    } else if (r.type !== 'kickoff') {
      home(w, p, _h);
      if (r.type === 'touche' && p.team === r.team) {
        const dx = _h.x - r.x,
          dz = _h.z - r.z,
          d = Math.hypot(dx, dz);
        if (d < 22 && d > 10) {
          _h.x = r.x + (dx / d) * 9;
          _h.z = r.z + (dz / d) * 9;
        }
      }
      goTo(p, _h.x, _h.z, pace(Math.hypot(_h.x - p.x, _h.z - p.z), 6.3), dt, true);
    } else move(p, 0, 0, 3, dt);
    if (
      p !== r.taker &&
      p !== r.partenaire &&
      (p.team !== r.team || r.type === 'kickoff') &&
      !(r.wall && r.t < 3 && r.wall.indexOf(p) >= 0)
    ) {
      // distance réglementaire
      const dx = p.x - r.x,
        dz = p.z - r.z,
        d = Math.hypot(dx, dz);
      if (d < keep && d > 1e-3) {
        if (r.type === 'kickoff') {
          p.x = r.x + (dx / d) * keep;
          p.z = r.z + (dz / d) * keep;
        } else {
          const s = Math.min(6, (keep - d) * 6 + 1);
          p.vx = (dx / d) * s;
          p.vz = (dz / d) * s;
          p.x += p.vx * dt;
          p.z += p.vz * dt;
        }
      }
    }
  }
  separate(w);
  if (
    r.taker === w.human &&
    (r.type === 'cf' || r.type === 'penalty' || r.type === '6m') &&
    !w.human.wind &&
    !(w.human.fallT > 0.1)
  ) {
    // tireur placé derrière le ballon, face au but
    const h = w.human,
      g = ATT[r.team] * P.HL,
      far = vOf(r.team, r.z) < P.HL,
      dx = far ? 0 : -r.x,
      dz = far ? ATT[r.team] : g - r.z,
      l = Math.hypot(dx, dz) || 1,
      tx = r.x - (dx / l) * 0.6,
      tz = r.z - (dz / l) * 0.6;
    h.recoverT = 0;
    if (Math.hypot(tx - h.x, tz - h.z) > 0.8 && r.t < 5) {
      goTo(h, tx, tz, 6.6, dt, false);
    } else {
      const k = 1 - Math.exp(-8 * dt);
      h.x += (tx - h.x) * k;
      h.z += (tz - h.z) * k;
      h.vx = h.vz = 0;
    }
    const m = Math.hypot(inp.mx, inp.mz);
    face(h, m > 0.2 ? h.x + inp.mx * 9 : h.x + dx, m > 0.2 ? h.z + inp.mz * 9 : h.z + dz, dt);
  }
  if (r.taker === w.human) {
    processCmd(w, dt);
    tickWind(w, dt);
  } else if (w.cmd && w.cmd.type === 'dive' && r.type === 'penalty') {
    w.cmd.t0 = w.cmd.t0 || w.t;
    if (w.t - w.cmd.t0 > 0.4) w.cmd = null;
  } else w.cmd = null;
  if (w.kickId !== r.kickId) {
    w.restart = null;
    setMode(w, 'play');
  }
}

function restartKick(w, p, r) {
  const T = p.team,
    att = ATT[T],
    b = w.ball;
  if (r.type === 'corner') {
    const tx = (w.rnd() - 0.5) * 6,
      tz = att * P.HL - att * (6 + w.rnd() * 3),
      dx = tx - b.x,
      dz = tz - b.z,
      d = Math.hypot(dx, dz),
      th = 30 * D2R;
    const rr = rot(dx / d, dz / d, gauss(w) * 3 * D2R);
    doKick(w, p, rr[0], rr[1], Math.sqrt((d * P.G) / Math.sin(2 * th)) * 1.12, th, 0, 'pass');
    w.passFrom = p;
    w.passTarget = null;
    return;
  }
  const D = Math.hypot(b.x, b.z - att * P.HL);
  if (r.type === 'penalty' || (r.type === 'cf' && D < 23 && Math.abs(b.x) < 13)) {
    const lv = T === 1 ? [1.5, 1, 0.7][w.lv] : 1,
      sd = w.rnd() < 0.5 ? -1 : 1,
      cf = r.type === 'cf';
    const tx = !cf && w.rnd() < 0.14 ? w.rnd() - 0.5 : sd * (P.GW / 2 - 0.6);
    if (cf) {
      const g = wallPower(w, p, tx, 0.55 + w.rnd() * 0.1, 1);
      shotAt(w, p, tx, g.ty, g.v, 1.7 * lv, 0, false);
    } else shotAt(w, p, tx, 0.2 + w.rnd() * 1.3, 23 + w.rnd() * 3, 1.6 * lv, 0, false);
    return;
  }
  const m = bestPass(w, p, true);
  if (m) passTo(w, p, m, false, 2);
  else if (r.type === 'kickoff') passTo(w, p, w.teams[T][3], false, 2);
  else if (r.t > 4) {
    const rr = rot(0, att, gauss(w) * 8 * D2R);
    doKick(w, p, rr[0], rr[1], 25, 30 * D2R, 0, 'clear');
    w.passFrom = null;
    w.passTarget = null;
  }
}

export { stepRestart };
