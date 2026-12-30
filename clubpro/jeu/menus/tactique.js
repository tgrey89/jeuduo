/* Système de jeu et consigne. */
import { $, SIM } from '../partie/base.js';
import { C, save } from '../partie/sauvegarde.js';
import { etat } from '../partie/etat.js';

const SYST = {
  '2-3-2': 'Équilibré : deux pointes et des couloirs tenus.',
  '3-3-1': 'Solide : trois derrière, une seule pointe.',
  '3-2-2': 'Axe fermé, deux pointes, couloirs plus ouverts.',
  '2-4-1': 'Maîtrise du milieu, un meneur derrière la pointe.',
  '2-2-3': 'Offensif : deux ailiers et une pointe, milieu dégarni.',
};
const CONS = {
  '': ['Équilibre', 'ni trop haut, ni trop bas'],
  possession: ['Possession', 'on garde, passes courtes'],
  contre: ['Contre', 'on attend, puis on part vite'],
  pressing: ['Pressing', 'on presse haut, en laissant des espaces derrière'],
  direct: ['Direct', 'on joue long et on tire tôt'],
  bloc: ['Bloc bas', 'on défend près du but'],
};
export function fillTac(a, b, t) {
  $(a).innerHTML = Object.keys(SYST)
    .map((k) => `<button type="button" data-v="${k}" aria-pressed="${C.sys === k}">${k}</button>`)
    .join('');
  $(b).innerHTML = Object.entries(CONS)
    .map(([k, v]) => `<button type="button" data-v="${k}" aria-pressed="${(C.sty || '') === k}">${v[0]}</button>`)
    .join('');
  $(t).textContent = SYST[C.sys] + ' Consigne : ' + CONS[C.sty || ''][1] + '.';
  const go = (k, e) => {
    const q = e.target.closest('button');
    if (!q) return;
    C[k] = q.dataset.v;
    save();
    if (etat.w && !etat.w.train) SIM.tactique(etat.w, 0, { sys: C.sys, sty: C.sty });
    fillTac(a, b, t);
  };
  $(a).onclick = (e) => go('sys', e);
  $(b).onclick = (e) => go('sty', e);
}
