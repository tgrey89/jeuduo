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
  /* clarté vraie (en lumière, 0 à 1) d'une peau aussi claire que le blanc de l'œil voisin. Réglé sur 29 visages :
     peaux claires vers 185, peaux foncées vers 90, la même photo assombrie ou éclaircie donnant le même teint. */
  RAPPORT: 0.34,
  GAIN_MAX: 4, // en lumière ; au-delà, la photo est trop sombre pour être fiable
  ASSOMBRIR: 0.5, // part gardée (en puissance) d'une correction qui assombrit : un blanc d'œil en pleine lumière ferait foncer une peau claire
  NEUTRE: [1.04, 1, 0.95], // le blanc de l'œil tire un peu vers le rose
  TEINTE: 0.7, // part de la dominante de couleur retirée
  /* Quand ne pas se fier au blanc lu. sombre : la peau voisine est plus de deux fois plus claire que lui (œil fermé).
     gris : couleur du blanc par rapport à celle de la peau, confiance entière en dessous de la première valeur, nulle
     au-dessus de la seconde. repere : confiance minimale pour servir de repère aux autres photos. */
  DOUTE: { sombre: 2, gris: [0.45, 0.65], repere: 0.5, mieux: 1.3 }, // mieux : avantage qu'une autre photo doit avoir pour imposer son teint
  /* Lecture du blanc : rayon de l'iris écarté (1 = son bord), nombre minimal de points, part des plus clairs
     ignorée (reflets), part gardée ensuite */
  OEIL: { iris: 1.15, points: 30, reflets: 0.02, clairs: 0.1 },
  /* Peau juste à côté de l'œil (repères du visage) : elle reçoit la même lumière que lui, à l'ombre du front comme au soleil. */
  VOISINE: [193, 417, 119, 348],
  PEAU_MAX: 195, // clarté (0-255) de la peau la plus claire une fois la lumière corrigée : au soleil, l'œil est à l'ombre du front et ferait trop éclaircir
  ROUGE_MAX: 218, // et sa couleur la plus forte : au-delà la peau vire au rose vif
  GAIN_MIN: 0.5, // en lumière, quand le teint vient d'une autre photo de la même personne
  /* Monture de lunettes : creux de clarté en travers de l'arête du nez, entre le front et le haut du nez.
     creux : clarté au plus sombre, par rapport à la peau trois pas plus haut ou plus bas ; large : part de la hauteur du visage */
  PONT: { creux: 0.5, pas: 40, ecart: 3, large: 0.012 },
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
  FRONT: { bas: -1.8, haut: 0.8 }, // cm : écart permis au front moyen, au milieu
  GOLFE: { bas: -1.8, haut: 0.9 }, // cm : aux golfes
  PASSES: 6, // cases gagnées autour de chaque morceau du patron
  /* Fondu d'une coupe (voir FONDUS, jeu/coupes.js) : 0 où la peau est nue, 1 où les cheveux sont pleins. */
  NUQUE: 5, // cm : le fondu descend d'autant derrière la tête
};

/* ---------- scan/masques.js ---------- */
export const SCAN_MASQUES = {
  COTE: 384, // pixels : côté du carré donné aux lecteurs
  CADRE: 2, // côté du carré, en hauteurs de visage
  HAUT: 0.6, // part du carré au-dessus du milieu du visage : les cheveux doivent y tenir
  ECLAT: 2, // un point de cheveux plus clair que tant de fois la clarté médiane est un reflet, il ne donne pas la couleur
};

/* ---------- scan/galbe.js ---------- */
export const SCAN_GALBE = {
  SECTEURS: 40, // directions lues autour de la tête, par vue
  DOUTE_JOUE: 0.3, // cm : aux joues et à la mâchoire les points du visage sont déjà bons, il faut un écart franc
  VISAGE: { z: 1.5, y: 9 }, // cm : devant et en dessous, c'est le visage, que le repère connaît mieux que le contour
  DOUTE: 0.15, // cm : finesse du contour lu ; un écart plus petit n'est pas cru
  PROFIL: 56, // degrés : au-delà, une vue ne donne que le contour
  TOURS_PROFIL: 4, // essais pour cadrer une vue de profil sur son contour
  POINTS_PROFIL: 6, // points de peau qu'il faut sur le contour pour s'y fier
  RANGS: 0.5, // cm : hauteur d'une rangée, pour les joues et la mâchoire
  BAS_RANGS: -6, // cm : plus bas que l'angle de la mâchoire, le bord vu est celui du cou
  MAX_JOUE: 1.2, // cm
  TOTAL: 2.2, // cm : déplacement le plus grand d'un sommet, tous tours confondus
  CHERCHE: 2.5, // cm : jusqu'où l'on cherche le vrai bord de part et d'autre du modèle
  CHEVEUX: 0.2, // cm : épaisseur de cheveux la plus fine entre le crâne et le contour vu
  BAS: -8.5, // cm : en dessous c'est le cou, que l'épaule cache
  MAX: 2, // cm : déplacement le plus grand
  MAX_CHEVEUX: 1.2, // cm : sous les cheveux on ne sait pas où est le crâne, on corrige moins
  SOUPLE: 0.25, // plus c'est grand, moins le point tire la forme
  SOUPLE_CHEVEUX: 0.8,
  LIBRE: 3, // cm : autour d'un point lu, le crâne n'est plus tenu à sa forme moyenne
  TOURS: 2,
};

