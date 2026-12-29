/* Réponse d'un porteur à l'appel de balle du joueur humain (boutons APPEL et APPEL PROF.). */
import { ATT, P, clamp, vOf } from './base.js';
import { passP, spaceAt } from './lecture.js';
import { offsideLine } from './arrets.js';
import { chanceLevee, dureeVol, fragile } from './variete.js';
import { passSpeed, passTo } from './passes.js';

const DUREE = 2.8; // secondes pendant lesquelles l'appel reste valable
const REFUS = 0.02; // part des appels qu'un porteur moyen n'entend pas
const EXIGENCE = [0.68, 0.46]; // chance de réussite demandée au début, puis à la fin de l'appel
const EXIGENCE_LEVE = { pass: 0.08, through: 0.15 }; // un ballon levé est plus dur à prendre : il faut une chance plus nette
const FAVEUR = { pass: 0.38, through: 0.3 }; // chance de réussite qu'il sacrifie pour servir celui qui appelle plutôt qu'un autre
const PLANCHER = 0.42; // au-dessous, même pressé, il ne tente pas la passe
const PATIENCE = 0.7; // secondes d'attente avant de servir un joueur placé derrière
const PRESSE = 1.6; // mètres : au-dessous, le porteur doit se débarrasser du ballon
const PRESSE_APPEL = 1.2; // mètres : tant que personne n'est plus près, il ne donne pas à un autre
const BORD_X = P.HW - 2.5; // une passe demandée ne vise pas la ligne de touche
const HAUT_MINI = 6.5; // mètres : plus près, un ballon levé n'a pas de sens
const HORS_JEU = 0.05; // mètres de tolérance, comme pour les autres passes

/* L'appel vient d'être lancé : le porteur lève la tête tout de suite, ou ne l'entend pas. */
function entendAppel(w, o) {
  w.appel = { t: w.t, sourd: !o.wind && w.rnd() < REFUS * fragile(w, o) };
  if (w.appel.sourd || o.wind) return;
  o.thinkT = Math.min(o.thinkT, 0.06);
  o.intent = null;
}

const enAppel = (w, T) =>
  w.callT > 0 &&
  !!w.human &&
  w.human.team === T &&
  !!w.appel &&
  !w.appel.sourd &&
  (w.callKind === 'pass' || w.callKind === 'through');

/* Pendant l'appel et juste après, une passe vers l'arrière coûte cher : il préfère garder, avancer ou jouer sur le
   côté. */
const RECUL = 0.045; // même unité que la valeur d'une passe
const MEMOIRE = 1; // secondes après la fin de l'appel
function coutRecul(w, p, m) {
  const a = w.appel;
  if (!a || a.sourd || !w.human || w.human.team !== p.team || w.t - a.t > DUREE + MEMOIRE) return 0;
  return m !== w.human && (p.z - m.z) * ATT[p.team] > 2.5 ? RECUL : 0;
}

/* Points de chute essayés : dans les pieds et juste devant pour APPEL, dans l'espace devant lui pour APPEL PROF. */
const DEVANT = { pass: [1, 0], through: [7, 5, 3, 1] };
const COURSE = [0, 0.3, 0.6]; // secondes de course de plus : le ballon l'attend devant lui, sur sa trajectoire
const AVANTAGE_COURSE = 0.14; // préférence, en chance de réussite, pour un ballon devant lui plutôt que dans les pieds
const EN_COURSE = 2; // m/s : au-dessous, il n'est pas lancé
const ECART = [0, 2, -2]; // mètres à côté de lui : un angle un peu différent suffit souvent à éviter une jambe
const LEVE = { pass: [0, 2], through: [7, 4] };

const SANS_COURSE = ECART.map((e) => [0, e]);
const AVEC_COURSE = COURSE.flatMap((c) => ECART.map((e) => [c, e]));

/* Sa course dans la seconde qui vient : la vitesse actuelle, et surtout celle qu'il demande au joystick. */
const lancee = (h) => ({ x: 0.35 * h.vx + 0.65 * h.ix, z: 0.35 * h.vz + 0.65 * h.iz });

