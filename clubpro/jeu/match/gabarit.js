/* Taille et poids d'un joueur, et ce qu'ils changent. Aucun gabarit n'est meilleur : chaque avantage a son prix.
   Tout se compte par rapport au gabarit habituel du profil, déjà compris dans MV : à ce gabarit, rien ne change. */
import { GABARIT } from '../reglages/joueurs.js';
import { clamp } from './base.js';

const { HABITUEL, FEMME, TAILLES, LEGER, LOURD, EFFETS, HASARD_CM, HASARD_KG, BORNE_CM, BORNE_KG } = GABARIT;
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
