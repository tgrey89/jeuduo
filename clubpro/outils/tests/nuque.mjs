/* Nuque de profil : pas de bourrelet au-dessus du col (défaut signalé plusieurs fois par Thibaut).
   Mesure, sur la tête de référence sculptée, de combien l'arrière du cou recule entre le dessous du crâne et le col.
   node vue.mjs nuque.mjs <sortie> */
const HAUT_CM = -6; // sous le crâne, dans le repère de la tête
const COL_CM = -12; // hauteur du bord du col à l'arrière
const RECUL_MAX_CM = 2.5; // en v94 : 3,3 cm, et la peau ressortait en boule au-dessus du col

async function mesure(haut, col) {
  const { PRETE } = await import('./scan/tete.js');
  const { sculpterCou } = await import('./jeu/joueurs/cou.js');
  const reference = PRETE.M.pos;
  const arriere = (positions, hauteur) => {
    let recul = Infinity;
    for (let i = 0; i < reference.length / 3; i++) {
      const auMilieu = Math.abs(reference[i * 3]) < 1.2;
      const aLaHauteur = Math.abs(reference[i * 3 + 1] - hauteur) < 0.5;
      if (auMilieu && aLaHauteur) recul = Math.min(recul, positions[i * 3 + 2]);
    }
    return recul;
  };
  return [false, true].map((femme) => {
    const positions = sculpterCou(Float32Array.from(reference), reference, femme);
    return +(arriere(positions, haut) - arriere(positions, col)).toFixed(2);
  });
}

export default async ({ page }) => {
  const jeu = await page(600, 600, { v: 6, aide: false });
  await jeu.ev('new Promise((fini) => setTimeout(fini, 1500))');
  const [homme, femme] = await jeu.ev(`(${mesure})(${HAUT_CM},${COL_CM})`);
  console.log(`recul de la nuque jusqu'au col : homme ${homme} cm, femme ${femme} cm (au plus ${RECUL_MAX_CM})`);
  if (!(homme <= RECUL_MAX_CM && femme <= RECUL_MAX_CM)) console.log('RATÉ : la nuque ressort au-dessus du col');
};
