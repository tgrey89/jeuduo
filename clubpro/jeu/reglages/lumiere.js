/* Lumière du stade, brouillard et qualité d'image. Aucun calcul ici : seulement des valeurs à régler. */

export const LUMIERE = {
  exposition: 0.93, // clarté de toute l'image
  ambiance: 0.5, // force des reflets du stade sur les joueurs
  brouillard: { couleur: 0x2a3752, debut: 60, fin: 210 }, // m
  ciel: { haut: 0xcfdcff, sol: 0x4a5c30, force: 0.28 },
  projecteur: { couleur: 0xfff8ec, force: 3.8 }, // lumière principale, celle qui fait les ombres
  contre: { couleur: 0xdfe9ff, force: 1.15, accueil: [2.6, 0.25] }, // deux lumières de dos ; accueil : force de chacune
};

/* Qualité d'image, de la plus belle à la plus légère : le jeu descend d'un cran quand le téléphone ralentit.
   d : finesse, s : taille des ombres, b : halo, f : décor fin. On retire d'abord le décor, la netteté en dernier. */
export const QUALITES = [
  { d: 2, s: 2048, b: 1, f: 1 },
  { d: 2, s: 1024, b: 0, f: 1 },
  { d: 2, s: 1024, b: 0, f: 0 },
  { d: 1.75, s: 1024, b: 0, f: 0 },
  { d: 1.5, s: 512, b: 0, f: 0 },
];

/* ---------- jeu/game.js, pendant un scan du visage ---------- */
export const REPOS_SCAN = { definition: 0.5, ombre: 256 }; // pixels d'image par point d'écran ; côté de la carte des ombres
