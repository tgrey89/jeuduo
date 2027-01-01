/* Corps, tenue et animation des joueurs.
   Un bloc par sujet, au nom du fichier qui s'en sert. Aucun calcul ici : seulement des valeurs à régler. */

/* ---------- jeu/joueurs/allures.js ---------- */
export const CORPS_ALLURES = {
  /* bras, buste, rebond : amplitude du mouvement (1 = celle de la capture)
   coude : bras plus ou moins pliés ; ouvert : coudes écartés du corps (rad)
   penche : buste vers l'avant (rad) ; tete : regard levé (rad)
   cadence : pas plus courts et plus rapides au-dessus de 1 ; bas : bassin abaissé (m) */
  PROFILS: {
    finisseur: {
      bras: 1.12,
      buste: 1.1,
      rebond: 1.0,
      coude: 0.08,
      ouvert: 0.02,
      penche: 0.05,
      tete: 0,
      cadence: 1.02,
      bas: 0,
    },
    ailier: {
      bras: 1.32,
      buste: 1.25,
      rebond: 0.85,
      coude: 0.2,
      ouvert: -0.04,
      penche: 0.08,
      tete: 0.03,
      cadence: 1.08,
      bas: 0.005,
    },
    meneur: {
      bras: 0.68,
      buste: 0.8,
      rebond: 1.15,
      coude: -0.18,
      ouvert: 0.08,
      penche: -0.01,
      tete: 0.1,
      cadence: 0.96,
      bas: 0,
    },
    recuperateur: {
      bras: 1.0,
      buste: 0.9,
      rebond: 0.75,
      coude: 0.05,
      ouvert: 0.14,
      penche: 0.11,
      tete: 0.06,
      cadence: 1.04,
      bas: 0.02,
    },
    central: {
      bras: 0.8,
      buste: 0.7,
      rebond: 1.25,
      coude: -0.1,
      ouvert: 0.18,
      penche: -0.04,
      tete: 0.04,
      cadence: 0.93,
      bas: 0,
    },
    lateral: {
      bras: 1.2,
      buste: 1.05,
      rebond: 0.95,
      coude: 0.14,
      ouvert: 0.0,
      penche: 0.03,
      tete: 0.02,
      cadence: 1.05,
      bas: 0,
    },
    gardien: {
      bras: 0.78,
      buste: 0.8,
      rebond: 1.1,
      coude: -0.05,
      ouvert: 0.2,
      penche: 0.0,
      tete: 0.02,
      cadence: 0.96,
      bas: 0,
    },
  },
  NEUTRE: { bras: 1, buste: 1, rebond: 1, coude: 0, ouvert: 0, penche: 0, tete: 0, cadence: 1, bas: 0 },
  /* les profils doivent se reconnaître de loin, à la caméra du match */
  RELIEF: 1.6,
  /* écart maximal d'un joueur à son profil */
  ECART: {
    bras: 0.16,
    buste: 0.15,
    rebond: 0.15,
    coude: 0.12,
    ouvert: 0.06,
    penche: 0.035,
    tete: 0.03,
    cadence: 0.025,
    bas: 0.006,
  },
  AMPLES: [
    ['LeftArm', 'bras', 1],
    ['RightArm', 'bras', -1],
    ['Spine1', 'buste', 0],
    ['Spine2', 'buste', 0],
  ],
  TORSION: 0.5, // part de la torsion du buste de la capture : les épaules tournaient deux fois trop
  /* foulée allongée au-dessus de 1, selon la capture jouée : à la cadence d'origine, le trot et la course moulinent */
  LONGUEURS: { trot: 1.3, course: 1.13, sprint: 1 },
  LONGUEUR_MS: [2, 3], // m/s : l'allongement s'installe entre ces deux vitesses
  LONGUEUR_SOUPLESSE: 8, // 1/s : pas d'à-coup en changeant de capture
  /* [m/s, facteur] : vitesse annoncée au choix de la capture. Au-dessus de 1, on quitte plus tôt les petits pas du trot */
  CHOIX: [
    [3.4, 1],
    [3.6, 1.28],
    [4.7, 1.1],
    [5.6, 1.04],
    [6.2, 1.15],
    [7.5, 1],
  ],
  /* [m/s, rad] : buste redressé ; la capture se penche de 15 à 20 degrés à toutes les allures */
  REDRESSE: [
    [2, 0],
    [3.3, 0.14],
    [4.7, 0.18],
    [7.5, 0.08],
  ],
  MOYENNE: 0.5, // s : durée sur laquelle on retient la position moyenne d'un membre
};

