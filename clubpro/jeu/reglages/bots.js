/* Façon de jouer des bots.
   Un bloc par sujet, au nom du fichier qui s'en sert. Aucun calcul ici : seulement des valeurs à régler. */

/* ---------- jeu/match/equipes.js ---------- */
export const EQUIPES = {
  /* ---------- Lecture du jeu ----------
 Toutes les décisions des bots comparent des actions dans la même unité : la probabilité d'aller au but.
 Valeur d'une position = chance de marquer d'ici + progression ; une passe vaut P(réussite) x valeur d'arrivée - P(perte) x danger. */
  TW: {
    prog: 0.245, // valeur d'avancer vers le but
    ret: 0.02, // ne pas rendre le ballon à celui qui vient de le donner
    press: 0.7, // envie de tacler
    shoot: 0.045, // chance de but à partir de laquelle il tire
    off: 0.36, // part des appels vus trop tard
    risk: 0.419, // chance de réussite demandée pour une passe risquée
    sag: 1.205, // m : recul de la défense
    lead: 0.32, // s : avance prise sur la course d'un porteur humain
    sh: 1, // 1 : protège son ballon quand il est pressé
    dr: 0.28, // envie de dribbler
    ch: 0.8, // envie de charger à l'épaule
    ct: 0.68, // inutilisé
    line: 3.478, // m : hauteur du bloc
    thr: 0.95, // force des passes en profondeur
    so: 1.406, // m : distance au porteur
    so2: 1.226, // m : la même, près de son but
    md: 2.6, // m : distance de marquage près du but
    far: 0.02, // exigence en plus pour tirer de loin
    hold: 0.704, // s : temps gardé avant de décider
    long: 0.03, // goût du renversement
    call: 0.35, // poids de votre appel de balle
    turn: 2.1, // virage à partir duquel un bot freine
    still: 2.6, // tacle plus tentant sur un porteur arrêté
    hi: 0.95, // m : portée pour couper votre passe
    mur: 0.6, // m : portée du défenseur placé devant vous
    gr: 0.35, // s : ballon imprenable juste après un contrôle
    vol: 0.5, // s : arrêt d'un bot qui vient de perdre le ballon
    h2: 0.78, // s : temps de décision sous pression
    hs: 0.24, // m : votre portée pour prendre le ballon sans tacler
    pb: 0.115, // prime à la passe sous pression
    vue: 0.331, // poids du coup d'après
    tri: 0.115, // soutien proche
    anti: 0.705, // défense dans la ligne de passe
    omb: 0.464, // pressing qui cache la passe
    duo: 0.733, // prise à deux
    tiers: 0.351, // troisième homme
    lec: 2.4, // adaptation
    rep: 0.006, // lassitude des petites passes
    lob: 0.012, // goût du ballon levé
    err: 1, // maladresse
    dort: 0.22, // défenseur surpris par un appel
    oubli: 0.7, // durée de cette absence (s)
    relu: 0.2, // le marquage est revu à ce rythme (s)
    elance: 3.5, // espace (m) à partir duquel le porteur sprinte
    retard: 1.4, // vitesse perdue en pressant un bot (m/s)
    vise: 0.85, // dispersion des tirs
    main: 1.06, // lenteur du gardien
    elim: 1.5, // durée pendant laquelle un défenseur dribblé reste battu
    suivi: 4.7, // m/s : allure du défenseur qui suit son homme près du ballon
    devine: -0.2, // avance (s) avec laquelle il lit sa course, négative : il réagit en retard
    aile: 0, // jeu par les côtés
    vert: 0, // goût du jeu vers l'avant
    jaillit: 0, // comme vert, juste après une récupération
    serre: 1, // distance (part) à laquelle il attend un joueur humain
    force: 1, // solidité dans les duels
  },
  /* Façons de jouer : chaque club s'écarte des réglages communs. Mesuré avec outils/tests/identites.js. */
  STYLE: {
    possession: {
      rep: -0.008,
      ret: 0,
      hold: 0.8,
      risk: 0.55,
      long: 0,
      lob: 0.002,
      pb: 0.16,
      shoot: 0.075,
      far: 0.06,
      vert: -0.012,
      line: 6,
    },
    contre: {
      vert: 0.015,
      jaillit: 0.05,
      lob: 0.018,
      sag: 3.4,
      so: 2.1,
      serre: 1.35,
      off: 0.34,
      risk: 0.3,
      long: 0.05,
      line: -1,
      hold: 0.55,
    },
    pressing: { press: 1.6, so: 0.9, so2: 0.8, serre: 0.7, retard: 0.6, sag: 0, line: 7, still: 3.4, duo: 1.2 },
    direct: { vert: 0.045, rep: 0.012, lob: 0.03, long: 0.08, shoot: 0.012, far: 0, risk: 0.33, hold: 0.45 },
    bloc: { sag: 4.5, md: 1.2, so2: 0.9, line: -4, off: 0.16, vert: 0.04, lob: 0.03, long: 0.06, hold: 0.55 },
    ailes: { aile: 1, dr: 0.42, long: 0.045, lob: 0.012, off: 0.3 },
    physique: { ch: 2.6, force: 1.12, lob: 0.024, aile: 0.5, press: 1.1, serre: 0.85, long: 0.05 },
  },
  /* Vedette d'un club : plus sûre, plus audacieuse, un peu plus rapide, et cherchée par ses partenaires. */
  VEDETTE: { vitesse: 0.25, erreur: 0.4, envie: 1.6, cherche: 0.01, mains: 0.05 },
};

