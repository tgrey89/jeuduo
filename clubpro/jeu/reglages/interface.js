/* Écran : aides, repères, zone conseillée et blasons.
   Un bloc par sujet, au nom du fichier qui s'en sert. Aucun calcul ici : seulement des valeurs à régler. */

/* ---------- jeu/aide.js ---------- */
export const AIDE = {
  DUREE_S: 7, // un conseil ignoré s'efface
  LISIBLE_S: 1.6, // un conseil reste au moins ce temps, même si l'action change
  REUSSI_S: 0.9, // temps du « ✓ »
  PAUSE_S: 2.5, // silence entre deux conseils
  RAPPELS: 2, // un conseil jamais suivi est montré deux fois, puis abandonné
  PRES_DU_BUT_M: 24,
  COURSE_S: 1.2, // joystick tenu ce temps : le déplacement est compris
};

/* ---------- jeu/commandes/, joystick et boutons ---------- */
export const JOYSTICK = {
  RAYON: 46, // px
  A_FOND: 1.05, // part du rayon où commence le mi-sprint
  RELACHE: 0.88, // part du rayon où l'on revient au trot
  MANETTE: 0.92, // même seuil pour le stick d'une manette
};
/* px : distance au bord droit, distance au bas, taille. À gauche en mode gaucher. */
export const BOUTONS_PLACE = {
  bPass: [72, 12, 70],
  bShoot: [14, 70, 70],
  bThru: [72, 128, 70],
  bCross: [130, 70, 70],
  bSprint: [10, 150, 60],
  bSkill: [150, 148, 60],
};

/* ---------- jeu/game.js, pannes ---------- */
export const PANNE = {
  ERREURS_DE_SUITE: 3, // images ratées d'affilée avant d'arrêter le match
};

/* ---------- jeu/rotation.js ---------- */
export const ROTATION = {
  RELECTURES_MS: [60, 250, 600, 1200], // iOS annonce la rotation avant de donner la nouvelle taille
};

/* ---------- jeu/reperes.js ---------- */
export const REPERES = {
  TERRAIN: { demiLargeur: 22.5, demiLongueur: 35 }, // m
  HAUT_BALLON: 0.6, // m : le point flotte au-dessus du ballon
  PRES: 1.6, // m : ballon dans les pieds, le point ne sert à rien
  MARGE: 22, // px : distance du point au bord de l'écran
  HAUT_LIBRE: 62, // px : place du score et des boutons du haut
  BAS_LIBRE: { portrait: 0.26, paysage: 0.05 }, // part de l'écran gardée par les boutons du bas
  OPACITE: { d: 0.6, n: 0.9 }, // mini-carte discrète, normale
  EFFACEE: 0.12, // opacité quand votre joueur ou le ballon passe dessous
};

/* ---------- jeu/zone.js ---------- */
export const ZONE = {
  COULEUR: 0x4fc3ff, // bleu : ni le jaune du joueur, ni le vert et le rouge du ballon
  RAYON_M: 2.6,
  DEDANS_M: 3.4, // arrivé : la zone s'efface presque
  DEHORS_M: 5, // reparti : elle revient
  RYTHME_S: 0.3, // la place est recalculée à ce rythme
  BOUGE_M: 1.5, // en dessous, la zone ne se déplace pas : elle ne doit pas trembler
  SUIVI: 3, // 1/s
  SAUT_M: 14, // plus loin, elle réapparaît ailleurs au lieu de traverser le terrain
  APPARITION: 5, // 1/s
  POINTE_M: 1.15, // de la pointe au joueur
  FORCE: { dehors: 0.6, dedans: 0.12, pointe: 0.7 },
};

/* ---------- jeu/blasons.js ---------- */
export const BLASONS_TAILLE = {
  LARGEUR: 100,
  HAUTEUR: 120,
  BLASON_LISTE: 22, // points d'écran, dans un classement ou une liste de matchs
  /* Trois lames d'eau en spirale autour du centre (50, 60), pointues aux deux bouts. */
  LAME: { dehors: 38, dedans: 9, tour: 3.7, demi: 6.4, points: 22 },
};
