/* Championnat : calendrier, comptes, montées. node championnat.js [saisons] */
import assert from 'node:assert/strict';
import * as CH from '../../jeu/championnat.js';

const N = +(process.argv[2] || 3000);
const NIVEAUX = { rivage: 70, corons: 74, granit: 68, calanque: 78, beffroi: 72, garrigue: 75, sapins: 66 };
let graine = 7;
const hasard = () => {
  graine = (graine * 16807) % 2147483647;
  return graine / 2147483647;
};
const pointsParRang = Array(8).fill(0);
const premiers = {};
let totalButs = 0;
let matchs = 0;

for (let s = 0; s < N; s++) {
  const division = 1 + (s % 5);
  const ligue = { d: division, best: 5, titres: 0 };
  let saison = CH.creerSaison(division, Object.keys(NIVEAUX), hasard);
  const paires = new Set();
  const force = (s % 3) - 1; // -1 : perd souvent, 1 : gagne souvent
  for (let j = 0; j < CH.JOURNEES; j++) {
    const jour = CH.affiches(saison, j);
    assert.equal(new Set(jour.flat()).size, 8, 'chaque club joue une fois par journée');
    for (const m of jour) paires.add([...m].sort().join());
    const adversaire = CH.adversaire(saison);
    const tire = hasard() + force * 0.25;
    const fin = CH.joueJournee(saison, tire > 0.6 ? [2, 0] : tire > 0.35 ? [1, 1] : [0, 1], NIVEAUX, hasard);
    assert.ok(saison.resultats[j].some((m) => m.includes('moi') && m.includes(adversaire)));
    assert.equal(!!fin, j === CH.JOURNEES - 1, "l'issue tombe à la dernière journée seulement");
    saison = JSON.parse(JSON.stringify(saison)); // la sauvegarde ne perd rien
  }
  assert.equal(paires.size, 28, 'chaque paire se rencontre une fois');
  const c = CH.classement(saison);
  assert.ok(c.every((l) => l.joues === 7 && l.gagnes + l.nuls + l.perdus === 7));
  assert.equal(
    c.reduce((t, l) => t + l.pour - l.contre, 0),
    0,
  );
  c.forEach((l, i) => (pointsParRang[i] += l.points / N));
  premiers[c[0].id] = (premiers[c[0].id] || 0) + 1;
  for (const [a, b, x, y] of saison.resultats.flat()) {
    if (a === 'moi' || b === 'moi') continue;
    totalButs += x + y;
    matchs++;
  }
  const rang = CH.rang(saison);
  CH.cloture(ligue, saison);
  const attendu = rang <= 2 && division > 1 ? -1 : rang >= 7 && division < 5 ? 1 : 0;
  assert.equal(ligue.d, division + attendu, `division ${division}, rang ${rang}`);
  assert.equal(ligue.titres, division === 1 && rang === 1 ? 1 : 0);
}
assert.deepEqual(CH.scoreForfait([2, 1]), [0, 3]);
assert.deepEqual(CH.scoreForfait([0, 5]), [0, 5]);
console.log(N, 'saisons, buts par match simulé', (totalButs / matchs).toFixed(2));
console.log('points moyens du 1er au 8e :', pointsParRang.map((p) => p.toFixed(1)).join('  '));
console.log('premiers :', JSON.stringify(premiers));
console.log('CHAMPIONNAT OK');
