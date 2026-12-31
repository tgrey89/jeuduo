/* Décisions des bots de champ. */
import { ALLURES_BOTS as ALLURES } from '../reglages/vitesse.js';
import { NIVEAUX } from '../reglages/niveaux.js';
import { BOTS, SERVICE } from '../reglages/bots.js';
import { ATT, BOTERR, D2R, P, clamp, gauss, rot, segDist, vOf, zOf } from './base.js';
import { _h, brake, intercept } from './ballon.js';
import { offsideLine } from './arrets.js';
import { face, goTo, home, move, nearestOpp, nearestOppDist } from './deplacement.js';
import { crossBall, doKick, passTo, shotAt } from './passes.js';
import { lunge, shieldMove, tryCharge } from './duels.js';
import { startWind } from './frappes.js';
import { skill } from './dribbles.js';
import { JIT, blocked, choosePass, part, passP, spaceAt, suite, worth, xgAt } from './lecture.js';
import { DROIT_DEVANT, choixGeste, fragile, humeur, passeLevee, passeRatee, temper } from './variete.js';
import { delaiPasse, impatience, sertLibre } from './service.js';
import { PRESSE_APPEL, enAppel, passeAppel, repondAppel } from './appel.js';

/* ---------- Bots de champ ---------- */
/* Quand le ballon s'éloigne du pied, la course revient vers lui (k = part de correction). */
const _s = [0, 0];
const { SOIN, PLEIN, TIR_FRANC, OUVRE, VIGILANCE } = BOTS;
function steerBall(w, p, dx, dz, k) {
  const bx = w.ball.x - p.x,
    bz = w.ball.z - p.z,
    d = Math.hypot(bx, bz);
  _s[0] = dx;
  _s[1] = dz;
  if (d > 0.8 && w.ball.y < 1) {
    const f = clamp((d - 0.8) / 0.35, 0, 1) * k,
      x = dx + (bx / d - dx) * f,
      z = dz + (bz / d - dz) * f,
      l = Math.hypot(x, z);
    if (l > 0.05) {
      _s[0] = x / l;
      _s[1] = z / l;
    }
  }
  return _s;
}

