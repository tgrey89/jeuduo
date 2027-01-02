/* Scan en cours, gardé entre deux pages. Le scan change de page à chaque étape : c'est la seule façon sûre de rendre sa
   mémoire à un iPhone. Étapes : prise, lecture, contour, tete (dans scan/), puis pret (réglages, dans le jeu).
   Forme : { etape, enCours, coupures, sexe, reglages, vues, fiche, lacets, ouvertures }. */
import { op } from './stock.js';

const CLE = 'travail';
export const lireTravail = () => op('readonly', (s) => s.get(CLE)).catch(() => null);
export const garder = (travail) => op('readwrite', (s) => s.put(travail, CLE));
export const effacer = () => op('readwrite', (s) => s.delete(CLE)).catch(() => null);