/* ---------- jeu/joueurs/athlete.js ---------- */
export const CORPS_ATHLETE = {
  MANCHE_EPAULE: 0.35, // part du deltoïde qui se voit sous la manche
  /* Réglé sur des tours réels en cm (outils/tests/mensurations.mjs), pas à l'œil : le corps de base a des bras trop fins,
   des cuisses qui gonflent au-dessus du genou et des mollets trop gros.
   tour : [hauteur, étendue, largeur, devant, derrière], en part du rayon. trapeze : m vers le haut.
   bras, manche (tissu), avantBras, cuisse, short (tissu), mollet : [place sur l'os, part du rayon] ; deltoide : part du rayon, vers le dehors. */
  MUSCLES: {
    m: {
      tour: [
        [0.76, 0.17, 0.01, 0.05, 0.03],
        [0.33, 0.17, -0.08, -0.06, 0],
        [-0.06, 0.16, -0.08, 0, 0.03],
      ],
      trapeze: 0.012,
      deltoide: 0.09,
      bras: [
        [0.1, 0.02],
        [0.35, 0.22],
        [0.6, 0.29],
        [0.8, 0.08],
        [1, -0.13],
      ],
      manche: [
        [0.1, -0.03],
        [0.35, -0.1],
        [0.6, -0.2],
        [0.8, -0.26],
      ],
      avantBras: [
        [0, -0.13],
        [0.22, 0.1],
        [0.5, 0.1],
        [0.85, 0],
      ],
      cuisse: [
        [0.25, 0],
        [0.45, -0.05],
        [0.6, -0.13],
        [0.8, -0.13],
        [1, -0.03],
      ],
      short: [
        [0, 0],
        [0.15, -0.1],
        [0.35, -0.15],
        [0.6, -0.17],
      ],
      mollet: [
        [0, -0.03],
        [0.15, -0.14],
        [0.3, -0.21],
        [0.5, -0.05],
        [0.85, 0],
      ],
    },
    f: {
      tour: [
        [0.8, 0.16, 0.03, 0.02, 0.04],
        [0.4, 0.13, 0.13, 0.03, 0.04],
        [0.18, 0.12, -0.1, -0.03, -0.05],
        [-0.1, 0.12, -0.06, 0, 0.02],
      ],
      trapeze: 0.007,
      deltoide: 0.05,
      bras: [
        [0.1, 0.03],
        [0.35, 0.22],
        [0.6, 0.35],
        [0.8, 0.12],
        [1, -0.08],
      ],
      manche: [
        [0.1, -0.03],
        [0.35, -0.08],
        [0.6, -0.16],
        [0.8, -0.2],
      ],
      avantBras: [
        [0, -0.08],
        [0.22, 0.07],
        [0.5, 0.06],
        [0.85, 0],
      ],
      cuisse: [
        [0.25, 0],
        [0.45, -0.05],
        [0.6, -0.12],
        [0.8, -0.13],
        [1, -0.03],
      ],
      short: [
        [0, 0],
        [0.2, -0.04],
        [0.6, -0.08],
      ],
      mollet: [
        [0, -0.03],
        [0.15, -0.07],
        [0.3, -0.08],
        [0.5, -0.04],
        [0.85, 0],
      ],
    },
  },
};