function carrier(w, p, dt) {
  const T = p.team,
    att = ATT[T],
    b = w.ball;
  p.holdT += dt;
  p.thinkT -= dt;
  p.run = null;
  if (p.wind) {
    move(p, p.ddx, p.ddz, 4, dt);
    return;
  }
  const gx = -p.x,
    gz = att * P.HL - p.z,
    dg = Math.hypot(gx, gz) || 1,
    q = nearestOpp(w, p),
    press = p._nd;
  if (p.thinkT <= 0) {
    p.thinkT = 0.13 + w.rnd() * 0.1;
    p.intent = null;
    if (p.perce > 0) p.perce -= 0.18;
    const hum = humeur(w, T);
    const call = w.callT > 0 && w.human && w.human.team === T ? w.callKind : null,
      wide = vOf(T, p.z) > 49 && Math.abs(p.x) > 9;
    /* conduire : la meilleure de neuf directions, selon l'espace devant et ce que la position rapporte */
    let bd = -9,
      bx = 0,
      bz = att,
      keep = 0;
    const v0 = Math.hypot(p.vx, p.vz),
      appele = enAppel(w, T),
      h = w.human,
      ouvre = appele ? OUVRE : h && h.team === T && h.line !== 'G' ? SERVICE.OUVRE * impatience(w) : 0;
    for (let i = 0; i < 10; i++) {
      const a = i * 36 * D2R,
        ux = Math.sin(a),
        uz = Math.cos(a) * att,
        x = p.x + ux * 5,
        z = p.z + uz * 5;
      if (Math.abs(x) > P.HW - 0.8 || Math.abs(z) > P.HL - 0.6) continue;
      let c = 9;
      for (const o of w.teams[1 - T]) {
        const e =
          segDist(o.x + o.vx * 0.25, o.z + o.vz * 0.25, p.x + ux * 0.6, p.z + uz * 0.6, x, z) -
          (Math.hypot(x - o.x, z - o.z) < 4 ? 0.4 : 0);
        if (e < c) c = e;
      }
      for (const m of w.teams[T])
        if (m !== p && segDist(m.x, m.z, p.x + ux * 2, p.z + uz * 2, x, z) < 2.2) {
          c -= 1.2;
          break;
        } // ne pas foncer sur un partenaire
      const pk = clamp(0.38 + 0.17 * c, 0.3, 0.97),
        turn = v0 > 1 ? (1 - (p.vx * ux + p.vz * uz) / v0) * 0.004 : 0,
        s =
          pk *
            (w.ia[T] && pk > 0.5
              ? (1 - w.tw[T].vue) * worth(T, x, z) + w.tw[T].vue * Math.max(worth(T, x, z), 0.92 * suite(w, T, x, z, p))
              : worth(T, x, z)) -
          (1 - pk) * (0.02 + 0.4 * worth(1 - T, x, z)) -
          turn +
          // appelé, ou joueur sans ballon depuis longtemps : il se décale pour ouvrir le couloir
          (ouvre && pk > 0.6 ? ouvre * passP(w, T, x, z, h.x + h.vx * 0.6, h.z + h.vz * 0.6, null) : 0);
      if (s > bd) {
        bd = s;
        bx = ux;
        bz = uz;
        keep = pk;
      }
    }
    p.dx0 = bx;
    p.dz0 = bz;
    p.free = keep;
    // un défenseur seul à prendre : il est tenté de le provoquer
    if (q && q.line !== 'G' && press < 5 && p.skT <= 0 && !p.sk) bd += 0.1 * envieGeste(w, p);
    if (
      p.holdT >
      (p.gg > 0 || vOf(T, p.z) > 56 ? 0.1 : press < 2 ? w.tw[T].h2 : delaiPasse(w, p, w.tw[T].hold * hum.hold))
    ) {
      const pass = choosePass(w, p),
        xg = xgAt(T, p.x, p.z) * blocked(w, p) * (press < 1.5 ? 0.8 : 1),
        face = (gx * p.fx + gz * p.fz) / dg,
        late = clamp((p.holdT - 1.2) * 0.004, 0, 0.02);
      const sPass = pass
          ? pass.s + (press < 2.6 ? w.tw[T].pb * Math.min(1, (2.8 - press) / 1.4) * pass.pr : 0) + late
          : -9,
        sShot = face > -0.2 && dg < 25 ? xg * 1.02 + (w.rnd() - 0.5) * (T === 1 ? JIT[w.lv] : 0.014) : -9;
      if (call === 'shoot' && dg < 25) {
        p.intent = { t: 'shoot' };
        w.callT = 0;
      } else if (call === 'cross' && vOf(T, p.z) > 42 && Math.abs(p.x) > 6) p.intent = { t: 'cross' };
      else if (
        sShot * (0.6 + 0.4 * temper(p).tir) >
          w.tw[T].shoot + (dg > 14 && press > 2.4 && keep > 0.55 ? w.tw[T].far : 0) &&
        (!pass || pass.pr < 0.6 || p.pxg < sShot * 1.35) &&
        (press < 3 || xgAt(T, p.x + bx * 2.5, p.z + bz * 2.5) * keep < sShot * 1.15)
      )
        p.intent = tirVarie(w, p, dg);
      else if (
        wide &&
        (p.holdT > 0.4 || press < 2) &&
        (!pass || p.pxg < 0.12) &&
        sShot < 0.12 &&
        boxMates(w, T) > 0 &&
        w.rnd() < 0.4 + 0.35 * w.tw[T].aile
      )
        p.intent = { t: 'cross' };
      else if (
        pass &&
        !(appele && press > PRESSE_APPEL) && // il garde le ballon pour celui qui appelle
        sPass > bd + (p.perce > 0 ? 0.02 : 0) + (p.holdT < 0.35 && press > 2.5 ? 0.02 : 0.002) &&
        (pass.pr > 0.55 || pass.lead || press < 1.6)
      )
        p.intent = { t: 'pass', m: pass.m, lead: pass.lead, through: pass.lead, pr: pass.pr, ...pass.haut };
      else if (press < 1.8 && vOf(T, p.z) < 20 && keep < 0.6 && (!pass || pass.pr < (pass.haut ? 0.42 : 0.6)))
        p.intent = { t: 'clear' };
    }
    if (appele && !(p.intent && p.intent.t === 'shoot' && dg < TIR_FRANC)) {
      const reponse = p.holdT > 0.1 ? repondAppel(w, p, press, p.intent) : null;
      if (reponse) p.intent = reponse;
    } else if (!call && !(p.intent && p.intent.t !== 'pass') && p.holdT > SERVICE.DECISION_S) {
      p.intent = sertLibre(w, p) || p.intent;
    }
  }
  /* dribble : seulement en avançant, face à un défenseur proche, et quand la passe n'est pas meilleure */
  if (
    p.thinkT > 0.12 &&
    !p.intent &&
    p.skT <= 0 &&
    !p.sk &&
    p.holdT > 0.35 &&
    press < 2.9 &&
    press > 0.75 &&
    vOf(T, p.z) > 20 &&
    q &&
    (q.x - p.x) * p.fx + (q.z - p.z) * p.fz > 0.35 * press &&
    w.rnd() < envieGeste(w, p)
  ) {
    const c = p.dx0 * p.fx + p.dz0 * p.fz,
      s = p.fx * (q.z - p.z) - p.fz * (q.x - p.x) > 0 ? -1 : 1;
    let ux = -p.fz * s,
      uz = p.fx * s;
    if (c < 0.8 && c > -0.5) {
      ux = p.dx0;
      uz = p.dz0;
    } else if (w.rnd() < 0.4) {
      ux = p.fx;
      uz = p.fz;
    }
    const force = choixGeste(w, p);
    if (DROIT_DEVANT.test(force)) {
      ux = p.fx;
      uz = p.fz;
    }
    const dehors = Math.abs(p.x + ux * 3) > P.HW - 1;
    if (!dehors && skill(w, p, ux, uz, force || undefined)) {
      if (p.burst > 0) p.perce = 1.2;
    }
    if (!dehors && p.sk) {
      p.cdx = p.sk.ux;
      p.cdz = p.sk.uz;
    }
  }
  if (p.intent && Math.hypot(b.x - p.x, b.z - p.z) < 0.95 && b.y < 0.6 && p.kickCd <= 0) {
    const it = p.intent;
    p.intent = null;
    let ax = 0,
      az = att;
    if (it.t === 'shoot') {
      ax = gx / dg;
      az = gz / dg;
    } else if (it.t === 'pass') {
      const l = Math.hypot(it.m.x - p.x, it.m.z - p.z) || 1;
      ax = (it.m.x - p.x) / l;
      az = (it.m.z - p.z) / l;
    }
    startWind(w, p, it.t === 'shoot' ? 'shot' : it.t, ax, az, it);
    return;
  }
  if (p.sk && /crochet|retour|double|elastico|roulette/.test(p.sk.kind)) {
    p.ddx = p.sk.ux;
    p.ddz = p.sk.uz;
    move(p, p.sk.ux, p.sk.uz, 5.4, dt);
    p.cdx = p.sk.ux;
    p.cdz = p.sk.uz;
    return;
  }
  if (w.tw[T].sh && p.free < 0.5 && press < 1.7 && p.holdT < 2.4 && !p.sk) {
    const s = p.x > 0 ? -1 : 1;
    if (shieldMove(w, p, s * 0.5, 0, dt)) return;
  }
  let dx = p.dx0 || 0,
    dz = p.dz0 || att,
    l;
  if (q && press < 4) {
    const ox = q.x - p.x,
      oz = q.z - p.z;
    if (ox * dx + oz * dz > 0) {
      const s = ox * dz - oz * dx > 0 ? 1 : -1,
        k = 0.7 * (1 - press / 4),
        nx = -dz * s * k,
        nz = dx * s * k;
      dx += nx;
      dz += nz;
    }
  }
  if (Math.abs(p.x) > 20) dx -= Math.sign(p.x) * 0.7;
  l = Math.hypot(dx, dz) || 1;
  dx /= l;
  dz /= l;
  if (p.cdx == null || p.holdT < 0.02) {
    const v = Math.hypot(p.vx, p.vz);
    if (v > 2) {
      p.cdx = p.vx / v;
      p.cdz = p.vz / v;
    } else {
      p.cdx = dx;
      p.cdz = dz;
    }
  }
  const cx = p.cdx,
    cz = p.cdz,
    kt = 1 - Math.exp(-5 * dt); // trajectoire de conduite lissée
  dx = cx + (dx - cx) * kt;
  dz = cz + (dz - cz) * kt;
  l = Math.hypot(dx, dz) || 1;
  dx /= l;
  dz /= l;
  p.cdx = dx;
  p.cdz = dz;
  const rb = steerBall(w, p, dx, dz, 1);
  dx = rb[0];
  dz = rb[1];
  /* tempo : on accélère dans l'espace, on temporise quand rien n'est ouvert */
  const open = p.free > 0.85 && dz * att > 0.3,
    chased = q && press < 3.5 && (q.x - p.x) * dx + (q.z - p.z) * dz < -0.3 * press && dz * att > -0.2;
  p.sprinting = (press > w.tw[T].elance && open) || chased || p.perce > 0; // poursuivi par derrière : on accélère
  p.ddx = dx;
  p.ddz = dz;
  move(
    p,
    dx,
    dz,
    (p.perce > 0 ? ALLURES.perce : p.sprinting ? ALLURES.sprint : open || press < 3 ? ALLURES.libre : ALLURES.pose) +
      (T === 1 ? NIVEAUX.allureBallon[w.lv] : 0) +
      0.45 * w.q[T],
    dt,
  );
  p.ddx = p.cdx;
  p.ddz = p.cdz;
}

