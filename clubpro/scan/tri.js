/* Tri des images du scan : la plus nette est gardée pour chaque angle de la tête. */
import { SCAN_TRI } from '../jeu/reglages/scan.js';
import { nettete } from './visage.js';

const { ANGLES, PETIT, SOMBRE, TANGAGE_NEUTRE } = SCAN_TRI;
function rangement(lacet) {
  const a = Math.abs(lacet);
  const t = ANGLES.find(([, de, jusque]) => a >= de && a < jusque);
  if (!t) return null;
  const cote = lacet > 0 ? 'd' : 'g';
  return { nom: t[0] === 'face' ? 'face' : cote + t[0], ecart: Math.abs(a - t[3]) };
}

/* ajoute(vue, image, plein) : `image` porte ses pixels, ou sa netteté déjà mesurée { width, height, net, lum } ;
   `plein(vue, angle)` refait la vue à sa meilleure finesse, appelé seulement si l'image est gardée. */
export function trieur() {
  const c = {};
  return {
    c,
    ajoute(v, img, plein) {
      const { net, lum } = img.data ? nettete(img, v.p) : img;
      v.lum = lum;
      v.net = net;
      const r = rangement(v.lacet);
      if (!r || v.taille < img.height * PETIT) return null;
      const penche = Math.abs(v.tangage - TANGAGE_NEUTRE) * 0.05;
      const note = (Math.sqrt(net) * (lum < SOMBRE ? 0.4 : 1)) / (1 + r.ecart * 0.12 + penche);
      if (!c[r.nom] || note > c[r.nom].note) {
        v.note = note;
        v.img = img;
        c[r.nom] = plein ? plein(v, r.nom) : v;
      }
      return r.nom;
    },
    /* la plus de face d'abord */
    vues: () => Object.values(c).sort((a, b) => Math.abs(a.lacet) - Math.abs(b.lacet)),
  };
}
export const NB_ANGLES = ANGLES.length * 2 - 1;
