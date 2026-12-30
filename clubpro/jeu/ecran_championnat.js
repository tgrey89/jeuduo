/* Écran du championnat : textes et tableaux à partir de la saison. Ne décide rien : les règles sont dans championnat.js. */
import { DESCENDENT, JOURNEES, MONTENT, adversaire, affiches, classement, finie, rang } from './championnat.js';
import { BLASON_LISTE, imageBlason } from './blasons.js';
import { DOMICILE, lieuLigue } from './lieu.js';

const DERNIERE_DIVISION = 5;
const ISSUES = {
  montee: 'Montée en division supérieure !',
  descente: 'Descente en division inférieure',
  maintien: 'Maintien dans la même division',
  titre: 'Champion de Division 1 !',
};

const place = (n) => (n === 1 ? '1er' : n + 'e');
const signe = (n) => (n > 0 ? '+' + n : String(n));
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const texteSeul = (t) =>
  String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* clubs : { id: { name, kit } }, 'moi' compris */
function nomDe(clubs, id) {
  const nom = imageBlason(clubs[id], BLASON_LISTE) + texteSeul(clubs[id].name);
  return id === 'moi' ? `<b>${nom}</b>` : nom;
}

function tableau(saison, clubs) {
  const lignes = classement(saison).map((l, i, tous) => {
    const monte = i < (saison.division > 1 ? MONTENT : 1);
    const descend = saison.division < DERNIERE_DIVISION && i >= tous.length - DESCENDENT;
    return `<tr class="${monte ? 'haut' : descend ? 'bas' : ''}${l.id === 'moi' ? ' moi' : ''}">
      <td>${i + 1}</td>
      <th scope="row">${nomDe(clubs, l.id)}</th>
      <td>${l.joues}</td><td>${l.gagnes}</td><td>${l.nuls}</td><td>${l.perdus}</td>
      <td>${signe(l.pour - l.contre)}</td><td class="pts">${l.points}</td></tr>`;
  });
  const tetes = [
    ['', 'Rang'],
    ['Club', 'Club'],
    ['J', 'Joués'],
    ['G', 'Gagnés'],
    ['N', 'Nuls'],
    ['P', 'Perdus'],
    ['Diff', 'Différence de buts'],
    ['Pts', 'Points'],
  ].map(([court, long]) => `<th scope="col" aria-label="${long}">${court}</th>`);
  return `<table class="cl"><thead><tr>${tetes.join('')}</tr></thead><tbody>${lignes.join('')}</tbody></table>`;
}

function rencontre(clubs, a, b, score) {
  return `<div class="cm"><span>${nomDe(clubs, a)}</span><em class="num">${score}</em><span>${nomDe(clubs, b)}</span></div>`;
}

function derniereJournee(saison, clubs) {
  const n = saison.resultats.length;
  if (!n) return '';
  const matchs = saison.resultats[n - 1].map(([a, b, x, y]) => rencontre(clubs, a, b, `${x} - ${y}`));
  return `<h2>Résultats de la journée ${n}</h2>${matchs.join('')}`;
}

function calendrier(saison, clubs) {
  const lignes = [];
  for (let j = 0; j < JOURNEES; j++) {
    const joue = saison.resultats[j];
    const [a, b, x, y] = (joue || affiches(saison, j)).find((m) => m[0] === 'moi' || m[1] === 'moi');
    const score = joue ? `${x} - ${y}` : j === saison.resultats.length ? 'à jouer' : `J${j + 1}`;
    lignes.push(rencontre(clubs, a, b, score));
  }
  return `<h2>Vos matchs</h2>${lignes.join('')}`;
}

/* niveaux : { id: niveau affiché }. Renvoie les textes et le bouton de l'écran. */
export function ecranChampionnat(saison, clubs, niveaux) {
  const fini = finie(saison);
  const moi = rang(saison);
  const suivant = fini ? null : adversaire(saison);
  const rangSuivant = suivant && classement(saison).findIndex((l) => l.id === suivant) + 1;
  const texte = fini
    ? `<b>${ISSUES[saison.issue]}</b> Vous finissez ${place(moi)}.`
    : `Prochain match ${lieuLigue(saison) === DOMICILE ? 'à domicile' : 'à l’extérieur'} : <b>${texteSeul(clubs[suivant].name)}</b>, niveau ${niveaux[suivant]}` +
      (saison.resultats.length ? `, ${place(rangSuivant)} au classement.` : '.');
  return {
    titre: fini ? 'Saison terminée' : `Journée ${saison.resultats.length + 1} sur ${JOURNEES}`,
    texte,
    bouton: fini ? 'Nouvelle saison' : 'Jouer',
    corps: tableau(saison, clubs) + derniereJournee(saison, clubs) + calendrier(saison, clubs),
  };
}

/* Une ligne pour l'écran de fin de match. */
export function bilanJournee(saison) {
  const l = classement(saison).find((c) => c.id === 'moi');
  const suite = saison.issue ? ISSUES[saison.issue] + ' ' : `Journée ${saison.resultats.length} sur ${JOURNEES} : `;
  return `${suite}${saison.issue ? 'Vous finissez ' : 'vous êtes '}${place(rang(saison))} avec ${pluriel(l.points, 'point')}`;
}

/* Pour l'accueil, à côté du mot Championnat. */
export const resumeAccueil = (saison) => (saison.resultats.length ? `, ${place(rang(saison))}` : '');
