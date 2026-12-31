/* Un stade par club : tribunes, toits, sièges, horizon, ciel, public et chants. Rien n'est dessiné ici.
   bouts : tribunes derrière les buts ; cotes : le long des lignes de touche.
   anneau : les coins sont fermés par des virages arrondis (mêmes rangs aux bouts et aux côtés).
   rangs : nombre de rangées ; toit : plat, voiles, crete, anneau ou aucun ; motif des sièges : uni, rangs, blocs, damier, diagonale.
   ferveur : part du public en couleurs du club, de 0 à 1 ; chants : numéros des sons `chant1` à `chant6`. */

const NUIT = ['#04060d', '#0a1226', '#24324f', '#40506e', '#141c2c'];

/* Ce qui n'est pas précisé vient de notre stade. */
export const MAISON = {
  nom: 'Votre stade',
  bouts: { rangs: 16, toit: 'plat' },
  cotes: { rangs: 16, toit: 'plat' },
  toit: '#181c22',
  beton: '#343a44',
  poutres: '#464e5a',
  sieges: { motif: 'uni' },
  horizon: { dessin: 'ville', couleur: '#0b1120', lumieres: 0.5 },
  ciel: NUIT,
  brume: '#2a3752',
  ferveur: 0.44,
  chants: { liste: [1, 2, 3, 4, 5, 6], pause: 1, vitesse: 1 },
};

const PARTICULIERS = {
  /* Le palais : un anneau fermé, virages arrondis sous un grand toit blanc ondulé. Public nombreux, exigeant, peu de chants. */
  calanque: {
    nom: 'Le Diadème',
    anneau: true,
    bouts: { rangs: 18, toit: 'anneau' },
    cotes: { rangs: 18, toit: 'anneau' },
    toit: '#c9ccd8',
    beton: '#8f93a3',
    poutres: '#e4e6ee',
    sieges: { motif: 'blocs', seconde: '#e9c46a' },
    horizon: { dessin: 'ville', couleur: '#120f26', lumieres: 1 },
    ciel: ['#07050f', '#150f2c', '#372a5c', '#5b4a80', '#1a1530'],
    brume: '#33305a',
    ferveur: 0.5,
    chants: { liste: [3, 5], pause: 1.7, vitesse: 1 },
  },
  /* L'arène : ronde, pas de toit, mur d'arcades en pierre, fin de jour sur les rochers. */
  garrigue: {
    nom: 'L’Arène Rouge',
    anneau: true,
    bouts: { rangs: 15, toit: 'aucun' },
    cotes: { rangs: 15, toit: 'aucun' },
    toit: '#a9784c',
    beton: '#8d6a48',
    poutres: '#7a5637',
    mur: 'arcades',
    sieges: { motif: 'rangs', seconde: '#dcb878' },
    horizon: { dessin: 'rochers', couleur: '#2b1420', lumieres: 0.05 },
    ciel: ['#0d0a1c', '#2b1836', '#8c3f3a', '#d9824a', '#3a1f26'],
    brume: '#5a3a44',
    ferveur: 0.6,
    chants: { liste: [1, 2, 6], pause: 0.8, vitesse: 1.05 },
  },
  /* L'usine : tribunes serrées sous un toit bas, cheminées derrière. Le public ne s'arrête jamais. */
  corons: {
    nom: 'Le Haut-Fourneau',
    bouts: { rangs: 20, toit: 'crete' },
    cotes: { rangs: 13, toit: 'crete' },
    toit: '#2a1c18',
    beton: '#4a2f28',
    poutres: '#c4511b',
    sieges: { motif: 'rangs', seconde: '#17181f' },
    horizon: { dessin: 'usine', couleur: '#120d10', lumieres: 0.35 },
    ciel: ['#080608', '#1a1114', '#43281f', '#7a4326', '#1c1210'],
    brume: '#3b2c2c',
    ferveur: 0.85,
    chants: { liste: [1, 2, 4, 6], pause: 0.45, vitesse: 1 },
  },
  /* Bleu et jaune, sièges en diagonale, toit à crête. Chants courts et rapides. */
  beffroi: {
    nom: 'Le Paratonnerre',
    bouts: { rangs: 17, toit: 'plat' },
    cotes: { rangs: 15, toit: 'plat' },
    toit: '#24345c',
    beton: '#33405e',
    poutres: '#e8c51c',
    sieges: { motif: 'diagonale', seconde: '#ffd91f' },
    horizon: { dessin: 'beffrois', couleur: '#0a1024', lumieres: 0.55 },
    ciel: ['#03060f', '#0a1836', '#1d3a74', '#4a6aa6', '#101c38'],
    brume: '#27406e',
    ferveur: 0.65,
    chants: { liste: [2, 1, 5], pause: 0.7, vitesse: 1.07 },
  },
  /* Face à la mer : toit en voiles, bouts bas, phare à l'horizon. */
  rivage: {
    nom: 'Le Grand Large',
    bouts: { rangs: 9, toit: 'aucun' },
    cotes: { rangs: 16, toit: 'voiles' },
    toit: '#cfeee8',
    beton: '#46606a',
    poutres: '#dfe9ea',
    sieges: { motif: 'rangs', seconde: '#8fe3d6' },
    horizon: { dessin: 'mer', couleur: '#07202b', lumieres: 0.1 },
    ciel: ['#030a12', '#08222f', '#1b5160', '#4d8b92', '#0c2a36'],
    brume: '#24505c',
    ferveur: 0.55,
    chants: { liste: [3, 4, 6], pause: 1, vitesse: 0.96 },
  },
  /* La forteresse : murs crénelés et quatre tours d'angle. Public lent et grave. */
  granit: {
    nom: 'Le Donjon',
    bouts: { rangs: 14, toit: 'aucun' },
    cotes: { rangs: 16, toit: 'plat' },
    toit: '#2a2f3b',
    beton: '#6d727e',
    poutres: '#565c69',
    mur: 'creneaux',
    tours: true,
    sieges: { motif: 'damier', seconde: '#c9cdd6' },
    horizon: { dessin: 'collines', couleur: '#0d111b', lumieres: 0.08 },
    ciel: ['#05070c', '#101722', '#2c3646', '#566070', '#171d28'],
    brume: '#36404f',
    ferveur: 0.5,
    chants: { liste: [4, 3], pause: 1.3, vitesse: 0.92 },
  },
  /* Petit stade en bois au milieu des sapins, montagnes derrière. */
  sapins: {
    nom: 'La Clairière',
    bouts: { rangs: 8, toit: 'aucun' },
    cotes: { rangs: 12, toit: 'crete' },
    toit: '#33241a',
    beton: '#4c4438',
    poutres: '#8a5f36',
    sapins: true,
    sieges: { motif: 'uni' },
    horizon: { dessin: 'montagnes', couleur: '#0c1a1c', lumieres: 0.03 },
    ciel: ['#03070c', '#0a1a22', '#24434a', '#54767a', '#10201f'],
    brume: '#2b4448',
    ferveur: 0.7,
    chants: { liste: [6, 1, 4], pause: 0.9, vitesse: 0.97 },
  },
};