/* Envie de provoquer : le profil, la zone, l'humeur du moment et la forme. Près de son but, on ne joue pas avec le
   feu. */
function envieGeste(w, p) {
  const T = p.team,
    v = vOf(T, p.z),
    zone = v < 30 ? 0.35 : v < 46 ? 1 : 1.6;
  return (
    w.tw[T].dr * (T === 1 ? NIVEAUX.envieGeste[w.lv] : 1) * temper(p).geste * zone * humeur(w, T).geste * p.stamina
  );
}

/* Façon de tirer : piqué si le gardien est sorti, enroulé de loin, ras de terre ou en force. */
function tirVarie(w, p, dg) {
  const k = w.keepers[1 - p.team],
    sorti = P.HL - Math.abs(k.z),
    u = w.rnd();
  if (sorti > 3 && dg > 8 && dg < 24 && dg - sorti > 3.5 && u < 0.5) return { t: 'shoot', pique: true };
  if (dg > 14 && u < 0.4) return { t: 'shoot', enroule: true };
  return { t: 'shoot', ras: u > 0.7 };
}

function boxMates(w, T) {
  let n = 0;
  for (const m of w.teams[T]) if (m.line !== 'G' && Math.abs(m.x) < 8 && P.HL - m.z * ATT[T] < 14) n++;
  return n;
}

