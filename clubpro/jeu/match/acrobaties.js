/* Retourné et tête plongeante. */
import { ATT, P, clamp, ev } from './base.js';
import { stepBall } from './ballon.js';
import { shotAt } from './passes.js';
import { shotPlan } from './frappes.js';
import { ballonPour } from './possession.js';
import { isOffside } from './arrets.js';

/* ---------- Gestes acrobatiques ----------
 Retourné et tête plongeante. Ils partent seuls quand on tire (TIR gardé pour un ballon en l'air, ou choix du bot), si le ballon doit
 passer au bon endroit au moment du contact. Le corps est engagé : si le ballon n'est pas au rendez-vous, le geste est manqué et le joueur est au sol.
 T : instant du contact, D : durée relevé compris (mêmes durées que les clips), h : hauteur du contact, av : distance du ballon devant le bassin. */
const ACRO = {
    retourne: { T: 0.33, D: 1.6, h: 1.88, bas: 1.45, haut: 2.05, av: 0.25, but: 15, rate: 0.3, err: 6.5, v: 16.5 },
    plongeante: { T: 0.32, D: 1.7, h: 1.08, bas: 0.55, haut: 1.32, av: 0.8, but: 17, rate: 0.14, err: 4.6, v: 15 },
  },
  _ac = { x: 0, y: 0, z: 0 };

function acrobatie(w) {
  const b = w.ball;
  if (w.owner || w.mode !== 'play' || w.so || (b.y < 0.45 && b.vy < 3) || b.y > 6 || Math.abs(b.z) < P.HL - 20) return;
  const hv = Math.hypot(b.vx, b.vz);
  if (hv < 2.5 || hv > 21) return;
  const T = b.z * ATT[0] > 0 ? 0 : 1,
    gz = ATT[T] * P.HL;
  let vu = false;
  for (const p of w.teams[T]) {
    if (
      p.line === 'G' ||
      p.acro ||
      p.wind ||
      p.throwing ||
      p === w.lastKicker ||
      p.fallT > 0 ||
      p.recoverT > 0 ||
      p.commitT > 0 ||
      p.stag > 0 ||
      p.beat > 0 ||
      p.jumpT > 0 ||
      p.kickCd > 0
    )
      continue;
    if (p.isHuman ? !(w.cmd && w.cmd.type === 'shoot' && ballonPour(w, T)) : p.acK === w.kickId) continue;
    if (Math.hypot(b.x - p.x, b.z - p.z) > 9) continue;
    if (!vu) {
      vu = true;
      Object.assign(_ac, b);
      for (let i = 0; i < 30; i++) stepBall(_ac, 0.011);
    }
    const a = _ac,
      D = Math.hypot(a.x, gz - a.z) || 1,
      ux = -a.x / D,
      uz = (gz - a.z) / D;
    if (D > 17 || (gz - a.z) * ATT[T] < 1.5) continue;
    let k = null,
      cx = 0,
      cz = 0,
      fx = 0,
      fz = 0;
    const qx = p.x + p.vx * 0.33,
      qz = p.z + p.vz * 0.33;
    if (
      a.y >= ACRO.retourne.bas &&
      a.y <= ACRO.retourne.haut &&
      D < ACRO.retourne.but &&
      p.fx * ux + p.fz * uz < -0.1
    ) {
      // dos au but, ballon à hauteur d'épaule
      fx = -ux;
      fz = -uz;
      cx = a.x - fx * ACRO.retourne.av;
      cz = a.z - fz * ACRO.retourne.av;
      if (Math.hypot(cx - p.x, cz - p.z) < 1.1 && Math.hypot(cx - qx, cz - qz) < 0.75) k = 'retourne';
    } else if (a.y >= ACRO.plongeante.bas && a.y <= ACRO.plongeante.haut) {
      // lancé vers le but, ballon trop loin pour le pied
      const dx = a.x - p.x,
        dz = a.z - p.z,
        l = Math.hypot(dx, dz) || 1;
      fx = dx / l;
      fz = dz / l;
      const e = l - ACRO.plongeante.av,
        v = p.vx * fx + p.vz * fz;
      if (
        fx * ux + fz * uz > 0.35 &&
        v > 2.6 &&
        e > 0.9 &&
        e < 2.6 &&
        e < v * 0.33 + 1 &&
        Math.hypot(a.x - qx, a.z - qz) > 0.6
      ) {
        k = 'plongeante';
        cx = p.x + fx * e;
        cz = p.z + fz * e;
      }
    }
    if (!k) continue;
    if (!p.isHuman) {
      p.acK = w.kickId;
      if (w.rnd() > (k === 'retourne' ? 0.16 : 0.45)) continue;
    } // une seule décision par ballon : le geste reste rare
    const A = ACRO[k];
    p.acro = {
      k,
      t: 0,
      T: A.T,
      D: A.D,
      x0: p.x,
      z0: p.z,
      cx,
      cz,
      bx: a.x,
      by: a.y,
      bz: a.z,
      dy: clamp(a.y - A.h, -0.4, 0.2),
      v0x: p.vx,
      v0z: p.vz,
      fait: false,
      c: p.isHuman ? w.cmd : null,
    };
    if (p.isHuman) {
      w.cmd = null;
      w.cmdStat.done++;
    }
    p.fx = fx;
    p.fz = fz;
    p.sprinting = false;
    p.sk = null;
    p.vx = (cx - p.x) / A.T;
    p.vz = (cz - p.z) / A.T;
    ev(w, 'acro', { p, k });
    return;
  }
}

