/* L'état partagé par tout l'assemblage. Seul endroit où une même valeur est changée par plusieurs fichiers. */
import { DOMICILE } from '../lieu.js';

export const etat = {
  phase: 'menu', // 'menu', 'play', 'pause', 'replay' ou 'end'
  page: 'menu', // page affichée quand phase vaut 'menu'
  ready: false, // tout est chargé
  editing: false, // le joueur déplace ses boutons

  /* match */
  w: null, // match en cours, créé par SIM.create
  foe: window.CAREER.CUP.CLUBS.rivage, // club adverse
  lieu: DOMICILE,
  heure: 'nuit', // 'jour', 'soir' ou 'nuit'
  meteo: 'sec', // 'sec', 'mouille' ou 'pluie'
  dfOk: false, // défi du match réussi
  rp: null, // ralenti en cours de lecture
  wantReplay: false, // un but vient d'être marqué : ralenti à lancer

  /* joueurs affichés */
  figs: [], // une figure par joueur du match, dans le même ordre
  menuFig: null, // votre joueur sur l'accueil
  visages: null, // visages enregistrés et leur écran, voir scan/ecran.js

  /* caméra */
  snap: true, // se placer tout de suite, sans glisser
  pd: [0, -1], // dernière direction suivie
  shake: 0, // secousse

  /* image et son */
  ex: 0.15, // ferveur du public, 0 à 1
  dpr: Math.min(devicePixelRatio || 1, 2), // définition du match
  ql: 0, // niveau de qualité, 0 (le meilleur) à 4
  capMs: 0, // durée d'une image permise par l'écran, 0 tant qu'on ne la connaît pas
  warm: 0, // images à ne pas compter dans les mesures
};

/* Ordres continus de votre joueur, lus par SIM.step. */
export const inp = { mx: 0, mz: 0, sprint: false };
