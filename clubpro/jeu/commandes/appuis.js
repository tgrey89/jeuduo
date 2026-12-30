/* Ce que partagent tous les boutons : appui, relâchement, direction visée, dosage, mot affiché. */
import { $, SIM } from '../partie/base.js';
import { C } from '../partie/sauvegarde.js';
import { etat, inp } from '../partie/etat.js';
import { doigts, held } from './doigts.js';
import { layout, ori } from './boutons.js';

export const aim = () => {
  const m = Math.hypot(inp.mx, inp.mz);
  return m > 0.2 ? [inp.mx / m, inp.mz / m] : [etat.w.human.fx, etat.w.human.fz];
};
export const defending = () =>
  etat.w &&
  (etat.w.human.line === 'G'
    ? !(etat.w.owner && etat.w.owner.team === 0) &&
      (etat.w.mode === 'play' || (etat.w.restart && etat.w.restart.type === 'penalty'))
    : !etat.w.train && etat.w.mode === 'play' && !SIM.ballonPour(etat.w, 0));
export const DEFK = { shoot: 'poke', cross: 'slide' };
export let motT = 0;
export let motS = '';
export const mot = (s) => {
  motS = s;
  motT = performance.now() + 900;
};
const FULL = 850;
export const powOf = (k) =>
  Math.min(1, Math.max(0, performance.now() - held[k] - 40) / (doigts.ras && k === 'shoot' ? 680 : FULL));
export const bind = (id, d, u) => {
  const el = $(id);
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (etat.editing) {
      const q = el.getBoundingClientRect();
      doigts.drag = { id, x: e.clientX, y: e.clientY, r: innerWidth - q.right, b: innerHeight - q.bottom };
      try {
        el.setPointerCapture(e.pointerId);
      } catch (_) {}
      return;
    }
    el.classList.add('down');
    try {
      el.setPointerCapture(e.pointerId);
    } catch (_) {}
    d();
  });
  el.addEventListener('pointermove', (e) => {
    if (!doigts.drag || doigts.drag.id !== id) return;
    C.btn = C.btn || {};
    const o = (C.btn[ori()] = C.btn[ori()] || {});
    o[id] = [doigts.drag.r - (e.clientX - doigts.drag.x), doigts.drag.b - (e.clientY - doigts.drag.y)];
    layout();
  });
  const f = (e) => {
    doigts.drag = null;
    if (!el.classList.contains('down')) return;
    el.classList.remove('down');
    u();
  };
  el.addEventListener('pointerup', f);
  el.addEventListener('pointercancel', f);
  el.addEventListener('lostpointercapture', f);
};
