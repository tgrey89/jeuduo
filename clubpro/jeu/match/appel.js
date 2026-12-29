/* Réponse d'un porteur à l'appel de balle du joueur humain (boutons APPEL et APPEL PROF.). */
import { ATT, P, clamp, vOf } from './base.js';
import { passP, spaceAt } from './lecture.js';
import { offsideLine } from './arrets.js';
import { chanceLevee, dureeVol, fragile } from './variete.js';
import { passSpeed, passTo } from './passes.js';

const DUREE = 2.8; // secondes pendant lesquelles l'appel reste valable
const REFUS = 0.02; // part des appels qu'un porteur moyen n'entend pas
const EXIGENCE = [0.7, 0.46]; // chance de réussite demandée au début, puis à la fin de l'appel
const EXIGENCE_LEVE = 0.15; // un ballon levé est plus dur à prendre : il faut une chance plus nette
const FAVEUR = 0.3; // chance de réussite qu'il sacrifie pour servir celui qui appelle plutôt qu'un autre
const PLANCHER = 0.4; // au-dessous, même pressé, il ne tente pas la passe
const PATIENCE = 0.7; // secondes d'attente avant de servir un joueur placé derrière
const PRESSE = 1.6; // mètres : au-dessous, le porteur doit se débarrasser du ballon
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
const ECART = [0, 2.2, -2.2]; // mètres à côté de lui : un angle un peu différent suffit souvent à éviter une jambe
const LEVE = { pass: 0, through: 7 };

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
    const vol = d / (passSpeed(d) * 0.8);
    x = clamp(h.x + course.x * vol + n.x * it.ecart, -P.HW + 1.5, P.HW - 1.5);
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
  const n = normale(p, h);
  let mieux = null;
  const garde = (it, pr, x, z) => {
    if (gene(w, T, x, z, it.lob)) return;
    const place = 0.02 * Math.min(4, spaceAt(w, T, x, z));
    const note = pr + place + (it.lead ? 0.04 : 0) - (it.ecart ? 0.05 : 0) - (it.lob ? 0.12 : 0);
    if (!mieux || note > mieux.note) mieux = { it, pr, note };
  };
  for (const L of DEVANT[w.callKind]) {
    if (w.callKind === 'pass' && L && avance < 1.5) continue;
    const vol = d / (passSpeed(d) * 0.8);
    for (const ecart of ECART) {
      const x = clamp(h.x + course.x * vol + n.x * ecart, -P.HW + 1.5, P.HW - 1.5);
      const z = clamp(h.z + course.z * vol + n.z * ecart + att * L, -P.HL + 3, P.HL - 3);
      garde({ t: 'pass', m: h, lead: L, through: L, ecart }, passP(w, T, b.x, b.z, x, z, h), x, z);
    }
  }
  if (d > (w.callKind === 'through' ? 8 : 10)) {
    const vol = dureeVol(d);
    const x = clamp(h.x + course.x * vol * 0.9, -P.HW + 3.5, P.HW - 3.5);
    const z = clamp(h.z + course.z * vol * 0.9 + att * LEVE[w.callKind], -P.HL + 3, P.HL - 5);
    const pr = chanceLevee(w, T, b.x, b.z, x, z, h, vol);
    const it = { t: 'pass', m: h, lead: 0, lob: w.callKind === 'through' ? 'dos' : 'dessus', el: 33 };
    garde({ ...it, dx: x - h.x - course.x * 0.1, dz: z - h.z - course.z * 0.1 }, pr, x, z);
  }
  return mieux;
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
  if (derriere && age < PATIENCE && presse > PRESSE) return null;
  const choix = meilleurBallon(w, p);
  const u = clamp(age / DUREE + (presse < 2.5 ? 0.4 : 0), 0, 1);
  let exige = EXIGENCE[0] + (EXIGENCE[1] - EXIGENCE[0]) * u;
  if (autre && autre.t === 'pass' && autre.m !== h) exige = Math.min(exige, Math.max(PLANCHER, autre.pr - FAVEUR));
  return choix && choix.pr > exige + (choix.it.lob ? EXIGENCE_LEVE : 0) ? { ...choix.it, appel: true } : null;
}

/* L'appel se termine sans passe : on garde la raison. */
function finAppel(w) {
  const a = w.appel;
  if (a && !a.sourd && w.owner && !w.owner.isHuman && w.human && w.owner.team === w.human.team) a.echec = a.motif || '';
}

export { DUREE, PRESSE, coutRecul, enAppel, entendAppel, finAppel, passeAppel, repondAppel };
