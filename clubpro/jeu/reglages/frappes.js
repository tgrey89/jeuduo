/* Tirs et passes du joueur.
   Un bloc par sujet, au nom du fichier qui s'en sert. Aucun calcul ici : seulement des valeurs à régler. */

/* ---------- jeu/match/frappes.js ---------- */
export const FRAPPES = {
  /* Élan : le geste part tout de suite, le ballon quitte le pied à l'instant du contact. */
  WIND: { pass: 0.075, through: 0.08, cross: 0.12, shot: 0.16, clear: 0.1 },
  /* Un ordre donné trop tôt est gardé : tant qu'on a le ballon ou qu'il arrive sur nous, il attend le bon appui. */
  /* Ordre donné juste avant que le partenaire lâche le ballon vers nous : il est gardé pour la réception. */
  AVANCE: 0.35, // secondes
  /* Un ordre de frappe attend-il l'arrivée du ballon ? */
  ATTENTE_REMISE: 14, // secondes : durée maximale d'une remise en jeu laissée au joueur
  /* Tir : la jauge règle vitesse ET hauteur à l'arrivée. Autour de la moitié, le ballon est cadré ; dans le rouge, il passe au-dessus. */
  HT: [
    [0, 0.12],
    [0.2, 0.2],
    [0.45, 1.0],
    [0.62, 1.55],
    [0.76, 2.0],
    [1, 4.6],
  ],
  HDX: 1.5, // le cercle couvre 1,5 écart-type : environ deux tirs sur trois
};
