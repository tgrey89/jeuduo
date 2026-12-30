/* Scan du visage.
   Un bloc par sujet, au nom du fichier qui s'en sert. Aucun calcul ici : seulement des valeurs à régler. */

/* ---------- scan/barbe.js ---------- */
export const SCAN_BARBE = {
  /* Quantité de poils par zone (0 à 1) et longueur (cm). auto : quantités lues sur la photo. */
  BARBES: {
    auto: { nom: 'La mienne', long: 0.32 },
    rase: { nom: 'Rasé', moustache: 0, menton: 0, joues: 0, long: 0 },
    trois: { nom: '3 jours', moustache: 0.5, menton: 0.55, joues: 0.45, long: 0.16 },
    moustache: { nom: 'Moustache', moustache: 1, menton: 0, joues: 0, long: 0.75 },
    bouc: { nom: 'Bouc', moustache: 0.95, menton: 1, joues: 0, long: 0.7 },
    collier: { nom: 'Collier', moustache: 0, menton: 1, joues: 1, long: 0.7 },
    courte: { nom: 'Courte', moustache: 0.9, menton: 0.95, joues: 0.85, long: 0.45 },
    pleine: { nom: 'Fournie', moustache: 1, menton: 1, joues: 1, long: 1.1, pointe: 1.5 },
    longue: { nom: 'Longue', moustache: 1, menton: 1, joues: 1, long: 1.5, pointe: 3.4 },
  },
  FAIBLE: 0.12, // quantité sous laquelle la photo est laissée telle quelle
  RESTE: 0.3, // part du relief de la photo gardée sous une barbe refaite
  OMBRE: 0.75, // force de l'ombre peinte pour une barbe pleine
  PAS: 4, // les zones se calculent sur une grille 4 fois plus petite
};

/* ---------- scan/couture.js ---------- */
export const SCAN_COUTURE = {
  PAS: 4, // le calcul se fait sur une grille 4 fois plus petite
  LARGE: [0.4, 3.6], // distance à la couture où la teinte est tout à fait, puis plus du tout, celle du crâne
  VISAGE: [3, 5], // profondeur à partir de laquelle on ne touche à rien : les traits
  CASE: 0.6, // tri des points de couture par cases
  FLOU: 0.01, // en fraction du patron
};

/* ---------- scan/exposition.js ---------- */
export const SCAN_EXPOSITION = {
  BLANC: 190, // clarté (0-255) du blanc de l'œil sur une photo bien exposée
  GAIN_MAX: 4, // en lumière ; au-delà, la photo est trop sombre pour être fiable
  NEUTRE: [1.04, 1, 0.95], // le blanc de l'œil tire un peu vers le rose
  TEINTE: 0.7, // part de la dominante de couleur retirée
};

/* ---------- scan/implantation.js ---------- */
export const SCAN_IMPLANTATION = {
  /* Contour vu de côté : [angle autour de la tête (0 devant, pi derrière), hauteur en cm]. Cheveux au-dessus. */
  CONTOUR: {
    m: [
      [0, 10.6],
      [0.3, 10.6],
      [0.55, 10.4],
      [0.72, 9.6],
      [0.8, 8.3],
      [0.85, 6.8],
      [0.95, 5.2],
      [1.06, 4],
      [1.09, 2.4],
      [1.12, 1.3],
      [1.27, 1.2],
      [1.31, 2.8],
      [1.4, 3.8],
      [1.6, 4],
      [1.8, 3.8],
      [1.94, 2.7],
      [2.02, 0.8],
      [2.12, -1],
      [2.24, -2.7],
      [2.5, -3.3],
      [3.2, -3.4],
    ],
    f: [
      [0, 10.3],
      [0.3, 10.2],
      [0.52, 9.8],
      [0.7, 8.9],
      [0.8, 7.6],
      [0.88, 6.3],
      [1, 5.2],
      [1.12, 4.3],
      [1.17, 3.2],
      [1.21, 2.4],
      [1.27, 2.4],
      [1.31, 3.2],
      [1.4, 3.8],
      [1.6, 4],
      [1.8, 3.8],
      [1.94, 2.7],
      [2.02, 0.8],
      [2.12, -0.8],
      [2.26, -2],
      [2.6, -2.7],
      [3.2, -3.1],
    ],
  },
  RAYON: 7.3, // cm : un angle devient une longueur sur le crâne
  AXE_Z: 1, // cm : axe vertical autour duquel on tourne
  COUTURE: 0.72, // fraction du patron : à gauche le visage, à droite l'arrière du crâne
  BORD: [-0.3, 0.85], // cm : largeur du dégradé au bord
  /* Hauteur du front lue sur la photo : part de peau nue entre 7,6 et 12,2 cm, au milieu et aux golfes. */
  LU: { bas: 7.6, haut: 12.2 },
  PASSES: 6, // cases gagnées autour de chaque morceau du patron
  /* Fondu d'une coupe (voir FONDUS, jeu/coupes.js) : 0 où la peau est nue, 1 où les cheveux sont pleins. */
  NUQUE: 5, // cm : le fondu descend d'autant derrière la tête
};

