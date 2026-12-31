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
};