/* ---------- jeu/match/bots.js ---------- */
export const BOTS = {
  SOIN: 0.5, // une passe demandée est soignée : part de l'erreur habituelle
  PLEIN: { force: 1, cadre: 1 }, // tir de match ; la séance du gardien le modère
  TIR_FRANC: 15, // mètres du but : plus près, il tire même si on l'appelle
  OUVRE: 0.3, // appelé, combien il tient à se décaler pour voir celui qui demande
  /* Allure du marquage adverse selon le niveau (écart en m/s). */
  VIGILANCE: [-0.4, 0, 0.6],
};

/* ---------- jeu/match/lecture.js ---------- */
export const LECTURE = {
  JIT: [0.045, 0.014, 0.006], // erreur de jugement selon le niveau de l'adversaire
  /* Meilleure passe : dans les pieds, dans la course ou en profondeur. */
  LEADS: [0, 2.5, 5, 8],
  /* Goût du club pour cette passe : vers l'avant, vers les côtés, vers sa vedette. Zéro pour une équipe sans consigne. */
  AVANT_M: 18, // au-delà, avancer davantage n'attire pas plus
  COTE_M: 11, // on est sur l'aile à partir d'ici
  /* Porteur sur un côté près du but : premier poteau, second poteau, point de penalty. Le poste vide le plus proche
   est pris. */
  POSTES: [
    [2.2, 5.5],
    [-3.4, 6.5],
    [0.5, 11],
  ],
};