/* ---------- scan/lisiere.js ---------- */
export const SCAN_LISIERE_LUE = {
  FIN: 0.9, // cm entre deux nœuds du contour
  ANGLE_MAX: 1.1, // radians autour de la tête : plus loin (oreille, nuque) le contour de référence est gardé
  LARGE: 0.7, // cm : sommets pris de part et d'autre d'un nœud, le long du contour
  PORTEE: 2.6, // cm : en travers du contour
  MAX: 2.2, // cm : déplacement le plus grand d'un nœud
  PAS: 0.1, // cm
  FACE: 0.35, // un sommet vu trop de biais ne compte pas
  MINIMUM: 8, // sommets lus pour croire un nœud
  SOMMET: 11.5, // cm : au-dessus, c'est le dessus du crâne
  COTES: { de: 1.25, a: 2.3, bas: 2.5, haut: 8 }, // radians autour de la tête, puis cm : côtés, au-dessus de l'oreille
  FRONT_NU: { bas: 5, haut: 8.5, large: 4 }, // cm : peau du front, pour comparer
  FONDU: 0.25, // côtés plus clairs que le dessus d'au moins cette part de l'écart avec la peau : dégradé
  CHEVELU: 0.5, // part du dessus du crâne vue en cheveux, en dessous la lisière n'est pas lue
};

/* ---------- scan/multivues.js ---------- */
export const SCAN_MULTIVUES = {
  PRECISION_CM: 0.1, // écart habituel d'un point du repère bien placé
  SOUPLESSE_CM: 0.1, // écart permis entre le modèle et la vraie tête
  ABERRANT_CM: 0.3, // au-delà, le point pèse de moins en moins
  ECART_MAX_CM: 1.6,
  /* Vues qui donnent la forme : une par angle, sans dépasser 49° où le repère devient trop faux. Rend leurs rangs. */
  ANGLES_FORME: [0, -15, 15, -30, 30, -43, 43],
  ECART_ANGLE: 9, // degrés
  LACET_FORME: 49,
  TOURS: 3, // allers-retours entre la forme et les écarts
  CONFIANCE: 2, // force des points du repère devant la forme moyenne, à partager entre les vues ; 1 au plus pour une vue
  RETENUE_DEFAUT: 2, // retient les défauts habituels du repère (carte2.json, modes), un par personne
};

/* ---------- scan/oreilles.js ---------- */
export const SCAN_OREILLES = {
  /* Où commence l'oreille : demi-largeur du crâne (cm) à la hauteur y, soit base + pente × y. */
  RACINE: { base: 7.05, pente: 0.17 },
  SAILLIE: 1.6, // cm entre le crâne et le bord de l'oreille du modèle
  CENTRE: { y: 0.8, z: 1, bas: -3, haut: 4.4, arriere: -2.4, avant: 2.4 }, // cm : point fixe et limites
  /* Différence courante d'une personne à l'autre (cm ; 1 : taille du modèle), et combien de fois on peut la dépasser. */
  HABITUEL: { ecart: 0.5, haut: 0.12, large: 0.1, place: 0.3, fond: 0.3 },
  LIMITE: 2.4,
  CHERCHE: 0.9, // cm : jusqu'où l'on cherche le vrai bord de part et d'autre
  CHERCHE_MASQUE: 1.6, // cm : avec le masque de la tête, on peut chercher plus loin sans se tromper de bord
  FORCE_MASQUE: 6, // confiance dans un bord lu sur le masque, par rapport à un bord lu à la couleur
  HALO: 0.12, // cm : le masque déborde un peu de la tête (mesuré sur quatre têtes connues)
  FACE_MAX: 9, // degrés : vue assez de face pour mesurer la largeur d'une oreille à l'autre
  DETACHEE: 0.3, // en dessous, l'oreille se détache sur le fond (0 : tête de face)
  PAS: 0.05, // cm
  EPAIS: 0.12, // cm : où lire la couleur, de chaque côté du bord
  ECART_PEAU: 0.35, // différence de nuance avec la joue, au-delà ce n'est plus de la peau
  CONTRASTE: 0.6, // différence de couleur d'un bord franc, en logarithme
  SEUIL: 0.3, // force en dessous de laquelle un bord est ignoré
  RETENUE: 0.3, // préfère le bord le plus proche
  PRECISION: 1.5, // cm : un grand nombre rend l'oreille plus proche du modèle
  POINTS: 40, // points du contour
  POINTS_MIN: 20, // bords vus, toutes images confondues ; moins : oreilles cachées par les cheveux
  CACHEE: -0.1, // une oreille passée derrière la joue n'est pas lue
  OUVERTURE: 1.3, // radians de part et d'autre de la direction où l'oreille dépasse
  TOURS: 6,
};

