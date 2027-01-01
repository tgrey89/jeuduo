/* Caméra, secousses et flou.
   Un bloc par sujet, au nom du fichier qui s'en sert. Aucun calcul ici : seulement des valeurs à régler. */

/* ---------- jeu/cadrage.js ---------- */
export const CADRAGE = {
  PRES_LIGNE_M: 11, // distance ballon - ligne où celle-ci commence à compter
  TOUT_PRES_M: 5, // distance où elle compte en entier
  MARGE_LIGNE_M: 0.4, // on montre un peu d'herbe derrière la ligne
  PROFONDEUR_M: [2, 6], // un point trop près de la caméra, ou derrière, ne la déplace pas
  SOUPLESSE: 3.5, // 1/s : le décalage suit le ballon sans à-coup
  PLONGE_MAX: -1.1, // rad : jamais tout à fait à la verticale
  BORD: 0.86, // place la plus excentrée du ballon ou de la ligne, 1 : bord de l'écran
  /* joueur : place la plus excentrée du joueur ; recul : mètres au plus */
  CADRE: {
    pro: { joueur: 0.52, recul: 3 },
    large: { joueur: 0.66, recul: 5 },
    tele: { joueur: 0.72, recul: 5 },
  },
};

/* ---------- jeu/effort.js ---------- */
export const EFFORT = {
  FOULEE_HZ: 3.1, // pas par seconde en sprint
  SOUFFLE_HZ: 0.55, // respirations par seconde, épuisé
  BALANCE_SPRINT: 0.0085, // rad, pour un champ de 45° : la secousse garde la même taille à l'écran avec un zoom
  ROULIS_SPRINT: 0.006, // rad
  BALANCE_FATIGUE: 0.011, // rad
  CHAMP_REF: 45, // degrés
  SEUIL_VISIBLE: 0.04, // au-dessous, aucun flou n'est dessiné
};

/* ---------- jeu/affichage/, jeu/partie/ ---------- */
export const VUE = {
  /* Zone couverte par les ombres (m) : large en match ; à l'accueil, serrée sur l'équipe, sinon l'ombre du corps sur
   lui-même, trop grossière, raie les maillots. flou : largeur du bord de l'ombre, en points de la carte (1 : bord net). */
  OMBRES: {
    match: { cote: 24, pres: 10, loin: 90, biais: -0.0006, normale: 0.02, flou: 2.6 },
    accueil: { cote: 3.6, pres: 28, loin: 40, biais: -0.0012, normale: 0.03, flou: 1 },
  },
  NOM_M: 1.86, // m : hauteur du nom pour un joueur de taille moyenne
  BLASON_SCORE: 20, // points d'écran
  OR_VEDETTE: '#e8b923', // chaussures dorées : la vedette adverse se repère de loin
  CRANS_BOT: 1.6, // fin, moyen ou fort : chaque corps différent refabrique une tête, donc prend de la mémoire
  SUIVI_PRO: 7, // 1/s : vitesse à laquelle la caméra joueur rejoint sa place
  BALLON_PROCHE_M: 3.5, // ballon dans les pieds ou presque : il doit rester au-dessus des boutons
  /* secousse de la caméra au sprint, à bout de souffle et sur un choc ; tactique : image parfaitement stable */
  SECOUSSE: { pro: 1.8, tele: 1, large: 0 },
  BAS_LIBRE: -0.42, // haut des boutons en vertical, place à l'écran de -1 à 1
  /* effets du sprint : part dès le départ, et part ajoutée quand il se prolonge */
  SPRINT_COURT: 0.55,
  SPRINT_LONG: 0.75,
  VOILE_BORDS: 1.1, // bords assombris du joueur à bout de souffle
  FLOU_DEPART: 1.1,
  BLASON_AVANT_MATCH: 46, // points d'écran
  DEVANT_CAMERA_M: 4.5, // vue du gardien : plus près de la caméra que lui, un joueur n'est pas dessiné
  PRESSE_M: 4, // défenseur assez près pour conseiller un geste
  AN_C: { roue: 1.0, salto: 0.9, poulet: 0.5 },
  ECRAN_60_MS: 16.67,
  /* Les sons se chargent en même temps ; s'ils traînent, on joue sans les attendre davantage. */
  ATTENTE_SONS_MS: 15000,
};

/* ---------- jeu/affichage/camera.js, caméras du match ---------- */
/* recul et hauteur en m, champ en degrés */
export const VUES = {
  tele: { recul: 37, hauteur: 12.6, champ: { portrait: 34, paysage: 21.5, petit: 19.5 } }, // petit : écran très bas
  large: { recul: 24, hauteur: 23, champ: { portrait: 48, paysage: 36 } }, // tactique
  /* approche et descente : quand le ballon est près ; sprint : rapprochement pendant un sprint */
  joueur: {
    portrait: { recul: 9.6, approche: 3.5, hauteur: 4.9, descente: 1.7, sprint: 2.1, champ: 56 },
    paysage: { recul: 8.8, approche: 1.7, hauteur: 4.5, descente: 0.75, sprint: 2.9, champ: 42 },
  },
  penalty: { recul: 7.5, reculElan: 10.8 }, // reculElan : un bot tire, on le montre en entier
};
export const EFFET_SPRINT = { debut: 4.4, etendue: 1.2 }; // m/s : l'effet commence, puis il est entier 1,2 m/s plus haut

/* ---------- jeu/affichage/camera.js, caméras des menus ---------- */
/* [distance m, hauteur caméra m, hauteur visée m, champ °, place à l'écran de -1 à 1, verticale] */
export const CADRES_MENU = {
  menu: { portrait: [6.9, 1.4, 1.0, 31, 0, 0.12], paysage: [5.3, 1.2, 1.0, 27, 0.31, 0] },
  moi: { portrait: [4.2, 1.5, 1.38, 30, 0, 0.46], paysage: [3.1, 1.5, 1.27, 27, 0.17, 0] },
  gabarit: { portrait: [11.6, 3.3, 0.95, 30, 0, 0.63], paysage: [5.2, 1.25, 1.02, 27, 0.17, 0] },
  scan: { portrait: [3.9, 1.5, 1.38, 30, 0, 0.5], paysage: [2.75, 1.5, 1.33, 27, 0.52, 0] },
  visage: { portrait: [2.35, 1.7, 1.56, 24, 0, 0.5], paysage: [1.55, 1.7, 1.645, 24, 0.52, 0] },
  enPied: { portrait: [8.6, 1.3, 1.0, 30, 0, 0.5], paysage: [5, 1.25, 1.02, 27, 0.52, 0] },
  club: { portrait: [7, 1.2, 0.95, 32, 0, 0.36], paysage: [4.5, 1.15, 1.0, 27, 0.52, 0] },
  autre: { portrait: [7, 1.1, 0.95, 32, 0, 0.36], paysage: [4.8, 1.0, 1.02, 27, 0.52, 0] },
};
export const VISAGE_CM = 175; // taille pour laquelle le cadre « visage » est réglé ; la caméra monte ou descend d'autant
export const MENU_SEUL = 0.26; // accueil en vertical : place à l'écran quand il n'y a que votre joueur
