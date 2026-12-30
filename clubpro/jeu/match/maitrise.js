/* Contrôle de balle : à quelle distance du pied le ballon part à chaque touche, et combien il est facile à prendre.
   Tout dépend de la maîtrise du porteur, de 0 (il pousse loin) à 1 (le ballon colle au pied), et du sprint. */
import { MAITRISE } from '../reglages/ballon.js';
import { clamp } from './base.js';

const {
  NOTE,
  BOT,
  NIVEAU,
  EQUIPE,
  PIED,
  PIED_SPRINT,
  ECART_TROT,
  ECART_SPRINT,
  MI_SPRINT,
  TOUCHE_RATEE,
  ECART_MAX,
  VIRAGE_TROT,
  VIRAGE_SPRINT,
  ALLONGE,
  SURSIS,
  VITESSE_BALLE,
} = MAITRISE;
const entre = ([a, b], k) => a + (b - a) * k;
/* effort : 0 au trot, 1 en sprint, entre les deux en mi-sprint. */
const effortDe = (p) => (p.sprinting ? 1 : p.miSprint ? MI_SPRINT : 0);
const selon = (trot, sprint, effort, k) =>
  effort === 1 ? entre(sprint, k) : entre([entre(trot, k), entre(sprint, k)], effort);

function maitrise(w, p) {
  if (p.isHuman) return clamp((w.attr.drib - NOTE[0]) / (NOTE[1] - NOTE[0]), 0, 1);
  return clamp((BOT[p.prof] ?? 0.45) + (p.team === 1 ? NIVEAU[w.lv] : 0) + EQUIPE * w.q[p.team], 0, 1);
}

/* Le ballon part vite du pied puis ralentit, et le joueur le rattrape : une parabole entre deux touches.
   part : avancement entre deux touches, 0 à 1. hasard : 0 à 1, propre à chaque touche. mv : 0 à l'arrêt, 1 lancé. */
function distance(k, p, effort, part, hasard, mv) {
  const profil = 1 + (p.mv.touch - 1) * 0.5;
  const ratee = effort === 1 && hasard > 0.7 ? TOUCHE_RATEE * (1 - k) * ((hasard - 0.7) / 0.3) : 0;
  const ecart = selon(ECART_TROT, ECART_SPRINT, effort, k) * profil * (0.8 + 0.4 * hasard) + ratee;
  return PIED + mv * (PIED_SPRINT * effort + Math.min(ECART_MAX, ecart) * 4 * part * (1 - part));
}

const virage = (k, effort) => selon(VIRAGE_TROT, VIRAGE_SPRINT, effort, k);
/* 0 : ballon au pied, 1 : ballon à 1,4 m. */
const loin = (w, o) => clamp((Math.hypot(w.ball.x - o.x, w.ball.z - o.z) - 0.6) / 0.8, 0, 1);
const allonge = (w, o) => (o.shield ? 0 : entre(ALLONGE, maitrise(w, o)) * loin(w, o));
const sursis = (w, o) => entre(SURSIS, maitrise(w, o)) * (1 - 0.6 * loin(w, o));
const allureBalle = (w, o) => entre(VITESSE_BALLE, maitrise(w, o));

export { allonge, allureBalle, distance, effortDe, maitrise, sursis, virage };
