/* Définition de l’image, ombres et effets selon le rendu choisi. */
import { QUALITES as QL } from '../reglages/lumiere.js';
import { $ } from '../partie/base.js';
import { C } from '../partie/sauvegarde.js';
import { etat } from '../partie/etat.js';
import { COARSE, R, cam, fls, key, post, stadium } from './scene.js';
import { allegerTemps } from './temps.js';

export function resize() {
  R.setSize(innerWidth, innerHeight, false);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  etat.snap = true;
}
export function setQ(k) {
  etat.ql = k;
  const q = QL[Math.max(k, C.rendu === '0' ? 2 : 0)];
  etat.dpr = Math.min(devicePixelRatio || 1, q.d, post.on && COARSE ? 1.75 : 9);
  R.setPixelRatio(etat.dpr);
  R.setSize(innerWidth, innerHeight, false);
  stadium.bladeOK = !!q.b;
  fls.visible = !!q.f;
  allegerTemps(q.p);
  if (key.shadow.mapSize.x !== q.s) {
    key.shadow.mapSize.set(q.s, q.s);
    if (key.shadow.map) {
      key.shadow.map.dispose();
      key.shadow.map = null;
    }
  }
}
/* Rendu : 2 réaliste (image en haute dynamique, halo des projecteurs, étalonnage, grain), 1 standard, 0 léger (aucun effet). */
/* Hors match, un seul joueur à dessiner : pleine définition de l'écran. */
export function pleine() {
  const d = Math.min(devicePixelRatio || 1, 3, C.rendu === '0' ? 2 : post.on && COARSE ? 2.5 : 3);
  R.setPixelRatio(d);
  R.setSize(innerWidth, innerHeight, false);
  if (key.shadow.mapSize.x !== 2048) {
    key.shadow.mapSize.set(2048, 2048);
    if (key.shadow.map) {
      key.shadow.map.dispose();
      key.shadow.map = null;
    }
  }
  stadium.bladeOK = true;
}
export function rendu() {
  post.on = C.rendu === '2' && post.ok;
  $('vig').hidden = C.rendu !== '1';
  if (stadium.flashs) stadium.flashs.visible = C.rendu !== '0';
  setQ(etat.ql);
  if (etat.phase === 'menu') pleine();
}
