/* Vitesse d'un joueur de champ, humain ou bot : une pointe courte, puis une allure de sprint qu'il peut tenir.
   vmax est sa pointe. p.vif compte les secondes de pointe qui lui restent. */
import { clamp } from './base.js';

const POINTE_MAX = 7.78; // m/s (28 km/h) : personne ne court plus vite
const POINTE_HUMAIN = 6.55; // m/s, avant ce qu'ajoutent la qualité de vitesse, le profil et le gabarit
const POINTE_QUALITE = 0.15; // m/s par point de vitesse
const POINTE_BOT = [6.65, 0.5]; // m/s : minimum, part au hasard

const TENUE = 5.6; // m/s (20 km/h) : sprint qui dure, joueur moyen
const TENUE_MOYENNE = 7.1; // pointe du joueur moyen
const TENUE_PART = 0.3; // part de l'écart de pointe que l'on garde en sprint qui dure

const VIF_S = 2.6; // secondes de pointe, réserve pleine, élan compris
const BAISSE_S = 1.2; // la vitesse redescend peu à peu pendant les dernières
const COURT_VITE = 4.9; // m/s : au-dessus, la pointe s'use
const SOUFFLE = 4.4; // m/s : au-dessous, elle revient
const RETOUR = 0.55; // secondes de pointe rendues par seconde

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
