/* Bouton GESTE : feintes, protection du ballon, combinaisons du pouce. */
import { $, SIM } from '../partie/base.js';
import { etat, inp } from '../partie/etat.js';
import { doigts } from './doigts.js';
import { aim, bind, mot } from './appuis.js';

export let skDone = false;
const raw = () => Math.hypot(inp.mx, inp.mz) > 0.35;
/* Combinaisons : le bouton GESTE est un stick droit. On glisse le pouce dans une ou plusieurs directions, comptées par rapport au sens de course :
   A avant, R arrière, G gauche, D droite. La plus longue suite reconnue part dès qu'on relâche ou qu'on marque un temps. */
const COMBO = {
  AR: 'talonnade',
  RA: 'foulard',
  RAA: 'foulard',
  GD: 'elastico',
  DG: 'elastico',
  AG: 'double',
  AD: 'double',
  RG: 'roulette',
  RD: 'roulette',
  RGA: 'roulette',
  RDA: 'roulette',
  DRG: 'elastico',
  GRD: 'elastico',
};
export const finSuite = () => {
  if (!doigts.suite) return;
  const h = etat.w && etat.w.human,
    s = doigts.suite;
  doigts.suite = '';
  skDone = true;
  if (etat.phase !== 'play' || !h || etat.w.owner !== h) return;
  let k = null,
    n = s.length;
  for (; n > 1 && !k; n--) k = COMBO[s.slice(0, n)] || null;
  const last = [...s].reverse().find((c) => c === 'G' || c === 'D'),
    L = [doigts.sg.fz, -doigts.sg.fx],
    F = [doigts.sg.fx, doigts.sg.fz],
    V = { A: F, R: [-F[0], -F[1]], G: L, D: [-L[0], -L[1]] };
  const v = k ? V[last || 'A'] : V[s[0]];
  etat.w.cmd = {
    type: 'skill',
    power: 1,
    ax: v[0],
    az: v[1],
    ttl: 0.35,
    kind: k || { A: null, R: 'retour', G: 'crochet', D: 'crochet' }[s[0]],
  };
};
export function geste(dx, dy) {
  // un trait du pouce (pixels écran) devient une direction
  const x = doigts.rgt[0] * dx - doigts.fwd[0] * dy,
    z = doigts.rgt[1] * dx - doigts.fwd[1] * dy,
    f = x * doigts.sg.fx + z * doigts.sg.fz,
    l = x * doigts.sg.fz - z * doigts.sg.fx,
    c = Math.abs(f) > Math.abs(l) ? (f > 0 ? 'A' : 'R') : l > 0 ? 'G' : 'D';
  if (doigts.suite[doigts.suite.length - 1] !== c || doigts.sg.neuf) {
    doigts.suite += c;
    doigts.fleches += Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '→' : '←') : dy > 0 ? '↓' : '↑';
    doigts.sg.neuf = false;
  }
  doigts.sg.t = performance.now();
  if (doigts.suite.length >= 3) finSuite();
}
export function skDown() {
  if (etat.phase !== 'play' || !etat.w || doigts.skAt >= 0) return;
  if (SIM.enAttente(etat.w)) {
    etat.w.cmd = null;
    mot('ORDRE ANNULÉ');
    return;
  }
  doigts.skAt = performance.now();
  skDone = false;
  doigts.suite = doigts.fleches = '';
  const h = etat.w.human;
  doigts.sg = { x: null, y: 0, fx: h.fx, fz: h.fz, t: 0, bouge: false, neuf: false };
  if (h.line === 'G') return;
  if (etat.w.owner !== h && (!etat.w.owner || etat.w.owner.team !== h.team)) {
    const a = aim();
    etat.w.cmd = { type: 'charge', power: 0, ax: a[0], az: a[1], ttl: 0.2 };
    skDone = true;
  }
}
export function skUp() {
  if (doigts.skAt < 0) return;
  const t = performance.now() - doigts.skAt;
  doigts.skAt = -1;
  if (etat.phase !== 'play' || !etat.w) return;
  if (doigts.suite) finSuite();
  else if (!skDone && !doigts.sg.bouge && t < 260 && etat.w.owner === etat.w.human) {
    const a = aim(),
      q = raw();
    etat.w.cmd = { type: 'skill', power: q ? 1 : 0, ax: q ? a[0] : 0, az: q ? a[1] : 0, ttl: 0.25 };
  }
  setTimeout(() => {
    if (doigts.skAt < 0) doigts.fleches = '';
  }, 350);
}
{
  const e = $('bSkill');
  e.addEventListener('pointerdown', (q) => {
    if (doigts.sg) {
      doigts.sg.x = q.clientX;
      doigts.sg.y = q.clientY;
    }
  });
  e.addEventListener('pointermove', (q) => {
    if (doigts.skAt < 0 || skDone || !doigts.sg || etat.editing || !etat.w || etat.w.owner !== etat.w.human) return;
    if (doigts.sg.x === null) {
      doigts.sg.x = q.clientX;
      doigts.sg.y = q.clientY;
    }
    const dx = q.clientX - doigts.sg.x,
      dy = q.clientY - doigts.sg.y;
    if (Math.hypot(dx, dy) < 17) return;
    doigts.sg.bouge = true;
    doigts.sg.x = q.clientX;
    doigts.sg.y = q.clientY;
    geste(dx, dy);
  });
}
bind('bSkill', skDown, skUp);
