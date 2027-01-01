/* Pendant un scan, l'iPhone n'a pas la place pour le stade et pour le visage : tout ce que la carte graphique garde du
   décor et des joueurs est rendu, un voile animé le remplace. Rien n'est perdu : les images et les formes restent dans la
   page, three.js les renvoie à la carte à la première image dessinée après le scan. */
function texturesDe(matiere, vues) {
  for (const valeur of Object.values(matiere)) if (valeur && valeur.isTexture) vues.add(valeur);
  for (const u of Object.values(matiere.uniforms || {})) if (u && u.value && u.value.isTexture) vues.add(u.value);
}

/* Une image calculée sur la carte (pelouse, reflets, gradins) n'existe que là : on la garde. */
const rendable = (texture) => !texture.isRenderTargetTexture && !!texture.image;

/* R : le moteur d'image ; scene : tout ce qui est affiché. Rend le nombre de textures et de formes libérées. */
export function rendreCarte(R, scene) {
  const textures = new Set();
  const formes = new Set();
  scene.traverse((objet) => {
    if (objet.geometry) formes.add(objet.geometry);
    for (const matiere of [].concat(objet.material || [])) texturesDe(matiere, textures);
  });
  const rendues = [...textures].filter(rendable);
  for (const texture of rendues) texture.dispose();
  for (const forme of formes) forme.dispose();
  R.renderLists.dispose();
  return [rendues.length, formes.size];
}
