/* Taille et poids d'un joueur, et ce qu'ils changent. Aucun gabarit n'est meilleur : chaque avantage a son prix.
   Tout se compte par rapport au gabarit habituel du profil, déjà compris dans MV : à ce gabarit, rien ne change. */
import { clamp } from './base.js';

/* cm et kg d'un homme ; les joueuses gardent les mêmes écarts autour d'un gabarit plus petit */
const HABITUEL = {
  finisseur: [179, 76],
  ailier: [173, 66],
  meneur: [173, 67],
  recuperateur: [179, 77],
  central: [189, 87],
  lateral: [179, 73],
  gardien: [189, 85],
};
const FEMME = [-11, -14];
const TAILLES = [160, 205]; // cm, réglage possible
const LEGER = 10; // kg de moins que le poids naturel, au plus
const LOURD = 18; // kg de plus, au plus

/* Effets de 10 cm de plus que l'habitude, et de 10 kg de plus que le poids naturel pour la taille. */
const EFFETS = {
  acc: [-0.035, -0.055], // part de l'accélération
  turn: [-0.055, -0.04], // part de l'agilité en virage
  top: [0.05, -0.13], // m/s, vitesse de pointe
  duel: [0.03, 0.16], // part de la force au contact
  tir: [0.15, 0.7], // m/s, puissance de frappe
  saut: [0.1, -0.03], // m, hauteur atteinte de la tête
  acro: [0.09, -0.12], // part de réussite des gestes acrobatiques
  plongeon: [0.28, -0.2], // m/s, détente du gardien
  usure: [0.06, 0.09], // part de fatigue en plus
};

/* tirage des joueurs du jeu : écarts types et bornes */
const HASARD_CM = 4.5;
const HASARD_KG = 4.5;
const BORNE_CM = 11;
const BORNE_KG = [-8, 11];

const habituel = (profil, femme) => {
  const [cm, kg] = HABITUEL[profil] || HABITUEL.finisseur;
  return femme ? { cm: cm + FEMME[0], kg: kg + FEMME[1] } : { cm, kg };
};
/* Même corpulence à une autre taille : le poids suit le carré de la taille. */
const poidsNaturel = (profil, femme, cm) => {
  const h = habituel(profil, femme);
  return h.kg * (cm / h.cm) ** 2;
};
const bornesPoids = (profil, femme, cm) => {
  const n = poidsNaturel(profil, femme, cm);
  return [Math.round(n - LEGER), Math.round(n + LOURD)];
};

function effets(profil, femme, { cm, kg }) {
  const dcm = (cm - habituel(profil, femme).cm) / 10;
  const dkg = (kg - poidsNaturel(profil, femme, cm)) / 10;
  return Object.fromEntries(Object.entries(EFFETS).map(([k, [t, p]]) => [k, t * dcm + p * dkg]));
}

/* -1 : aussi mince que possible, 1 : aussi fort que possible. */
function corpulence(profil, femme, { cm, kg }) {
  const ecart = kg - poidsNaturel(profil, femme, cm);
  return clamp(ecart / (ecart < 0 ? LEGER : LOURD), -1, 1);
}
const poidsPour = (profil, femme, cm, part) =>
  Math.round(poidsNaturel(profil, femme, cm) + part * (part < 0 ? LEGER : LOURD));

const cloche = (rnd) => (rnd() + rnd() + rnd() + rnd() - 2) * 1.73;
function tireGabarit(profil, femme, rnd) {
  const cm = Math.round(habituel(profil, femme).cm + clamp(cloche(rnd) * HASARD_CM, -BORNE_CM, BORNE_CM));
  const ecart = clamp(cloche(rnd) * HASARD_KG, ...BORNE_KG);
  return { cm, kg: Math.round(poidsNaturel(profil, femme, cm) + ecart) };
}

/* gab : { cm, kg, femme } ou rien. À appeler quand p.mv est choisi. */
function donneGabarit(p, gab) {
  if (!gab) return;
  const e = effets(p.prof, gab.femme, gab);
  p.gab = gab;
  p.mv = {
    ...p.mv,
    acc: p.mv.acc * (1 + e.acc),
    turn: p.mv.turn * (1 + e.turn),
    top: p.mv.top + e.top,
    duel: p.mv.duel * (1 + e.duel),
  };
  p.tirPlus = e.tir;
  p.saut = e.saut;
  p.acroPart = 1 + e.acro;
  p.plongeon = e.plongeon;
  p.usure = 1 + e.usure;
}
const neutre = () => ({ gab: null, tirPlus: 0, saut: 0, acroPart: 1, plongeon: 0, usure: 1 });

export {
  TAILLES,
  bornesPoids,
  corpulence,
  donneGabarit,
  effets,
  habituel,
  neutre,
  poidsNaturel,
  poidsPour,
  tireGabarit,
};
