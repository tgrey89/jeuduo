/* « Mon club » : nom, maillot, célébration. */
import { $ } from '../partie/base.js';
import { C, save } from '../partie/sauvegarde.js';
import { etat } from '../partie/etat.js';
import { PAL, PATS } from '../partie/tenues.js';
import { buildMenuFig } from '../affichage/accueil.js';
import { fillTac } from './tactique.js';
import { fillMenu, sheet } from './menu.js';

let part = 'shirt';
const PARTS = { shirt: 'Maillot', mot: 'Motif', shorts: 'Short', socks: 'Bas' };
const CELS = { hasard: 'Surprise', genoux: 'Genoux', roue: 'Roue', salto: 'Salto', poulet: 'Danse', saut: 'Saut' };
function fillClub() {
  $('cCel').innerHTML = Object.entries(CELS)
    .map(([k, v]) => `<button type="button" data-v="${k}" aria-pressed="${(C.cel || 'hasard') === k}">${v}</button>`)
    .join('');
  $('cCel').onclick = (e) => {
    const q = e.target.closest('button');
    if (q) {
      C.cel = q.dataset.v;
      save();
      fillClub();
    }
  };
  fillTac('cSys', 'cSty', 'cTac');
  const q = C.club.kit;
  $('cName').value = C.club.name;
  $('cPat').innerHTML = Object.entries(PATS)
    .map(([v, n]) => `<button type="button" data-v="${v}" aria-pressed="${q.pat === v}">${n}</button>`)
    .join('');
  $('cPart').innerHTML = Object.entries(PARTS)
    .map(
      ([v, n]) =>
        `<button type="button" data-v="${v}" aria-pressed="${part === v}"><i style="background:${q[v]}"></i>${n}</button>`,
    )
    .join('');
  $('cPal').innerHTML = PAL.map(
    (c, i) =>
      `<button type="button" data-v="${c}" style="background:${c}" aria-label="Couleur ${i + 1}" aria-pressed="${q[part] === c}"></button>`,
  ).join('');
  $('cTro').textContent = C.cups
    ? `${C.cups} coupe${C.cups > 1 ? 's' : ''} gagnée${C.cups > 1 ? 's' : ''}`
    : "Aucune coupe pour l'instant";
}
$('bClub').onclick = () => {
  sheet('club');
  fillClub();
};
$('cOk').onclick = () => {
  sheet('menu');
  fillMenu();
};
$('cName').oninput = (e) => {
  C.club.name = e.target.value
    .toUpperCase()
    .replace(/[^A-ZÀ-Ü0-9 '\-]/g, '')
    .slice(0, 12);
  save();
};
$('cName').onchange = () => {
  /* ne pas refaire les boutons ici : celui qu'on touche pour quitter le champ disparaîtrait avant de répondre */
  $('cName').value = C.club.name;
  if (etat.ready) buildMenuFig();
};
$('cPat').onclick = (e) => {
  const v = e.target.dataset.v;
  if (v) {
    C.club.kit.pat = v;
    save();
    fillClub();
    if (etat.ready) buildMenuFig();
  }
};
$('cPart').onclick = (e) => {
  const b = e.target.closest('button');
  if (b) {
    part = b.dataset.v;
    fillClub();
  }
};
$('cPal').onclick = (e) => {
  const v = e.target.dataset.v;
  if (v) {
    C.club.kit[part] = v;
    save();
    fillClub();
    if (etat.ready) buildMenuFig();
  }
};