/* Direction perpendiculaire à la passe. */
function normale(p, h) {
  const d = Math.hypot(h.x - p.x, h.z - p.z) || 1;
  return { x: (h.z - p.z) / d, z: (p.x - h.x) / d };
}

/* Passe au sol là où il sera, pas là où il était. */
function passeAppel(w, p, it, erreur) {
  const h = it.m;
  const course = lancee(h);
  const n = normale(p, h);
  let x = h.x;
  let z = h.z;
  for (let i = 0; i < 3; i++) {
    const d = Math.hypot(x - w.ball.x, z - w.ball.z);
    const vol = d / (passSpeed(d) * 0.8) + (it.plus || 0);
    x = clamp(h.x + course.x * vol + n.x * it.ecart, -BORD_X, BORD_X);
    z = clamp(h.z + course.z * vol + n.z * it.ecart + ATT[p.team] * it.lead, -P.HL + 3, P.HL - 3);
  }
  passTo(w, p, { x, z, vx: 0, vz: 0 }, 0, erreur);
  w.passTarget = h;
}

/* Un adversaire planté devant le pied : le ballon le toucherait au départ. Il attend, ou choisit un autre angle. */
const DEVANT_PIED = 2; // mètres
const JAMBE = [0.65, 0.5]; // écart qu'il couvre, ballon au sol puis levé
function gene(w, T, x, z, lob) {
  const b = w.ball;
  const D = Math.hypot(x - b.x, z - b.z) || 1;
  const ux = (x - b.x) / D;
  const uz = (z - b.z) / D;
  for (const q of w.teams[1 - T]) {
    const dx = q.x + q.vx * 0.15 - b.x;
    const dz = q.z + q.vz * 0.15 - b.z;
    const le = dx * ux + dz * uz;
    if (le > -0.2 && le < DEVANT_PIED && Math.abs(dx * uz - dz * ux) < JAMBE[lob ? 1 : 0]) return true;
  }
  return false;
}

function meilleurBallon(w, p) {
  const T = p.team;
  const h = w.human;
  const b = w.ball;
  const att = ATT[T];
  const d = Math.hypot(h.x - p.x, h.z - p.z);
  const course = lancee(h);
  const avance = course.z * att;
  const lance = Math.hypot(course.x, course.z) > EN_COURSE;
  const n = normale(p, h);
  let mieux = null;
  const garde = (it, pr, x, z) => {
    if (gene(w, T, x, z, it.lob)) return;
    const place = 0.02 * Math.min(4, spaceAt(w, T, x, z));
    const note = pr + place + (it.lead || it.plus ? AVANTAGE_COURSE : 0) - 0.025 * Math.abs(it.ecart || 0) - (it.lob ? 0.12 : 0);
    if (!mieux || note > mieux.note) mieux = { it, pr, note };
  };
  const haut = w.callHaut;
  for (const L of haut ? [] : DEVANT[w.callKind]) {
    if (w.callKind === 'pass' && L && avance < 1.5) continue;
    for (const [plus, ecart] of lance && w.callKind === 'pass' ? AVEC_COURSE : SANS_COURSE) {
      const vol = d / (passSpeed(d) * 0.8) + plus;
      const x = clamp(h.x + course.x * vol + n.x * ecart, -BORD_X, BORD_X);
      const z = clamp(h.z + course.z * vol + n.z * ecart + att * L, -P.HL + 3, P.HL - 3);
      garde({ t: 'pass', m: h, lead: L, through: L, ecart, plus }, passP(w, T, b.x, b.z, x, z, h), x, z);
    }
  }
  if (d > (haut ? HAUT_MINI : w.callKind === 'through' ? 8 : 9)) {
    const vol = dureeVol(d);
    for (const leve of haut ? LEVE[w.callKind] : LEVE[w.callKind].slice(0, 1)) {
      const x = clamp(h.x + course.x * vol * 0.9, -P.HW + 3.5, P.HW - 3.5);
      const z = clamp(h.z + course.z * vol * 0.9 + att * leve, -P.HL + 3, P.HL - 5);
      const pr = chanceLevee(w, T, b.x, b.z, x, z, h, vol);
      const it = { t: 'pass', m: h, lead: 0, lob: w.callKind === 'through' ? 'dos' : 'dessus', el: 33 };
      garde({ ...it, dx: x - h.x - course.x * 0.1, dz: z - h.z - course.z * 0.1 }, pr, x, z);
    }
  }
  return mieux;
}

