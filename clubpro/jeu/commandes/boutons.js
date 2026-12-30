/* Place et taille des boutons, selon le sens de l’écran. */
import { BOUTONS_PLACE } from '../reglages/interface.js';
import { $, cl } from '../partie/base.js';
import { C } from '../partie/sauvegarde.js';

export const BD = BOUTONS_PLACE;
export const ori = () => (innerWidth > innerHeight ? 'L' : 'P');
export function layout() {
  const o = (C.btn && C.btn[ori()]) || {},
    k = C.bs || 1;
  for (const id in BD) {
    const z = BD[id][2] * k,
      bord = 14 + (BD[id][0] - 14) * k,
      [r, b] = o[id] || [C.left ? innerWidth - bord - z : bord, 10 + (BD[id][1] - 10) * k],
      e = $(id);
    e.style.width = e.style.height = z + 'px';
    e.style.right = cl(r, 0, innerWidth - z) + 'px';
    e.style.bottom = cl(b, 0, innerHeight - z) + 'px';
    e.style.fontSize = (id === 'bSprint' || id === 'bSkill' ? 14 : 15) * Math.sqrt(k) + 'px';
  }
  document.body.classList.toggle('lefty', !!C.left);
}
