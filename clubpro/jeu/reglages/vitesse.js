/* Allures, sprint et endurance.
   Un bloc par sujet, au nom du fichier qui s'en sert. Aucun calcul ici : seulement des valeurs à régler. */

/* ---------- jeu/match/allure.js ---------- */
export const ALLURE = {
  POINTE_MAX: 7.78, // m/s (28 km/h) : personne ne court plus vite
  POINTE_HUMAIN: 6.55, // m/s, avant ce qu'ajoutent la qualité de vitesse, le profil et le gabarit
  POINTE_QUALITE: 0.15, // m/s par point de vitesse
  POINTE_BOT: [6.65, 0.5], // m/s : minimum, part au hasard
  TENUE: 5.6, // m/s (20 km/h) : sprint qui dure, joueur moyen
  TENUE_MOYENNE: 7.1, // pointe du joueur moyen
  TENUE_PART: 0.3, // part de l'écart de pointe que l'on garde en sprint qui dure
  VIF_S: 2.6, // secondes de pointe, réserve pleine, élan compris
  BAISSE_S: 1.2, // la vitesse redescend peu à peu pendant les dernières
  COURT_VITE: 4.9, // m/s : au-dessus, la pointe s'use
  SOUFFLE: 4.4, // m/s : au-dessous, elle revient
  RETOUR: 0.55, // secondes de pointe rendues par seconde
};

/* ---------- jeu/match/endurance.js ---------- */
export const ENDURANCE = {
  /* réserve du moment */
  SPRINT: 0.16, // part vidée par seconde de sprint
  CALME: 0.13, // part rendue par seconde, à l'arrêt ou au pas
  COURSE: 0.075, // part rendue par seconde, en trottinant
  COURSE_MI: 0.025, // part rendue par seconde, en mi-sprint
  PAS_MS: 2.2, // m/s : au-dessous, il marche
  VIDE: 0.02, // le sprint s'arrête
  REPRISE: 0.2, // le sprint redevient possible
  BAS: 0.3, // au-dessous, la fatigue se voit et se paie
  PLEIN_MINI: 0.6, // réserve du moment au plus, quand celle du match est à zéro
  EN_FEU: 1.8, // recharge plus rapide pendant les dix secondes « en feu »
  /* réserve du match, part perdue sur tout un match si l'on ne fait que cela */
  USURE_PRESENCE: 0.14,
  USURE_COURSE: 0.3, // à 6 m/s de moyenne, sans sprint
  USURE_SPRINT: 0.7,
  PLANCHER: 0.12,
  QUALITE: 0.06, // effet d'un point d'endurance sur les dépenses, 3 étant la moyenne
  /* départ de sprint */
  DEPART_S: 1.1, // durée de la pointe d'accélération
  DEPART: 0.4, // accélération en plus, au premier instant
  REPOS_S: 0.8, // sans sprint avant d'avoir droit à une nouvelle pointe
  LONG_S: [1.6, 4.2], // début et plein effet d'un sprint qui dure
  /* trois allures : joystick poussé un peu, joystick à fond, bouton SPRINT (sa pointe est dans ALLURE) */
  TROT: 3.35, // m/s (12 km/h)
  MI_SPRINT: 4.7, // m/s (17 km/h) : sous ALLURE.COURT_VITE, la pointe ne s'use pas
  REPRISE_TROT: 0.65, // part de l'accélération gardée au trot
  REPRISE_MI: 0.8, // et en mi-sprint
  LOURD: 0.24, // part de vitesse perdue, réserve du moment vide
  POINTE: 0.08, // part de vitesse de pointe perdue, réserve du match à zéro
};

/* ---------- jeu/match/humain.js ---------- */
export const AIDES_COURSE = {
  /* m/s sans sprint : contre un porteur, vers une passe qui arrive, vers son propre ballon trop loin du pied */
  CONTENIR: 4,
  CONTENIR_MI: 5.2, // joystick à fond
  CONTENIR_SPRINT: 6.8,
  RECEVOIR: 4.3,
  RATTRAPER: 4.3,
};

/* ---------- jeu/match/bots.js ---------- */
/* m/s. Ballon au pied : perce, sprint, libre, pose ; sans ballon : selon la distance à couvrir. La pointe du joueur
   et l'allure tenue (ALLURE) restent la limite. */
export const ALLURES_BOTS = {
  perce: 7.1, // il vient de passer un défenseur
  sprint: 6.7,
  libre: 5.2, // de l'espace devant lui
  pose: 3.9,
  marche: 1.7, // à moins de 1,6 m de sa place
  trot: 2.9, // à moins de 4,5 m
  course: 4.1, // à moins de 9 m
  soutien: 5, // plus loin, son équipe a le ballon
  replacement: 5.3, // plus loin, l'adversaire a le ballon
};