/* ---------- jeu/joueurs/attentes.js ---------- */
export const CORPS_ATTENTES = {
  /* ecart : jambes plus ou moins ouvertes (rad) ; pas : pied gauche devant, droit derrière (rad) ; plie : genoux (rad)
   appui : bassin porté sur la jambe gauche (m) ; libre : genou de l'autre jambe relâché (rad) ; buste : penché vers l'avant (rad)
   bg, bd : bras gauche et droit = [écarté, en avant, coude plié] ; veille : attitude possible quand le ballon est près */
  ATTITUDES: [
    {
      ecart: -0.07,
      pas: 0,
      plie: 0.02,
      appui: 0,
      libre: 0,
      buste: -0.02,
      bg: [0.18, -0.06, 0.3],
      bd: [0.2, -0.04, 0.36],
    },
    {
      ecart: -0.03,
      pas: 0.05,
      plie: 0.02,
      appui: 0.045,
      libre: 0.3,
      buste: -0.02,
      bg: [0.24, -0.12, 0.3],
      bd: [0.18, 0.04, 0.5],
    },
    {
      ecart: -0.05,
      pas: 0.2,
      plie: 0.08,
      appui: 0,
      libre: 0.05,
      buste: 0.05,
      bg: [0.24, -0.16, 0.62],
      bd: [0.24, 0.12, 0.85],
      veille: 1,
    },
    {
      ecart: 0.02,
      pas: 0.06,
      plie: 0.3,
      appui: 0,
      libre: 0,
      buste: 0.16,
      bg: [0.34, 0.1, 0.95],
      bd: [0.34, 0.14, 1.05],
      veille: 1,
    },
    {
      ecart: 0.04,
      pas: -0.04,
      plie: 0.06,
      appui: 0.02,
      libre: 0.06,
      buste: 0.02,
      bg: [0.36, -0.08, 0.42],
      bd: [0.34, -0.1, 0.5],
      veille: 1,
    },
    {
      ecart: -0.04,
      pas: 0.12,
      plie: 0.04,
      appui: 0.035,
      libre: 0.2,
      buste: 0,
      bg: [0.2, -0.02, 0.4],
      bd: [0.3, -0.18, 0.75],
    },
  ],
  ECART: { ecart: 0.03, pas: 0.05, plie: 0.05, appui: 0.012, libre: 0.06, buste: 0.03, bras: 0.09 },
  TEMPS: [3.5, 9], // s : durée d'une attitude
  PASSAGE: 0.55, // s : durée du changement
  PIED: 0.2, // s : pied levé pendant le changement
};

/* ---------- jeu/joueurs/corpulence.js ---------- */
export const CORPS_CORPULENCE = {
  CRANS: 5, // crans par unité de poids : un corps gardé en mémoire par cran
  MINCE: 0.45, // un corps fin s'écarte moins du corps moyen qu'un corps fort
  ECART: 0.02, // m : bras écartés du buste au poids le plus fort
  VISAGE: 0.35, // part du poids qui se voit aussi sur le visage
  /* Épaississement : [hauteur entre hanche (0) et cou (1), étendue, largeur, devant, derrière], en part du rayon */
  BUSTE: [
    [0, 0.17, 0.18, 0.16, 0.2],
    [0.27, 0.24, 0.17, 0.42, 0.14],
    [0.64, 0.22, 0.2, 0.2, 0.12],
  ],
  CUISSE: 0.2,
  MOLLET: 0.1,
  BRAS: 0.24,
  AVANT_BRAS: 0.15,
  /* Visage : [x, y, z du centre, rayon, vers le dehors, vers le bas, vers l'avant] en cm, tête de référence. */
  RONDEURS: [
    [5.2, -1.9, 7, 3, 0.75, 0.1, 0.35],
    [5.3, -5.2, 5.2, 3.2, 1.3, 0.5, 0.2],
    [2.4, -8.2, 7.2, 3, 0.4, 1.2, 0.4],
  ],
  COU: { part: 0.15, z: 1 }, // élargissement du cou, et place de son axe (cm)
};

/* ---------- jeu/joueurs/traits.js ---------- */
export const CORPS_TRAITS = {
  /* Déplacement (cm) quand le curseur est au bout ; centre et rayons : zone concernée, tête de référence. */
  NEZ: { centre: [0, 0.3, 12], rayons: [1.5, 2.3, 2.6], avant: 0.7, haut: -0.1 },
  POMMETTES: { centre: [4.9, 0.4, 7.6], rayons: [2.4, 1.8, 3], avant: 0.35, dehors: 0.4 },
  OREILLES: { ecart: 0.8 }, // décollement du bord de l'oreille
  MACHOIRE: { centre: [5.4, -5, 4.5], rayons: [2.8, 3.2, 4], dehors: 0.5 }, // angle de la mâchoire, de chaque côté
  MENTON: { centre: [0, -8.4, 8], rayons: [3.2, 2.2, 3.2], bas: 0.6 },
};

/* ---------- jeu/joueurs/cou.js ---------- */
export const CORPS_COU = {
  CREUX: { y: -4.6, haut: 4.2, fond: 1.5 }, // hauteur du milieu, étendue, profondeur
  TAILLE: { y: -6.2, haut: 3.6, homme: 0.07, femme: 0.09 }, // part de largeur retirée ; à 0,02 le cou d'un homme était aussi large que sa mâchoire
  /* creux de la gorge : hauteur du milieu, étendue, recul (cm), demi-largeur, et limite sous la mâchoire (y + 0,6 z) */
  GORGE: { y: -10, haut: 3, fond: 2, large: 4.5, sous: [-6.5, -4.5], menton: { z: 4.5, y: -9.5, haut: 0.8, rayon: 2 } },
  SILLON: { large: 1.1, fond: 0.4 }, // entre les deux muscles de la nuque
  /* bas de la nuque ramené vers l'avant (cm) : hauteur du milieu, étendue, avancée, demi-largeur ; bord : hauteurs entre
     lesquelles l'effet s'éteint, pour que le cou rejoigne le corps sous le maillot */
  BAS_NUQUE: { y: -11, haut: 3, fond: 1.6, large: 5, bord: [-15, -13.5] },
  MUSCLE: { haut: [6, -3, -1.6], bas: [1.6, -12.5, 4.6], rayon: 1.15, homme: 0.35, femme: 0.2 }, // à 0,55 le muscle faisait une bosse sur le côté de la nuque
};

