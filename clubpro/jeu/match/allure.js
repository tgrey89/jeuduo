/* Vitesse d'un joueur de champ, humain ou bot : une pointe courte, puis une allure de sprint qu'il peut tenir.
   vmax est sa pointe. p.vif compte les secondes de pointe qui lui restent. */
import { ALLURE } from '../reglages/vitesse.js';
import { clamp } from './base.js';

const {
  POINTE_MAX,
  POINTE_HUMAIN,
  POINTE_QUALITE,
  POINTE_BOT,
  TENUE,
  TENUE_MOYENNE,
  TENUE_PART,
  VIF_S,
  BAISSE_S,
  COURT_VITE,
  SOUFFLE,
  RETOUR,
} = ALLURE;
const tenue = (p) => Math.min(p.vmax, TENUE + TENUE_PART * (p.vmax - TENUE_MOYENNE));

/* Vitesse possible maintenant. Le gardien, le joueur qui se jette et celui qui vient de dribbler ne sont pas limités. */
function plafond(p) {
  if (p.line === 'G' || p.commitT > 0 || p.burst > 0) return Infinity;
  const base = tenue(p);
  return base + (p.vmax - base) * clamp(p.vif / BAISSE_S, 0, 1);
}

function useAllure(p, dt) {
  const v = Math.hypot(p.vx, p.vz);
  if (v > COURT_VITE) p.vif = Math.max(0, p.vif - dt);
  else if (v < SOUFFLE) p.vif = Math.min(VIF_S, p.vif + RETOUR * dt);
}

const pointeHumain = (vitesse, profil) => POINTE_HUMAIN + POINTE_QUALITE * vitesse + profil;
const pointeBot = (hasard) => POINTE_BOT[0] + POINTE_BOT[1] * hasard;

export { POINTE_MAX, VIF_S, plafond, pointeBot, pointeHumain, tenue, useAllure };
