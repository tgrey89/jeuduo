/* Variété des bots : tempérament, humeur de l'équipe, ballons levés et erreurs humaines. Tout le hasard vient de
   w.rnd. */
import { VARIETE } from '../reglages/bots.js';
import { ATT, D2R, P, clamp, ev, gauss, rot, vOf, zOf } from './base.js';
import { doKick, speedFor } from './passes.js';
import { nearestOppDist } from './deplacement.js';
import { VEDETTE } from './equipes.js';

const { TEMPER, ERREUR, REPIT_JOUEUR, REPIT_EQUIPE, HUMEUR, PENCHANT, CONTRE, OUVERT, REPERTOIRE, DROIT_DEVANT } =
  VARIETE;
const commun = (p) => TEMPER[p.prof] || TEMPER.recuperateur;
const temper = (p) =>
  p.vedette ? { ...commun(p), geste: commun(p).geste * VEDETTE.envie, tir: commun(p).tir * 1.2 } : commun(p);

function fragile(w, p) {
  const niveau = p.team === 1 ? ERREUR[w.lv] : 1;
  const fatigue = 1 + 0.9 * (1 - p.stamina);
  return (
    (p.vedette ? VEDETTE.erreur : 1) * w.tw[p.team].err * niveau * fatigue * clamp(1 - 0.3 * w.q[p.team], 0.5, 1.6)
  );
}

/* L'erreur a-t-elle lieu ? chance : probabilité pour un joueur frais de niveau moyen. */
function seTrompe(w, p, chance, nom) {
  if (w.train || w.t < (p.errT || 0) || w.t < w.errT[p.team]) return false;
  if (w.rnd() >= chance * fragile(w, p)) return false;
  p.errT = w.t + REPIT_JOUEUR;
  w.errT[p.team] = w.t + REPIT_EQUIPE;
  ev(w, 'erreur', { p, k: nom });
  return true;
}

/* Contrôle trop long : le ballon file devant lui, il doit courir après et un adversaire peut arriver le premier. */
function controleRate(w, q, vitesse) {
  const presse = nearestOppDist(w, q) < 3 ? 1.7 : 1;
  if (!seTrompe(w, q, 0.028 * presse * clamp(vitesse / 11, 0.5, 1.6), 'contrôle')) return false;
  const b = w.ball;
  const angle = (w.rnd() - 0.5) * 1.5;
  const sens = rot(q.fx, q.fz, angle);
  const elan = 4.2 + w.rnd() * 2;
  b.vx = q.vx * 0.5 + sens[0] * elan;
  b.vz = q.vz * 0.5 + sens[1] * elan;
  b.vy = 0;
  b.spin = 0;
  b.top = 0;
  q.kickCd = 0.42;
  Object.assign(w, { lastKicker: q, lastTouchTeam: q.team, passFrom: null, passTarget: q, shotLive: false });
  w.retro = -1;
  return true;
}

/* Passe gâchée : trop appuyée ou de travers, surtout sous pression. À appeler juste après la frappe. */
function passeRatee(w, p) {
  const presse = nearestOppDist(w, p);
  if (!seTrompe(w, p, presse < 2.2 ? 0.1 : 0.03, 'passe')) return;
  const b = w.ball;
  const force = 1.12 + w.rnd() * 0.25;
  const r = rot(b.vx, b.vz, gauss(w) * 6 * D2R);
  b.vx = r[0] * force;
  b.vz = r[1] * force;
}

/* Un adversaire qu'il n'a pas vu : la passe choisie peut lui arriver dans les pieds. Tiré une fois par prise de
   balle. */
function regarde(w, p) {
  p.nonVu = null;
  if (!seTrompe(w, p, 0.05, 'regard')) return;
  let choisi = null;
  let vus = 0;
  for (const q of w.teams[1 - p.team]) {
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (q.line === 'G' || d < 4 || d > 20) continue;
    vus++;
    if (w.rnd() * vus < 1) choisi = q;
  }
  p.nonVu = choisi;
}

/* Pris dans son dos : à l'appel d'un attaquant, son garde regarde le ballon un instant de trop. */
function surprendDefenseur(w, attaquant) {
  let garde = null;
  let proche = 7;
  for (const q of w.teams[1 - attaquant.team]) {
    if (q.line === 'G' || q.isHuman || q === w.presser[q.team]) continue;
    const d = Math.hypot(q.x - attaquant.x, q.z - attaquant.z);
    if (d < proche) {
      proche = d;
      garde = q;
    }
  }
  if (garde && seTrompe(w, garde, w.tw[garde.team].dort, 'marquage'))
    garde.dort = w.tw[garde.team].oubli * (1 + w.rnd());
}