/* ---------- jeu/joueurs/habiller.js ---------- */
export const CORPS_HABILLAGE = {
  VOISINS: 16, // points de peau qui guident chaque point du tissu
  PORTEE: 0.03, // m : distance sur laquelle leur influence baisse
  PASSES: 12, // lissage du déplacement le long du tissu
};

/* ---------- jeu/joueurs/visage.js ---------- */
export const CORPS_TEINT = {
  ROUGE_MIN: 1.12, // rouge au moins, par rapport au vert : à 1,31 une peau pâle bien éclairée devenait orange
  BLEU_MAX: 0.92, // bleu au plus, par rapport au vert : à 0,8 une peau claire et rosée devenait orangée
};

/* ---------- jeu/joueurs/tombe.js ---------- */
export const CORPS_TOMBE = {
  SECTEURS: 32, // parts autour du corps
  BANDES: 20, // tranches de la poitrine à l'ourlet
  RENTREE: 0.06, // m rentrés au plus par mètre descendu ; 0 : maillot qui tombe droit
  RENTREE_LOURD: 0.1, // en plus pour le poids le plus fort : sous le ventre le tissu revient vers le corps
  RETENUE: 0.8, // part du mouvement des cuisses retirée au maillot ; 1 : l'ourlet ne suit que le bassin
  HAUT_TORSE: 0.74, // départ du tombé : 0 au bassin, 1 au cou
  RAMPE: 0.05, // m : mise en route progressive sous la poitrine
  LISSAGES: 6, // passes d'adoucissement
};

/* ---------- jeu/joueurs/deformation.js ---------- */
export const CORPS_DEFORMATION = {
  PETIT: 0.001, // m : pas de dérivée, pour les normales
};

/* ---------- jeu/joueurs/doigts.js ---------- */
export const CORPS_DOIGTS = {
  DEPART: 8, // sommets du poignet d'où partent les distances
  COUPE: 0.63, // part de la longueur de la main où les cinq doigts sont séparés
  /* recul : de la coupe à la jointure ; fondu : raccord avec la paume (parts de la longueur de la main)
     ecart : vers le pouce ; pli : flexion à la jointure, puis à chaque articulation (degrés) */
  DOIGTS: [
    { ecart: 3, pli: [16, 28, 16], recul: 0.13, fondu: [0.48, 0.66] },
    { ecart: 0, pli: [20, 32, 19], recul: 0.13, fondu: [0.48, 0.66] },
    { ecart: -2, pli: [21, 33, 19], recul: 0.13, fondu: [0.48, 0.66] },
    { ecart: -4, pli: [19, 30, 18], recul: 0.13, fondu: [0.48, 0.66] },
  ],
  POUCE: { ecart: 12, pli: [14, 4, 6], recul: 0.12, fondu: [0.22, 0.5] },
  JOINTURES: [0.42, 0.74], // place des deux articulations le long du doigt
  PAS_LIGNE: 12,
};

/* ---------- jeu/joueurs/ecartement.js ---------- */
export const CORPS_ECARTEMENT = {
  LENT_MS: 3.2, // m/s : jusque-là, l'écart de marche s'applique en entier
  VITE_MS: 5.5, // m/s : au-delà, on laisse la foulée d'origine
  ECART_LENT: 0.16, // m entre les chevilles, à petite vitesse
  ECART_VITE: 0.06, // m : en course, les pieds se posent presque sur une même ligne, sans se croiser
  TOLERANCE: 0.05, // m : un appui ne se rompt que si le croisement est net
  SOUPLESSE: 22, // 1/s : rapidité du décalage, assez lente pour ne pas faire de saut
  MAXI: 0.35, // m : au-delà, la jambe se tordrait
  PETIT_PAS_S: 0.16, // s : durée du pas qui remet un pied à sa place
};

