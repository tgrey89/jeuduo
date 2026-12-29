/* Public vu de près et de loin, tribunes du but et de côté. node vue.mjs public.mjs <sortie> [couleur du club] */
const VUES = [
  ['pres', [4, 3, -37], [7, 4.2, -46], 34],
  ['moyen', [6, 3, -30], [8, 5, -46], 34],
  ['cote', [-20, 3, 0], [-34, 5, 4], 40],
  ['loin', [0, 6, 10], [0, 5, -46], 40],
];
const GRAINE = 'let g = 7; Math.random = () => (g = (g * 16807) % 2147483647) / 2147483647;';

export default async ({ page, ecrire }) => {
  const p = await page(844, 390, { len: '120', lv: '1', rendu: '1' }, GRAINE);
  await p.attendre(900);
  await p.ev('__g.start(null); for (let i = 0; i < 240; i++) __g.tick(1 / 60);');
  for (const [nom, de, vers, angle] of VUES) {
    const image = await p.ev(`(() => {
      const c = __g.cam3.clone();
      c.position.set(${de});
      c.lookAt(${vers});
      c.fov = ${angle};
      c.updateProjectionMatrix();
      c.updateMatrixWorld();
      __g.R.setRenderTarget(null);
      __g.R.render(__g.scene, c);
      return __g.R.domElement.toDataURL('image/jpeg', 0.9);
    })()`);
    ecrire(nom + '.jpg', image);
  }
  await p.shot('jeu');
  console.log('erreurs', JSON.stringify(p.err));
};
