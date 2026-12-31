/* Sons.
   Un bloc par sujet, au nom du fichier qui s'en sert. Aucun calcul ici : seulement des valeurs à régler. */

/* ---------- jeu/son.js ---------- */
export const SON = {
  /* Durée des boucles, en secondes ; mêmes valeurs dans outils/son/fabriquer.py. */
  BOUCLE: { amb: 28, tension: 22, pluie: 9 },
  /* On saute le début du mp3 : son raccord n'est pas net. */
  DEBUT_BOUCLE: 0.12,
  /* Claquements qui accélèrent jusqu'à la clameur : joués une seule fois, et sur nos corners. */
  CHANTS_CORNER: [1, 2],
  FONDU_CHANT: 1.9,
  /* Plafond de sortie : rien ne change sous 0,7, puis la courbe se couche vers 0,98. But, poteau et sifflet peuvent tomber ensemble. */
  SEUIL_PLAFOND: 0.7,
  PLAFOND: 0.98,
  ENTREE_MAX: 3,
  /* Pluie : volume et coupure des aigus. Sous la rumeur du public ; plus sourde au menu et à la pause, comme les autres boucles. */
  PLUIE: {
    match: { volume: 0.5, coupure: 5000 }, // Hz
    pause: { volume: 0.17, coupure: 1800 },
    menu: { volume: 0.13, coupure: 1500 },
    FONDU_S: 0.6,
  },
  /* Chocs du terrain. volume ; coupure : aigus gardés de près, en Hz ; echo : part renvoyée par les tribunes.
     Un écho sec 71 ms après un choc court s'entend comme un deuxième coup : il reste très faible, sauf au poteau.
     force : le même choc joué plus fort a un volume multiplié par sa force (premier nombre donné à son.at). */
  CHOCS: {
    passe: { volume: 1.45, coupure: 3500, echo: 0.03 },
    tir: { volume: 1.35, coupure: 4000, echo: 0.06 },
    controle: { volume: 0.9, coupure: 2000, echo: 0 },
    tete: { volume: 1, coupure: 3500, echo: 0.03 },
    rebond: { volume: 0.9, coupure: 3000, echo: 0.02 },
    gants: { volume: 0.9, coupure: 3500, echo: 0.04 },
    corps: { volume: 0.8, coupure: 2500, echo: 0.02 },
    glisse: { volume: 0.9, coupure: 3500, echo: 0.02 },
    pas: { volume: 1, coupure: 2500, echo: 0 },
    poteau: { volume: 0.8, coupure: 6000, echo: 0.2 },
    filet: { volume: 1, coupure: 16000, echo: 0.3 },
  },
  /* Distance : au-delà de PRES mètres de la caméra, la coupure baisse, jusqu'à PART_LOIN à LOIN mètres. */
  DISTANCE: { PRES: 12, LOIN: 55, PART_LOIN: 0.55 },
  /* Deux chocs du même groupe à moins de FUSION_S secondes n'en font qu'un : une tête était jouée deux fois. */
  FUSION_S: 0.07,
  GROUPES: {
    passe: 'ballon',
    tir: 'ballon',
    controle: 'ballon',
    tete: 'ballon',
    rebond: 'ballon',
    gants: 'ballon',
    corps: 'corps',
    glisse: 'corps',
    poteau: 'poteau',
  },
  /* Frappes : genre du geste (jeu/match), puis famille de son. Une passe forte reste une passe. */
  FRAPPES: { shot: 'tir', tete: 'tete', throw: 'controle', geste: 'controle' },
  FRAPPE_SANS_GENRE: 'passe',
  /* Selon la vitesse du ballon en m/s : volume de vitesses[0] à vitesses[1], hauteur qui descend quand on frappe fort. */
  FORCE_FRAPPE: {
    passe: { vitesses: [6, 24], volumes: [0.4, 1], hauteurs: [1.03, 0.94] },
    tir: { vitesses: [12, 32], volumes: [0.9, 1.7], hauteurs: [1.02, 0.88] },
    controle: { vitesses: [3, 10], volumes: [0.5, 0.7], hauteurs: [1, 1] },
    tete: { vitesses: [7, 18], volumes: [0.6, 1], hauteurs: [1, 0.95] },
  },
};