/* ---------- jeu/match/variete.js ---------- */
export const VARIETE = {
  /* Tempérament par profil, 1 = moyen. geste : provoque en dribble ; lob : lève le ballon ; tir : tente sa chance. */
  TEMPER: {
    gardien: { geste: 0, lob: 1, tir: 0 },
    central: { geste: 0.1, lob: 1.1, tir: 0.7 },
    lateral: { geste: 0.7, lob: 1, tir: 0.8 },
    recuperateur: { geste: 0.5, lob: 1, tir: 1 },
    meneur: { geste: 1.5, lob: 1.6, tir: 1.15 },
    ailier: { geste: 2.1, lob: 0.9, tir: 1 },
    finisseur: { geste: 1.3, lob: 0.7, tir: 1.3 },
  },
  /* Erreurs : l'adversaire se trompe davantage en Facile et moins en Difficile ; les partenaires restent au niveau
   moyen. */
  ERREUR: [1.6, 1, 0.6],
  REPIT_JOUEUR: 14, // secondes entre deux erreurs du même joueur
  REPIT_EQUIPE: 3, // secondes entre deux erreurs de la même équipe
  /* Humeur : toutes les quinze à trente secondes, l'équipe change d'idée. Les coefficients multiplient les envies. */
  HUMEUR: {
    pose: { geste: 0.8, lob: 0.7, rep: 0.6, hold: 1.1, direct: 0 },
    accelere: { geste: 1.2, lob: 1.1, rep: 1.4, hold: 0.8, direct: 0.5 },
    provoque: { geste: 1.9, lob: 0.8, rep: 1.3, hold: 1, direct: 0.2 },
    direct: { geste: 0.8, lob: 1.9, rep: 1.8, hold: 0.85, direct: 1 },
  },
  PENCHANT: {
    possession: ['pose', 'pose', 'accelere', 'provoque'],
    contre: ['direct', 'direct', 'pose', 'accelere'],
    pressing: ['accelere', 'accelere', 'provoque', 'direct'],
    direct: ['direct', 'direct', 'accelere', 'provoque'],
    bloc: ['pose', 'direct', 'direct', 'accelere'],
    ailes: ['provoque', 'provoque', 'accelere', 'direct'],
    physique: ['direct', 'accelere', 'direct', 'pose'],
    '': ['pose', 'accelere', 'provoque', 'direct'],
  },
  /* L'adversaire vient de perdre le ballon : quelques secondes pour partir en contre avant qu'il se replace. */
  CONTRE: 4.5, // secondes
  /* Essais levés vers un partenaire : lobée dans le dos, renversement, ballon par-dessus un adversaire. Renvoie la
   liste des points de chute. */
  OUVERT: 0.5, // au-dessus de cette chance de réussite, la passe au sol suffit
  /* ---------- Gestes ---------- */
  /* Gestes possibles par profil, du plus simple au plus osé. '' : choix naturel selon le sens (crochet, passement,
   grand pont). */
  REPERTOIRE: {
    ailier: ['', '', 'double', 'elastico', 'pont', 'talonnade', 'passement'],
    meneur: ['', '', 'roulette', 'double', 'elastico', 'passement', 'foulard'],
    finisseur: ['', '', 'double', 'feinte', 'passement', 'talonnade'],
    recuperateur: ['', '', '', 'roulette', 'passement'],
    lateral: ['', '', 'passement', 'pont'],
    central: ['', 'retour'],
  },
  DROIT_DEVANT: /pont|talonnade|passement|foulard|feinte/,
};

