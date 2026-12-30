/* Contrôle de balle : à quelle distance du pied le ballon part à chaque touche, et combien il est facile à prendre.
   Tout dépend de la maîtrise du porteur, de 0 (il pousse loin) à 1 (le ballon colle au pied), et du sprint. */
import { clamp } from './base.js';

const NOTE = [2, 6]; // qualité « contrôle de balle » du joueur humain : maîtrise 0 et maîtrise 1
const BOT = {
  meneur: 0.7,
  ailier: 0.62,
  finisseur: 0.55,
  lateral: 0.48,
  recuperateur: 0.45,
  central: 0.32,
  gardien: 0.3,
};
const NIVEAU = [-0.15, 0, 0.12]; // adversaires, selon la difficulté
const EQUIPE = 0.3; // effet de la force du club

/* distances du centre du joueur au ballon, en mètres ; [maîtrise nulle, maîtrise parfaite] */
const PIED = 0.42; // au moment de la touche
const PIED_SPRINT = 0.02; // le pied va chercher le ballon un peu plus loin en sprint
const ECART_TROT = [0.4, 0.12];
const ECART_SPRINT = [1.0, 0.4];
const TOUCHE_RATEE = 0.35; // écart en plus d'une touche trop forte, maîtrise nulle
const ECART_MAX = 1.05; // au-delà, le ballon ne serait plus à lui

const VIRAGE_TROT = [8.6, 12]; // vitesse à laquelle le ballon change de côté
const VIRAGE_SPRINT = [4, 7.6];
const ALLONGE = [0.08, 0]; // m : portée en plus pour l'adversaire, ballon loin du pied
const SURSIS = [1.15, 2.2]; // part du temps de réaction laissé au porteur
const VITESSE_BALLE = [0.87, 0.96]; // part de sa vitesse gardée ballon au pied

const entre = ([a, b], k) => a + (b - a) * k;

function maitrise(w, p) {
  if (p.isHuman) return clamp((w.attr.drib - NOTE[0]) / (NOTE[1] - NOTE[0]), 0, 1);
  return clamp((BOT[p.prof] ?? 0.45) + (p.team === 1 ? NIVEAU[w.lv] : 0) + EQUIPE * w.q[p.team], 0, 1);
}

/* Le ballon part vite du pied puis ralentit, et le joueur le rattrape : une parabole entre deux touches.
   part : avancement entre deux touches, 0 à 1. hasard : 0 à 1, propre à chaque touche. mv : 0 à l'arrêt, 1 lancé. */
function distance(k, p, sprint, part, hasard, mv) {
  const profil = 1 + (p.mv.touch - 1) * 0.5;
  const ratee = sprint && hasard > 0.7 ? TOUCHE_RATEE * (1 - k) * ((hasard - 0.7) / 0.3) : 0;
  const ecart = entre(sprint ? ECART_SPRINT : ECART_TROT, k) * profil * (0.8 + 0.4 * hasard) + ratee;
  return PIED + mv * ((sprint ? PIED_SPRINT : 0) + Math.min(ECART_MAX, ecart) * 4 * part * (1 - part));
}

const virage = (k, sprint) => entre(sprint ? VIRAGE_SPRINT : VIRAGE_TROT, k);
/* 0 : ballon au pied, 1 : ballon à 1,4 m. */
const loin = (w, o) => clamp((Math.hypot(w.ball.x - o.x, w.ball.z - o.z) - 0.6) / 0.8, 0, 1);
const allonge = (w, o) => (o.shield ? 0 : entre(ALLONGE, maitrise(w, o)) * loin(w, o));
const sursis = (w, o) => entre(SURSIS, maitrise(w, o)) * (1 - 0.6 * loin(w, o));
const allureBalle = (w, o) => entre(VITESSE_BALLE, maitrise(w, o));

export { allonge, allureBalle, distance, maitrise, sursis, virage };
