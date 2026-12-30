/* Joueurs 3D : chargement des corps, textures de maillot, mélange des animations.
   Corps : MakeHuman (CC0). Mouvements : CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu) et Gameplay Football (domaine public). */
export { loadPlayers } from './joueurs/donnees.js';
export { COUPES } from './joueurs/coiffure.js';
export { CADRE, carteVisage, teteRef } from './joueurs/visage.js';
export { autre, chargeTete, chargeVisages, jeter, preparer } from './joueurs/tete.js';
export { kitTexture } from './joueurs/tenue.js';
export { skinMaterial } from './joueurs/matieres.js';
export { CHARS, Figure, trierLesTetes } from './joueurs/figure.js';
export { crowdAtlas } from './joueurs/gradins.js';