/* ---------- scan/page.js, scan/fabrique.js, scan/ecran.js ---------- */
export const SCAN_PAGES = {
  /* Après chaque page coupée par le téléphone, le même travail reprend en plus léger ; après la dernière valeur, on s'arrête. */
  TAILLES: [1536, 1024, 768], // pixels de côté de la peau dépliée
  ALLEGE: [1, 0.75, 0.55], // part de SCAN_SAISIE.COTE_MAX gardée pour chaque vue
  CONTOUR_ESSAIS: 2, // pages coupées avant de se passer du contour de la tête
  OUVERTURES: 3, // fois où le jeu rouvre un visage ni gardé ni refusé
  FACE_MAX: 20, // degrés : au-delà, aucune vue n'est de face
  COTE_VU: 20, // degrés : en dessous, il manque un côté
  QUALITE_VUE: 0.95, // JPEG, 0 à 1 : vues gardées entre deux pages
  QUALITE_PEAU: 0.88,
  QUALITE_ZONE: 0.9,
  AFFICHE_MS: 50, // laisse le message s'afficher avant un calcul qui bloque la page
  /* Front haut : teinte lue plus loin au-dessus (PAS, en hauteurs de visage). Écarts de couleur sur 0-255. */
  FRONT: { POINTS: [10, 109, 338], PAS: [0.3, 0.36, 0.42], RAYON: 0.02, PAS_PEAU: 40, MEME: 38 },
  FRANGE: { POINTS: [10, 109, 338, 67, 297], RAYON: 0.015, MINIMUM: 3 },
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
  FACE: 8, // images de face avant de passer aux côtés
  MENTON: 18, // degrés : tête plus levée ou plus baissée que cela, on demande de la redresser
  /* Temps laissés au film, en ms : s'ouvrir, démarrer, sauter à un instant, afficher l'image. */
  FILM: { OUVERTURE_MS: 30000, LANCE_MS: 4000, SAUT_MS: 3000, IMAGE_MS: 120 },
  TENUE: 16, // images ; quelqu'un qui tourne peu la tête finit quand même
};

/* ---------- scan/teint.js ---------- */
export const SCAN_TEINT = {
  GARDE: 0.15, // part des variations d'origine conservée
  FLOU: 0.028, // rayon du flou, en fraction du patron
  PAS: 4, // le calcul se fait sur une grille 4 fois plus petite
  GARDE_BARBE: 0.9, // part de la barbe de la photo laissée intacte quand elle n'est pas redessinée
  LIMITE: 0.95, // correction la plus forte, en logarithme
  CERNES: 0.55, // part retirée de l'ombre des paupières
  CERNES_COULEUR: 0.5, // part de la couleur de cette ombre ramenée vers la peau ; à 1 une tache bleu-vert apparaissait contre le nez
  BARBE: { seuil: 0.16, max: 0.75 }, // assombrissement à partir duquel on voit une barbe, et sa force la plus grande
  /* Lèvres : jamais plus bleues ou plus vertes que la peau, défaut courant sous une lumière colorée. */
  LEVRES_DEDANS: 0.45, // clarté, par rapport à la peau, sous laquelle on est dans la bouche et non sur les lèvres
  LEVRES_CLARTE: -0.3, // rouge des lèvres par rapport à la peau, en logarithme : au-dessus, une photo délavée les rendait plus claires que la joue
  LEVRES: [0, -0.5, -0.5], // écart à la peau par rapport au rouge, en logarithme ; à -0,3 les lèvres d'une photo pâle restaient couleur peau
};

/* ---------- scan/tete.js ---------- */
/* Photo très éclaircie : au-dessus de ce niveau de lumière (0 à 1) les clairs se tassent au lieu de brûler. */
export const SCAN_EPAULE = 0.8;

export const SCAN_LISIERE = { plein: 0.2, nu: 0.62 };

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
  LUNETTES: 0.05, // part de la note gardée quand une monture est vue : une photo sans lunettes passe devant
  TANGAGE_NEUTRE: -4, // degrés, tête droite vue par le repère
  BOUCHE: 40, // poids de l'ouverture de la bouche (en part de la hauteur du visage) : 2,5 % de trop divisent la note par deux
  BOUCHE_FERMEE: 0.015, // écart des lèvres, en part de la hauteur du visage, sous lequel la bouche compte comme fermée
};
