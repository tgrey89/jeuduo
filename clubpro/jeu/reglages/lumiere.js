/* Lumière du stade, brouillard et qualité d'image. Aucun calcul ici : seulement des valeurs à régler. */

/* Une fiche par heure de match. La couleur du ciel de nuit est propre à chaque stade (../stades.js). */
export const HEURES = {
  nuit: {
    exposition: 0.93, // clarté de toute l'image
    ambiance: 0.5, // force des reflets du stade sur les joueurs
    ciel: { haut: 0xcfdcff, sol: 0x4a5c30, force: 0.28 }, // lumière qui vient de partout
    /* lumière principale, celle qui fait les ombres ; place : m, par rapport au point regardé */
    projecteur: { couleur: 0xfff8ec, force: 3.8, place: [-17, 38, -20] },
    contre: { couleur: 0xdfe9ff, force: 1.15, accueil: [2.6, 0.25] }, // deux lumières de dos ; accueil : force de chacune
    ombresMats: 0.4, // les trois autres ombres de chaque joueur, une par mât
    ombreTribune: 0, // part du soleil cachée à l'ombre du stade
    mats: { lampes: 1, halo: 1 },
    public: { eclat: [1, 1, 1], lointain: [0.03, 0.042, 0.075] },
    etoffe: 0.62, // drapeaux et bâches : la nuit, un tissu n'est jamais blanc pur
    brins: 3.5, // clarté des brins d'herbe en relief
    lueurPanneaux: 1, // reflet des panneaux lumineux sur la pelouse
    rampes: [5, 5.3, 6], // néons au bord des toits
  },
  soir: {
    exposition: 1.08,
    ambiance: 0.7,
    ciel: { haut: 0xb9c6ea, sol: 0x6a5f38, force: 0.95 },
    projecteur: { couleur: 0xffc58a, force: 5, place: [-34, 27, -16] },
    contre: { couleur: 0xcfd8ff, force: 0.55, accueil: [2.2, 0.3] },
    ombresMats: 0.1,
    ombreTribune: 0.62,
    mats: { lampes: 0.6, halo: 0.45 },
    public: { eclat: [1.75, 1.5, 1.32], lointain: [0.24, 0.19, 0.19] },
    etoffe: 0.82,
    brins: 2.7,
    lueurPanneaux: 0.5,
    rampes: [3, 2.9, 2.8],
    voute: ['#35528c', '#6d86b4', '#e2b18c', '#f6c991', '#8d7f7c'], // du zénith au sol
    clarteCiel: 1.15,
    nuages: { part: 0.44, couleur: [255, 214, 184] },
    brume: '#b39a92',
    horizon: { couleur: '#6b6478', melange: 0.6, lumieres: 0.5 }, // melange : part de cette couleur dans la silhouette
    reflets: { ciel: 0x7f9ad0, horizon: 0xf2b98a, tribunes: 0x4a4348, pelouse: 0x46602a, force: 0.9, soleil: 60 },
  },
  jour: {
    exposition: 0.93,
    ambiance: 0.7,
    ciel: { haut: 0xd3e4ff, sol: 0x73824a, force: 1.25 },
    projecteur: { couleur: 0xfff4e0, force: 5, place: [-24, 34, -18] },
    contre: { couleur: 0xdfeaff, force: 0.35, accueil: [1.6, 0.3] },
    ombresMats: 0,
    ombreTribune: 0.68,
    mats: { lampes: 0.05, halo: 0 },
    public: { eclat: [2.3, 2.2, 2.05], lointain: [0.4, 0.5, 0.62] },
    etoffe: 1,
    brins: 3.3,
    lueurPanneaux: 0,
    rampes: [1.1, 1.1, 1.1],
    voute: ['#2e6cbd', '#5d97d6', '#a9cdec', '#cfe2f0', '#9fb0ba'],
    clarteCiel: 1.35,
    nuages: { part: 0.45, couleur: [255, 255, 255] },
    brume: '#a9c0d4',
    horizon: { couleur: '#7d93a8', melange: 0.75, lumieres: 0 },
    reflets: { ciel: 0x7fb0ea, horizon: 0xdbe8f2, tribunes: 0x6d6f74, pelouse: 0x55793a, force: 1, soleil: 90 },
  },
};
export const BROUILLARD = { couleur: 0x2a3752, debut: 60, fin: 210 }; // m ; au départ, puis meteo.js (ASPECTS) ; la couleur suit le stade ou l'heure

/* Réglage « Variée » : heure de chaque match. */
export const CALENDRIER = {
  entrainement: 'jour',
  coupe: ['jour', 'soir', 'nuit'], // quart, demie, finale
  championnat: ['soir', 'jour', 'nuit', 'jour', 'soir', 'nuit', 'nuit'], // une par journée
  libre: { jour: 0.35, soir: 0.3, nuit: 0.35 }, // part des matchs
};

/* Qualité d'image, de la plus belle à la plus légère : le jeu descend d'un cran quand le téléphone ralentit.
   d : finesse, s : taille des ombres, b : halo, f : décor fin, p : part des gouttes de pluie. On retire d'abord le décor, la netteté en dernier. */
export const QUALITES = [
  { d: 2, s: 2048, b: 1, f: 1, p: 1 },
  { d: 2, s: 1024, b: 0, f: 1, p: 0.8 },
  { d: 2, s: 1024, b: 0, f: 0, p: 0.6 },
  { d: 1.75, s: 1024, b: 0, f: 0, p: 0.45 },
  { d: 1.5, s: 512, b: 0, f: 0, p: 0.3 },
];

/* ---------- jeu/game.js, pendant un scan du visage ---------- */
export const REPOS_SCAN = { definition: 0.5, ombre: 256 }; // pixels d'image par point d'écran ; côté de la carte des ombres
