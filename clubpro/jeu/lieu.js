/* Où se joue le match : chez nous, chez l'adversaire ou sur terrain neutre. Aucun écran ici. */
import { affiches } from './championnat.js';

export const DOMICILE = 'domicile';
export const EXTERIEUR = 'exterieur';
export const NEUTRE = 'neutre';
const FINALE = 2; // rang du tour dans la coupe

/* Le club cité en premier reçoit, en championnat comme en coupe ; la finale se joue sur terrain neutre. */
export function lieuLigue(saison, journee = saison.resultats.length) {
  return affiches(saison, journee).some(([hote]) => hote === 'moi') ? DOMICILE : EXTERIEUR;
}

export function lieuCoupe(coupe) {
  if (coupe.n === FINALE) return NEUTRE;
  return coupe.t[coupe.n].indexOf('moi') % 2 ? EXTERIEUR : DOMICILE;
}

/* Match libre : une fois sur deux à l'extérieur, pour voir les stades. */
export const lieuLibre = (hasard) => (hasard() < 0.5 ? DOMICILE : EXTERIEUR);
