/* Lumière du match selon l'heure et le temps : projecteurs ou soleil, ciel, reflets, brume. */
import { HEURES } from '../reglages/lumiere.js';
import { ASPECTS, CIEL_DE_PLUIE } from '../reglages/meteo.js';
import { refletsDuCiel } from '../reflets.js';
import { R, ambiant, contre, fls, key, reflets, scene, stadium } from './scene.js';
import { poserTemps } from './temps.js';

export let heure = HEURES.nuit;
let posee = 'nuit sec';
let carte = null; // reflets du jour ou du soir

/* Lumière d'une heure, corrigée par le temps qu'il fait. */
function ficheLumiere(nom, meteo) {
  const { eau, panneaux } = ASPECTS[meteo];
  const f = { ...HEURES[nom], ...(meteo === 'pluie' ? CIEL_DE_PLUIE[nom] : {}) };
  return { ...f, nom, eau, lueurPanneaux: f.lueurPanneaux * panneaux };
}

export function eclairer(nom, meteo) {
  const cle = nom + ' ' + meteo;
  if (cle === posee) return;
  posee = cle;
  heure = ficheLumiere(nom, meteo);
  [scene.fog.near, scene.fog.far] = ASPECTS[meteo].brouillard;
  poserTemps(meteo, nom);
  R.toneMappingExposure = heure.exposition;
  ambiant.color.set(heure.ciel.haut);
  ambiant.groundColor.set(heure.ciel.sol);
  ambiant.intensity = heure.ciel.force;
  key.color.set(heure.projecteur.couleur);
  key.intensity = heure.projecteur.force;
  for (const l of contre) l.color.set(heure.contre.couleur);
  fls.material.opacity = heure.ombresMats;
  fls.material.visible = heure.ombresMats > 0;
  /* une seule carte de reflets en plus de celle de la nuit, pour la mémoire du téléphone */
  if (carte) carte.dispose();
  carte = heure.reflets ? refletsDuCiel(R, heure) : null;
  scene.environment = carte ? carte.texture : reflets;
  scene.environmentIntensity = heure.ambiance;
  stadium.eclairer(heure);
}
