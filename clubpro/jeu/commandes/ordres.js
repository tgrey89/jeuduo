/* Boutons PASSE, PROF., CENTRE, TIR et SPRINT : de l’appui à l’ordre donné au match. */
import { SIM } from '../partie/base.js';
import { etat, inp } from '../partie/etat.js';
import { M } from '../partie/mesures.js';
import { doigts, held, mode0, sa } from './doigts.js';
import { DEFK, aim, bind, defending, mot, powOf } from './appuis.js';
import { balaye, shotCmd } from './visee.js';

let tirA = -1e9;
export function press(k) {
  /* deuxième appui sur TIR juste après le premier : la frappe est reprise, ras de terre, et c'est la durée de ce second appui qui la dose */
  if (k === 'shoot' && etat.phase === 'play' && etat.w && performance.now() - tirA < 330) {
    const g = etat.w.human.wind,
      c = g && g.kind === 'shot' ? g.data : etat.w.cmd && etat.w.cmd.type === 'shoot' ? etat.w.cmd : null;
    if (c) {
      if (g) {
        etat.w.human.wind = null;
        etat.w.cmdStat.done--;
      }
      etat.w.cmd = null;
      tirA = -1e9;
      doigts.ras = true;
      held.shoot = performance.now();
      mode0.shoot = 'att';
      doigts.style = 'ras';
      sa.on = false;
      mot('RAS DE TERRE');
      return;
    }
  }
  /* deuxième appui sur PASSE ou PROF. : même passe, mais levée ; la durée du second appui la dose */
  if (
    (k === 'pass' || k === 'through') &&
    etat.phase === 'play' &&
    etat.w &&
    held.shoot < 0 &&
    passA.k === k &&
    performance.now() - passA.t < 300
  ) {
    const g = etat.w.human.wind,
      c = g && g.kind === k ? g.data : etat.w.cmd && etat.w.cmd.type === k ? etat.w.cmd : null;
    if (c) {
      if (g) {
        etat.w.human.wind = null;
        etat.w.cmdStat.done--;
      }
      etat.w.cmd = null;
      passA = { k: '', t: -1e9 };
      lob = k;
      held[k] = performance.now();
      mode0[k] = 'att';
      mot(k === 'pass' ? 'PASSE LEVÉE' : 'PROFONDEUR LOBÉE');
      return;
    }
  }
  /* deuxième appui sur APPEL ou APPEL PROF. : le partenaire doit lever le ballon */
  if (
    (k === 'pass' || k === 'through') &&
    etat.phase === 'play' &&
    etat.w &&
    appelA.k === k &&
    performance.now() - appelA.t < 330 &&
    etat.w.owner &&
    etat.w.owner !== etat.w.human &&
    etat.w.owner.team === 0
  ) {
    const a = aim();
    appelA = { k: '', t: -1e9 };
    etat.w.cmd = { type: k, power: 0, ax: a[0], az: a[1], ttl: 0.6, style: null, lob: 1 };
    mot(k === 'pass' ? 'APPEL EN L’AIR' : 'APPEL LOBÉ');
    return;
  }
  /* TIR puis PASSE avant que le ballon parte : feinte de frappe, sortie vers le joystick */
  if (
    k === 'pass' &&
    etat.phase === 'play' &&
    etat.w &&
    etat.w.owner === etat.w.human &&
    ((held.shoot >= 0 && mode0.shoot === 'att') || (etat.w.human.wind && etat.w.human.wind.kind === 'shot'))
  ) {
    held.shoot = -1;
    sa.on = false;
    const q = Math.hypot(inp.mx, inp.mz) > 0.35,
      a = aim();
    etat.w.cmd = {
      type: 'skill',
      power: q ? 1 : 0,
      ax: a[0],
      az: a[1],
      ttl: 0.3,
      coupe: 1,
      kind: q && Math.abs(a[0] * etat.w.human.fz - a[1] * etat.w.human.fx) > 0.5 ? 'crochet' : 'feinte',
    };
    mot('FEINTE DE FRAPPE');
    return;
  }
  if (held[k] >= 0 || etat.phase !== 'play' || !etat.w) return;
  if (SIM.enAttente(etat.w)) etat.w.cmd = null; // un nouvel ordre remplace celui qui attendait le ballon
  if (DEFK[k] && performance.now() - doigts.gagne < 450) return; // un tacle de trop ne devient pas une frappe
  held[k] = performance.now();
  doigts.style = null;
  doigts.ras = false;
  lob = '';
  if (k === 'shoot') sa.on = false;
  /* def : on défend ; dem : on demande au partenaire ; att : on joue le ballon */
  mode0[k] = defending()
    ? 'def'
    : etat.w.owner && etat.w.owner !== etat.w.human && etat.w.owner.team === 0
      ? 'dem'
      : 'att';
  if (mode0[k] === 'def' && DEFK[k]) {
    const a = aim(),
      g = etat.w.human.line === 'G';
    etat.w.cmd = {
      type: g && k === 'shoot' ? 'dive' : DEFK[k],
      power: 0,
      ax: a[0],
      az: a[1],
      raw: Math.hypot(inp.mx, inp.mz) > 0.35,
      ttl: 0.4,
    };
  }
}
let lob = '';
let passA = { k: '', t: -1e9 }; // dernière passe brève, dernier appel : un second appui les change en ballon levé
let appelA = { k: '', t: -1e9 };
export function release(k) {
  if (held[k] < 0) return;
  const p = powOf(k);
  held[k] = -1;
  if (etat.phase !== 'play' || !etat.w || mode0[k] === 'def' || defending()) return;
  if (mode0[k] === 'dem' && !etat.w.owner && etat.w.passTarget !== etat.w.human) return; // demande arrivée trop tard : pas de frappe à la place
  const a = aim();
  if (!(etat.w.owner && etat.w.owner !== etat.w.human)) M.t0 = performance.now();
  if (k === 'shoot') {
    const rs = doigts.ras;
    const e = balaye();
    etat.w.cmd = shotCmd();
    etat.w.cmd.power = p;
    if (rs) etat.w.cmd.style = 'ras';
    else etat.w.cmd.court = p < 0.2 ? 0.16 : p < 0.34 ? 0.09 : 0;
    if (e) {
      etat.w.cmd.eff = e;
      mot((Math.abs(e) > 0.95 ? 'GROS EFFET ' : 'EFFET ') + (e > 0 ? 'À DROITE' : 'À GAUCHE'));
    } else if (doigts.eplonge && !rs) {
      etat.w.cmd.plonge = doigts.eplonge;
      mot('FRAPPE PLONGEANTE');
    }
    tirA = rs ? -1e9 : performance.now();
    doigts.ras = false;
    held.shoot = -1;
    sa.on = false;
    return;
  }
  const lv = lob === k;
  lob = '';
  etat.w.cmd = { type: k, power: p, ax: a[0], az: a[1], ttl: 0.6, style: null };
  if (mode0[k] === 'dem') appelA = { k, t: performance.now() };
  if (lv) etat.w.cmd.lob = 1;
  else if ((k === 'pass' || k === 'through') && p < 0.17 && etat.w.owner === etat.w.human) {
    etat.w.cmd.court = 0.1;
    passA = { k, t: performance.now() };
  } // appui bref : un dixième de seconde pour laisser venir un second
}
export const BOUTONS = [
  ['bPass', 'pass'],
  ['bThru', 'through'],
  ['bCross', 'cross'],
  ['bShoot', 'shoot'],
];
/* ordre en attente du ballon : affiché au-dessus du joueur et sur le bouton */
export const PRET = { pass: 'PASSE PRÊTE', through: 'PROF. PRÊTE', cross: 'CENTRE PRÊT', shoot: 'TIR PRÊT' };
for (const [id, k] of BOUTONS)
  bind(
    id,
    () => press(k),
    () => release(k),
  );
bind(
  'bSprint',
  () => (doigts.spT = true),
  () => (doigts.spT = false),
);
