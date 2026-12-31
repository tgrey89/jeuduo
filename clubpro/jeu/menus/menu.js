/* Pages des menus, accueil, « Mon joueur » et réglages. */
import { resumeAccueil } from '../ecran_championnat.js';
import { creerEcranGabarit } from '../ecran_gabarit.js';
import { fiche } from '../fiche.js';
import { $, SIM, cl } from '../partie/base.js';
import { C, K, P0, isGK, save } from '../partie/sauvegarde.js';
import { etat } from '../partie/etat.js';
import { cname } from '../partie/tenues.js';
import { estFemme, gabaritMoi, moi, partDuVisage } from '../partie/effectif.js';
import { buildMenuFig } from '../affichage/accueil.js';
import { rendu } from '../affichage/qualite.js';
import { heureAccueil } from '../heure.js';
import { meteoAccueil } from '../meteo.js';
import { installe } from '../partie/lieu_match.js';

/* gains : points gagnés au dernier match */
export function montreFiche(id, gains) {
  const o = { profil: C.prof, femme: estFemme(moi()), gab: gabaritMoi(), mv: SIM.MV[C.prof], etat: P0() };
  $(id).innerHTML = fiche(o, gains);
}
const SLOTN = {
  0: 'Gardien',
  1: 'Gauche (déf.)',
  2: 'Droite (déf.)',
  3: 'Milieu gauche',
  4: 'Milieu axial',
  5: 'Milieu droit',
  6: 'Attaque gauche',
  7: 'Attaque droite',
};
$('iProf').innerHTML = Object.entries(K.PROFILES)
  .map(([k, v]) => `<option value="${k}">${v.name}</option>`)
  .join('');
$('iProf').onchange = (e) => {
  C.prof = e.target.value;
  C.pos = String(K.PROFILES[C.prof].slots[0]);
  save();
  fillMenu();
  if (etat.ready) buildMenuFig();
};
export function fillMenu() {
  C.offs = C.off ? '1' : '0';
  C.mans = C.man ? '1' : '0';
  C.reps = C.repere ? '1' : '0';
  C.aides = C.aide ? '1' : '0';
  C.zones = C.zone ? '1' : '0';
  $('iName').value = C.name;
  $('iNum').value = C.num;
  $('iProf').value = C.prof;
  $('iPos').innerHTML = K.PROFILES[C.prof].slots.map((v) => `<option value="${v}">${SLOTN[v]}</option>`).join('');
  $('iPos').value = C.pos;
  $('bCup').disabled = $('bLig').disabled = !etat.ready;
  $('bLig').innerHTML =
    'Championnat<small>' +
    (C.lig
      ? 'D' + C.lig.d + (C.lig.saison ? resumeAccueil(C.lig.saison) : C.lig.j ? ', ' + C.lig.pts + ' pts' : '')
      : 'D5') +
    '</small>';
  $('bCup').innerHTML =
    'Coupe<small>' +
    (C.cup && !C.cup.out
      ? K.CUP.ROUND[C.cup.n] + ' contre ' + K.CUP.CLUBS[K.CUP.foe(C.cup)].name
      : C.cups
        ? C.cups + (C.cups > 1 ? ' gagnées' : ' gagnée')
        : '') +
    '</small>';
  $('bTrain').innerHTML = 'Entraînement<small>' + (isGK() ? 'arrêts' : 'tirs') + '</small>';
  $('hClub').textContent = cname();
  $('hSub').textContent = K.PROFILES[C.prof].name + ', ' + SLOTN[C.pos].toLowerCase();
  $('hOv').textContent = K.overall(P0());
  $('hNm').textContent = C.name + ' ' + C.num;
  $('qLv').lastElementChild.textContent = LV[C.lv];
  $('qLen').lastElementChild.textContent = LEN[C.len] || C.len;
  $('car').textContent = C.m
    ? `${C.m} match${C.m > 1 ? 's' : ''}, ${C.g} but${C.g > 1 ? 's' : ''}, note ${(C.sum / C.m).toFixed(1).replace('.', ',')}`
    : 'Aucun match joué';
  etat.visages.liste();
  for (const [id, k] of [
    ['sLv', 'lv'],
    ['sLen', 'len'],
    ['sOff', 'offs'],
    ['sAim', 'mans'],
    ['sRendu', 'rendu'],
    ['sMix', 'mix'],
    ['sMini', 'mini'],
    ['sHeure', 'heure'],
    ['sMeteo', 'meteo'],
    ['sRep', 'reps'],
    ['sAide', 'aides'],
    ['sZone', 'zones'],
  ])
    $(id)
      .querySelectorAll('button')
      .forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === String(C[k])));
  montreFiche('fiche');
  montrerGabarit();
}
const montrerGabarit = creerEcranGabarit(
  $,
  () => ({ profil: C.prof, femme: estFemme(moi()), gab: gabaritMoi() }),
  (gab, fini) => {
    C.gab = gab && { ...gab, f: partDuVisage() };
    montreFiche('fiche');
    if (fini) save();
    if (etat.ready) buildMenuFig();
  },
);
$('iName').oninput = (e) => {
  C.name = e.target.value.toUpperCase().slice(0, 12);
  save();
};
$('iNum').oninput = (e) => {
  C.num = cl(parseInt(e.target.value) || 10, 1, 99);
  save();
};
for (const i of ['iName', 'iNum'])
  $(i).onchange = () => {
    if (etat.ready) buildMenuFig();
  };