function stepAcro(w, p, dt) {
  const a = p.acro,
    b = w.ball,
    A = ACRO[a.k];
  if (p.fallT > 0) {
    p.acro = null;
    return;
  }
  a.t += dt;
  if (!a.fait) {
    const u = Math.min(1, a.t / a.T);
    p.x = a.x0 + (a.cx - a.x0) * u;
    p.z = a.z0 + (a.cz - a.z0) * u;
    if (u < 1) return;
    a.fait = true;
    p.vx *= a.k === 'retourne' ? 0.25 : 0.8;
    p.vz *= a.k === 'retourne' ? 0.25 : 0.8;
    if (w.owner || w.mode !== 'play' || Math.hypot(b.x - a.bx, b.y - a.by, b.z - a.bz) > 0.42) {
      ev(w, 'acrovide', { p, k: a.k, o: !!w.owner, d: Math.hypot(b.x - a.bx, b.y - a.by, b.z - a.bz) });
      return;
    } // le ballon n'est plus là : il passe
    if (isOffside(w, p)) return;
    if (w.rnd() < (A.rate * (p.isHuman ? 1.15 - 0.05 * w.attr.shot : 1)) / p.acroPart) {
      p.kickCd = 0.4;
      ev(w, 'acrorate', { p, k: a.k });
      return;
    }
    const K = w.keepers[1 - p.team],
      lv = p.team === 1 ? [1.3, 1, 0.8][w.lv] : 1;
    let tx = (K.x > 0 ? -1 : 1) * (P.GW / 2 - 0.6),
      ty = 0.3 + w.rnd() * 1.5;
    if (a.c) {
      const s = shotPlan(w, p, a.c);
      if (!s.out) {
        tx = clamp(s.tx, -P.GW / 2 + 0.35, P.GW / 2 - 0.35);
        ty = clamp(s.ty, 0.2, P.GH - 0.3);
      }
    }
    shotAt(w, p, tx, ty, A.v + w.rnd() * 3, A.err * lv, 0, false);
    ev(w, 'acrotir', { p, k: a.k, human: p.isHuman });
    return;
  }
  const f = Math.exp(-(a.k === 'retourne' ? 6 : 3.4) * dt);
  p.vx *= f;
  p.vz *= f;
  p.x = clamp(p.x + p.vx * dt, -P.HW - 1, P.HW + 1);
  p.z = clamp(p.z + p.vz * dt, -P.HL - 1, P.HL + 1);
  if (a.t >= a.D) {
    p.acro = null;
    p.vx = p.vz = p.ix = p.iz = 0;
  }
}

export { ACRO, acrobatie, stepAcro };
