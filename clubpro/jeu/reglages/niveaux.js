/* Difficulté, et effet de chaque note du joueur.
   Aucun calcul ici : seulement des valeurs à régler. */

/* Trois valeurs : Facile, Normal, Difficile. Elles ne touchent que l'équipe adverse, sauf mention contraire. */
export const NIVEAUX = {
  pointe: [-0.8, 0, 0.4], // m/s ajoutés à la vitesse de pointe
  allureBallon: [-0.5, 0, 0.4], // m/s ajoutés ballon au pied
  envieGeste: [0.7, 1, 1.3], // goût du dribble
  reussiteGeste: [1.6, 2.4, 3.2], // note de dribble des adversaires
  resisteGeste: [0.15, 0, -0.1], // chance ajoutée à votre geste face à eux
  force: [0.9, 1, 1.08], // solidité dans les duels
  tacle: [0.4, 1, 1.7], // envie de tacler
  epaule: [0.45, 1, 1.5], // envie de charger
  marquage: [1.7, 1, 0.8], // distance à laquelle ils marquent
  erreurTir: [1.6, 1, 0.7], // dispersion des tirs
  erreurTirPremiere: [1.3, 1, 0.8], // tirs en une touche et gestes acrobatiques
  erreurCoupFranc: [1.5, 1, 0.7], // penaltys et coups francs
  erreurPasse: [3.4, 1.7, 0.9], // degrés
  reactionGardien: [1.25, 1, 0.88], // lenteur du gardien
};

/* Effet d'un point de note. Les notes affichées de 48 à 94 deviennent des points de 2 à 6 ; 3 est un joueur moyen. */
export const NOTES = {
  tir: {
    precision: 0.06, // part d'erreur en moins
    puissance: 0.25, // m/s
    rate: 0.07, // part de risque de tir raté en moins
    acrobatie: 0.05, // part de risque de geste raté en moins
  },
  passe: { precision: 0.05 }, // part d'erreur en moins
  controle: {
    geste: 0.06, // chance de réussir un geste
    epaule: 0.035, // chance de résister à une charge
    tacle: 0.015, // m : portée du tacle adverse en moins
    course: 0.02, // m : portée en moins d'un défenseur placé devant
  },
  defense: {
    duel: 0.025, // part de force en plus
    portee: 0.03, // m : portée du tacle debout, et du tacle glissé
    tacle: 0.03, // chance de réussir le tacle debout
  },
  mains: { vol: 0.4, prise: 0.5, bras: 0.012 }, // m/s de tir capté en plein vol, puis au contact ; retard des bras en moins
  plongeon: 0.13, // m/s
  reflexes: 0.06, // m/s de plongeon
  vitesseGardien: 0.05, // m/s
};
