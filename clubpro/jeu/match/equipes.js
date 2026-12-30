/* Systèmes de jeu, consignes et réglages des équipes. */
import { EQUIPES } from '../reglages/bots.js';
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

const { TW, STYLE, VEDETTE } = EQUIPES;
function vedette(w, T, place) {
  const p = w.teams[T][place];
  if (!p || p.isHuman) return;
  p.vedette = true;
  if (p.line === 'G') w.tw[T].main = w.tw[T].main - VEDETTE.mains;
  else p.vmax += VEDETTE.vitesse;
}

export { STYLE, SYS, TW, VEDETTE, tactique, vedette };