/* ---------- jeu/joueurs/figure.js ---------- */
export const CORPS_FIGURE = {
  CORPS: {
    tete: 1,
    tete2: 1,
    chute: 1,
    releve: 1,
    joie: 1,
    joie2: 1,
    roue: 1,
    salto: 1,
    poulet: 1,
    tacle: 1,
    tacle2: 1,
    retourne: 1,
    plongeante: 1,
    chute2: 1,
  },
  /* gestes qui finissent au sol : pieds libres jusqu'à ce que le joueur soit debout, tête non tenue vers le ballon */
  SOL: { tacle: 0.1, tacle2: 0.1, retourne: 0.12, plongeante: 0.12, chute2: 0.08 },
  /* joueur de champ aux aguets : part de la pose fléchie de la capture, trop accroupie si on la prend entière */
  FLECHI: 0.45,
  /* debout : écart (m) au-delà duquel un pied se replace */
  /* rad : plus grande rotation du bassin vers la direction réelle ; au-delà de DEVIE_MAX, la capture va ailleurs (demi-tour), on ne corrige pas */
  PAUME_AVANT: 0.12, // paumes vers les cuisses, à peine tournées vers l'avant : le pouce se voit
  PAUME_PART: 0.8, // le reste vient de la capture
  DEVIE: 0.8,
  DEVIE_MAX: 1.3,
  REPLACE: 0.08,
  CRANE: 0.22, // m, de l'articulation de la tête au sommet du crâne
};

/* ---------- jeu/joueurs/greffe.js ---------- */
export const CORPS_GREFFE = {
  DEBUT: -0.014, // m le long de l'avant-bras, 0 au poignet : bord de la manchette, donné par outils/corps/main.py
  FIN: 0.034, // m : la main a repris sa propre forme
  RECOUVRE: 0.014, // m : l'ancien avant-bras continue un peu sous la manchette
  DESSUS: 0.0004, // m : la manchette passe juste au-dessus
  RETRAIT: 0.0035, // m : l'ancienne peau s'enfonce sous la main neuve
  FEMME: 0.9, // taille de la main par rapport à celle d'un homme
  OMBRE: 215, // éclairement moyen de la peau, sur 255
};

/* ---------- jeu/joueurs/jambes.js ---------- */
export const CORPS_JAMBES = {
  /* Jambe sculptée. h : 0 hanche, 1 genou, 2 cheville. an : 0 devant, +90 côté extérieur, 180 derrière. Rayons d'un athlète (cuisse 56 cm de tour, mollet 40, cheville 22), puis chaque muscle en relief. */
  TOUR: [
    [0.36, 0.09, 0.094, 0.006],
    [0.55, 0.089, 0.093, 0.01],
    [0.68, 0.082, 0.087, 0.01],
    [0.8, 0.072, 0.077, 0.007],
    [0.9, 0.0625, 0.067, 0.003],
    [1, 0.0575, 0.061, -0.001],
    [1.08, 0.0545, 0.056, -0.006],
    [1.18, 0.0565, 0.061, -0.013],
    [1.27, 0.058, 0.0635, -0.017],
    [1.36, 0.0555, 0.06, -0.016],
    [1.47, 0.048, 0.052, -0.011],
    [1.6, 0.0395, 0.043, -0.005],
    [1.75, 0.0325, 0.0365, -0.001],
    [1.88, 0.031, 0.037, 0],
    [2.03, 0.0325, 0.04, 0.004],
  ],
  MUSC: [
    [58, 0.68, 34, 0.12, 0.011],
    [-46, 0.835, 25, 0.06, 0.0135],
    [4, 0.68, 17, 0.13, 0.006],
    [22, 0.82, 13, 0.1, -0.0065],
    [-14, 0.8, 12, 0.1, -0.0055],
    [140, 0.64, 30, 0.15, 0.0075],
    [-140, 0.64, 30, 0.15, 0.0075],
    [180, 0.72, 14, 0.18, -0.0065],
    [142, 0.94, 17, 0.07, 0.0045],
    [-142, 0.94, 17, 0.07, 0.005],
    [180, 1.0, 26, 0.055, -0.0055],
    [0, 0.995, 25, 0.034, 0.0115],
    [52, 0.99, 18, 0.045, -0.0055],
    [-52, 0.99, 18, 0.045, -0.005],
    [0, 0.925, 30, 0.022, -0.0035],
    [0, 1.105, 15, 0.028, 0.005],
    [-62, 1.03, 20, 0.04, 0.0035],
    [-146, 1.275, 34, 0.08, 0.013],
    [146, 1.235, 30, 0.075, 0.0095],
    [180, 1.27, 11, 0.09, -0.0045],
    [-100, 1.42, 28, 0.05, -0.0025],
    [98, 1.36, 24, 0.12, 0.003],
    [0, 1.45, 46, 0.2, 0.0025],
    [90, 1.76, 30, 0.1, -0.002],
    [-90, 1.76, 30, 0.1, -0.002],
    [180, 1.8, 18, 0.12, 0.0025],
    [96, 1.975, 20, 0.03, 0.0035],
    [-92, 1.965, 20, 0.03, 0.0045],
  ],
  PIED: [
    [0, 0.016, 0.062, 0.02],
    [0.04, 0.027, 0.08, 0.016],
    [0.12, 0.0345, 0.088, 0.013],
    [0.25, 0.0345, 0.086, 0.013],
    [0.38, 0.034, 0.076, 0.014],
    [0.52, 0.039, 0.064, 0.013],
    [0.66, 0.0455, 0.054, 0.012],
    [0.78, 0.0455, 0.047, 0.013],
    [0.88, 0.039, 0.04, 0.016],
    [0.95, 0.028, 0.034, 0.02],
    [1, 0.012, 0.027, 0.025],
  ],
};

