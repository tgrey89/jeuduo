/* Heure de chaque match selon le réglage : fixe en coupe et en championnat, tirée au sort en match libre. node heure.js */
import { VARIEE, heureAccueil, heureDuMatch } from '../../jeu/heure.js';
import { CALENDRIER, HEURES } from '../../jeu/reglages/lumiere.js';

let rates = 0;
const controle = (nom, ok, detail) => {
  if (!ok) rates++;
  console.log(ok ? 'ok   ' : 'RATÉ ', nom, JSON.stringify(detail));
};
const TIRAGES = 20000;
let graine = 5;
const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647;

for (const h of Object.keys(HEURES)) {
  const vues = [{}, { train: true }, { tour: 2 }, { journee: 3 }].map((m) => heureDuMatch(h, m, hasard));
  controle('réglage ' + h + ' : toujours suivi', vues.every((v) => v === h) && heureAccueil(h) === h, vues);
}
const coupe = [0, 1, 2].map((tour) => heureDuMatch(VARIEE, { tour }, hasard));
controle('coupe', coupe.every((h) => HEURES[h]) && coupe[2] === 'nuit', coupe);
const ligue = Array.from({ length: 14 }, (_, journee) => heureDuMatch(VARIEE, { journee }, hasard));
controle('championnat', ligue.every((h) => HEURES[h]) && new Set(ligue).size === 3, ligue);
const compte = {};
for (let i = 0; i < TIRAGES; i++) {
  const h = heureDuMatch(VARIEE, {}, hasard);
  compte[h] = (compte[h] || 0) + 1 / TIRAGES;
}
const justes = Object.entries(CALENDRIER.libre).every(([h, part]) => Math.abs(compte[h] - part) < 0.02);
controle('match libre : parts respectées', justes, compte);
process.exit(rates ? 1 : 0);
