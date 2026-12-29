/* Systèmes de jeu, consignes et réglages des équipes. */
import { FORM } from './base.js';

/* Systèmes de jeu : sept rôles de champ [poste, ligne, largeur, hauteur]. Le bloc, les appels et le marquage en découlent. */
const SYS = {
  '2-3-2': FORM.slice(1),
  '3-3-1': [
    ['DG', 'D', -12, 15],
    ['DC', 'D', 0, 13],
    ['DD', 'D', 12, 15],
    ['MG', 'M', -14, 30],
    ['MC', 'M', 0, 27],
    ['MD', 'M', 14, 30],
    ['BU', 'A', 0, 46],
  ],
  '3-2-2': [
    ['DG', 'D', -12, 16],
    ['DC', 'D', 0, 13],
    ['DD', 'D', 12, 16],
    ['MG', 'M', -7, 29],
    ['MD', 'M', 7, 29],
    ['AG', 'A', -7, 45],
    ['AD', 'A', 7, 45],
  ],
  '2-4-1': [
    ['DG', 'D', -8, 15],
    ['DD', 'D', 8, 15],
    ['MG', 'M', -16, 32],
    ['MDF', 'M', 0, 23],
    ['MD', 'M', 16, 32],
    ['MO', 'M', 0, 38],
    ['BU', 'A', 0, 47],
  ],
  '2-2-3': [
    ['DG', 'D', -8, 16],
    ['DD', 'D', 8, 16],
    ['MG', 'M', -7, 28],
    ['MD', 'M', 7, 28],
    ['AIG', 'A', -16, 42],
    ['BU', 'A', 0, 47],
    ['AID', 'A', 16, 42],
  ],
};

/* Chacun reçoit le rôle le plus proche de son poste ; votre joueur est servi en premier et garde sa ligne. */
function systeme(w, T, nom) {
  const R = (SYS[nom] || SYS['2-3-2']).slice(),
    L = w.teams[T].filter((p) => p.slot > 0).sort(
      (a, b) => (b.isHuman ? 1 : 0) - (a.isHuman ? 1 : 0) || a.slot - b.slot,
    );
  w.sys[T] = SYS[nom] ? nom : '2-3-2';
  for (const p of L) {
    const f = FORM[p.slot];
    let k = 0,
      bc = 1e9;
    R.forEach((r, i) => {
      const c = Math.abs(r[2] - f[2]) + Math.abs(r[3] - f[3]) * 1.2 + (r[1] === f[1] ? 0 : p.isHuman ? 60 : 16);
      if (c < bc) {
        bc = c;
        k = i;
      }
    });
    const r = R.splice(k, 1)[0];
    p.post = r[0];
    p.line = r[1];
    p.bu = r[2];
    p.bv = r[3];
    p.mk = null;
    p.sx = null;
  }
}

/* Consigne d'équipe : façon de jouer et système, modifiables pendant le match. */
function tactique(w, T, o) {
  if (o.sys) systeme(w, T, o.sys);
  if ('sty' in o) {
    w.tw[T] = Object.create(TW);
    Object.assign(w.tw[T], STYLE[o.sty] || {});
    w.sty[T] = o.sty || '';
  }
}

/* ---------- Lecture du jeu ----------
 Toutes les décisions des bots comparent des actions dans la même unité : la probabilité d'aller au but.
 Valeur d'une position = chance de marquer d'ici + progression ; une passe vaut P(réussite) x valeur d'arrivée - P(perte) x danger. */
const TW = {
  prog: 0.245,
  ret: 0.02,
  press: 0.7,
  shoot: 0.045,
  off: 0.36,
  risk: 0.419,
  sag: 1.205,
  lead: 0.32,
  sh: 1,
  dr: 0.28,
  ch: 0.8,
  ct: 0.68,
  line: 3.478,
  thr: 0.95,
  so: 1.406,
  so2: 1.226,
  md: 2.6,
  far: 0.02,
  hold: 0.704,
  long: 0.03,
  call: 0.35,
  turn: 2.1,
  still: 2.6,
  hi: 0.95,
  mur: 0.6,
  gr: 0.35,
  vol: 0.5,
  h2: 0.78,
  hs: 0.24,
  pb: 0.115,
  vue: 0.331,
  tri: 0.115,
  anti: 0.705,
  omb: 0.464,
  duo: 0.733,
  tiers: 0.351,
  lec: 2.4,
  rep: 0.006,
  lob: 0.012,
  err: 1,
  dort: 0.22,
  oubli: 0.7,
  relu: 0.2,
  elance: 3.5,
  retard: 1.4,
  vise: 0.85,
  main: 1.06,
  elim: 1.5,
  suivi: 4.7,
  devine: -0.2,
  aile: 0,
  vert: 0,
  jaillit: 0,
  serre: 1,
  force: 1,
}; // vert : goût du jeu vers l'avant ; jaillit : le même, juste après une récupération ; serre : distance (part) à laquelle il attend un joueur humain ; force : solidité dans les duels ; vue : poids du coup d'après ; tri : soutien proche ; anti : défense dans la ligne de passe ; omb : pressing qui cache la passe ; duo : prise à deux ; tiers : troisième homme ; lec : adaptation ; rep : lassitude des petites passes ; lob : goût du ballon levé ; err : maladresse ; dort : défenseur surpris par un appel ; oubli : durée de cette absence (s) ; relu : le marquage est revu à ce rythme (s) ; elance : espace (m) à partir duquel le porteur sprinte ; retard : vitesse perdue en pressant un bot (m/s) ; vise : dispersion des tirs ; main : lenteur du gardien ; elim : durée pendant laquelle un défenseur dribblé reste battu ; suivi : allure (m/s) du défenseur qui suit son homme près du ballon ; devine : avance (s) avec laquelle il lit sa course, négative : il réagit en retard ; aile : jeu par les côtés                                // réglages d'équilibre

/* Façons de jouer : chaque club s'écarte des réglages communs. Mesuré avec outils/tests/identites.js. */
const STYLE = {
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
};

/* Vedette d'un club : plus sûre, plus audacieuse, un peu plus rapide, et cherchée par ses partenaires. */
const VEDETTE = { vitesse: 0.25, erreur: 0.4, envie: 1.6, cherche: 0.01, mains: 0.05 };
function vedette(w, T, place) {
  const p = w.teams[T][place];
  if (!p || p.isHuman) return;
  p.vedette = true;
  if (p.line === 'G') w.tw[T].main = w.tw[T].main - VEDETTE.mains;
  else p.vmax += VEDETTE.vitesse;
}

export { STYLE, SYS, TW, VEDETTE, tactique, vedette };