/* ---------- scan/multivues.js ---------- */
export const SCAN_MULTIVUES = {
  PRECISION_CM: 0.1, // écart habituel d'un point du repère bien placé
  SOUPLESSE_CM: 0.35, // écart permis entre le modèle et la vraie tête
  ABERRANT_CM: 0.3, // au-delà, le point pèse de moins en moins
  ECART_MAX_CM: 1.6,
  /* Vues qui donnent la forme : une par angle, sans dépasser 36° où le repère devient trop faux. Rend leurs rangs. */
  ANGLES_FORME: [0, -15, 15, -30, 30],
  ECART_ANGLE: 9, // degrés
  LACET_FORME: 36,
};

/* ---------- scan/saisie.js ---------- */
export const SCAN_SAISIE = {
  PHOTO_MAX: 2400, // pixels : une photo de téléphone en a 4000 à 8000, soit 50 à 190 Mo une fois ouverte
  PHOTOS_MAX: 20,
  PAUSE_MS: 40, // laisse le navigateur rendre la mémoire de la photo précédente
  /* Vue recadrée autour de la tête, reprise dans l'image d'origine : plus de détail de peau pour moins de mémoire. */
  COTE_MAX: 1300, // pixels
  MARGE: 1.05, // de part et d'autre du centre, en hauteurs de visage : cheveux et cou compris
  /* Direct : `dit(texte, avancement 0-1, étape)` à chaque image ; rend la main dès que face + deux côtés sont bons. */
  DIRECT_MAX: 960, // pixels de l'image où l'on cherche le visage ; la vue gardée est reprise en pleine définition
  DIRECT_MS: 70, // au moins ce temps entre deux recherches, soit 14 par seconde au plus
  LOIN: 38, // degrés : le côté du visage est bien vu
  TENUE: 16, // images ; quelqu'un qui tourne peu la tête finit quand même
};

/* ---------- scan/teint.js ---------- */
export const SCAN_TEINT = {
  GARDE: 0.15, // part des variations d'origine conservée
  FLOU: 0.028, // rayon du flou, en fraction du patron
  PAS: 4, // le calcul se fait sur une grille 4 fois plus petite
  LIMITE: 0.95, // correction la plus forte, en logarithme
  CERNES: 0.55, // part retirée de l'ombre des paupières
  BARBE: { seuil: 0.16, max: 0.75 }, // assombrissement à partir duquel on voit une barbe, et sa force la plus grande
  /* Lèvres : jamais plus bleues ou plus vertes que la peau, défaut courant sous une lumière colorée. */
  LEVRES: [0, -0.3, -0.35], // écart à la peau par rapport au rouge, en logarithme
};

/* ---------- scan/tri.js ---------- */
export const SCAN_TRI = {
  /* nom, lacet en degrés : de, à, idéal. g et d : les deux côtés, droite et gauche de l'image. */
  ANGLES: [
    ['face', 0, 9, 0],
    ['1', 9, 21, 15],
    ['', 21, 36, 29],
    ['3', 36, 56, 45],
  ],
  PETIT: 0.12, // hauteur du visage dans l'image, en dessous il manque trop de détail
  SOMBRE: 45, // clarté moyenne, 0-255
  TANGAGE_NEUTRE: -4, // degrés, tête droite vue par le repère
};