function botKick(w, p, it) {
  const T = p.team,
    att = ATT[T],
    b = w.ball;
  if (it.t === 'shoot') {
    const k = w.keepers[1 - T],
      D = Math.hypot(b.x, b.z - att * P.HL),
      lv = T === 1 ? NIVEAUX.erreurTir[w.lv] : 1,
      loin = (k.x > 0 ? -1 : 1) * (P.GW / 2 - 0.55),
      seance = w.trainTir || PLEIN,
      err = BOTERR * w.tw[T].vise * lv * (1 - 0.16 * w.q[T]) * seance.cadre;
    if (it.pique) {
      shotAt(w, p, loin * 0.6, 1.3 + w.rnd() * 0.5, 14, err, 0, true);
      return;
    }
    if (it.enroule) {
      const effet = (loin > b.x ? 1 : -1) * (att < 0 ? 1 : -1) * 60;
      shotAt(w, p, loin, 0.4 + w.rnd() * 1.4, clamp(17 + D * 0.3, 18, 23) + w.rnd() * 2, err * 0.85, effet, false);
      return;
    }
    shotAt(
      w,
      p,
      (k.x > 0 ? -1 : 1) * (P.GW / 2 - 0.55),
      it.ras ? 0.14 : 0.15 + w.rnd() * 1.5,
      (clamp(19 + D * 0.35, 20, 26) + w.rnd() * 2) * seance.force,
      BOTERR * lv * (1 - 0.16 * w.q[T]) * seance.cadre,
      0,
      false,
    );
  } else if (it.t === 'cross') {
    crossBall(w, p, w.rnd(), 2.2);
    if (w.callT > 0) w.callT = 0;
  } else if (it.t === 'pass') {
    const presse = clamp((3 - nearestOppDist(w, p)) / 2.2, 0, 1),
      base = (T === 1 ? NIVEAUX.erreurPasse[w.lv] : 1.7) * (1 - 0.2 * w.q[T]),
      sigma = base * (1 + 0.7 * presse * fragile(w, p)) * (it.appel ? SOIN : 1),
      courte = !it.lob && Math.hypot(it.m.x - p.x, it.m.z - p.z) < 15;
    if (it.lob) {
      const but = { ...it, x: it.m.x + it.m.vx * 0.1 + it.dx, z: it.m.z + it.m.vz * 0.1 + it.dz };
      passeLevee(w, p, but, sigma);
    } else if (it.appel) passeAppel(w, p, it, sigma);
    else passTo(w, p, it.m, it.lead || 0, sigma);
    if (it.appel) w.prevu = null; // c'est la réponse à l'appel : le joueur garde le ballon, il ne le remet pas aussitôt
    if (!it.appel) passeRatee(w, p);
    w.courtes[T] = courte ? w.courtes[T] + 1 : 0;
    if (it.m.isHuman) w.callT = 0;
    if (p.line !== 'D' && nearestOppDist(w, p) < 5 && w.rnd() < 0.55) p.gg = 1.8;
  } else {
    const r = rot(p.x > 0 ? 0.35 : -0.35, att, gauss(w) * 6 * D2R),
      l = Math.hypot(r[0], r[1]);
    doKick(w, p, r[0] / l, r[1] / l, 24, 30 * D2R, 0, 'clear');
    w.passFrom = null;
    w.passTarget = null;
  }
}

