/* Endurance du joueur humain, deux réserves de 0 à 1.
   stamina : celle du match entier, elle ne remonte jamais. jus : celle du moment, vidée par le sprint et rechargée au calme.
   Plus la première baisse, moins la seconde se remplit, et plus lentement. Les bots n'ont que stamina. */
import { ENDURANCE } from '../reglages/vitesse.js';
import { clamp } from './base.js';

const {
  SPRINT,
  CALME,
  COURSE,
  PAS_MS,
  VIDE,
  REPRISE,
  BAS,
  PLEIN_MINI,
  EN_FEU,
  USURE_PRESENCE,
  USURE_COURSE,
  USURE_SPRINT,
  PLANCHER,
  QUALITE,
  DEPART_S,
  DEPART,
  REPOS_S,
  LONG_S,
  TROT,
  REPRISE_TROT,
  LOURD,
  POINTE,
} = ENDURANCE;
const neuve = () => ({ jus: 1, aBout: false, sprintT: 0, reposT: 9, departT: 0 });

/* Fatigue du moment, 0 à 1. */
const fatigueDe = (p) => clamp(1 - (p.isHuman ? p.jus : 1) / BAS, 0, 1);
/* Sprint qui dure, 0 à 1. */
const effortLong = (p) => clamp((p.sprintT - LONG_S[0]) / (LONG_S[1] - LONG_S[0]), 0, 1);
/* Réserve qui compte dans un duel ou un geste. */
const souffleDe = (p) => (p.isHuman ? p.jus : p.stamina);
/* Départ de sprint, de 1 au premier instant à 0. */
const departDe = (p) => p.departT / DEPART_S;
/* Prise de vitesse : douce sans sprint pour le joueur humain, entière en sprint et pour les bots. */
const reprise = (p) => (p.isHuman && !p.sprinting && p.line !== 'G' ? REPRISE_TROT : 1);
/* Accélération en plus au départ d'un sprint, 1 sinon. */
const elanDepart = (p) => (p.departT > 0 ? 1 + (DEPART * p.departT) / DEPART_S : 1);

function depense(p, part) {
  if (p.isHuman) p.jus = Math.max(0, p.jus - part);
  else p.stamina = Math.max(0, p.stamina - part);
}

/* Le sprint demandé est-il possible ? Lance la pointe d'accélération si c'est un vrai départ. */
function sprinte(h, demande) {
  if (h.jus <= VIDE) h.aBout = true;
  else if (h.jus > REPRISE) h.aBout = false;
  const oui = demande && !h.aBout;
  if (oui && !h.sprinting && h.reposT > REPOS_S) h.departT = DEPART_S;
  h.sprinting = oui;
}

const vitesseMax = (h) => (h.sprinting ? h.vmax * (1 - POINTE * (1 - h.stamina)) : TROT * (1 - LOURD * fatigueDe(h)));

/* À chaque pas de temps du jeu arrêté ou non, pour le joueur humain seulement. */
function respire(w, h, dt) {
  const vitesse = Math.hypot(h.vx, h.vz);
  const sobre = (1 - QUALITE * (w.attr.stam - 3)) * h.usure;
  const feu = w.feu[h.team] > 0;
  h.departT = h.sprinting ? Math.max(0, h.departT - dt) : 0;
  h.sprintT = h.sprinting ? h.sprintT + dt : Math.max(0, h.sprintT - 2 * dt);
  h.reposT = h.sprinting ? 0 : h.reposT + dt;
  if (!w.train && w.mode === 'play') {
    const usure = USURE_PRESENCE + (USURE_COURSE * vitesse) / 6 + (h.sprinting ? USURE_SPRINT : 0);
    h.stamina = Math.max(PLANCHER, h.stamina - (usure * sobre * dt) / (2 * w.halfLen));
  }
  if (h.sprinting) h.jus -= feu ? 0 : SPRINT * sobre * dt;
  else {
    const rendu = (vitesse < PAS_MS ? CALME : COURSE) * (0.5 + 0.5 * h.stamina) * (feu ? EN_FEU : 1);
    h.jus += (rendu * dt) / sobre;
  }
  h.jus = clamp(h.jus, 0, PLEIN_MINI + (1 - PLEIN_MINI) * h.stamina);
}

export {
  departDe,
  depense,
  effortLong,
  elanDepart,
  fatigueDe,
  neuve,
  reprise,
  respire,
  souffleDe,
  sprinte,
  vitesseMax,
};