/* Terrain neutre de la finale de coupe : le public est partagé en deux. */
const FINALE = {
  nom: 'Grand stade de la finale',
  anneau: true,
  bouts: { rangs: 18, toit: 'anneau' },
  cotes: { rangs: 18, toit: 'anneau' },
  toit: '#3a4050',
  poutres: '#c8a64a',
  sieges: { motif: 'blocs', seconde: '#c8a64a' },
  partage: true,
  ferveur: 0.75,
  chants: { liste: [1, 2, 3, 4, 5, 6], pause: 0.6, vitesse: 1 },
};

/* Le même stade à une autre heure ; heure : fiche de reglages/lumiere.js. Sans ciel à elle (la nuit), rien ne change. */
export function planSelonHeure(plan, heure) {
  if (!heure.voute) return { ...plan, rampes: heure.rampes };
  const { couleur, melange, lumieres } = heure.horizon;
  const { horizon } = plan;
  return {
    ...plan,
    rampes: heure.rampes,
    ciel: heure.voute,
    clarteCiel: heure.clarteCiel,
    nuages: heure.nuages,
    brume: heure.brume,
    horizon: {
      ...horizon,
      couleur: melangeHex(horizon.couleur, couleur, melange),
      lumieres: horizon.lumieres * lumieres,
    },
  };
}

function melangeHex(a, b, part) {
  const canal = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const mele = [0, 1, 2].map((i) => Math.round(canal(a, i) + (canal(b, i) - canal(a, i)) * part));
  return '#' + mele.map((v) => v.toString(16).padStart(2, '0')).join('');
}

const complete = (plan) => ({ ...MAISON, ...plan });
export const STADES = Object.fromEntries(Object.entries(PARTICULIERS).map(([id, plan]) => [id, complete(plan)]));
STADES.moi = MAISON;
STADES.finale = complete(FINALE);