const pace = (d, top) => (d < 1.6 ? ALLURES.marche : d < 4.5 ? ALLURES.trot : d < 9 ? ALLURES.course : top); // marcher, trottiner, courir selon la distance à couvrir

/* Sans ballon : autour de sa place dans le bloc, chacun cherche l'endroit où il peut vraiment recevoir. */
const OFFS = [[0, 0]];

for (const r of [3.5, 7]) for (let i = 0; i < 8; i++) OFFS.push([Math.sin(i * 0.7854) * r, Math.cos(i * 0.7854) * r]);

function support(w, p, dt) {
  const T = p.team,
    att = ATT[T],
    o = w.owner && w.owner.team === T ? w.owner : null;
  p.runT -= dt;
  if (p.gg > 0) p.gg -= dt;
  const OL = w.offside ? offsideLine(w, T) : 99;
  if (p.run) {
    const r = p.run;
    r.t -= dt;
    let x = r.x,
      z = r.z,
      sp = p.vmax;
    const v = vOf(T, p.z);
    if (r.kind === 'court') sp = 5.4;
    else if (w.offside && w.passTarget !== p && v > OL - 1.1 && v < OL + 4) {
      z = zOf(T, OL - (p.run.m == null ? (p.run.m = 0.7 - w.rnd() * 0.75) : p.run.m));
      if (o && Math.abs(p.x - x) < 1) x += Math.sign(o.x - x || 1) * 3;
      sp = v > OL - 0.3 ? 4 : p.vmax * 0.93;
    } // sur la ligne : on la longe en attendant la passe
    if (r.kind === 'dos' && w.passTarget !== p && v > OL - 0.4) r.t -= dt * 3; // pas servi à temps : on revient
    if (r.t <= 0 || (w.owner && w.owner.team !== T) || Math.hypot(x - p.x, z - p.z) < 0.8) p.run = null;
    p.sprinting = sp > 5.9;
    goTo(p, x, z, sp, dt, false);
    return;
  }
  const oc = o ? Math.hypot(o.x + o.vx * 0.4 - p.x, o.z + o.vz * 0.4 - p.z) : 9,
    tight = oc < 5;
  p.supT = (p.supT || 0) - dt * (tight ? 3 : 1);
  if (p.supT <= 0 || p.sx == null) {
    p.supT = 0.34 + w.rnd() * 0.24;
    home(w, p, _h);
    const hx = _h.x,
      hz = _h.z;
    let bs = -9;
    const bx = o ? o.x + o.vx * 0.3 : w.ball.x,
      bz = o ? o.z + o.vz * 0.3 : w.ball.z,
      ia = w.ia[T],
      presse = o && nearestOppDist(w, o) < 3.4,
      vBal = vOf(T, bz);
    let garde = false;
    if (ia && vBal > 32 && p.line !== 'A') {
      let n = 0;
      for (const m of w.teams[T]) if (m !== p && m.line !== 'G' && vOf(T, m.z) < vBal - 5) n++;
      garde = n < 2;
    } // couverture : toujours deux joueurs derrière le ballon
    for (const f of OFFS) {
      const x = clamp(hx + f[0] * (p.line === 'D' ? 0.6 : 1), -P.HW + 1.2, P.HW - 1.2),
        z = clamp(hz + f[1] * (p.line === 'D' ? 0.5 : 1), -P.HL + 4, P.HL - 3.5),
        v = vOf(T, z);
      if (v > OL - 2.4) continue;
      const d = Math.hypot(x - bx, z - bz);
      let s =
        0.5 * passP(w, T, bx, bz, x, z, null) +
        3 * worth(T, x, z) +
        0.035 * Math.min(7, spaceAt(w, T, x, z)) -
        0.018 * Math.hypot(f[0], f[1]) -
        0.012 * Math.hypot(x - p.x, z - p.z);
      if (d < 7) s -= (7 - d) * 0.09;
      if (d > 24) s -= (d - 24) * 0.02;
      if (ia) {
        if (presse && d > 6.5 && d < 14) s += w.tw[T].tri * (1 - Math.abs(d - 10) / 5);
        if (garde && v > vBal - 4) s -= 0.1 + 0.02 * (v - vBal + 4);
      }
      for (const m of w.teams[T])
        if (m !== p && m !== o && m.line !== 'G') {
          const e = Math.hypot(
            (m.sx != null && !m.isHuman ? m.sx : m.x) - x,
            (m.sz != null && !m.isHuman ? m.sz : m.z) - z,
          );
          if (e < 8) s -= (8 - e) * 0.045;
        }
      if (p.sx != null && Math.hypot(p.sx - x, p.sz - z) < 2) s += 0.05; // on ne change pas d'avis pour rien
      if (s > bs) {
        bs = s;
        p.nx = x;
        p.nz = z;
      }
    }
    if (bs > -9) {
      p.sx = p.nx;
      p.sz = p.nz;
    } else {
      p.sx = hx;
      p.sz = zOf(T, Math.min(vOf(T, hz), OL - 0.6));
    }
  }
  let tz = p.sz;
  if (w.offside && vOf(T, tz) > OL - 1.8) tz = zOf(T, OL - 1.8);
  const d = Math.hypot(p.sx - p.x, tz - p.z);
  goTo(
    p,
    p.sx,
    tz,
    Math.max(pace(d, ALLURES.soutien), tight ? 4.8 : 0, w.offside && vOf(T, p.z) > OL ? 5.5 : 0),
    dt,
    true,
  );
  p.sprinting = false;
}

