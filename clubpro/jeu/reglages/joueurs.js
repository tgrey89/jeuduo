/* Profils des joueurs, taille et poids.
   Un bloc par sujet, au nom du fichier qui s'en sert. Aucun calcul ici : seulement des valeurs à régler. */

/* ---------- jeu/match/deplacement.js ---------- */
export const PROFILS = {
  /* ---------- Déplacement ---------- */
  /* Style de déplacement et gabarit par profil. acc/turn : adhérence au démarrage et en virage ; top : écart de vitesse de pointe (m/s) ;
 touch : longueur des touches de balle ; duel : impact au tacle. build, cad, arm, lean ne servent qu'à l'affichage.
 Compensation voulue : qui est vif est plus léger au duel, qui est lourd gagne ses duels. */
  MV: {
    finisseur: { acc: 1.12, turn: 1.02, top: 0.15, touch: 1.0, duel: 1.0, build: 's', cad: 1.0, arm: 1.05, lean: 0.04 },
    ailier: { acc: 1.18, turn: 1.14, top: 0.35, touch: 1.18, duel: 0.86, build: 'v', cad: 0.89, arm: 1.2, lean: 0.05 },
    meneur: {
      acc: 1.0,
      turn: 1.2,
      top: -0.1,
      touch: 0.8,
      ct: 0.68,
      duel: 0.92,
      build: 'v',
      cad: 0.96,
      arm: 0.85,
      lean: -0.03,
    },
    recuperateur: {
      acc: 1.03,
      turn: 1.02,
      top: 0,
      touch: 0.95,
      duel: 1.12,
      build: 's',
      cad: 1.0,
      arm: 1.1,
      lean: 0.08,
    },
    central: {
      acc: 0.88,
      turn: 0.82,
      top: -0.1,
      touch: 1.08,
      duel: 1.2,
      build: 'p',
      cad: 1.08,
      arm: 0.95,
      lean: -0.01,
    },
    lateral: { acc: 1.09, turn: 1.04, top: 0.25, touch: 1.1, duel: 0.98, build: 's', cad: 0.95, arm: 1.12, lean: 0.04 },
    gardien: { acc: 0.96, turn: 0.95, top: -0.2, touch: 1.0, duel: 1.05, build: 'p', cad: 1.04, arm: 0.95, lean: 0.02 },
  },
  BOTMV: ['gardien', 'central', 'central', 'ailier', 'recuperateur', 'ailier', 'finisseur', 'meneur'],
};

/* ---------- jeu/match/gabarit.js ---------- */
export const GABARIT = {
  /* cm et kg d'un homme ; les joueuses gardent les mêmes écarts autour d'un gabarit plus petit */
  HABITUEL: {
    finisseur: [179, 76],
    ailier: [173, 66],
    meneur: [173, 67],
    recuperateur: [179, 77],
    central: [189, 87],
    lateral: [179, 73],
    gardien: [189, 85],
  },
  FEMME: [-11, -14],
  TAILLES: [160, 205], // cm, réglage possible
  LEGER: 10, // kg de moins que le poids naturel, au plus
  LOURD: 18, // kg de plus, au plus
  /* Effets de 10 cm de plus que l'habitude, et de 10 kg de plus que le poids naturel pour la taille. */
  EFFETS: {
    acc: [-0.035, -0.055], // part de l'accélération
    turn: [-0.055, -0.04], // part de l'agilité en virage
    top: [0.05, -0.13], // m/s, vitesse de pointe
    duel: [0.03, 0.16], // part de la force au contact
    tir: [0.15, 0.7], // m/s, puissance de frappe
    saut: [0.1, -0.03], // m, hauteur atteinte de la tête
    acro: [0.09, -0.12], // part de réussite des gestes acrobatiques
    plongeon: [0.28, -0.2], // m/s, détente du gardien
    usure: [0.06, 0.09], // part de fatigue en plus
  },
  /* tirage des joueurs du jeu : écarts types et bornes */
  HASARD_CM: 4.5,
  HASARD_KG: 4.5,
  BORNE_CM: 11,
  BORNE_KG: [-8, 11],
  PROFIL_AMI: 'finisseur', // gabarit moyen auquel se comparent les visages enregistrés
};

/* ---------- jeu/fiche.js ---------- */
export const FICHE = {
  MILIEU: 65, // note d'une qualité physique moyenne
  TAILLE_MOYENNE: 179, // cm
  TETE_CM: 1.1, // points de jeu de tête par cm au-dessus de la taille moyenne
  /* points affichés pour une unité d'effet du gabarit, voir GABARIT.EFFETS */
  POINTS: { top: 50, acc: 110, turn: 110, duel: 90, tir: 12, saut: 80, acro: 55, plongeon: 30, usure: -90 },
  LISIBLE: 2, // points : un écart plus petit n'est pas annoncé
};
