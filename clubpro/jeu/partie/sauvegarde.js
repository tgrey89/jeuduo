/* Carrière et réglages du joueur, gardés dans ce navigateur. */

export const K = window.CAREER;
const DEF = {
  sys: '2-3-2',
  sty: '',
  rendu: '2',
  mini: 'd',
  zone: true, // place conseillée au sol
  heure: 'a', // heure des matchs : 'a' (variée), 'jour', 'soir' ou 'nuit'
  meteo: 'a', // temps des matchs : 'a' (varié), 'sec', 'mouille' ou 'pluie'
  repere: true,
  aide: true,
  vus: null, // conseils déjà donnés, voir aide.js
  mix: 'm',
  prof: 'finisseur',
  profs: {},
  name: 'JOUEUR',
  num: 10,
  pos: '7',
  len: '120',
  char: 'a',
  lv: '1',
  cam: '',
  off: true,
  attr: { speed: 3, pass: 3, shot: 3, def: 3, stam: 3 },
  pts: 3,
  m: 0,
  g: 0,
  a: 0,
  sum: 0,
};
export let C = { ...DEF, attr: { ...DEF.attr } };
try {
  const s = JSON.parse(localStorage.getItem('clubpro') || 'null');
  if (s) C = { ...C, ...s, attr: { ...DEF.attr, ...s.attr } };
  C.profs = C.profs || {};
  if (C.v !== 5 && C.v !== 6) {
    C.v = 5;
    C.len = '120';
    C.btn = null;
    C.bs = 1;
    C.left = false;
  }
} catch (e) {}
export const save = () => {
  try {
    localStorage.setItem('clubpro', JSON.stringify(C));
  } catch (e) {}
};
if (!K.PROFILES[C.prof]) C.prof = 'finisseur';
if (C.v !== 6) {
  C.v = 6;
  const o = {
    0: 'gardien',
    1: 'central',
    2: 'central',
    3: 'ailier',
    4: 'meneur',
    5: 'ailier',
    6: 'finisseur',
    7: 'finisseur',
  };
  C.prof = o[C.pos] || 'finisseur';
}
export const P0 = () => (C.profs[C.prof] = C.profs[C.prof] || K.fresh(C.prof));
export const isGK = () => C.prof === 'gardien';
if (!K.PROFILES[C.prof].slots.includes(+C.pos)) C.pos = String(K.PROFILES[C.prof].slots[0]);
