/* Tri des images du scan : la plus nette est gardée pour chaque angle de la tête. */
import { nettete } from './visage.js';

/* nom, lacet en degrés : de, à, idéal. g et d : les deux côtés, droite et gauche de l'image. */
const ANGLES = [
  ['face', 0, 9, 0],
  ['1', 9, 21, 15],
  ['', 21, 36, 29],
  ['3', 36, 56, 45],
];
const PETIT = 0.12; // hauteur du visage dans l'image, en dessous il manque trop de détail
const SOMBRE = 45; // clarté moyenne, 0-255
const TANGAGE_NEUTRE = -4; // degrés, tête droite vue par le repère

function rangement(lacet) {
  const a = Math.abs(lacet);
  const t = ANGLES.find(([, de, jusque]) => a >= de && a < jusque);
  if (!t) return null;
  const cote = lacet > 0 ? 'd' : 'g';
  return { nom: t[0] === 'face' ? 'face' : cote + t[0], ecart: Math.abs(a - t[3]) };
}

/* ajoute(vue, image, plein) : `plein` refait la vue à sa meilleure finesse, appelé seulement si l'image est gardée. */
export function trieur() {
  const c = {};
  return {
    c,
    ajoute(v, img, plein) {
      const { net, lum } = nettete(img, v.p);
      v.lum = lum;
      v.net = net;
      const r = rangement(v.lacet);
      if (!r || v.taille < img.height * PETIT) return null;
      const penche = Math.abs(v.tangage - TANGAGE_NEUTRE) * 0.05;
      const note = (Math.sqrt(net) * (lum < SOMBRE ? 0.4 : 1)) / (1 + r.ecart * 0.12 + penche);
      if (!c[r.nom] || note > c[r.nom].note) {
        v.note = note;
        v.img = img;
        c[r.nom] = plein ? plein(v) : v;
      }
      return r.nom;
    },
    /* la plus de face d'abord */
    vues: () => Object.values(c).sort((a, b) => Math.abs(a.lacet) - Math.abs(b.lacet)),
  };
}
export const NB_ANGLES = ANGLES.length * 2 - 1;
