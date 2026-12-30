/* Tir au doigt : visée glissée, effet, vignette du but. */
import { $, P, SIM, cl } from '../partie/base.js';
import { C } from '../partie/sauvegarde.js';
import { etat } from '../partie/etat.js';
import { doigts, held, mode0, sa } from './doigts.js';
import { aim, powOf } from './appuis.js';

/* Coup de pouce rapide sur le côté au moment de relâcher : effet. La visée reste celle d'avant le geste. */
let trace = [];
export function balaye() {
  const n = performance.now(),
    l = trace[trace.length - 1];
  arc = mesArc();
  doigts.eplonge = 0;
  if (!l || n - l.t > 110) return Math.abs(arc) > 0.35 && l && n - l.t < 220 ? arc * 0.9 : 0;
  {
    const a = trace.find((q) => l.t - q.t <= 130) || l,
      dy = l.y - a.y,
      vy = dy / Math.max(16, l.t - a.t);
    if (dy > 20 && vy > 0.32 && dy > Math.abs(l.x - a.x) * 1.1) {
      doigts.eplonge = cl(vy / 0.9, 0.5, 1);
      sa.on = a.on;
      sa.u = a.u;
      sa.h = a.h;
      doigts.style = a.s;
      trace = [];
      return 0;
    }
  }
  const a = trace.find((q) => l.t - q.t <= 130) || l,
    dx = l.x - a.x,
    dy = l.y - a.y,
    v = Math.abs(dx) / Math.max(16, l.t - a.t);
  trace = [];
  if (Math.abs(dx) < 20 || v < 0.32 || Math.abs(dx) < Math.abs(dy) * 1.1) return 0;
  sa.on = a.on;
  sa.u = a.u;
  sa.h = a.h;
  doigts.style = a.s;
  return cl(Math.sign(dx) * cl(0.3 + v * 0.62, 0.35, 1.15) + arc * 0.45, -1.35, 1.35);
}
/* courbure du tracé : un geste en arc de cercle donne plus d'effet qu'un geste droit */
let arc = 0;
const mesArc = () => {
  const q = trace;
  if (q.length < 5) return 0;
  const e = q[q.length - 1],
    s = q.find((z) => e.t - z.t <= 260) || q[0],
    i = q.indexOf(s),
    m = q[(i + q.length - 1) >> 1],
    ax = e.x - s.x,
    ay = e.y - s.y,
    l = Math.hypot(ax, ay);
  if (l < 26) return 0;
  return cl((((m.x - s.x) * ay - (m.y - s.y) * ax) / l / l) * 4.5, -1, 1) * (ay < 0 ? -1 : 1);
};
{
  let x0 = 0,
    y0 = 0;
  const e = $('bShoot');
  e.addEventListener('pointerdown', (q) => {
    x0 = q.clientX;
    y0 = q.clientY;
    sa.on = false;
    trace = [{ t: performance.now(), x: x0, y: y0, on: false, u: 0, h: 0.3, s: null }];
  });
  e.addEventListener('pointermove', (q) => {
    if (held.shoot < 0 || etat.editing || mode0.shoot !== 'att') return;
    trace.push({ t: performance.now(), x: q.clientX, y: q.clientY, on: sa.on, u: sa.u, h: sa.h, s: doigts.style });
    if (trace.length > 40) trace.shift();
    const dx = q.clientX - x0,
      dy = y0 - q.clientY;
    if (!sa.on && Math.hypot(dx, dy) < 9) return;
    sa.on = true;
    const m = C.man ? 1.35 : 1;
    sa.u = cl(dx / 44, -m, m);
    sa.h = cl(0.2 + (Math.max(0, dy - 4) / 46) * 1.7, 0.15, C.man ? 2.9 : 1.85);
    doigts.style = doigts.ras ? 'ras' : dy < -26 ? 'chip' : null;
  });
}
export function shotCmd() {
  const p = powOf('shoot'),
    a = aim(),
    c = { type: 'shoot', power: p, ax: a[0], az: a[1], ttl: 0.6, style: doigts.style, man: C.man };
  if (sa.on) {
    c.u = sa.u;
    c.h = sa.h;
    const sd = etat.w.dir > 0 ? -1 : 1,
      dx = sd * sa.u * 3 - etat.w.ball.x,
      dz = etat.w.dir * P.HL - etat.w.ball.z,
      l = Math.hypot(dx, dz) || 1;
    c.ax = dx / l;
    c.az = dz / l;
  }
  return c;
}
/* Vignette du but, vue du tireur : gardien, point visé, cercle où partent deux tirs sur trois. */
export const gv = $('gv');
const gc = gv.getContext('2d');
export function goalView(on) {
  const s = on ? SIM.shotPlan(etat.w, etat.w.human, { ...shotCmd(), pre: 1 }) : null;
  gv.hidden = !s || s.out;
  if (gv.hidden) return false;
  const W = gv.width,
    H = gv.height,
    k = W / 8.6,
    X = (x) => W / 2 + x * k,
    Y = (y) => H - 26 - y * k,
    sd = etat.w.dir > 0 ? -1 : 1;
  gc.clearRect(0, 0, W, H);
  gc.fillStyle = 'rgba(8,14,26,.88)';
  gc.fillRect(0, 0, W, H);
  gc.fillStyle = 'rgba(66,112,48,.75)';
  gc.fillRect(0, Y(0), W, H - Y(0));
  gc.strokeStyle = 'rgba(255,255,255,.16)';
  gc.lineWidth = 1;
  gc.beginPath();
  for (let i = -11; i < 12; i++) {
    gc.moveTo(X(i * 0.26), Y(0));
    gc.lineTo(X(i * 0.26), Y(2.1));
  }
  for (let i = 1; i < 8; i++) {
    gc.moveTo(X(-3), Y(i * 0.26));
    gc.lineTo(X(3), Y(i * 0.26));
  }
  gc.stroke();
  const g = etat.w.keepers[1];
  if (g) {
    const D = Math.abs(etat.w.dir * P.HL - etat.w.ball.z) || 1,
      q = cl(Math.abs(etat.w.dir * P.HL - g.z) / D, 0, 0.9),
      x = cl(sd * (etat.w.ball.x + (g.x - etat.w.ball.x) / (1 - q)), -4, 4);
    gc.fillStyle = '#f2b705';
    gc.beginPath();
    gc.arc(X(x), Y(1.62), 0.17 * k, 0, 7);
    gc.fill();
    gc.fillRect(X(x - 0.24), Y(1.42), 0.48 * k, 0.72 * k);
    gc.fillRect(X(x - 0.2), Y(0.7), 0.16 * k, 0.7 * k);
    gc.fillRect(X(x + 0.04), Y(0.7), 0.16 * k, 0.7 * k);
  }
  gc.strokeStyle = '#fff';
  gc.lineWidth = 5;
  gc.lineJoin = 'round';
  gc.beginPath();
  gc.moveTo(X(-3), Y(0));
  gc.lineTo(X(-3), Y(2.1));
  gc.lineTo(X(3), Y(2.1));
  gc.lineTo(X(3), Y(0));
  gc.stroke();
  const x = X(cl(s.u * 3, -4.1, 4.1)),
    y = Y(cl(s.ty, 0.05, 2.9)),
    col = s.rx < 0.75 ? '#6fdc7e' : s.rx < 1.25 ? '#ffd23c' : '#ff7a5c';
  gc.save();
  gc.beginPath();
  gc.rect(0, 0, W, H);
  gc.clip();
  gc.strokeStyle = col;
  gc.fillStyle = col + '33';
  gc.lineWidth = 4;
  gc.beginPath();
  gc.ellipse(x, y, Math.max(6, s.rx * k), Math.max(5, s.ry * k), 0, 0, 7);
  gc.fill();
  gc.stroke();
  gc.fillStyle = '#fff';
  gc.beginPath();
  gc.arc(x, y, 5, 0, 7);
  gc.fill();
  gc.restore();
  gc.font = '700 19px "Barlow Condensed",Arial,sans-serif';
  gc.textBaseline = 'middle';
  gc.fillStyle = '#fff';
  gc.textAlign = 'left';
  gc.fillText({ fin: 'PLACÉ', chip: 'PIQUÉ' }[s.style] || 'TENDU', 10, H - 12);
  gc.textAlign = 'right';
  gc.fillStyle = col;
  gc.fillText(s.why || Math.round(s.D) + ' m', W - 10, H - 12);
  return true;
}
