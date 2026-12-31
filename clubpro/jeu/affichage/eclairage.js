/* Lumière du match selon l'heure : projecteurs ou soleil, ciel, reflets, brume. */
import { HEURES } from '../reglages/lumiere.js';
import { refletsDuCiel } from '../reflets.js';
import { R, ambiant, contre, fls, key, reflets, scene, stadium } from './scene.js';

export let heure = HEURES.nuit;
let posee = 'nuit';
let carte = null; // reflets du jour ou du soir

export function eclairer(nom) {
  if (nom === posee) return;
  posee = nom;
  heure = HEURES[nom];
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
