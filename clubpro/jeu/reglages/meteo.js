/* Météo : temps de chaque match, terrain mouillé, pluie à l'image et au son.
   Un bloc par sujet, au nom du fichier qui s'en sert. Aucun calcul ici : seulement des valeurs à régler. */

/* ---------- jeu/meteo.js ---------- */
/* Réglage « Variée » : temps de chaque match. Coupe et championnat ont un temps fixe, comme leur heure. */
export const CALENDRIER_METEO = {
  entrainement: 'sec',
  coupe: ['sec', 'pluie', 'sec'], // quart, demie, finale
  championnat: ['sec', 'mouille', 'pluie', 'sec', 'sec', 'pluie', 'sec'], // un par journée
  libre: { sec: 0.6, mouille: 0.15, pluie: 0.25 }, // part des matchs
};

/* ---------- jeu/match/sol.js ---------- */
/* Une fiche par temps. Celle du temps sec est la référence : la changer change tous les matchs. */
export const SOLS = {
  sec: {
    ROULEMENT: 1.9, // m/s perdus par seconde quand le ballon roule
    ROULEMENT_PREVU: 2.8, // le même, air compris, dans la tête des joueurs
    FREIN_REBOND: 1, // part de la vitesse perdue au rebond, 1 au sec
    REBOND: 1, // hauteur du rebond
    APPUIS: 1, // force des virages et des freinages
    ELAN: 1, // force des démarrages
    GANTS_MS: 0, // m/s : frappes que le gardien ne peut plus bloquer, il les repousse
  },
  mouille: {
    ROULEMENT: 1.5,
    ROULEMENT_PREVU: 2.45,
    FREIN_REBOND: 0.6,
    REBOND: 0.95,
    APPUIS: 0.9,
    ELAN: 0.96,
    GANTS_MS: 1.5,
  },
  pluie: {
    ROULEMENT: 1.4,
    ROULEMENT_PREVU: 2.35,
    FREIN_REBOND: 0.5,
    REBOND: 0.92,
    APPUIS: 0.86,
    ELAN: 0.95,
    GANTS_MS: 2.5,
  },
};

/* ---------- jeu/affichage/eclairage.js ---------- */
/* Eau sur la pelouse et brouillard, selon le temps. eau : 0 sèche, 1 trempée ; panneaux : leur reflet, par rapport au sec. */
export const ASPECTS = {
  sec: { eau: 0, panneaux: 1, brouillard: [60, 210] }, // m : début et fin
  mouille: { eau: 0.75, panneaux: 1.6, brouillard: [60, 210] },
  pluie: { eau: 1, panneaux: 2, brouillard: [38, 165] },
};
/* Ce qui change sous la pluie dans les fiches de lumiere.js, HEURES : ciel couvert, plus de soleil franc. */
export const CIEL_DE_PLUIE = {
  nuit: {
    ambiance: 0.6,
    projecteur: { couleur: 0xf2f5ff, force: 3.5, place: [-17, 38, -20] },
    mats: { lampes: 1, halo: 1.35 },
    brins: 3,
  },
  soir: {
    exposition: 1,
    ambiance: 0.7,
    ciel: { haut: 0xa9b6d2, sol: 0x4d5440, force: 1.1 },
    projecteur: { couleur: 0xe8ecff, force: 2.7, place: [-17, 38, -20] },
    contre: { couleur: 0xcfd8ff, force: 0.7, accueil: [2.2, 0.3] },
    ombresMats: 0.25,
    ombreTribune: 0,
    mats: { lampes: 0.9, halo: 0.9 },
    public: { eclat: [1.2, 1.2, 1.28], lointain: [0.13, 0.15, 0.2] },
    brins: 2.4,
    lueurPanneaux: 0.8,
    rampes: [4.2, 4.5, 5],
    voute: ['#2b3446', '#3f4a5f', '#5c677b', '#667083', '#4a5260'],
    clarteCiel: 0.9,
    nuages: { part: 0.62, couleur: [96, 106, 126] },
    brume: '#5a6577',
    horizon: { couleur: '#475064', melange: 0.75, lumieres: 0.8 },
    reflets: { ciel: 0x6d7c98, horizon: 0x8390a8, tribunes: 0x33363f, pelouse: 0x35492a, force: 0.7, soleil: 12 },
  },
  jour: {
    exposition: 0.93,
    ciel: { haut: 0xc6d0dc, sol: 0x5f6a4c, force: 1.75 },
    projecteur: { couleur: 0xeef2f8, force: 1.9, place: [-24, 34, -18] },
    contre: { couleur: 0xdfe6f0, force: 0.35, accueil: [1.6, 0.3] },
    ombreTribune: 0.12,
    mats: { lampes: 0.7, halo: 0.3 },
    public: { eclat: [1.65, 1.68, 1.74], lointain: [0.3, 0.34, 0.4] },
    etoffe: 0.85,
    brins: 2.5,
    lueurPanneaux: 0.35,
    rampes: [2.6, 2.7, 2.9],
    voute: ['#7d8893', '#8f9aa5', '#a9b3bc', '#b2bbc3', '#8b949c'],
    clarteCiel: 1.05,
    nuages: { part: 0.6, couleur: [120, 130, 142] },
    brume: '#97a2ac',
    horizon: { couleur: '#808c98', melange: 0.8, lumieres: 0.25 },
    reflets: { ciel: 0x9aa6b4, horizon: 0xb4bec8, tribunes: 0x55585e, pelouse: 0x44603a, force: 0.9, soleil: 6 },
  },
};