/* w.elan vaut 1 quand l'équipe est menée en fin de match, -1 quand elle mène : elle s'emballe ou fait tourner. */
function humeurs(w) {
  for (let T = 0; T < 2; T++) {
    if (w.t < w.humT[T]) continue;
    const L = PENCHANT[w.sty[T]] || PENCHANT[''];
    w.humT[T] = w.t + 15 + w.rnd() * 15;
    w.hum[T] = L[Math.floor(w.rnd() * L.length)];
    if (w.elan[T] > 0.3 && w.rnd() < 0.6) w.hum[T] = w.rnd() < 0.5 ? 'direct' : 'accelere';
    else if (w.elan[T] < -0.3 && w.rnd() < 0.6) w.hum[T] = 'pose';
  }
}
const humeur = (w, T) => HUMEUR[w.hum[T]] || HUMEUR.pose;

const enContre = (w, T) => w.t - w.perte[1 - T] < CONTRE;

/* ---------- Ballons levés ---------- */
/* Chance qu'un ballon levé trouve son homme : on compare les arrivées au point de chute, et ce qui se dresse juste
   devant le passeur. */
function chanceLevee(w, T, x0, z0, x1, z1, m, vol) {
  const moi = Math.max(0, Math.hypot(x1 - m.x, z1 - m.z) - 0.8) / (m.vmax * 0.9);
  let marge = vol + 0.55 - moi;
  const D = Math.hypot(x1 - x0, z1 - z0) || 1;
  for (const q of w.teams[1 - T]) {
    const d = Math.hypot(x1 - q.x - q.vx * 0.2, z1 - q.z - q.vz * 0.2);
    const gardien = q.line === 'G';
    const lui = Math.max(0, d - (gardien ? 1.2 : 0.9)) / (q.vmax * 0.85) + (gardien ? 0.35 : 0.3);
    marge = Math.min(marge, lui - Math.max(vol, moi) + 0.25);
    const le = ((q.x - x0) * (x1 - x0) + (q.z - z0) * (z1 - z0)) / D;
    const cote = Math.abs((q.x - x0) * (z1 - z0) - (q.z - z0) * (x1 - x0)) / D;
    if (le > 0.4 && le < 2.2 && cote < 0.6) marge -= 0.12; // il faut passer par-dessus lui
  }
  return 0.93 / (1 + Math.exp(-(marge - 0.16) / 0.16));
}

const dureeVol = (D) => 0.45 + D / 17;

const _essais = [];
function essaisLeves(w, p, m, ligne, auSol) {
  _essais.length = 0;
  const T = p.team;
  const att = ATT[T];
  const d = Math.hypot(m.x - p.x, m.z - p.z);
  if (m.line === 'G' || d < 7 || d > 42) return _essais;
  const v = vOf(T, m.z);
  const lance = (m.run && m.run.kind !== 'court') || (m.isHuman && m.vz * att > 4);
  if (lance && v > ligne - 9 && ligne < 61) {
    const profond = Math.min(P.HL * 2 - 7, Math.max(ligne, v) + 5 + d * 0.12);
    const x = clamp(m.x + (m.run ? clamp(m.run.x - m.x, -3, 3) : 0), -P.HW + 2, P.HW - 2);
    _essais.push({ k: 'dos', x, z: zOf(T, profond), el: 34 });
  }
  if (auSol > OUVERT || (vOf(T, p.z) < 16 && d < 21)) return _essais; // jamais de petit ballon piqué devant son but
  const vol = dureeVol(d);
  const x = clamp(m.x + m.vx * vol * 0.8, -P.HW + 1.5, P.HW - 1.5);
  const z = clamp(m.z + m.vz * vol * 0.8, -P.HL + 3, P.HL - 4);
  if (Math.abs(m.x - p.x) > 15 && d > 18) _essais.push({ k: 'renversement', x, z, el: 27 });
  else if (d < 34) _essais.push({ k: d > 21 ? 'longue' : 'dessus', x, z, el: d > 21 ? 29 : 36 });
  return _essais;
}

/* Frappe d'un ballon levé qui retombe au point voulu, dans la course du partenaire. */
function passeLevee(w, p, it, erreur) {
  const b = w.ball;
  const dx = it.x - b.x;
  const dz = it.z - b.z;
  const D = Math.hypot(dx, dz) || 1;
  const r = rot(dx / D, dz / D, gauss(w) * erreur * D2R);
  const chute = Math.max(4, D * (it.lob === 'dos' ? 0.95 : 0.92));
  const v = speedFor(b.y, it.el * D2R, chute, 0.3) * (1 + gauss(w) * 0.012 * erreur);
  doKick(w, p, r[0], r[1], v, it.el * D2R, 0, 'pass');
  w.passTarget = it.m;
  w.passFrom = p;
  w.leve = true;
}

function choixGeste(w, p) {
  const L = REPERTOIRE[p.prof] || REPERTOIRE.recuperateur;
  const k = L[Math.floor(w.rnd() * L.length)];
  return k === p.skK && w.rnd() < 0.7 ? '' : k; // il évite de refaire le même
}

export {
  DROIT_DEVANT,
  chanceLevee,
  choixGeste,
  controleRate,
  dureeVol,
  enContre,
  essaisLeves,
  fragile,
  humeur,
  humeurs,
  passeLevee,
  passeRatee,
  regarde,
  surprendDefenseur,
  temper,
};
