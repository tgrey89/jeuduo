/* Clavier, manette, et lecture de toutes les commandes à chaque image. */
import { JOYSTICK } from '../reglages/interface.js';
import { etat, inp } from '../partie/etat.js';
import { nextCam } from '../affichage/camera.js';
import { doigts, held, mode0 } from './doigts.js';
import { defending } from './appuis.js';
import { endReplay } from '../partie/ralenti.js';
import { far, jx, jy } from './joystick.js';
import { finSuite, geste, skDown, skUp } from './gestes.js';
import { BOUTONS, press, release } from './ordres.js';
import { pause } from '../partie/deroule.js';

const keys = {};
const pp = {};
const KP = { KeyJ: 'pass', KeyX: 'pass', KeyI: 'through', KeyL: 'cross', KeyK: 'shoot', Space: 'shoot' };
const typing = (e) => /INPUT|SELECT/.test(e.target.tagName);
addEventListener('keydown', (e) => {
  if (e.repeat || typing(e)) return;
  keys[e.code] = 1;
  if (etat.phase === 'replay' && e.code === 'Space') {
    endReplay();
    return;
  }
  if (etat.phase !== 'play') return;
  if (KP[e.code]) {
    press(KP[e.code]);
    e.preventDefault();
  }
  if ((e.code === 'KeyU' && held.shoot < 0) || e.code === 'KeyE') skDown();
  if (e.code === 'KeyC') nextCam();
  if (e.code === 'Escape') pause();
  if (e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => {
  keys[e.code] = 0;
  if (KP[e.code]) release(KP[e.code]);
  if (e.code === 'KeyU' || e.code === 'KeyE') skUp();
});
export function readInput() {
  let x = jx,
    y = jy,
    s = doigts.spT,
    aFond = far;
  const kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.KeyQ || keys.ArrowLeft ? 1 : 0),
    ky = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.KeyZ || keys.ArrowUp ? 1 : 0);
  if (kx || ky) {
    const l = Math.hypot(kx, ky);
    x = kx / l;
    y = ky / l;
    aFond = true;
  }
  if (keys.ShiftLeft || keys.ShiftRight) s = true;
  for (const g of navigator.getGamepads ? navigator.getGamepads() : []) {
    if (!g) continue;
    const a = g.axes[0] || 0,
      b = g.axes[1] || 0;
    if (Math.hypot(a, b) > 0.18) {
      x = a;
      y = b;
      aFond = Math.hypot(a, b) > JOYSTICK.MANETTE;
    }
    {
      const u = g.axes[2] || 0,
        v = g.axes[3] || 0;
      if (Math.hypot(u, v) > 0.6 && etat.w && etat.w.owner === etat.w.human) {
        if (!pp.sd) {
          doigts.sg = doigts.sg && doigts.suite ? doigts.sg : { fx: etat.w.human.fx, fz: etat.w.human.fz, t: 0 };
          doigts.sg.neuf = true;
          pp.sd = true;
          pp.su = u;
          pp.sv = v;
          geste(u * 20, v * 20);
        } else if (u * pp.su + v * pp.sv < 0.3) {
          pp.su = u;
          pp.sv = v;
          geste(u * 20, v * 20);
        }
      } else pp.sd = false;
    }
    const B = (i) => !!(g.buttons[i] && g.buttons[i].pressed);
    if (B(7)) s = true;
    {
      const v = B(6);
      if (v && !pp.sk) skDown();
      if (!v && pp.sk) skUp();
      pp.sk = v;
    }
    if (held.shoot >= 0) doigts.style = B(4) ? 'chip' : B(5) ? 'fin' : doigts.style;
    for (const [k, v] of [
      ['pass', B(0)],
      ['shoot', B(1)],
      ['cross', B(2)],
      ['through', B(3)],
    ]) {
      if (v && !pp[k]) press(k);
      if (!v && pp[k]) release(k);
      pp[k] = v;
    }
    break;
  }
  inp.mx = doigts.rgt[0] * x - doigts.fwd[0] * y;
  inp.mz = doigts.rgt[1] * x - doigts.fwd[1] * y;
  inp.sprint = s;
  inp.course = aFond;
  if (held.shoot >= 0 && (keys.KeyU || keys.KeyO)) doigts.style = keys.KeyO ? 'chip' : 'fin';
  const d = defending();
  if (doigts.suite && performance.now() - doigts.sg.t > 190) finSuite();
  inp.shield =
    doigts.skAt >= 0 &&
    !doigts.sg.bouge &&
    performance.now() - doigts.skAt > 220 &&
    !!etat.w &&
    etat.w.owner === etat.w.human;
  /* jauge en cours, ballon au pied : l'adversaire doit insister un peu plus pour le prendre */
  inp.appui = !!etat.w && etat.w.owner === etat.w.human && BOUTONS.some(([, k]) => held[k] >= 0 && mode0[k] === 'att');
  inp.contain = held.pass >= 0 && mode0.pass === 'def' && d;
  inp.rush = held.through >= 0 && mode0.through === 'def' && d;
}
