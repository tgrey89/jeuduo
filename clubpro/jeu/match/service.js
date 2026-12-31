/* Les partenaires pensent à servir le joueur humain, même quand il n'appelle pas : s'il est libre, et davantage s'il
   attend le ballon depuis longtemps. Sans joueur humain, rien ne change. */
import { SERVICE } from '../reglages/bots.js';
import { ATT, clamp } from './base.js';
import { estLibre, meilleurBallon } from './appel.js';

const { PREFERENCE, LIBRE, ATTENTE, ATTENTE_S, PORTEE_M, RISQUE, RECUL_M, DECISION_S } = SERVICE;

/* Secondes de jeu passées sans toucher le ballon. */
function suitAttente(w, dt) {
  if (!w.human || w.human.line === 'G' || w.mode !== 'play') return;
  w.attente = w.owner === w.human ? 0 : w.attente + dt;
}

/* 0 : il vient de jouer ; 1 : il attend depuis trop longtemps. */
const impatience = (w) => clamp((w.attente - ATTENTE_S[0]) / (ATTENTE_S[1] - ATTENTE_S[0]), 0, 1);

function visible(w, p) {
  const h = w.human;
  if (!h || h.team !== p.team || h.line === 'G') return false;
  const d = Math.hypot(h.x - p.x, h.z - p.z);
  return d > PORTEE_M[0] && d < PORTEE_M[1] && estLibre(w, p);
}

/* Ce que vaut en plus une passe vers lui, dans l'unité des décisions des bots. */
const enviePasse = (w, p) => PREFERENCE + (visible(w, p) ? LIBRE : 0) + ATTENTE * impatience(w);

/* Temps que le porteur garde le ballon avant de décider : plus court s'il voit le joueur libre. */
const delaiPasse = (w, p, habituel) => (visible(w, p) ? Math.min(habituel, DECISION_S) : habituel);

/* Passe soignée vers le joueur libre, comme s'il avait appelé, ou null. Plus il attend, plus le porteur ose. */
function sertLibre(w, p) {
  if (!visible(w, p)) return null;
  const attend = impatience(w);
  if ((p.z - w.human.z) * ATT[p.team] > RECUL_M && attend < 1) return null; // vers l'arrière, seulement s'il attend trop
  const choix = meilleurBallon(w, p, 'pass', false);
  const exige = RISQUE[0] + (RISQUE[1] - RISQUE[0]) * attend;
  return choix && choix.pr > exige ? { ...choix.it, appel: true } : null;
}

export { delaiPasse, enviePasse, impatience, sertLibre, suitAttente };
