/* Contacts, protection, tacles et gestes.
   Un bloc par sujet, au nom du fichier qui s'en sert. Aucun calcul ici : seulement des valeurs à régler. */

/* ---------- jeu/match/duels.js ---------- */
export const DUELS = {
  /* Protection : solide au début, elle s'use. Le bot pousse, puis finit par faire sortir le ballon sur le côté. */
  PROTEGE: 0.24, // chance en moins pour celui qui pousse
  TIENT_S: 1.5, // durée pendant laquelle la protection reste entière
  USURE: 0.16, // part de chance rendue à chaque seconde ensuite
  USURE_MAX: 0.4,
  COTE_MS: 2.6, // vitesse du ballon qui sort sur le côté
  PERCUTE_MS: 4, // vitesse du choc au-delà de laquelle une charge fait tomber
  /* Tacle lancé sur un joueur qui protège : les corps se heurtent, sans faute. */
  TACLE_SORT: 0.4, // chance que le ballon sorte quand même
  /* ---------- Duels ----------
 Les corps ne se traversent plus : au contact, le plus costaud garde sa ligne et l'autre est décalé. */
  /* Demi-épaisseur du corps dans la direction (nx,nz) : large aux épaules, plus court de face, un peu plus long en course (jambes). */
  LARG: { v: 0.235, s: 0.25, p: 0.275 },
};

/* ---------- jeu/match/dribbles.js ---------- */
export const GESTES = {
  /* ---------- Dribbles ----------
 Un geste ne passe pas tout seul : il faut le faire près du défenseur, quand il arrive vite, et ne pas répéter le même.
 Entrée : skill(w,joueur,dx,dz) avec la direction du joystick (0,0 : feinte de frappe). */
  SK: {
    crochet: { T: 0.32, d: 2.7, p: 0.42, b: 0.46 },
    retour: { T: 0.38, d: 2.4, p: 0.34, b: 0.42 },
    pont: { T: 0.7, d: 2.6, p: 0.36, b: 0.42 },
    passement: { T: 0.42, d: 3.1, p: 0.33, b: 0.4 },
    feinte: { T: 0.36, d: 3.6, p: 0.38, b: 0.42 },
    /* gestes en combinaison ; r : risque de le rater sans dribble */
    elastico: { T: 0.42, d: 2.8, p: 0.52, b: 0.72, r: 0.34 },
    roulette: { T: 0.6, d: 2.9, p: 0.5, b: 0.72, r: 0.2 },
    talonnade: { T: 0.4, d: 2.8, p: 0.44, b: 0.44, r: 0.12 },
    foulard: { T: 0.72, d: 2.6, p: 0.56, b: 0.66, r: 0.42 },
    double: { T: 0.56, d: 2.9, p: 0.5, b: 0.72, r: 0.16 },
  },
  VIF: /crochet|retour|elastico|roulette|double/,
};

/* ---------- jeu/match/acrobaties.js ---------- */
export const ACROBATIES = {
  /* ---------- Gestes acrobatiques ----------
 Retourné et tête plongeante. Ils partent seuls quand on tire (TIR gardé pour un ballon en l'air, ou choix du bot), si le ballon doit
 passer au bon endroit au moment du contact. Le corps est engagé : si le ballon n'est pas au rendez-vous, le geste est manqué et le joueur est au sol.
 T : instant du contact, D : durée relevé compris (mêmes durées que les clips), h : hauteur du contact, av : distance du ballon devant le bassin. */
  ACRO: {
    retourne: { T: 0.33, D: 1.6, h: 1.88, bas: 1.45, haut: 2.05, av: 0.25, but: 15, rate: 0.3, err: 6.5, v: 16.5 },
    plongeante: { T: 0.32, D: 1.7, h: 1.08, bas: 0.55, haut: 1.32, av: 0.8, but: 17, rate: 0.14, err: 4.6, v: 15 },
  },
};
