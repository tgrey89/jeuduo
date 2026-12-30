/* Ralenti : enregistrement des dernières secondes, début et fin. */
import { $, cl } from './base.js';
import { C } from './sauvegarde.js';
import { etat } from './etat.js';
import { gv } from '../commandes/visee.js';
import { gclip } from '../affichage/pose.js';

/* instant de la touche de balle dans la foulée, pour que le pied soit au ballon à ce moment-là */
export const touchOf = (p) =>
  etat.w.owner !== p || p.hands || etat.w.ball.y > 0.4
    ? 0
    : p.cutT > 0 || p.ctlT > 0
      ? 1
      : p.isHuman
        ? Math.max(0, Math.cos((p.dph || 0) * 6.283)) ** 6 * (Math.hypot(p.vx, p.vz) > 0.8 ? 1 : 0)
        : cl((p.touchCd - 0.12) / 0.14, 0, 1);
export const HIST = [];
let recT = 0;
export const histClear = () => {
  while (HIST.length) POOL.push(HIST.pop());
};
export const NOMG = {
  crochet: 'Crochet',
  retour: 'Demi-tour',
  pont: 'Grand pont',
  passement: 'Passement de jambes',
  feinte: 'Feinte',
  elastico: 'Élastico',
  roulette: 'Roulette',
  talonnade: 'Talonnade',
  foulard: 'Coup du foulard',
  double: 'Double contact',
};
export const SKN = [
  '',
  'crochet',
  'retour',
  'pont',
  'passement',
  'feinte',
  'elastico',
  'roulette',
  'talonnade',
  'foulard',
  'double',
];
const POOL = [];
const shot = () => {
  const r = POOL.pop() || {
    b: new Float32Array(3),
    p: Array.from({ length: 16 }, () => new Float32Array(42)),
    k: null,
    goal: 0,
  };
  r.k = null;
  r.goal = 0;
  r.b[0] = etat.w.ball.x;
  r.b[1] = etat.w.ball.y;
  r.b[2] = etat.w.ball.z;
  const P = etat.w.players;
  for (let i = 0; i < P.length; i++) {
    const p = P[i],
      a = r.p[i];
    a[0] = p.x;
    a[1] = p.z;
    a[2] = p.vx;
    a[3] = p.vz;
    a[4] = p.fx;
    a[5] = p.fz;
    a[6] = p.commitT > 0 ? 1 : 0;
    a[7] = p.lean;
    a[8] = p.hands ? 1 : 0;
    a[9] = p.throwing ? 1 : 0;
    a[10] = p.jumpT > 0 ? p.jumpT : 0;
    a[11] = p.fallT > 0 ? 1 : 0;
    a[12] = p.sk ? SKN.indexOf(p.sk.kind) : 0;
    a[13] = p.stag > 0 ? 1 : 0;
    a[14] = p.sgx;
    a[15] = p.sgz;
    a[16] = p.chA > 0 ? 1 : 0;
    a[17] = p.shield ? 1 : 0;
    a[18] = touchOf(p);
    a[34] = p.tap || 0;
    a[35] = p.ap || 0;
    a[36] = p.apx || 0;
    a[37] = p.apz || 0;
    if (p.sk) {
      a[19] = 1 - p.sk.t / p.sk.T;
      a[20] = p.sk.side;
    }
    const v = p.dv;
    a[21] = v ? 1 : 0;
    if (v) {
      a[22] = v.s;
      a[23] = v.gx;
      a[24] = v.gy;
      a[25] = v.hx;
      a[26] = v.hy;
      a[27] = v.A;
      a[28] = v.ext;
      a[29] = v.ph;
      a[30] = v.r || 0;
      a[31] = v.pris ? 1 : 0;
      a[32] = v.ph ? 1 : Math.min(1, v.t / v.D);
      a[33] = v.type === 'face' || v.type === 'haut' ? 1 : 0;
      a[38] = gclip(v);
    }
    a[39] = p.acro ? (p.acro.k === 'retourne' ? 1 : 2) : 0;
    a[40] = p.acro ? p.acro.dy : 0;
    a[41] = p.chestT > 0 ? 1 : 0;
  }
  return r;
};
export function record(dt) {
  recT += dt;
  if (recT < 1 / 40) return;
  recT = 0;
  HIST.push(shot());
  if (HIST.length > 300) POOL.push(HIST.shift());
}
export function startReplay() {
  let e = HIST.length;
  for (let i = HIST.length - 1; i > 0; i--)
    if (HIST[i].goal) {
      e = Math.min(HIST.length, i + 34);
      break;
    }
  const a = Math.max(0, e - (+C.len > 60 ? 135 : 84)),
    gx = HIST[Math.max(0, e - 60)].b[0];
  etat.rp = { h: HIST.slice(a, e), t: 0, cx: gx > 0 ? -1 : 1, side: etat.w.inGoal || 1, last: -1 };
  if (etat.rp.h.length < 30) {
    etat.rp = null;
    return;
  }
  etat.phase = 'replay';
  etat.snap = true;
  etat.figs.forEach((f) => {
    f.act = null;
    f.kp = 0;
    f.fx.dk = 0;
    f.fx.ac = f.fx.ch = f.fx.sp = f.fx.fp = false;
  });
  $('rep').hidden = false;
  $('pad').hidden = true;
  $('rad').hidden = $('bal').hidden = true;
  $('tag').hidden = gv.hidden = true;
}
export function endReplay() {
  etat.rp = null;
  etat.phase = 'play';
  etat.snap = true;
  histClear();
  $('rep').hidden = true;
  $('pad').hidden = $('rad').hidden = $('tag').hidden = false;
  etat.w.modeT = 0;
  etat.figs.forEach((f) => {
    f.act = null;
    f.kp = 0;
    f.fx.dk = 0;
    f.fx.ac = f.fx.ch = f.fx.sp = f.fx.fp = false;
  });
}
