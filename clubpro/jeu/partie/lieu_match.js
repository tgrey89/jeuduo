/* Stade et public du match. */
import { EXTERIEUR, NEUTRE } from '../lieu.js';
import { MAISON, STADES } from '../stades.js';
import { son } from '../son.js';
import { crowdAtlas } from '../players.js';
import { etat } from './etat.js';
import { eclairer } from '../affichage/eclairage.js';
import { R, reflets, stadium } from '../affichage/scene.js';
import { gap, kitAdverse, lum, nous } from './tenues.js';

let stadeK = '';
let publicK = '';
/* Le stade du match et son public ; rien à refaire si l'on rejoue au même endroit contre le même club. */
export function installe() {
  const chezNous = etat.lieu !== EXTERIEUR;
  const eux = { ...etat.foe, kit: kitAdverse };
  const [hote, visiteur] = chezNous ? [nous(), eux] : [etat.foe, nous()];
  const plan = etat.lieu === NEUTRE ? STADES.finale : chezNous ? MAISON : STADES[etat.foe.id];
  const k = JSON.stringify([etat.lieu, etat.heure, etat.meteo, hote, visiteur]);
  eclairer(etat.heure, etat.meteo);
  if (k !== stadeK) {
    stadeK = k;
    stadium.recevoir(plan, hote, visiteur);
  }
  son.ambiance(plan.chants);
  if (son.meteo) son.meteo(etat.meteo);
  dressCrowd(hote.kit);
}
function dressCrowd(a) {
  const c = lum(a.shirt) < 0.13 && gap(a.shirt, '#17181f') < 60 ? a.mot : a.shirt,
    k = c + a.mot;
  if (k === publicK) return;
  publicK = k;
  stadium.setCrowd(crowdAtlas(R, reflets, c, gap(c, a.mot) > 60 ? a.mot : '#f4f5f7'));
}
