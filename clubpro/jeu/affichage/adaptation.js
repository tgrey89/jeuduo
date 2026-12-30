/* Qualité automatique : l’image s’allège quand le téléphone ne suit pas. */
import { C, save } from '../partie/sauvegarde.js';
import { etat } from '../partie/etat.js';
import { COARSE, post } from './scene.js';
import { rendu, setQ } from './qualite.js';
import { fillMenu } from '../menus/menu.js';

let qf = C.qf || 0;
let qT = 0;
let qN = 0;
let qL = 0;
let qW = 0;
let mN = 0;
let mL = 0;
let renduBaisse = false; // annoncé à la pause ou à la fin du match, jamais en pleine action
export const avisRendu = () =>
  renduBaisse ? '<p>Le rendu réaliste ralentissait le jeu sur ce téléphone : rendu standard activé.</p>' : '';
export function quality(raw) {
  const cap = etat.capMs || 33.33;
  if (raw > 300) return;
  qT += raw;
  qN++;
  mN++;
  if (raw > cap * 1.45) {
    qL++;
    mL++;
  }
  if (qW > 0) qW += raw;
  if (qW > 0 && (etat.w.mode !== 'play' || qW > 5000)) {
    qW = 0;
    if (post.on && COARSE) {
      C.rendu = '1';
      save();
      rendu();
      fillMenu();
      renduBaisse = true;
      qT = qN = qL = 0;
      return;
    }
    if (etat.ql < 4) {
      setQ(etat.ql + 1);
      if (C.up) {
        C.qf = qf = etat.ql;
        C.up = 0;
      }
      C.ql = etat.ql;
      save();
    }
    qT = qN = qL = 0;
    return;
  }
  if (qT < 2500) return;
  const bad = qT / qN > cap * 1.12 || qL / qN > 0.05;
  qT = qN = qL = 0;
  if (bad && !qW && etat.ql < 4) qW = 1;
}
/* fin de match : si tout était fluide, on tentera un cran de mieux au prochain */
export function qEnd() {
  if (mN > 1200 && mL / mN < 0.008 && etat.ql > qf) {
    C.ql = etat.ql - 1;
    C.up = 1;
    save();
  }
  mN = mL = 0;
}
