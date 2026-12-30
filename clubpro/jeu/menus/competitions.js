/* Écrans de la coupe et du championnat. */
import { cloture, creerSaison, joueJournee } from '../championnat.js';
import { bilanJournee, ecranChampionnat } from '../ecran_championnat.js';
import { BLASON_LISTE, imageBlason } from '../blasons.js';
import { $ } from '../partie/base.js';
import { C, K, save } from '../partie/sauvegarde.js';
import { cname, nous } from '../partie/tenues.js';
import { sheet } from './menu.js';

/* clubs de l'écran du championnat, le nôtre compris */
const clubsLigue = () => ({ ...K.CUP.CLUBS, moi: nous() });
const niveauxLigue = () =>
  Object.fromEntries(Object.entries(K.CUP.CLUBS).map(([id, c]) => [id, c.r + K.LIGUE.AJ[C.lig.d]]));
/* score : [nous, eux] ; renvoie la ligne à afficher en fin de match */
export function journeeLigue(score) {
  const saison = C.lig.saison;
  if (joueJournee(saison, score, niveauxLigue(), Math.random)) cloture(C.lig, saison);
  save();
  return bilanJournee(saison);
}
export function showCup() {
  const U = K.CUP;
  if (!C.cup || (C.cup.out && C.cupSeen)) {
    C.cup = U.fresh(Math.random);
    C.cupSeen = false;
    save();
  }
  const c = C.cup;
  sheet('cup');
  const logo = (i) => imageBlason(i === 'moi' ? nous() : U.CLUBS[i], BLASON_LISTE);
  const nm = (i) => (i === 'moi' ? logo(i) + `<b>${cname()}</b>` : i ? logo(i) + U.CLUBS[i].name : '...');
  $('cupT').innerHTML = U.ROUND.map((n, r) => {
    const t = c.t[r] || [],
      k = [4, 2, 1][r];
    let h = `<h2>${n}</h2>`;
    for (let i = 0; i < k; i++)
      h += `<div class="cm"><span>${nm(t[i * 2])}</span><em class="num">${(c.res[r] && c.res[r][i]) || '-'}</em><span>${nm(t[i * 2 + 1])}</span></div>`;
    return h;
  }).join('');
  $('cupH').textContent =
    c.out === 'champion'
      ? 'Vous avez gagné la coupe !'
      : c.out === 'perdu'
        ? `Éliminé. Vainqueur : ${U.CLUBS[c.t[3][0]].name}`
        : `${U.ROUND[c.n]} contre ${U.CLUBS[U.foe(c)].name}`;
  $('cupGo').textContent = c.out ? 'Nouvelle coupe' : 'Jouer';
  if (c.out) {
    C.cupSeen = true;
    save();
  }
}
export function showLig() {
  C.lig = C.lig || K.LIGUE.fresh();
  sheet('lig');
  // une saison commencée avant la version 73 se termine avec ses règles
  if (C.lig.j && !C.lig.saison) return ancienneSaison(C.lig);
  if (!C.lig.saison) {
    C.lig.saison = creerSaison(C.lig.d, Object.keys(K.CUP.CLUBS), Math.random);
    save();
  }
  const s = C.lig.saison;
  const vue = ecranChampionnat(s, clubsLigue(), niveauxLigue());
  const titres = C.lig.titres ? ` · ${C.lig.titres} titre${C.lig.titres > 1 ? 's' : ''}` : '';
  $('ligH').textContent = `${K.LIGUE.NOM[s.division]} · ${vue.titre}${titres}`;
  $('ligP').innerHTML = vue.texte;
  $('ligB').hidden = true;
  $('ligR').innerHTML = vue.corps;
  $('ligI').hidden = false;
  $('ligGo').textContent = vue.bouton;
}
function ancienneSaison(c) {
  const L = K.LIGUE;
  $('ligB').hidden = false;
  $('ligI').hidden = true;
  $('ligGo').textContent = 'Jouer';
  const reste = L.N - c.j,
    man = Math.max(0, L.UP - c.pts);
  $('ligH').textContent = L.NOM[c.d] + (c.titres ? ' · ' + c.titres + ' titre' + (c.titres > 1 ? 's' : '') : '');
  $('ligP').innerHTML =
    `<b class="num">${c.pts}</b> point${c.pts > 1 ? 's' : ''} en ${c.j} match${c.j > 1 ? 's' : ''}. ${man ? `Il en faut ${man} de plus en ${reste} match${reste > 1 ? 's' : ''} pour ${c.d === 1 ? 'le titre' : 'monter'}.` : c.d === 1 ? 'Le titre est assuré.' : 'La montée est assurée.'}${c.d < 5 ? ` Sous ${L.DOWN + 1}, c'est la descente.` : ''}`;
  $('ligB').innerHTML = Array.from({ length: L.N }, (_, i) => {
    const r = c.r[i];
    return `<i class="${r ? (r[2] > 0 ? 'v' : r[2] < 0 ? 'd' : 'n') : ''}" title="${r ? r[0] + ' ' + r[1] : 'à jouer'}">${r ? r[1] : ''}</i>`;
  }).join('');
  $('ligR').innerHTML =
    c.r
      .map((r) => `<div class="cm"><span>${cname()}</span><em class="num">${r[1]}</em><span>${r[0]}</span></div>`)
      .join('') ||
    (c.av
      ? `<p>Saison précédente : ${c.av.pts} points, ${{ montee: 'montée', descente: 'descente', maintien: 'maintien', titre: 'titre' }[c.av.o]}.</p>`
      : '');
}