function defend(w, p, dt) {
  const T = p.team,
    att = ATT[T],
    b = w.ball,
    o = w.owner,
    ogz = -att * P.HL;
  const db = Math.hypot(p.x - b.x, p.z - b.z);
  if (p.dort > 0) {
    // il regarde le ballon et oublie son joueur
    p.dort -= dt;
    if (p !== w.presser[T]) {
      p.ddx = p.ddz = 0;
      move(p, 0, 0, 3, dt);
      face(p, b.x, b.z, dt);
      return;
    }
  }
  if (p === w.presser[T] && o) {
    p.still = 0;
    const gx = -o.x,
      gz = ogz - o.z,
      gl = Math.hypot(gx, gz) || 1;
    if (
      !o.hands &&
      !o.shield &&
      o.holdT > 0.7 &&
      db < 2.2 &&
      w.rnd() <
        dt *
          (T === 1 ? NIVEAUX.tacle[w.lv] : 1) *
          (1 + 0.6 * w.q[T]) *
          w.tw[T].press *
          (Math.hypot(o.vx, o.vz) < 1 ? w.tw[T].still : 1)
    ) {
      lunge(p, b.x + b.vx * 0.2, b.z + b.vz * 0.2, 6, 0.5);
      return;
    }
    if (
      !o.hands &&
      db < 2 &&
      p.chT <= 0 &&
      Math.hypot(o.x - p.x, o.z - p.z) < 1.05 &&
      (o.shield || (p.x - o.x) * o.fx + (p.z - o.z) * o.fz > -0.35) &&
      w.rnd() < dt * w.tw[T].ch * (1 + 0.6 * w.q[T]) * (T === 1 ? NIVEAUX.epaule[w.lv] : 1)
    ) {
      tryCharge(w, p);
      return;
    }
    const ia = w.ia[T];
    let gx2 = gx / gl,
      gz2 = gz / gl;
    if (ia && w.menace[T] && !o.hands) {
      const a = w.menace[T],
        ex = a.x - o.x,
        ez = a.z - o.z,
        el = Math.hypot(ex, ez) || 1;
      if ((ex * gx + ez * gz) / (el * gl) > -0.1) {
        gx2 += (ex / el) * w.tw[T].omb;
        gz2 += (ez / el) * w.tw[T].omb;
        const l = Math.hypot(gx2, gz2) || 1;
        gx2 /= l;
        gz2 /= l;
      }
    } // il vient en cachant la passe la plus dangereuse
    const lu =
      ia && o.isHuman
        ? clamp(
            1 + 0.9 * (part(w, 'dri') - 0.33) - (vOf(T, o.z) < 24 ? 0.8 * Math.max(0, part(w, 'tir') - 0.33) : 0),
            0.72,
            1.4,
          )
        : 1; // il a compris si vous dribblez ou si vous tirez
    const near = vOf(T, o.z) < 22,
      so =
        lu *
        (o.hands
          ? 9
          : o.shield
            ? 0.7
            : o.isHuman
              ? (near ? 1.1 : 1.5) * w.tw[T].serre
              : near
                ? w.tw[T].so2
                : w.tw[T].so),
      ld = o.hands || !o.isHuman ? 0.7 : w.tw[T].lead; // vient au contact, plus serré près de son but
    goTo(
      p,
      o.x + gx2 * so + o.vx * ld,
      o.z + gz2 * so + o.vz * ld,
      p.vmax - (o.isHuman ? (o.sprinting ? -0.15 : 0.4) : w.tw[T].retard),
      dt,
      true,
    );
    face(p, b.x, b.z, dt);
    return;
  }
  home(w, p, _h);
  let tx = _h.x,
    tz = _h.z;
  if (p === w.cover[T] && o) {
    const gx = -o.x,
      gz = ogz - o.z,
      gl = Math.hypot(gx, gz) || 1;
    let cd = w.t - w.perte[T] < 2.6 && vOf(T, o.z) > 32 ? 1.8 : vOf(T, o.z) < 30 ? 3.6 : 6;
    /* prise à deux : porteur dos au jeu, collé à la touche, ou qui vient de rater son contrôle */
    if (w.ia[T] && !o.hands && o.line !== 'G') {
      const dos = (o.fx * gx + o.fz * gz) / gl < -0.2,
        bord = Math.abs(o.x) > 17.5,
        mal = o.holdT < 0.8 && Math.hypot(b.x - o.x, b.z - o.z) > 0.9;
      if ((dos || bord || mal) && (w.duoT[T] > w.t || w.rnd() < dt * w.tw[T].duo * 3)) {
        if (!(w.duoT[T] > w.t)) w.duoT[T] = w.t + 1.4;
        const s = p.x > o.x ? 1 : -1;
        tx = o.x + s * 1.5 + o.vx * 0.4;
        tz = o.z + (gz / gl) * 1.1 + o.vz * 0.4;
        goTo(p, tx, tz, p.vmax - 0.3, dt, true);
        face(p, b.x, b.z, dt);
        return;
      }
    }
    tx = o.x + (gx / gl) * cd;
    tz = o.z + (gz / gl) * cd;
  } else {
    // marquage de zone
    const danger = vOf(T, b.z) < 34;
    let m = p.mk && p.mkT > w.t && p.mk !== o ? p.mk : null;
    if (w.ia[T]) m = p.mk && p.mk !== o ? p.mk : null;
    else if (!m) {
      let bd = danger ? 12 : 8.5;
      for (const a of w.teams[1 - T]) {
        if (a === o || a.line === 'G') continue;
        let d = Math.hypot(a.x - tx, a.z - tz);
        for (const q of w.teams[T])
          if (q !== p && q.mk === a && q.mkT > w.t) {
            d += 7;
            break;
          }
        if (d < bd) {
          bd = d;
          m = a;
        }
      }
      p.mk = m;
      p.mkT = w.t + 0.9 + w.rnd() * 0.5;
    } // un attaquant, un défenseur : le marquage tient une seconde
    if (m) {
      const gx = -m.x,
        gz = ogz - m.z,
        gl = Math.hypot(gx, gz) || 1;
      const md = (T === 1 ? NIVEAUX.marquage[w.lv] : 1) * (1 - 0.2 * w.q[T]) * (danger ? w.tw[T].md : 2.6),
        kk = danger ? 0.88 : 0.7;
      let mx = m.x + m.vx * w.tw[T].devine + (gx / gl) * md,
        mz = m.z + m.vz * w.tw[T].devine + (gz / gl) * md;
      if (w.ia[T]) {
        const ex = b.x - m.x,
          ez = b.z - m.z,
          el = Math.hypot(ex, ez) || 1,
          k = w.tw[T].anti * Math.min(1, el / 12) * (m.run ? 0.3 : 1);
        mx += (ex / el) * (md * 0.6 + 0.05 * el) * k;
        mz += (ez / el) * (md * 0.6 + 0.05 * el) * k;
      } // entre l'homme et son but, un pas dans la ligne de passe
      tx = tx * (1 - kk) + mx * kk;
      tz = tz * (1 - kk) + mz * kk;
    }
  }
  if (p.line === 'D' && p !== w.cover[T] && vOf(T, b.z) > 17) {
    const hv = vOf(T, _h.z) - w.tw[T].sag,
      bv = vOf(T, b.z) - 6;
    tz = zOf(T, Math.max(vOf(T, tz), Math.min(hv, bv)));
  } // la défense tient sa ligne au lieu de reculer avec l'attaquant
  {
    const near = Math.hypot(p.x - b.x, p.z - b.z) < 11;
    goTo(
      p,
      tx,
      tz,
      near
        ? w.tw[T].suivi + (T === 1 ? VIGILANCE[w.lv] : 0)
        : pace(Math.hypot(tx - p.x, tz - p.z), ALLURES.replacement),
      dt,
      true,
    );
  }
}

