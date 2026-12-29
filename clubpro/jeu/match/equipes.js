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
}; // vue : poids du coup d'après ; tri : soutien proche ; anti : défense dans la ligne de passe ; omb : pressing qui cache la passe ; duo : prise à deux ; tiers : troisième homme ; lec : adaptation ; rep : lassitude des petites passes ; lob : goût du ballon levé ; err : maladresse ; dort : défenseur surpris par un appel ; oubli : durée de cette absence (s) ; relu : le marquage est revu à ce rythme (s) ; elance : espace (m) à partir duquel le porteur sprinte ; retard : vitesse perdue en pressant un bot (m/s) ; vise : dispersion des tirs ; main : lenteur du gardien ; elim : durée pendant laquelle un défenseur dribblé reste battu ; suivi : allure (m/s) du défenseur qui suit son homme près du ballon ; devine : avance (s) avec laquelle il lit sa course, négative : il réagit en retard ; aile : jeu par les côtés                                // réglages d'équilibre

/* Façons de jouer : chaque club s'écarte un peu des réglages communs. */
const STYLE = {
  possession: { rep: 0.0035, hold: 0.86, pb: 0.12, risk: 0.46, long: 0.012, shoot: 0.045, far: 0.03 },
  contre: { lob: 0.014, sag: 3.4, so: 2.1, off: 0.34, risk: 0.3, long: 0.055, prog: 0.29, hold: 0.6 },
  pressing: { press: 1.05, so: 1.25, so2: 1, sag: 0.3, line: 3, still: 3.4 },
  direct: { rep: 0.01, lob: 0.018, prog: 0.32, long: 0.06, shoot: 0.018, far: 0, risk: 0.33, hold: 0.6 },
  bloc: { sag: 3.8, md: 1.3, so2: 0.95, line: -2, off: 0.16 },
  ailes: { aile: 1, dr: 0.42, long: 0.045, lob: 0.012, off: 0.3 },
};

export { STYLE, SYS, TW, tactique };