/* ---------- jeu/joueurs/maillot.js ---------- */
export const CORPS_MAILLOT = {
  NA: 48, // secteurs autour du corps
  NH: 12, // tranches de hauteur
  HAUT: 0.2, // m au-dessus du bassin : début de la reprise
  BAS: 0.112, // m sous le bassin : ourlet devant et derrière
  COTES: 0.014, // m : ourlet un peu plus haut sur les côtés
  JEU: 0.007, // m entre le short et le maillot
  RENTRE: 0.03, // m : retrait du haut du short, caché par le maillot
  LISSAGE: 0.85, // part des plis d'origine effacée à l'ourlet
};

/* ---------- jeu/joueurs/matieres.js ---------- */
export const CORPS_MATIERES = {
  /* Matières : occlusion des creux, tissu (maille et reflet rasant), peau (lumière qui diffuse sous la surface, grain, transpiration). */
  /* Les photos de peau sont plus foncées aux jambes qu'aux bras : gain mesuré, par texture (avant-bras / cuisse). */
  JAMBES: { a: [1.14, 1.21, 1.14], b: [1.07, 1.08, 1.13], c: [1.29, 1.38, 1.26], d: [1.3, 1.4, 1.28] },
  /* part de couleur retirée à la lumière du décor, teinte chaude rendue, force des reflets du décor */
  PEAU: { NEUTRE: 0.85, CHAUD: ['1.05', '1.0', '.96'], REFLET: 0.6, ENVELOPPE: 0.9 }, // ENVELOPPE : 0 lumière dure, 1 très douce
  /* L'œil est au fond de l'orbite, à l'ombre de l'arcade et des paupières : sans cela le blanc brille plus que la peau.
     OMBRE : part de lumière reçue (1 : aucune ombre) ; LUEUR : clarté ajoutée pour que le regard ne s'éteigne pas. */
  OEIL: { OMBRE: 0.78, LUEUR: 0.08 },
  SOUS_MAILLOT: { RECUL: 0.12, BAS: 0.455, HAUT: 0.49 }, // m, puis hauteurs dans la texture : début et plein effet
  TISSU_RUGOSITE: 0.7, // 1 : coton mat ; plus bas, le léger brillant d'un maillot de sport
};

/* ---------- jeu/joueurs/pilosite.js ---------- */
export const CORPS_PILOSITE = {
  SEMIS: { n: 15000, jit: 0.34 }, // brins sur une barbe entière, désordre
  LARGE: { fin: 0.09, gros: 0.2 }, // cm : largeur des brins d'une barbe de trois jours, d'une barbe d'un centimètre
  RACINE: 0.8, // clarté minimale à la base : un poil court et sombre ferait un point noir
  PEU: 0.6, // cm : une barbe plus courte ne se voit pas de loin, l'ombre peinte suffit
  ECLAT: 0.45, // clarté ajoutée aux poils courts, que la lumière traverse
};

/* ---------- jeu/joueurs/silhouette.js ---------- */
export const CORPS_SILHOUETTE = {
  /* Bas du corps : short au-dessus du genou et moins large, cuisses et mollets dessinés, chaussettes montées sous le genou, chaussure basse à crampons. t : 0 hanche, 1 genou (cuisse) ; 0 genou, 1 cheville (jambe). */
  HS: 0.73,
};

