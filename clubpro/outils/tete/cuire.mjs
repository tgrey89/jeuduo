/* Fabrique les visages des bots avec le scan du jeu, à partir d'images générées (jamais de vraie personne).
   node outils/tests/vue.mjs outils/tete/cuire.mjs <sortie> <liste.json> [côté de la texture]
   liste.json : [{ "src": "chemin servi par le jeu", "sexe": "m" ou "f", "cheveux": "lettre de coupe",
   "teinte": [r, v, b] facultatif, quand la couleur de cheveux de l'image ne convient pas à un joueur }, ...]
   Écrit v0.jpg, v1.jpg... et visages.json dans <sortie>. */
import fs from 'node:fs';

async function cuit(entree, cote) {
  const { ouvrir } = await import('./scan/repere.js');
  const { trieur } = await import('./scan/tri.js');
  const { construire } = await import('./scan/tete.js');
  const { lireMasques, teinteCheveux } = await import('./scan/masques.js');
  const { peau, cheveux } = await import('./scan/visage.js');
  const image = new Image();
  image.src = entree.src;
  await image.decode();
  const toile = document.createElement('canvas');
  toile.width = image.width;
  toile.height = image.height;
  const dessin = toile.getContext('2d', { willReadFrequently: true });
  dessin.drawImage(image, 0, 0);
  self.__repere = self.__repere || (await ouvrir());
  const vue = self.__repere.voir(toile);
  if (!vue) return { rate: 'visage introuvable' };
  const tri = trieur();
  tri.ajoute(vue, dessin.getImageData(0, 0, toile.width, toile.height));
  const vues = tri.vues();
  if (!vues.length) return { rate: 'image refusée par le tri' };
  await lireMasques(vues);
  const brut = teinteCheveux(vues[0]) || cheveux(vues[0], peau(vues[0]));
  const tete = construire(vues, brut, cote, entree.sexe);
  const teinte = brut && brut.map((x, k) => Math.round(Math.min(255, x * Math.pow(tete.gain[k], 1 / 2.2))));
  return {
    img: tete.img.toDataURL('image/jpeg', 0.9),
    lunettes: !!vues[0].lunettes,
    angle: Math.round(vue.lacet),
    fiche: {
      m: 2,
      sexe: entree.sexe,
      forme: tete.forme,
      ton: tete.ton.map(Math.round),
      ir: tete.ir && tete.ir.map(Math.round),
      ri: tete.ri && +tete.ri.toFixed(3),
      lu: null,
      dens: tete.dens.toDataURL('image/jpeg', 0.9),
      teinte: entree.teinte || teinte || [40, 30, 24],
      cheveux: entree.cheveux || '',
    },
  };
}

export default async ({ page, ecrire, args }) => {
  const liste = JSON.parse(fs.readFileSync(args[0], 'utf8'));
  const cote = +(args[1] || 1024);
  const jeu = await page(600, 600, { v: 6, aide: false, len: '120' });
  const fiches = [];
  for (const [rang, entree] of liste.entries()) {
    const cuite = await jeu.ev(`(${cuit})(${JSON.stringify(entree)},${cote})`);
    if (cuite.rate) throw Error(`${entree.src} : ${cuite.rate}`);
    ecrire(`v${rang}.jpg`, cuite.img);
    fiches.push(cuite.fiche);
    console.log(rang, entree.src, 'teint', cuite.fiche.ton.join(','), 'cheveux', cuite.fiche.teinte.join(','),
      'angle', cuite.angle, cuite.lunettes ? 'LUNETTES' : '');
  }
  ecrire('visages.json', JSON.stringify(fiches));
};
