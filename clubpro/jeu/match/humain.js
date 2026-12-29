/* Joueur de champ dirigé par l’humain. */
import { ATT, P, clamp } from './base.js';
import { brake, intercept } from './ballon.js';
import { face, goTo, move } from './deplacement.js';
import { shieldMove } from './duels.js';
import { steerBall } from './bots.js';
import { humanKeeper } from './gardien.js';

/* ---------- Joueur humain ---------- */
/* À bout de souffle : plus de sprint avant d'avoir un peu récupéré, et la course normale ralentit aussi. */
const TROT = 5.6; // m/s : course sans sprint
const VIDE = 0.03; // souffle sur 1 : le sprint s'arrête
const REPRISE = 0.14; // souffle sur 1 : le sprint redevient possible
const FATIGUE = 0.26; // souffle sur 1 au-dessous duquel la fatigue se fait sentir
const LOURD = 0.24; // part de vitesse perdue, souffle vide
const fatigueDe = (h) => clamp(1 - h.stamina / FATIGUE, 0, 1);

function controlHuman(w, inp, dt) {
  const h = w.human;
  if (!h) return;
  w.appuiT = inp.appui && w.owner === h ? w.appuiT + dt : 0; // depuis combien de temps il arme une passe ou un tir
  {
    const v = Math.hypot(h.vx, h.vz) * dt;
    w.hs.distM += v;
    if (h.sprinting) w.hs.sprintM += v;
    if (w.owner === h) w.hs.ballM += v;
  }
  if (h.line === 'G') {
    humanKeeper(w, h, inp, dt);
    return;
  }
  if (h.acro) return;
  if (h.commitT > 0) {
    h.commitT -= dt;
    goTo(h, h.cx, h.cz, 7.2, dt, false);
    if (h.commitT <= 0) h.recoverT = 0.75;
    return;
  }
  let dx = 0,
    dz = 0;
  const m = Math.hypot(inp.mx, inp.mz);
  if (m > 0.12) {
    const mm = Math.min(1, m);
    dx = (inp.mx / m) * mm;
    dz = (inp.mz / m) * mm;
  }
  if (h.recoverT > 0) {
    h.recoverT -= dt;
    move(h, dx, dz, 3, dt);
    h.ddx = dx;
    h.ddz = dz;
    return;
  }
  w.rush = !!inp.rush && !!w.owner && w.owner.team !== h.team;
  if (
    inp.contain &&
    w.owner &&
    w.owner.team !== h.team &&
    !w.owner.hands &&
    Math.hypot(w.owner.x - h.x, w.owner.z - h.z) < 14
  ) {
    // contenir : se placer entre le porteur et le but
    const o = w.owner,
      gx = -o.x,
      gz = -ATT[h.team] * P.HL - o.z,
      gl = Math.hypot(gx, gz) || 1,
      sx = m > 0.12 ? dx * 1.3 : 0,
      sz = m > 0.12 ? dz * 1.3 : 0;
    h.sprinting = false;
    goTo(
      h,
      o.x + (gx / gl) * 2.1 + o.vx * 0.35 + sx,
      o.z + (gz / gl) * 2.1 + o.vz * 0.35 + sz,
      inp.sprint ? 6.8 : 5.8,
      dt,
      true,
    );
    face(h, w.ball.x, w.ball.z, dt * 2);
    h.stamina = clamp(h.stamina + 0.02 * dt, 0, 1);
    return;
  }
  if (inp.shield && w.owner === h && !h.wind && !h.sk && w.mode === 'play' && shieldMove(w, h, dx, dz, dt)) {
    h.stamina = clamp(h.stamina - 0.05 * dt, 0, 1);
    return;
  }
  if (h.sk) {
    const k = h.sk;
    if (k.kind === 'crochet' || k.kind === 'retour') {
      dx = k.ux;
      dz = k.uz;
    } else if (k.kind === 'pont') {
      dx = k.ux;
      dz = k.uz;
      inp = { ...inp, sprint: true };
    } else if (k.kind === 'elastico') {
      const u = 1 - k.t / k.T,
        s = u < 0.3 ? -0.4 : 1;
      dx = k.ux * s + k.f0x * 0.3;
      dz = k.uz * s + k.f0z * 0.3;
    } // extérieur puis intérieur du pied
    else if (k.kind === 'double') {
      const u = 1 - k.t / k.T;
      if (u < 0.34) {
        dx = k.f0x * 0.5;
        dz = k.f0z * 0.5;
      } else {
        dx = k.ux + k.f0x * 0.25;
        dz = k.uz + k.f0z * 0.25;
      }
    } else if (k.kind === 'roulette') {
      const u = 1 - k.t / k.T;
      const s = 0.45 + 0.55 * u;
      dx = k.ux * s + k.f0x * 0.45;
      dz = k.uz * s + k.f0z * 0.45;
    } else if (k.kind === 'talonnade' || k.kind === 'foulard') {
      dx = k.kind === 'foulard' ? k.ux : h.fx;
      dz = k.kind === 'foulard' ? k.uz : h.fz;
      inp = { ...inp, sprint: true };
    } else {
      dx *= 0.55;
      dz *= 0.55;
    }
  }
  if (h.stamina <= VIDE) h.aBout = true;
  else if (h.stamina > REPRISE) h.aBout = false;
  h.sprinting = !!inp.sprint && !h.aBout && m > 0.5;
  let vmax = h.sprinting ? h.vmax : TROT * (1 - LOURD * fatigueDe(h));
  if (w.owner === h) vmax *= 0.93;
  if (!w.owner && w.mode === 'play' && h.kickCd <= 0 && w.ball.y < 2) {
    // aide au contrôle : la course converge vers le ballon qui arrive
    const mineP = w.passTarget === h,
      t = intercept(w, h, h.vmax),
      bx = t.x - h.x,
      bz = t.z - h.z,
      d = Math.hypot(bx, bz);
    if (d > 0.15 && d < (mineP ? 14 : 4)) {
      const idle = m <= 0.12,
        al = idle ? 1 : (dx * bx + dz * bz) / (d * Math.hypot(dx, dz));
      if (idle ? mineP : al > 0.35) {
        const k = idle ? 1 : mineP ? 0.75 : 0.55,
          q = Math.min(1, d / 0.8, w.ball.y > 1 ? brake(h, t) / vmax : 1),
          mm = idle ? q : Math.hypot(dx, dz);
        dx += ((bx / d) * mm - dx) * k;
        dz += ((bz / d) * mm - dz) * k;
        if (mineP) vmax = Math.max(vmax, 6.4);
      }
    }
  }
  if (h.wind) vmax = Math.min(vmax, 4.5);
  if (w.cmd && w.owner === h && !h.wind) {
    const b = w.ball,
      bx = b.x - h.x,
      bz = b.z - h.z,
      d = Math.hypot(bx, bz);
    if (d > 1.1) {
      dx = bx / d;
      dz = bz / d;
      vmax = Math.max(vmax, h.vmax) * 1.04;
    }
  }
  if (w.owner === h && !w.cmd && !h.wind && m > 0.3 && Math.hypot(w.ball.x - h.x, w.ball.z - h.z) > 1.5) {
    const l = Math.hypot(dx, dz),
      r = steerBall(w, h, dx / l, dz / l, 0.7);
    h.ddx = dx;
    h.ddz = dz;
    move(h, r[0] * l, r[1] * l, vmax, dt);
  } else {
    move(h, dx, dz, vmax, dt);
    h.ddx = dx;
    h.ddz = dz;
  }
  h.stamina = clamp(
    h.stamina +
      (h.sprinting ? (w.feu[h.team] > 0 ? 0 : -0.078 + 0.005 * w.attr.stam) : w.feu[h.team] > 0 ? 0.09 : 0.05) * dt,
    0,
    w.train ? 1 : 1 - (0.42 - 0.03 * w.attr.stam) * Math.min(1, w.clock / (2 * w.halfLen)),
  );
}

export { controlHuman, fatigueDe };
