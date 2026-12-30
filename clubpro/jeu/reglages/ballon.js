/* Contrôle de balle, conduite et perte du ballon.
   Un bloc par sujet, au nom du fichier qui s'en sert. Aucun calcul ici : seulement des valeurs à régler. */

/* ---------- jeu/match/maitrise.js ---------- */
export const MAITRISE = {
  NOTE: [2, 6], // qualité « contrôle de balle » du joueur humain : maîtrise 0 et maîtrise 1
  BOT: {
    meneur: 0.7,
    ailier: 0.62,
    finisseur: 0.55,
    lateral: 0.48,
    recuperateur: 0.45,
    central: 0.32,
    gardien: 0.3,
  },
  NIVEAU: [-0.15, 0, 0.12], // adversaires, selon la difficulté
  EQUIPE: 0.3, // effet de la force du club
  /* distances du centre du joueur au ballon, en mètres ; [maîtrise nulle, maîtrise parfaite] */
  PIED: 0.42, // au moment de la touche
  PIED_SPRINT: 0.02, // le pied va chercher le ballon un peu plus loin en sprint
  ECART_TROT: [0.4, 0.12],
  ECART_SPRINT: [1.0, 0.4],
  MI_SPRINT: 0.35, // joystick à fond : part du chemin entre les valeurs du trot et celles du sprint
  TOUCHE_RATEE: 0.35, // écart en plus d'une touche trop forte, maîtrise nulle
  ECART_MAX: 1.05, // au-delà, le ballon ne serait plus à lui
  VIRAGE_TROT: [8.6, 12], // vitesse à laquelle le ballon change de côté
  VIRAGE_SPRINT: [4, 7.6],
  ALLONGE: [0.08, 0], // m : portée en plus pour l'adversaire, ballon loin du pied
  SURSIS: [1.15, 2.2], // part du temps de réaction laissé au porteur
  VITESSE_BALLE: [0.87, 0.96], // part de sa vitesse gardée ballon au pied
};

/* ---------- jeu/match/conduite.js ---------- */
export const CONDUITE = {
  SUIVI: 30, // par seconde : vitesse à laquelle le ballon rejoint sa place devant le pied
};

/* ---------- jeu/match/possession.js ---------- */
export const POSSESSION = {
  /* Au contact, un adversaire ne prend pas le ballon du joueur humain d'un simple effleurement : il doit rester à portée
   un court instant. Ce sursis s'allonge pendant que la jauge se remplit (inp.appui) et pendant l'élan de la frappe. */
  SURSIS: [0.4, 0.28, 0.16], // secondes de contact, par niveau
  SURSIS_APPUI: 0.4, // en plus pendant l'appui sur un bouton de frappe ou l'élan
  APPUI_MAX: 1, // au-delà, garder le bouton enfoncé ne protège plus
  OUBLI: 0.12, // contact rompu depuis ce temps : l'adversaire repart de zéro
  SURSIS_GARDIEN: 0.4, // part du sursis face au gardien, et à un tacle engagé
};