/* ---------- jeu/match/appel.js ---------- */
export const APPEL = {
  DUREE: 2.8, // secondes pendant lesquelles l'appel reste valable
  REFUS: 0.02, // part des appels qu'un porteur moyen n'entend pas
  EXIGENCE: [0.68, 0.46], // chance de réussite demandée au début, puis à la fin de l'appel
  EXIGENCE_LEVE: { pass: 0.08, through: 0.15 }, // un ballon levé est plus dur à prendre : il faut une chance plus nette
  FAVEUR: { pass: 0.38, through: 0.3 }, // chance de réussite qu'il sacrifie pour servir celui qui appelle plutôt qu'un autre
  PLANCHER: 0.42, // au-dessous, même pressé, il ne tente pas la passe
  PATIENCE: 0.7, // secondes d'attente avant de servir un joueur placé derrière
  PRESSE: 1.6, // mètres : au-dessous, le porteur doit se débarrasser du ballon
  PRESSE_APPEL: 1.2, // mètres : tant que personne n'est plus près, il ne donne pas à un autre
  HAUT_MINI: 6.5, // mètres : plus près, un ballon levé n'a pas de sens
  HORS_JEU: 0.05, // mètres de tolérance, comme pour les autres passes
  /* Pendant l'appel et juste après, une passe vers l'arrière coûte cher : il préfère garder, avancer ou jouer sur le
   côté. */
  RECUL: 0.045, // même unité que la valeur d'une passe
  MEMOIRE: 1, // secondes après la fin de l'appel
  /* Points de chute essayés : dans les pieds et juste devant pour APPEL, dans l'espace devant lui pour APPEL PROF. */
  DEVANT: { pass: [1, 0], through: [7, 5, 3, 1] },
  COURSE: [0, 0.3, 0.6], // secondes de course de plus : le ballon l'attend devant lui, sur sa trajectoire
  AVANTAGE_COURSE: 0.14, // préférence, en chance de réussite, pour un ballon devant lui plutôt que dans les pieds
  EN_COURSE: 2, // m/s : au-dessous, il n'est pas lancé
  ECART: [0, 2, -2], // mètres à côté de lui : un angle un peu différent suffit souvent à éviter une jambe
  LEVE: { pass: [0, 2], through: [7, 4] },
  /* Un adversaire planté devant le pied : le ballon le toucherait au départ. Il attend, ou choisit un autre angle. */
  DEVANT_PIED: 2, // mètres
  JAMBE: [0.65, 0.5], // écart qu'il couvre, ballon au sol puis levé
  /* Seul et bien visible : personne près de lui, ni sur le trajet. */
  SEUL: 3, // mètres sans adversaire autour de celui qui appelle
  COULOIR: 1.6, // mètres sans adversaire de chaque côté du trajet
  EXIGENCE_LIBRE: 0.3, // chance demandée dans ce cas : il la donne tout de suite
  /* La passe est déjà armée quand l'appel arrive : si elle allait à un autre, il change d'avis pour servir celui qui
   appelle ; au second appui, elle part levée. Seulement si le ballon a une chance d'arriver. */
  VIREMENT: 0.5, // chance de réussite demandée pour changer de partenaire en plein geste
};

/* ---------- jeu/match/service.js ---------- */
/* Vos partenaires vous cherchent, même sans appel. Unité des trois premières : valeur d'une passe (une bonne passe vaut
   0,01 à 0,05 ; votre appel, 0,35). */
export const SERVICE = {
  PREFERENCE: 0.014, // toujours
  LIBRE: 0.06, // en plus si vous êtes seul, couloir ouvert
  ATTENTE: 0.05, // en plus quand vous attendez depuis longtemps
  ATTENTE_S: [3, 12], // secondes sans ballon : début, puis effet entier
  PORTEE_M: [5, 26], // distances où le porteur vous voit libre
  RISQUE: [0.45, 0.25], // chance de réussite demandée si vous êtes libre : vous venez de jouer, puis vous attendez
  RECUL_M: 4, // derrière lui de plus que cela, il ne vous sert que si vous attendez depuis longtemps
  DECISION_S: 0.4, // il décide au bout de ce temps s'il vous voit libre, au lieu de TW.hold
  OUVRE: 0.12, // combien il se décale pour vous trouver quand vous attendez
};

/* ---------- jeu/match/zone.js ---------- */
export const PLACEMENT = {
  PAS_M: [4, 7.5], // places essayées autour du poste, à ces distances
  MARGE_TOUCHE_M: 2.5,
  MARGE_JEU_M: 2, // en deçà de la ligne de hors-jeu
  TROP_PRES_M: 7, // d'un partenaire ou du porteur, la zone ne sert à personne
  AU_BALLON_M: 12, // ballon adverse aussi près, et personne de mieux placé : il doit y aller
  MARQUAGE_M: 8, // adversaire à prendre autour du poste
  COTE_BUT_M: 1.8, // on se place entre lui et notre but
  FIDELITE: 0.08, // préférence pour la zone déjà montrée
  TENUE_M: 3.5, // une place plus proche que cela de la zone montrée est la même
};
