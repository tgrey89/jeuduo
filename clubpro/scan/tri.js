/* Tri des images du scan : la plus nette est gardée pour chaque angle de la tête. */
import { SCAN_TRI } from '../jeu/reglages/scan.js';
import { lirePhoto } from './exposition.js';
import { nettete, peau } from './visage.js';

const { ANGLES, BOUCHE, BOUCHE_FERMEE, LUNETTES, PETIT, SOMBRE, TANGAGE_NEUTRE } = SCAN_TRI;
const LEVRES = [13, 14]; // points du repère : milieu des lèvres, bord intérieur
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
  /* teint de la photo la mieux éclairée : sert aux photos où le blanc de l'œil ne se lit pas */
  let repere = null;
  return {
    c,
    ajoute(v, img, plein) {
      const lue = img.data ? { ...nettete(img, v.p), ...lirePhoto({ ...v, img }, peau({ ...v, img })) } : img,
        { net, lum } = lue;
      if (lue.repere && (!repere || lue.blanc > repere.blanc)) repere = { teint: lue.repere, blanc: lue.blanc };
      v.lunettes = !!lue.lunettes;
      v.lum = lum;
      v.net = net;
      const r = rangement(v.lacet);
      if (!r || v.taille < img.height * PETIT) return null;
      const penche = Math.abs(v.tangage - TANGAGE_NEUTRE) * 0.05;
      /* quelqu'un qui parle pendant le scan : la bouche ouverte resterait peinte sur le visage */
      const [haut, bas] = LEVRES;
      const ecartLevres = Math.hypot(v.p[haut * 3] - v.p[bas * 3], v.p[haut * 3 + 1] - v.p[bas * 3 + 1]) / v.taille;
      const ouverte = Math.max(0, ecartLevres - BOUCHE_FERMEE);
      const note = (Math.sqrt(net) * (lum < SOMBRE ? 0.4 : 1) * (v.lunettes ? LUNETTES : 1)) / (1 + r.ecart * 0.12 + penche + ouverte * BOUCHE);
      if (!c[r.nom] || note > c[r.nom].note) {
        v.note = note;
        v.img = img;
        c[r.nom] = plein ? plein(v, r.nom) : v;
      }
      return r.nom;
    },
    /* la plus de face d'abord */
    vues: () =>
      Object.values(c)
        .map((v) => Object.assign(v, { repereTeint: repere }))
        .sort((a, b) => Math.abs(a.lacet) - Math.abs(b.lacet)),
  };
}
export const NB_ANGLES = ANGLES.length * 2 - 1;
