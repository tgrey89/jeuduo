/* Joystick sous le pouce. */
import { JOYSTICK } from '../reglages/interface.js';
import { $ } from '../partie/base.js';
import { C } from '../partie/sauvegarde.js';
import { etat } from '../partie/etat.js';
import { canvas } from '../affichage/scene.js';
import { doigts, held, sa } from './doigts.js';
import { endReplay } from '../partie/ralenti.js';

export let far = false;
export let jx = 0;
export let jy = 0;
let sid = null;
let sx = 0;
let sy = 0;
const stick = $('stick');
const knob = $('knob');
canvas.addEventListener('pointerdown', (e) => {
  if (etat.phase === 'replay') {
    endReplay();
    return;
  }
  if (e.isPrimary && sid !== null) relacheTout(); // seul doigt posé : l'ancien est parti sans prévenir
  if (etat.phase !== 'play' || sid !== null || (C.left ? e.clientX < innerWidth * 0.45 : e.clientX > innerWidth * 0.55))
    return;
  sid = e.pointerId;
  sx = e.clientX;
  sy = e.clientY;
  jx = jy = 0;
  stick.style.display = 'block';
  stick.style.left = sx + 'px';
  stick.style.top = sy + 'px';
  knob.style.transform = '';
  try {
    canvas.setPointerCapture(sid);
  } catch (_) {}
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== sid) return;
  let dx = e.clientX - sx,
    dy = e.clientY - sy;
  const r = JOYSTICK.RAYON,
    d = Math.hypot(dx, dy);
  far = d > r * (far ? JOYSTICK.RELACHE : JOYSTICK.A_FOND);
  stick.style.borderColor = far ? '#f2b705' : '';
  if (d > r) {
    dx *= r / d;
    dy *= r / d;
    if (d > r * 2) {
      sx += (e.clientX - sx) * (1 - (r * 2) / d);
      sy += (e.clientY - sy) * (1 - (r * 2) / d);
      stick.style.left = sx + 'px';
      stick.style.top = sy + 'px';
    }
  }
  jx = dx / r;
  jy = dy / r;
  knob.style.transform = `translate(${dx}px,${dy}px)`;
});
function lacheJoystick() {
  far = false;
  stick.style.borderColor = '';
  sid = null;
  jx = jy = 0;
  stick.style.display = 'none';
}
const su = (e) => {
  if (e.pointerId === sid) lacheJoystick();
};
/* Oublie tous les doigts, sans lancer l'action des boutons lâchés. perdus : seulement ceux des boutons encore marqués. */
export function relacheTout(perdus) {
  const marques = [...document.querySelectorAll('#pad .btn.down')];
  if (sid !== null) lacheJoystick();
  if (perdus && !marques.length) return;
  for (const b of marques) b.classList.remove('down');
  for (const k in held) held[k] = -1;
  doigts.spT = false;
  doigts.skAt = -1;
  doigts.suite = doigts.fleches = '';
  sa.on = false;
  doigts.drag = null;
}
canvas.addEventListener('pointerup', su);
canvas.addEventListener('pointercancel', su);
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => e.preventDefault());
