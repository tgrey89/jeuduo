/* Météo à l'écran : pluie et eau soulevée. La pelouse et le ciel sont réglés dans eclairage.js. */
import { PLUIE } from '../reglages/meteo.js';
import { R, cam, scene } from './scene.js';
import { creerGerbes } from './gerbes.js';
import { creerPluie } from './pluie.js';

const pluie = creerPluie(scene);
const gerbes = creerGerbes(scene);

export function poserTemps(meteo, heure) {
  pluie.regler(meteo === 'pluie', heure);
  gerbes.regler(meteo !== 'sec', PLUIE.CLARTE[heure]);
}

/* part : gouttes gardées, de 0 à 1, voir QUALITES dans reglages/lumiere.js */
export function allegerTemps(part) {
  pluie.alleger(part);
  gerbes.alleger(part);
}

/* vise : point regardé par la caméra ; bouge : le ballon et les joueurs avancent */
export function imageTemps(dt, vise, ballon, joueurs, bouge) {
  const { height } = R.domElement;
  pluie.image(dt, cam, vise, height);
  gerbes.image(bouge ? dt : 0, ballon, joueurs, cam, height);
}
