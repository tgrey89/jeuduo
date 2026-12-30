/* Couleurs et tenues des deux équipes, nom et blason de notre club, lieu du match. */
import { DOMICILE, NEUTRE } from '../lieu.js';
import { STADES } from '../stades.js';
import { imageBlason } from '../blasons.js';
import { VUE } from '../reglages/camera.js';
import { C } from './sauvegarde.js';
import { etat } from './etat.js';

const { BLASON_SCORE } = VUE;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
export const gap = (a, b) => {
  const x = rgb(a),
    y = rgb(b);
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};
export const lum = (h) => {
  const c = rgb(h);
  return (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
};
const ink = (...c) => {
  const s = (k) => Math.min(...c.map((x) => gap(k, x)));
  return s('#ffffff') >= s('#12141c') ? '#ffffff' : '#12141c';
};
/* Maillot complet à partir de cinq choix : numéro lisible et liserés sont déduits. */
function fullKit(k, sponsor, boots, club) {
  const two = k.pat !== 'uni',
    num = ink(k.shirt, ...(two && !/bande|eclair/.test(k.pat) ? [k.mot] : []));
  return {
    ...k,
    club,
    sleeve: k.pat === 'moitie' ? k.mot : k.shirt,
    trim: gap(k.mot, k.shirt) > 60 ? k.mot : num,
    num,
    edge: two ? (num === '#ffffff' ? '#12141c' : '#ffffff') : null,
    stripes: k.pat === 'rayures' ? k.mot : null,
    sash: k.pat === 'bande' ? k.mot : null,
    eclair: k.pat === 'eclair' ? k.mot : null,
    sponsor: sponsor.toUpperCase().slice(0, 11),
    boots,
  };
}
export const main = (k) =>
  k.pat === 'moitie' || k.pat === 'rayures' || k.pat === 'cerceaux'
    ? '#' +
      rgb(k.shirt)
        .map((v, i) =>
          Math.round((v + rgb(k.mot)[i]) / 2)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    : k.shirt;
export const PAL = [
  '#a3121f',
  '#e03a2f',
  '#e8731f',
  '#f2c81b',
  '#1f7a43',
  '#3fb56b',
  '#7ec4ee',
  '#1d3f8f',
  '#17264d',
  '#6d3aa8',
  '#e58ab5',
  '#6e1f35',
  '#17181f',
  '#6b7280',
  '#c9cdd6',
  '#f4f5f7',
];
export const PATS = {
  uni: 'Uni',
  rayures: 'Rayures',
  cerceaux: 'Cerceaux',
  bande: 'Bande',
  moitie: 'Moitié',
  eclair: 'Éclair',
};
const CLUB0 = {
  name: 'LES POTES',
  kit: { shirt: '#a3121f', pat: 'uni', mot: '#f2c81b', shorts: '#17181f', socks: '#a3121f' },
};
if (!C.club || !C.club.kit) C.club = JSON.parse(JSON.stringify(CLUB0));
C.cups = C.cups || 0;
export let kitAdverse = null; // tenue portée par l'adversaire, changée si elle ressemble à la nôtre
export let KIT = [];
export let GK = [];
export const cname = () => C.club.name.trim() || 'MON CLUB';
const abbr = () =>
  cname()
    .replace(/^(LES|LE|LA|FC|AS|RC|US) /, '')
    .replace(/[^A-ZÀ-Ü0-9]/g, '')
    .slice(0, 3) || 'CLB';
/* Notre club, tel que le blason le demande. */
export const nous = () => ({ name: cname(), ab: abbr(), kit: C.club.kit });
/* Le public est-il pour cette équipe ? En finale, il est partagé : chaque camp a les siens. */
export const chez = (equipe) => etat.lieu === NEUTRE || (equipe === 0) === (etat.lieu === DOMICILE);
export const annonceLieu = () =>
  etat.lieu === DOMICILE
    ? ''
    : (etat.lieu === NEUTRE ? STADES.finale.nom : 'À l’extérieur : ' + STADES[etat.foe.id].nom) + '\n';
/* Contraste garanti : l'adversaire passe en tenue extérieure si les couleurs se ressemblent, les gardiens se distinguent des deux équipes. */
export function setKits() {
  const m = C.club.kit,
    a = main(m);
  let f = etat.foe.kit;
  if (gap(main(f), a) < 150) {
    const o = [
      ['#f4f5f7', '#23344f'],
      ['#17181f', '#f2c81b'],
      ['#f2c81b', '#17181f'],
    ].sort((x, y) => gap(y[0], a) - gap(x[0], a))[0];
    f =
      gap(main(etat.foe.ext), a) >= 150
        ? etat.foe.ext
        : { shirt: o[0], pat: 'uni', mot: o[1], shorts: o[0], socks: o[0] };
  }
  kitAdverse = f;
  KIT = [fullKit(m, cname(), '#f2f4f6', nous()), fullKit(f, etat.foe.name, '#22262e', etat.foe)];
  const b = main(f),
    c = ['#2fae5b', '#f07b1a', '#e7d21c', '#8a4fc9', '#38bdc9'].sort(
      (x, y) => Math.min(gap(y, a), gap(y, b)) - Math.min(gap(x, a), gap(x, b)),
    );
  GK = [0, 1].map((i) =>
    fullKit(
      { shirt: c[i], pat: 'uni', mot: '#17181f', shorts: '#17181f', socks: c[i] },
      i ? etat.foe.name : cname(),
      KIT[i].boots,
      i ? etat.foe : nous(),
    ),
  );
  const q = document.querySelectorAll('#sb .t0,#sb .t1');
  q[0].innerHTML = imageBlason(nous(), BLASON_SCORE) + abbr();
  q[1].innerHTML = etat.foe.ab + imageBlason(etat.foe, BLASON_SCORE);
  q[0].style.borderColor = lum(a) < 0.12 ? m.mot : a;
  q[1].style.borderColor = lum(b) < 0.12 ? '#e9edf5' : b;
}
setKits();
export function theme() {
  const a = C.club.kit,
    c = lum(a.shirt) < 0.13 ? (lum(a.mot) < 0.13 ? '#3a4358' : a.mot) : a.shirt,
    r = document.documentElement.style;
  r.setProperty('--club', c);
  r.setProperty('--clubink', ink(c));
}
theme();
