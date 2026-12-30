/* Terrain, organisations, remises en jeu et règles.
   Un bloc par sujet, au nom du fichier qui s'en sert. Aucun calcul ici : seulement des valeurs à régler. */

/* ---------- jeu/match/base.js ---------- */
export const BASE = {
  P: { HW: 22.5, HL: 35, GW: 6, GH: 2.1, R: 0.11, G: 9.81, PAW: 13, PAD: 13 },
  BOTERR: 2.1, // écart-type angulaire des tirs des bots (degrés)
  KS: 5.0,
  KR: 0.53, // gardien : vitesse de plongeon (m/s), envergure utile (m)
  HOLD: [1.5, 2.0], // temps de conduite visé par les bots (s) : minimum, part aléatoire
  // 2-3-2 : [poste, ligne, u latéral, v profondeur depuis son but]
  FORM: [
    ['G', 'G', 0, 1.5],
    ['DG', 'D', -8, 15],
    ['DD', 'D', 8, 15],
    ['MG', 'M', -15, 30],
    ['MC', 'M', 0, 27],
    ['MD', 'M', 15, 30],
    ['AG', 'A', -6, 44],
    ['AD', 'A', 6, 44],
  ],
};

/* ---------- jeu/match/arrets.js ---------- */
export const ARRETS = {
  /* Au coup d'envoi, tout le monde sort du rond central sauf le tireur et son partenaire : sans correction, deux joueurs
   d'axe finiraient collés au même endroit. On les écarte en largeur, chacun hors du rond et dans sa moitié. */
  ROND_M: 6,
  ECART_ENVOI_M: 5,
  PARTENAIRE_M: 4, // côté où se tient le partenaire du tireur
  PASSES_ENVOI: 40, // allers-retours pour satisfaire les deux règles
  JOIE: 5.2, // secondes de fête après un but
  JOIE_SEANCE: 2.2, // à l'entraînement, on enchaîne
  FAUTE_PROTEGE: 0.2, // il tourne le dos exprès : le contact n'est une faute que parfois
  /* Conduite du joueur humain : le ballon suit un point devant le pied, qui avance et recule au rythme des touches.
 Il tourne autour du joueur à vitesse limitée : un crochet reste un geste, pas une téléportation. */
  /* Longueur d'une foulée complète (deux pas) selon l'allure : mêmes repères que les animations. */
  FOUL: [
    [1.315, 1.491],
    [3.2, 2.352],
    [4.7, 3.126],
    [6.3, 3.622],
    [8, 3.856],
  ],
};

/* ---------- jeu/match/remises.js ---------- */
export const REMISES = {
  /* ---------- Remises en jeu ---------- */
  CAMP_M: 0.4, // distance à la ligne médiane au coup d'envoi
  /* penalty tiré par un bot : il recule, attend, prend son élan */
  RECUL_M: 2.8,
  DECALAGE_M: 0.8, // de côté, pour arriver en biais sur le ballon
  ATTENTE_ELAN_S: 2.3,
  VITESSE_ELAN: 5, // m/s
  ARMER_M: 1.35, // distance au ballon où la jambe part en arrière
  ARMER_S: 0.18,
};

/* ---------- jeu/championnat.js ---------- */
export const CHAMPIONNAT = {
  JOURNEES: 7, // 8 clubs, chacun rencontre les 7 autres une fois
  MONTENT: 2,
  DESCENDENT: 2,
  FORFAIT_BUTS: 3,
  DERNIERE_DIVISION: 5,
  BUTS_MOYENS: 1.25, // par équipe et par match, comme dans les matchs entre bots
  ECART_NIVEAU: 28, // points de niveau pour multiplier les buts par e
};
