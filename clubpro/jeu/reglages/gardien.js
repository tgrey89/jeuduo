/* Gardien et séance d’entraînement.
   Un bloc par sujet, au nom du fichier qui s'en sert. Aucun calcul ici : seulement des valeurs à régler. */

/* ---------- jeu/match/gardien.js ---------- */
export const GARDIEN = {
  /* Contact du gardien avec le ballon : claquette si la frappe est forte, prise sinon. reach : envergure utile. */
  /* ----- Plongeon -----
 dv : {ph 0 vol, 1 au sol, 2 se relève ; s côté ; gx, gy bassin (écart latéral, hauteur) ; A angle du corps ; ext extension des bras ; hx, hy gants}.
 Les gants affichés sont ceux du calcul : si le ballon passe à côté des doigts, il passe à côté. */
  LB: 1.12,
  LARGE: 2.55,
  PE: 3.2,
  ATTENTE_VOL: 0.7, // s : parti trop tôt du bon côté, il retient son plongeon jusqu'au ballon
  DETENTE: 6.4, // m/s : vitesse de base du plongeon du joueur
};

/* ---------- jeu/match/entrainement.js ---------- */
export const ENTRAINEMENT = {
  /* Séance du gardien : les tirs commencent de loin et doucement, puis se durcissent à chaque arrêt et s'adoucissent à
   chaque but. trainNiv : 0 à 1. */
  PAR_ARRET: 0.08,
  PAR_BUT: 0.12,
  DISTANCE_M: [19, 13], // du but, au premier niveau puis au dernier
  FORCE: [0.62, 1], // part de la vitesse d'un tir de match
  CADRE: 0.6, // part de l'erreur habituelle : on est là pour arrêter des tirs
};