/* ---------- jeu/joueurs/tenue.js ---------- */
export const CORPS_TENUE = {
  /* ----- Maillot : dessiné sur le patron du t-shirt ----- */
  BLASON_MAILLOT: 46, // points du patron, sur 1024
  /* Finitions d'un maillot de football, peintes d'après `tex/kit_f.png` : opacité de 0 (absent) à 1 (couleur pleine). */
  FINITIONS: { BORDS: 1, FLANCS: 0.9, OURLET_SHORT: 0.9 }, // bords de manches et col ; bandes des flancs ; bas du short
};

/* ---------- jeu/joueurs/drape.js ---------- */
export const CORPS_DRAPE = {
  FORCE: 1, // part du drapé simulé donnée à la tenue : 0 tenue d'origine, 1 tissu simulé tel quel
};

/* ---------- jeu/joueurs/tenue_bras.js ---------- */
export const CORPS_TENUE_BRAS = {
  LENT_MS: 2.5, // m/s : jusque-là, bras au plus près
  VITE_MS: 6, // m/s : au-delà, les coudes s'ouvrent comme dans une vraie course
  /* part de la direction de l'os tournée vers l'extérieur du corps, au plus : [marche, course] */
  COUDE: [0.17, 0.3],
  MAIN: [0.09, 0.12],
  LONG_BRAS: 0.28, // m, de l'épaule au coude
  LONG_AVANT_BRAS: 0.25, // m, du coude au poignet
  FLANC: 0.07, // m : la main reste au moins aussi loin dehors de l'épaule quand elle passe à côté du corps
  DEVANT: [0.08, 0.18], // m devant l'épaule : la main quitte le flanc, elle peut revenir devant le buste
  RESTE: 0.2, // part de l'écart d'origine gardée, pour que chacun bouge à sa façon
};

/* ---------- jeu/joueurs/bras_course.js ---------- */
/* [trot, sprint] ; degrés par rapport au buste, positifs vers l'avant */
export const CORPS_BRAS_COURSE = {
  DEBUT_MS: 1.9, // m/s : en dessous, bras de la marche
  FIN_MS: 2.8, // m/s : au-delà, bras de course en entier
  LENT_MS: 3, // m/s : vitesse du premier réglage
  VITE_MS: 7.5, // m/s : vitesse du second
  BRAS: { moyen: [-17, -6], ampleur: [27, 52] }, // de l'épaule au coude
  COUDE: { moyen: [92, 94], ampleur: [12, 22] }, // plié devant, un peu ouvert derrière
  STYLE: 0.5, // part du style de chaque profil dans l'ampleur ; en entier, le meneur gardait les bras figés
  COUDE_DEHORS: 0.2, // part de la direction du bras tournée vers l'extérieur
  MAIN: { moyen: -0.2, rentre: 0.1 }, // avant-bras vers l'intérieur, un peu plus quand la main est devant
  SOUPLESSE: 24, // 1/s
  PIC_MINI: 0.3, // plus petit écart entre les cuisses compté comme une foulée
  PIC_S: 0.8, // s : durée sur laquelle on retient l'ampleur de la foulée
};

/* ---------- jeu/joueurs/tete.js ---------- */
export const CORPS_TETE = {
  /* relief de la peau scannée : taille de la texture, largeur du flou retiré, gain.
     PORES : grain ajouté quand la photo est trop petite ou trop floue pour montrer celui de la peau. cible : relief moyen
     visé (niveaux de gris, mesuré sur une vidéo nette) ; fin, large : taille des deux grains en points de la texture */
  GRAIN: { COTE: 1024, FLOU: 24, FORCE: 2, PORES: { cible: 5, fin: 2, large: 5, partLarge: 0.4 } },
  CILS: { homme: 0.45, femme: 0.9 }, // opacité : pleins, les cils d'un homme font un trait de maquillage
  RELIEF_PHOTO: 1.2, // au-delà, un visage prend dix ans ; relief tiré de la photo elle-même : pores, rides, poils de barbe accrochent la lumière
  NOIR_MIN: 30, // 0-255 : des cheveux lus plus sombres sont une ombre, pas leur couleur
  /* ----- Tête réaliste (scan 2) : elle remplace la tête et le cou du gabarit ----- */
  COUPE2: {
    g: { haut: 0.95, cote: 0.7, av: 0, ar: 0, frise: 1 },
    c: { haut: 1.3, cote: 0.36, av: 0.3, ar: 0 },
    a: { haut: 2.9, cote: 1.1, av: 0.8, ar: 0 },
    d: { haut: 2.4, cote: 0.75, av: 0, ar: 0.8 },
    b: { haut: 4.2, cote: 3.4, av: 0, ar: 0, frise: 1 },
    '': { haut: 0.12, cote: 0.1, av: 0, ar: 0 },
  },
  /* Une chevelure réelle est peu saturée, et sa partie claire ne dépasse pas une certaine clarté. */
  POIL: { gris: 0.14, max: 0.24 },
  /* couleur lue sur une photo : l'éclairage d'intérieur la rougit, on la rend plus grise et plus claire */
  LUE: { gris: 0.42, clair: 2.6 },
  LUE_BARBE: 2.3,
  SOUS_PEAU: 0.6, // une barbe lue sur la photo reste plus foncée que la peau
  CHOISIE: 1.35,
  NUQUE: { haut: 0.09, debut: 5, fin: 0.8 }, // m en plus vers le haut ; cm plus haut sur la tête
};

