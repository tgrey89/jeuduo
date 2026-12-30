/* Caméras tactique et télé : aucun toit entre la caméra et le joueur, dans chaque stade, au milieu et près des buts.
   node vue.mjs toit.mjs <sortie> [paysage|portrait] [clubs]
   Un rayon part de la caméra vers la tête du joueur ; il ne doit toucher aucun toit visible. */
const CLUBS = 'moi,calanque,garrigue,corons,beffroi,rivage,granit,sapins,finale';
const TAILLES = { paysage: [844, 390], portrait: [390, 844] };
const Z_M = [-33, 0, 33];
const X_M = [-22, 0, 18];
/* Images laissées à la caméra pour rejoindre sa place. */
const IMAGES_CAMERA = 50;

const essai = (camera, x, z) => `(async () => {
  const THREE = await import('three');
  const { w, stadium, cam3, R } = __g;
  const dessine = R.render;
  R.render = () => {};
  for (let i = 0; i < ${IMAGES_CAMERA}; i++) {
    __g.cam = '${camera}';
    w.dir = ${z > 0 ? -1 : 1}; // le joueur est devant son propre but, caméra derrière lui
    Object.assign(w.human, { x: ${x}, z: ${z}, vx: 0, vz: 0 });
    Object.assign(w.ball, { x: ${x} + 1, y: 0.11, z: ${z}, vx: 0, vy: 0, vz: 0 });
    __g.tick(1 / 60);
  }
  R.render = dessine;
  __g.scene.updateMatrixWorld();
  const visibles = stadium.toits.filter((t) => t.toit.visible).map((t) => t.toit);
  cam3.updateMatrixWorld();
  /* le joueur, le ballon et six points de l'écran, sous le bandeau du haut */
  const cibles = [[-0.8, -0.8], [0, -0.8], [0.8, -0.8], [-0.8, 0], [0, 0], [0.8, 0]];
  const rayon = new THREE.Raycaster();
  let touches = 0;
  for (const [a, b] of cibles) {
    rayon.setFromCamera(new THREE.Vector2(a, b), cam3);
    const d = rayon.ray.direction;
    const sol = d.y < 0 ? -rayon.ray.origin.y / d.y : 0;
    const arrivee = rayon.ray.at(sol, new THREE.Vector3());
    if (!sol || Math.abs(arrivee.x) > 26 || Math.abs(arrivee.z) > 38) continue;
    rayon.far = sol;
    if (rayon.intersectObjects(visibles, true).length) touches++;
  }
  return [touches, cam3.position.toArray().map((v) => +v.toFixed(1))];
})()`;

export default async ({ page, args }) => {
  const [sens = 'paysage', clubs = CLUBS] = args;
  let caches = 0;
  let essais = 0;
  const p = await page(...TAILLES[sens], { v: 6, aide: false, len: '120', lv: '1' });
  await p.ev('window.__hold = 1');
  for (const id of clubs.split(',')) {
    await p.ev(`__g.visite('${id}'); for (let i = 0; i < 240; i++) __g.tick(1 / 60, true)`);
    for (const camera of ['large', 'tele'])
      for (const z of Z_M)
        for (const x of X_M) {
          const [touches, place] = await p.ev(essai(camera, x, z));
          essais++;
          if (!touches) continue;
          caches++;
          console.log(id, camera, 'joueur', x, z, 'caméra', place.join(' '), ':', touches, 'points cachés');
          if (caches < 4) await p.shot(id + '_' + camera + caches);
        }
  }
  console.log('erreurs', JSON.stringify(p.err));
  console.log(caches ? 'TOIT DEVANT LE JEU : ' + caches : 'TOIT OK', 'sur', essais, 'positions');
};
