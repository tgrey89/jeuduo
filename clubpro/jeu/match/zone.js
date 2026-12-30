/* Où la tactique voudrait voir le joueur humain. Lit l'état du match, ne le change jamais : c'est un conseil. */
import { PLACEMENT } from '../reglages/bots.js';
import { ATT, P, clamp, vOf, zOf } from './base.js';
import { offsideLine } from './arrets.js';
import { home } from './deplacement.js';
import { passP, spaceAt, worth } from './lecture.js';

const { PAS_M, MARGE_TOUCHE_M, MARGE_JEU_M, TROP_PRES_M, AU_BALLON_M, MARQUAGE_M, COTE_BUT_M, FIDELITE, TENUE_M } =
  PLACEMENT;
const ESSAIS = [[0, 0]];
for (const r of PAS_M) {
  for (let i = 0; i < 8; i++) ESSAIS.push([Math.sin((i * Math.PI) / 4) * r, Math.cos((i * Math.PI) / 4) * r]);
}

const ecart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/* Notre ballon : près du poste, l'endroit où il peut recevoir et faire avancer l'équipe. */
function demarquage(w, h, poste, tenue) {
  const T = h.team;
  const source = w.owner || w.ball;
  const limite = w.offside ? offsideLine(w, T) - MARGE_JEU_M : P.HL * 2 - MARGE_JEU_M;
  const autres = w.teams[T].filter((m) => m !== h && m.line !== 'G');
  let mieux = null;
  let note = -Infinity;
  for (const [dx, dz] of ESSAIS) {
    const lieu = {
      x: clamp(poste.x + dx, -P.HW + MARGE_TOUCHE_M, P.HW - MARGE_TOUCHE_M),
      z: zOf(T, clamp(vOf(T, poste.z + dz), 5, limite)),
    };
    let s = 0.5 * passP(w, T, source.x, source.z, lieu.x, lieu.z, null);
    s += 3 * worth(T, lieu.x, lieu.z) + 0.035 * Math.min(7, spaceAt(w, T, lieu.x, lieu.z));
    s -= 0.018 * Math.hypot(dx, dz);
    for (const m of autres) s -= 0.06 * Math.max(0, TROP_PRES_M - ecart(m, lieu));
    if (tenue && ecart(tenue, lieu) < TENUE_M) s += FIDELITE;
    if (s > note) {
      note = s;
      mieux = lieu;
    }
  }
  return mieux;
}

/* Ballon adverse : au poste, côté but de l'adversaire le plus proche. */
function couverture(w, h, poste) {
  let proche = null;
  for (const q of w.teams[1 - h.team]) {
    if (q.line === 'G' || q === w.owner) continue;
    if (ecart(q, poste) < (proche ? ecart(proche, poste) : MARQUAGE_M)) proche = q;
  }
  if (!proche) return { x: poste.x, z: poste.z };
  const but = -ATT[h.team] * P.HL;
  const l = Math.hypot(proche.x, but - proche.z) || 1;
  return {
    x: proche.x - (proche.x / l) * COTE_BUT_M,
    z: proche.z + ((but - proche.z) / l) * COTE_BUT_M,
  };
}

/* Le plus proche du ballon adverse : c'est à lui d'y aller, pas de zone. */
function doitPresser(w, h) {
  const d = ecart(h, w.ball);
  return d < AU_BALLON_M && w.teams[h.team].every((m) => m === h || m.line === 'G' || ecart(m, w.ball) > d);
}

/* tenue : zone montrée jusqu'ici, ou null. Renvoie { x, z }, ou null s'il n'y a rien à conseiller. */
export function zoneConseillee(w, tenue) {
  const h = w.human;
  if (!h || h.line === 'G' || w.train || w.so || w.mode !== 'play') return null;
  if (w.owner === h || (!w.owner && w.passTarget === h)) return null;
  const notre = w.possTeam === h.team;
  if ((!notre || !w.owner) && doitPresser(w, h)) return null;
  const poste = home(w, h, { x: 0, z: 0 });
  return notre ? demarquage(w, h, poste, tenue) : couverture(w, h, poste);
}