function aiField(w, p, dt) {
  const T = p.team,
    o = w.owner;
  if (p.acro) return;
  if (p.recoverT > 0) {
    p.recoverT -= dt;
    move(p, 0, 0, 3, dt);
    return;
  }
  if (p.commitT > 0) {
    p.commitT -= dt;
    goTo(p, p.cx, p.cz, 7.2, dt, false);
    if (p.commitT <= 0) p.recoverT = 0.8;
    return;
  }
  if (o === p) {
    carrier(w, p, dt);
    return;
  }
  p.sprinting = false;
  if (!o) {
    if (
      w.passTarget === p ||
      (p === w.chaser[T] && (!w.passTarget || w.passTarget.team !== T)) ||
      (w.passTarget && w.passTarget.team !== T && Math.hypot(p.x - w.ball.x, p.z - w.ball.z) < 2.5)
    ) {
      const t = intercept(w, p, p.vmax),
        air = w.ball.y > 1 || w.ball.vy > 2.5;
      goTo(p, t.x, t.z, air ? Math.min(p.vmax, brake(p, t)) : p.vmax, dt, air);
      return;
    }
    if (w.possTeam === T) support(w, p, dt);
    else defend(w, p, dt);
    return;
  }
  if (o.team === T) support(w, p, dt);
  else defend(w, p, dt);
}

export { aiField, botKick, pace, steerBall };
