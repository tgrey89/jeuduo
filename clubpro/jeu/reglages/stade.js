/* Stade, public, ciel et pelouse.
   Un bloc par sujet, au nom du fichier qui s'en sert. Aucun calcul ici : seulement des valeurs à régler. */

/* ---------- jeu/toits.js ---------- */
export const TOITS = {
  PROFONDEUR: 0.9, // m, d'une rangée à la suivante
  MARCHE: 0.56, // m, hauteur d'une rangée
  PIED: 1.1, // m, sol de la première rangée
  TRAVEE: 6.5, // m entre deux poutres
  HAUT_TOIT: 5.2, // m au-dessus de la dernière rangée
  HAUT_MUR: 3.4, // m, mur d'une tribune sans toit
  /* Au-dessus, une caméra placée dans une tribune regarde forcément le terrain : le toit la gênerait. */
  CAMERA_HAUTE: 6, // m
};

/* ---------- jeu/tribunes.js ---------- */
export const TRIBUNES = {
  PLACE: 0.62, // m, largeur d'une place
  ESCALIER: 13, // m entre deux escaliers
  VIDES: 0.07, // part de places vides
  /* Coin des visiteurs, en m le long de leur tribune, et moitié de terrain en finale. */
  COIN_VISITEURS: 10,
};

/* ---------- jeu/virages.js ---------- */
export const VIRAGES = {
  COIN: [28, 41], // m, centre des quatre virages : là où s'arrêtent les tribunes droites
  DEPART: [1.5, 1], // m, du centre à la première marche, côté touche puis côté but
  PANS: 14, // facettes d'un virage
  PLACE: 0.62, // m, largeur d'une place
  VIDES: 0.07, // part de places vides
  SIEGE_MAX: 2.6, // m, au-delà un siège droit s'écarte trop de la courbe
  AVANCEE: 1, // m, le toit dépasse au-dessus de la pelouse
  DEBORD: 2.2, // m, derrière la dernière rangée
  TOIT: { bord: 4.8, bosse: 1.2, houle: 4.6, bossesHoule: 4 }, // m, m, m, nombre de vagues par tour
  LUEUR: 0.16, // la toile claire laisse passer la lumière du stade
  NERVURE: 6.5, // m entre deux arcs du toit
};

/* ---------- jeu/horizon.js ---------- */
export const HORIZON = {
  RAYON_CIEL: 180, // m
  RAYON_HORIZON: 165,
  HAUT_HORIZON: 64, // m
};

/* ---------- jeu/public.js ---------- */
export const PUBLIC = {
  COLONNES: 8, // attitudes et tenues dans la planche (joueurs/gradins.js)
  /* Colonnes tirées au sort selon le camp : 0, 1, 3 et 6 portent la couleur du club, 0, 2 et 3 une écharpe. */
  TENUES: {
    local: [0, 1, 2, 3, 6, 5, 0, 4],
    virage: [0, 1, 3, 0, 1, 6, 3, 0],
    visiteur: [4, 4, 7, 6],
  },
  MANTEAUX_VIRAGE: 0.35, // le virage porte bien plus souvent le maillot
  MANTEAUX_VISITEURS: 0.12,
  ECLAIRS: 360, // appareils photo, au plus
};

/* ---------- jeu/ferveur.js ---------- */
export const FERVEUR = {
  DRAPEAU: [1.9, 1.25], // m
  BACHE: [12, 1.15], // m
  VOILE_LARGEUR: 34, // m
  VOILE_S: 9, // s, durée du voile, montée et descente comprises
  VOILE_MONTE_S: 1.6,
  AU_DESSUS: 1.75, // m entre la marche et le voile, tenu à bout de bras
};

/* ---------- jeu/ombre_tribune.js ---------- */
export const OMBRE_TRIBUNE = {
  BORD_COTE: 28.5, // m, du centre du terrain au bord du toit, côté touche
  BORD_BOUT: 41, // m, côté but
  DEMI_COTE: 42, // m, moitié de la longueur des tribunes ; entre deux tribunes, le soleil passe
  DEMI_BOUT: 29,
  DEMI_ANNEAU: 99, // m, stade fermé : aucun passage
  HAUT_TOIT: { plat: 5.2, voiles: 6, crete: 5, anneau: 6 }, // m au-dessus de la dernière rangée
  FLOU: 0.35, // m, bord de l'ombre
};

/* ---------- jeu/pelouse.js ---------- */
export const PELOUSE = {
  BANDE_M: 5, // largeur d'une bande de tonte
  POINT_M: 0.0043, // taille au sol d'un point d'écran à partir de laquelle le détail grossit
  NIVEAUX: 3, // nombre de fois où le détail peut doubler de taille
};

/* ---------- jeu/pelouse_carte.js ---------- */
export const PELOUSE_CARTE = {
  LARGEUR_M: 57,
  LONGUEUR_M: 82,
  TAILLE: [1024, 1472], // environ 5,6 cm par point
};

/* ---------- jeu/stadium.js ---------- */
export const STADE = {
  IMAGES_AVANT_VIDER: 3, // l'ancien stade part après l'affichage du nouveau, sinon ses programmes seraient refaits
};