/* ---------- jeu/pelouse.js ---------- */
export const EAU = {
  SOMBRE: 0.64, // clarté qui reste à l'herbe trempée
  MATS_M: [48, 32, 58], // place des quatre mâts qui se reflètent : largeur, hauteur, longueur
  /* force des reflets, selon l'heure : ciel (rouge, vert, bleu) et lampes des mâts */
  REFLETS: {
    nuit: { ciel: [0.1, 0.13, 0.19], mats: 0.85 },
    soir: { ciel: [0.21, 0.19, 0.22], mats: 0.45 },
    jour: { ciel: [0.27, 0.32, 0.38], mats: 0.15 },
  },
};

/* ---------- jeu/affichage/pluie.js ---------- */
export const PLUIE = {
  GOUTTES: 4200, // au plus, sur la meilleure qualité d'image
  IMPACTS: 520, // gouttes qui éclatent au sol, au plus
  VITESSE_MS: 11,
  VENT_MS: [1.6, 0.7], // largeur, longueur du terrain
  TRAINEE_M: 0.42, // longueur visible d'une goutte
  LARGEUR_M: 0.007,
  /* volume de pluie dessiné autour du jeu ; au loin on ne distinguerait plus une goutte */
  VOLUME_M: { pres: 20, loin: 42, hauteur: 15 },
  VUE_LOIN_M: 18, // distance de la caméra au jeu à partir de laquelle on prend le grand volume
  BORD_M: [28, 40.5], // au-delà, les toits des tribunes abritent
  OPACITE: { nuit: 0.5, soir: 0.46, jour: 0.42 },
  CLARTE: { nuit: [0.72, 0.8, 0.95], soir: [0.72, 0.76, 0.86], jour: [0.86, 0.9, 0.95] },
  IMPACT_S: 0.26, // durée d'un éclat
  IMPACT_M: 0.09, // taille d'un éclat
};

/* ---------- jeu/affichage/gerbes.js ---------- */
/* Eau soulevée par le ballon et les joueurs, sur terrain mouillé. */
export const GERBES = {
  GOUTTES: 340, // en l'air en même temps, au plus
  TAILLE_M: 0.034, // les plus grosses
  POIDS: 7.5, // m/s² : un peu moins que la pesanteur, l'air freine les petites gouttes
  VIE_S: 0.55,
  RAS_M: 0.2, // hauteur du ballon sous laquelle il soulève l'eau
  BALLON_MS: 5, // vitesse à partir de laquelle il en soulève en roulant
  BALLON_PAR_M: 5, // gouttes par mètre parcouru
  CHOC_MS: 4, // changement de vitesse du ballon qui fait une gerbe : frappe, rebond
  CHOC: 34, // gouttes
  COURSE_MS: 5, // course à partir de laquelle les pieds en soulèvent
  COURSE_PAR_M: 2,
  GLISSADE_PAR_M: 20, // tacle glissé
};