$('iPos').onchange = (e) => {
  C.pos = e.target.value;
  save();
};
$('sMix').onclick = (e) => {
  const v = e.target.dataset.v;
  if (v) {
    C.mix = v;
    save();
    fillMenu();
  }
};
$('sMini').onclick = (e) => {
  if (e.target.dataset.v) {
    C.mini = e.target.dataset.v;
    save();
    fillMenu();
  }
};
$('sRep').onclick = (e) => {
  if (e.target.dataset.v) {
    C.repere = e.target.dataset.v === '1';
    save();
    fillMenu();
  }
};
/* heure et météo se voient tout de suite derrière le menu */
for (const [id, cle] of [
  ['sHeure', 'heure'],
  ['sMeteo', 'meteo'],
])
  $(id).onclick = (e) => {
    if (!e.target.dataset.v) return;
    C[cle] = e.target.dataset.v;
    save();
    fillMenu();
    if (!etat.ready || etat.phase !== 'menu') return;
    etat.heure = heureAccueil(C.heure);
    etat.meteo = meteoAccueil(C.meteo);
    installe();
  };
$('sZone').onclick = (e) => {
  if (e.target.dataset.v) {
    C.zone = e.target.dataset.v === '1';
    save();
    fillMenu();
  }
};
$('sAide').onclick = (e) => {
  if (e.target.dataset.v) {
    C.aide = e.target.dataset.v === '1';
    if (C.aide) C.vus = {}; // « Oui » redonne tous les conseils
    save();
    fillMenu();
  }
};
$('sAim').onclick = (e) => {
  if (e.target.dataset.v) {
    C.man = e.target.dataset.v === '1';
    save();
    fillMenu();
  }
};
$('sOff').onclick = (e) => {
  if (e.target.dataset.v) {
    C.off = e.target.dataset.v === '1';
    save();
    fillMenu();
  }
};
$('sLv').onclick = (e) => {
  if (e.target.dataset.v) {
    C.lv = e.target.dataset.v;
    save();
    fillMenu();
  }
};
export const PG = ['prof', 'lig', 'menu', 'moi', 'scan', 'opts', 'club', 'cup', 'end'];
export function sheet(id) {
  etat.page = id;
  etat.snap = true;
  for (const i of PG) $(i).hidden = i !== id;
  if (id !== 'menu') $(id).scrollTop = 0;
}
$('prof').querySelector('.ok').onclick = () => {
  sheet('moi');
  fillMenu();
};
$('bMoi').onclick = () => sheet('moi');
$('bOpt').onclick = () => sheet('opts');
for (const i of ['moi', 'opts'])
  $(i).querySelector('.ok').onclick = () => {
    document.activeElement && document.activeElement.blur();
    sheet('menu');
    fillMenu();
  };
const LV = ['Facile', 'Normal', 'Difficile'];
const LEN = { 45: '2 × 45 s', 120: '2 × 2 min', 180: '2 × 3 min', 300: '2 × 5 min' };
$('qLv').onclick = () => {
  C.lv = String((+C.lv + 1) % 3);
  save();
  fillMenu();
};
$('qLen').onclick = () => {
  const k = Object.keys(LEN);
  C.len = k[(k.indexOf(String(C.len)) + 1) % k.length];
  save();
  fillMenu();
};
$('sRendu').onclick = (e) => {
  if (e.target.dataset.v) {
    C.rendu = e.target.dataset.v;
    save();
    rendu();
    fillMenu();
  }
};
$('sLen').onclick = (e) => {
  if (e.target.dataset.v) {
    C.len = e.target.dataset.v;
    save();
    fillMenu();
  }
};