/* Seul et bien visible : personne près de lui, ni sur le trajet. */
const SEUL = 3; // mètres sans adversaire autour de celui qui appelle
const COULOIR = 1.6; // mètres sans adversaire de chaque côté du trajet
const EXIGENCE_LIBRE = 0.3; // chance demandée dans ce cas : il la donne tout de suite
function estLibre(w, p) {
  const h = w.human;
  const D = Math.hypot(h.x - p.x, h.z - p.z) || 1;
  const ux = (h.x - p.x) / D;
  const uz = (h.z - p.z) / D;
  for (const q of w.teams[1 - p.team]) {
    const dx = q.x - p.x;
    const dz = q.z - p.z;
    const le = dx * ux + dz * uz;
    if (Math.hypot(q.x - h.x, q.z - h.z) < SEUL) return false;
    if (le > 0 && le < D && Math.abs(dx * uz - dz * ux) < COULOIR) return false;
  }
  return true;
}

/* autre : la passe qu'il ferait sans l'appel. Renvoie la passe à faire, ou null : il garde alors le ballon en
   attendant que le couloir s'ouvre. */
function repondAppel(w, p, presse, autre) {
  const T = p.team;
  const h = w.human;
  const age = w.t - w.appel.t;
  const d = Math.hypot(h.x - p.x, h.z - p.z);
  /* motif : dit au joueur pourquoi rien ne vient, si l'appel finit sans réponse */
  if (d < 3.5 || d > 40) {
    w.appel.motif = d > 40 ? 'loin' : 'pres';
    return null;
  }
  if (w.offside && vOf(T, h.z) > offsideLine(w, T) + HORS_JEU) {
    w.appel.motif = 'horsjeu';
    return null; // il attend qu'il revienne en jeu
  }
  w.appel.motif = 'bouche';
  const derriere = (p.z - h.z) * ATT[T] > 3;
  const libre = estLibre(w, p);
  if (derriere && !libre && age < PATIENCE && presse > PRESSE) return null;
  const choix = meilleurBallon(w, p);
  const u = clamp(age / DUREE + (presse < 2.5 ? 0.4 : 0), 0, 1);
  let exige = EXIGENCE[0] + (EXIGENCE[1] - EXIGENCE[0]) * u;
  if (autre && autre.t === 'pass' && autre.m !== h)
    exige = Math.min(exige, Math.max(PLANCHER, autre.pr - FAVEUR[w.callKind]));
  if (libre) exige = Math.min(exige, EXIGENCE_LIBRE);
  return choix && choix.pr > exige + (choix.it.lob && !w.callHaut ? EXIGENCE_LEVE[w.callKind] : 0)
    ? { ...choix.it, appel: true }
    : null;
}

/* La passe est déjà armée quand l'appel arrive : si elle allait à un autre, il change d'avis pour servir celui qui
   appelle ; au second appui, elle part levée. Seulement si le ballon a une chance d'arriver. */
const VIREMENT = 0.5; // chance de réussite demandée pour changer de partenaire en plein geste
function detourneAppel(w, p) {
  const passe = p.wind && p.wind.data;
  const h = w.human;
  if (!passe || passe.t !== 'pass' || (passe.appel && (!w.callHaut || passe.lob))) return;
  if (w.offside && vOf(p.team, h.z) > offsideLine(w, p.team) + HORS_JEU) return;
  const d = Math.hypot(h.x - p.x, h.z - p.z);
  if (d < 3.5 || d > 40) return;
  const choix = meilleurBallon(w, p);
  if (choix && choix.pr > (passe.appel ? PLANCHER : VIREMENT)) p.wind.data = { ...choix.it, appel: true };
}

/* L'appel se termine sans passe : on garde la raison. */
function finAppel(w) {
  const a = w.appel;
  if (a && !a.sourd && w.owner && !w.owner.isHuman && w.human && w.owner.team === w.human.team) a.echec = a.motif || '';
}

export { DUREE, PRESSE_APPEL, coutRecul, enAppel, entendAppel, detourneAppel, finAppel, passeAppel, repondAppel };
