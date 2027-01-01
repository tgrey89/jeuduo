/* Règles du scan apprises sur de vraies vidéos, rejouées sur des images fabriquées (aucune photo dans le dépôt).
   1. Cheveux bruns qui brillent sous une lampe : la couleur lue reste brune (lue gris clair en v99).
   2. Quelqu'un qui parle pendant le scan : l'image à bouche fermée est gardée, même un peu moins nette.
   node vue.mjs regles_scan.mjs <sortie> */
const BRUN = [80, 60, 50]; // cheveux, hors reflets
const REFLET = [232, 226, 214]; // reflet d'une lampe sur les mèches
const PART_REFLET = 0.3; // part des cheveux qui brille
const ECART_MAX = 30; // écart toléré sur chaque couleur, 0-255
const OUVERTURE = 0.05; // bouche ouverte, en part de la hauteur du visage

async function essai(brun, reflet, partReflet, ouverture) {
  const { teinteCheveux } = await import('./scan/masques.js');
  const { trieur } = await import('./scan/tri.js');
  const cote = 64;
  const image = new ImageData(cote, cote);
  for (let i = 0; i < cote * cote; i++) {
    /* reflets en mèches : une colonne sur dix brille sur trois points de large */
    const couleur = (i % cote) % 10 < partReflet * 10 ? reflet : brun;
    image.data.set([...couleur, 255], i * 4);
  }
  const masques = { x: 0, y: 0, k: 1, n: cote, cheveux: new Uint8Array(cote * cote).fill(255) };
  const teinte = teinteCheveux({ img: image, masques }).map(Math.round);

  const hauteur = 300;
  const visage = (bouche) => {
    const p = new Float32Array(478 * 3);
    p[14 * 3 + 1] = bouche * hauteur;
    return { p, lacet: 0, tangage: -4, taille: hauteur, bouche };
  };
  const tri = trieur();
  tri.ajoute(visage(ouverture), { width: 600, height: 800, net: 100, lum: 120 });
  tri.ajoute(visage(0), { width: 600, height: 800, net: 90, lum: 120 });
  return { teinte, gardee: tri.vues()[0].bouche };
}

export default async ({ page }) => {
  const jeu = await page(600, 600, { v: 6, aide: false });
  const { teinte, gardee } = await jeu.ev(`(${essai})(${JSON.stringify(BRUN)},${JSON.stringify(REFLET)},${PART_REFLET},${OUVERTURE})`);
  console.log(`cheveux bruns ${BRUN} sous une lampe : lus ${teinte}`);
  console.log(`bouche de l'image gardée : ${gardee ? 'ouverte' : 'fermée'}`);
  if (teinte.some((valeur, k) => Math.abs(valeur - BRUN[k]) > ECART_MAX)) console.log('RATÉ : les reflets changent la couleur des cheveux');
  if (gardee) console.log('RATÉ : une image à bouche ouverte est gardée');
  if (jeu.err.length) console.log('RATÉ : erreurs', JSON.stringify(jeu.err));
};
