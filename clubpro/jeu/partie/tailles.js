/* Taille et poids des visages enregistrés : ce que l'écran du scan a besoin de savoir, sans connaître le match. */
import { GABARIT } from '../reglages/joueurs.js';
import { effetsEnMots, metres } from '../fiche.js';
import { SIM, cl } from './base.js';
import { C } from './sauvegarde.js';
import { gabaritMoi } from './effectif.js';

const GAB = SIM.gabarit;
const { TAILLES, PROFIL_AMI } = GABARIT;
/* un ami peut jouer à plusieurs places : on le règle par rapport à un joueur moyen */
const profilDe = (f) => (f.role === 'moi' ? C.prof : PROFIL_AMI);
const femme = (f) => f.sexe === 'f';

export const tailles = {
  bornes: TAILLES,
  metres,
  bornesPoids: (f, cm) => GAB.bornesPoids(profilDe(f), femme(f), cm),
  /* -1 : aussi mince que possible, 1 : aussi fort que possible */
  part: (f, gab) => GAB.corpulence(profilDe(f), femme(f), gab),
  /* même silhouette à une autre taille */
  suit: (f, cm) => GAB.poidsPour(profilDe(f), femme(f), cm, f.poids || 0),
  mots: (f) => effetsEnMots({ profil: profilDe(f), femme: femme(f), gab: f }),
  /* taille et poids affichés à l'ouverture d'une fiche */
  depart(f) {
    if (f.role === 'moi') {
      const { cm, kg } = gabaritMoi();
      return { cm, kg };
    }
    if (f.cm) return { cm: f.cm, kg: f.kg };
    const { cm } = GAB.habituel(profilDe(f), femme(f));
    return { cm, kg: tailles.suit(f, cm) };
  },
  /* ce visage devient le vôtre : votre joueur prend son gabarit */
  adopte(f) {
    if (!f.cm) return;
    C.gab = { cm: f.cm, kg: cl(f.kg, ...GAB.bornesPoids(C.prof, femme(f), f.cm)), f: f.poids || 0 };
  },
};