/* ---------- jeu/joueurs/visage.js ---------- */
export const CORPS_VISAGE = {
  /* paume et plante plus claires que le reste, sans devenir blanches sur une peau foncée.
     DEPUIS : haut de la zone des mains et des pieds dans l'image de peau ; CLARTE : par rapport au teint ; RESTE : part de l'excès gardée ;
     TEINT : part de la couleur prise au visage, la paume d'origine vire au vert une fois assombrie */
  PAUME: { DEPUIS: 0.79, CLARTE: 1.35, RESTE: 0.2, TEINT: 0.8 },
  /* ----- Visage scanné -----
   Une fiche {id, F: points rangés, img: peau dépliée (canvas ou image), ton: [r,v,b], cote, yeux, cheveux: 'a'..'d' ou '' (rasé), teinte: [r,v,b] ou null, clair: -1..1}
   devient une peau, un maillage par gabarit et une couleur de cheveux. */
  CADRE: [0.62, 0.13, 0.36, 0.75], // rectangle de la tête sur le patron (fractions, y vers le bas)
};

/* ---------- jeu/coupes.js ---------- */
export const COUPES = {
  /* Fondu : hauteur (cm, tête de référence, au-dessus de l'oreille) où la peau est nue, puis où les cheveux sont pleins.
   reste : part de repousse visible en bas ; raie : trait rasé sur le côté {x, large} */
  FONDUS: {
    c: { bas: 2.5, haut: 9, reste: 0.12 },
    B: { bas: -1, haut: 8, reste: 0.28 },
    f: { bas: 3.5, haut: 10, reste: 0.1 },
    p: { bas: 2.5, haut: 9.5, reste: 0.12 },
    k: { bas: 4, haut: 10, reste: 0.2, raie: { x: 4.4, large: 0.32 } },
    o: { bas: 3.5, haut: 9.5, reste: 0.1 },
    v: { bas: 4, haut: 10, reste: 0.12 },
    j: { bas: 4, haut: 11, reste: 0.15 },
    u: { bas: 0, haut: 7, reste: 0.45 },
    s: { bas: 0.5, haut: 8, reste: 0.3 },
  },
  COUPE_JOUEUR: {}, // coupe imposée à un visage (rang : lettre) ; sinon celle de sa fiche, choisie à la fabrication
};

/* ---------- jeu/equipe.js ---------- */
export const EQUIPE_ACCUEIL = {
  /* Place de chacun, le joueur étant en 0, 0 et la caméra vers +z (m). Les premiers sont les plus visibles. */
  PLACES: {
    portrait: [
      [-0.58, -0.75],
      [0.6, -0.8],
      [-0.36, -1.75],
      [0.36, -1.8],
      [-0.9, -1.75],
      [0.92, -1.8],
    ],
    paysage: [
      [-0.72, -0.65],
      [0.74, -0.7],
      [-0.38, -1.6],
      [0.4, -1.65],
      [-1.16, -1.5],
      [1.18, -1.55],
      [1.62, -0.95],
    ],
  },
  OUVERTURE: 0.16, // rad par mètre : les joueurs des côtés se tournent un peu vers l'extérieur
  NET: { portrait: 2, paysage: 3 }, // joueurs dessinés avec tous les détails, les autres sont plus loin
  LENT_MS: 36, // au-delà, la rangée du fond est retirée ; 33 est normal quand le téléphone économise sa batterie
  LENT_SUITE: 4, // mesures lentes d'affilée avant de réduire : un ralentissement passager ne compte pas
  DEVANT: 2, // joueurs gardés sur un téléphone lent
};
