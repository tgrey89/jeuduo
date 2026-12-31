/* Aide au premier match : un conseil court au moment utile, une fois par commande. Ne met jamais le jeu en pause. */
import { AIDE } from './reglages/interface.js';

const { DUREE_S, LISIBLE_S, REUSSI_S, PAUSE_S, RAPPELS, PRES_DU_BUT_M, COURSE_S } = AIDE;
/* quand : situation où le conseil a un sens ; bouton : celui qui s'allume et qui valide le conseil */
const CONSEILS = [
  {
    cle: 'bouge',
    texte: 'Pouce gauche : trottiner. À fond : courir.',
    quand: (s) => !s.gardien && !s.seance,
  },
  {
    cle: 'tir',
    bouton: 'bShoot',
    texte: 'TIR : gardez appuyé, relâchez dans le vert.',
    quand: (s) => s.ballon && (s.but || s.seance), // à la séance de tirs, c'est le seul conseil utile
  },
  {
    cle: 'passe',
    bouton: 'bPass',
    texte: 'PASSE : plus vous appuyez, plus elle va loin.',
    quand: (s) => s.ballon && !s.seance,
  },
  {
    cle: 'sprint',
    bouton: 'bSprint',
    texte: 'SPRINT : une pointe, mais le ballon s’éloigne.',
    quand: (s) => s.ballon && s.court && !s.presse && !s.seance,
  },
  { cle: 'geste', bouton: 'bSkill', texte: 'GESTE + joystick de côté : crochet.', quand: (s) => s.ballon && s.presse },
  {
    cle: 'appel',
    bouton: 'bPass',
    texte: 'APPEL : demandez le ballon au partenaire.',
    quand: (s) => s.mode === 'appui',
  },
  {
    cle: 'debout',
    bouton: 'bShoot',
    texte: 'DEBOUT : tacle, tout près du ballon.',
    quand: (s) => s.mode === 'defense',
  },
  {
    cle: 'plonge',
    bouton: 'bShoot',
    texte: 'PLONGER : au moment du tir, avec le joystick.',
    quand: (s) => s.mode === 'gardien',
  },
  {
    cle: 'mouille',
    info: true,
    texte: 'Terrain mouillé : le ballon file, on freine moins vite.',
    quand: (s) => s.mouille && !s.seance && !s.gardien,
  },
  {
    cle: 'zone',
    info: true, // rien à réussir : montré une seule fois
    texte: 'Zone bleue : votre place selon la tactique.',
    quand: (s) => s.zone && s.mode === 'appui',
  },
];

/* vus : table gardée dans la sauvegarde, { clé du conseil : nombre d'affichages, 9 = compris } */
const COMPRIS = 9;

export function creerAide({ bulle, garder }) {
  let actuel = null;
  let age = 0;
  let attente = 1;
  let reussi = 0;
  let course = 0;
  let appuye = null;

  document.addEventListener(
    'pointerdown',
    (e) => {
      const b = e.target.closest && e.target.closest('.btn');
      if (b) appuye = b.id;
    },
    true,
  );

  const allume = (c, oui) => c && c.bouton && document.getElementById(c.bouton).classList.toggle('conseil', oui);

  function ferme() {
    allume(actuel, false);
    bulle.classList.remove('on', 'fait');
    actuel = null;
    reussi = 0;
    attente = PAUSE_S;
  }

  function ouvre(c, vus) {
    actuel = c;
    age = 0;
    appuye = null;
    vus[c.cle] = c.info ? COMPRIS : (vus[c.cle] || 0) + 1;
    garder();
    bulle.textContent = c.texte;
    bulle.classList.add('on');
    allume(c, true);
  }

  function valide(vus) {
    vus[actuel.cle] = COMPRIS;
    garder();
    allume(actuel, false);
    bulle.classList.add('fait');
    reussi = REUSSI_S;
  }

  /* s : { mode, gardien, seance, ballon, but, presse, court } décrit la situation du joueur */
  function image(dt, vus, s) {
    if (reussi > 0) {
      reussi -= dt;
      if (reussi <= 0) ferme();
      return;
    }
    course = s.court ? course + dt : 0;
    if (!actuel) {
      attente -= dt;
      if (attente > 0) return;
      const c = CONSEILS.find((q) => (vus[q.cle] || 0) < RAPPELS && q.quand(s));
      if (c) ouvre(c, vus);
      return;
    }
    age += dt;
    const compris = actuel.bouton ? appuye === actuel.bouton && actuel.quand(s) : course > COURSE_S;
    appuye = null;
    allume(actuel, actuel.quand(s)); // le bouton change de rôle avec l'action : ne pas montrer le mauvais
    if (compris) valide(vus);
    else if (age > DUREE_S || (age > LISIBLE_S && !actuel.quand(s))) ferme();
  }

  return { image, ferme: () => actuel && ferme(), cache: (oui) => (bulle.hidden = oui) };
}

export const presDuBut = (joueur, sens, demiLongueur) =>
  Math.hypot(joueur.x, demiLongueur - joueur.z * sens) < PRES_DU_BUT_M;
