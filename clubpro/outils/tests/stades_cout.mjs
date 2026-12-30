/* Coût d'une image dans chaque stade, vue tactique : dessins, triangles, temps carte graphique comprise. Photo de chaque vue du jeu.
   node vue.mjs stades_cout.mjs <sortie> [clubs] [paysage|portrait] ; sans __g.visite (versions avant la 76), mesure le stade unique. */
const TAILLES = { paysage: [844, 390], portrait: [390, 844] };
const VUES = ['large', 'tele'];
const IMAGES = 90;
const mesure = (camera) => `(() => {
  const { R } = __g;
  const gl = R.getContext();
  const pixel = new Uint8Array(4);
  __g.cam = '${camera}';
  for (let i = 0; i < 60; i++) __g.tick(1 / 60);
  const durees = [];
  R.info.autoReset = false;
  for (let i = 0; i < ${IMAGES}; i++) {
    R.info.reset();
    const debut = performance.now();
    __g.tick(1 / 60);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    durees.push(performance.now() - debut);
  }
  durees.sort((a, b) => a - b);
  return [R.info.render.calls, R.info.render.triangles, durees[${IMAGES / 2}], durees[${Math.floor(IMAGES * 0.95)}]];
})()`;

export default async ({ page, args }) => {
  const [liste = 'moi,calanque,corons,sapins', sens = 'paysage'] = args;
  const p = await page(...TAILLES[sens], { v: 6, aide: false, len: '120', lv: '1' });
  await p.attendre(900);
  await p.ev('window.__hold = 1');
  for (const id of liste.split(',')) {
    await p.ev(`__g.visite ? __g.visite('${id}') : __g.start(null)`);
    await p.attendre(300);
    await p.ev('for (let i = 0; i < 12; i++) __g.tick(1 / 60)');
    await p.shot(id + '_debut');
    for (const vue of VUES) {
      const [appels, triangles, mediane, p95] = await p.ev(mesure(vue));
      console.log(
        id,
        vue,
        appels,
        'dessins,',
        (triangles / 1000) | 0,
        'k triangles,',
        mediane.toFixed(1),
        'ms, p95',
        p95.toFixed(1),
      );
      await p.shot(id + '_' + vue);
    }
  }
  console.log('erreurs', JSON.stringify(p.err));
};
