/* Caméra tactique : aucun toit entre la caméra et le joueur, près des deux buts. node vue.mjs toit.mjs <sortie> [paysage|portrait]
   Un rayon part de la caméra vers la tête du joueur ; il ne doit toucher aucun toit visible. */
const PROFONDEURS_M = [2, 8];
const LATERAL_M = [0, 18];
const DEMI_LONGUEUR_M = 35;
/* Images laissées à la caméra pour rejoindre sa place. */
const IMAGES_CAMERA = 120;

export default async ({ page, args }) => {
  let caches = 0;
  let essais = 0;
  const ecrans = [
    [844, 390, 'paysage'],
    [390, 844, 'portrait'],
  ];
  for (const [l, h, nom] of ecrans.filter((e) => !args[0] || e[2] === args[0])) {
    const p = await page(l, h);
    await p.ev(`__g.start(null); __g.cam = 'large'; for (let i = 0; i < 240; i++) __g.tick(1 / 60);`);
    for (const bout of [-1, 1]) {
      for (const recul of PROFONDEURS_M) {
        for (const x of LATERAL_M) {
          const r = await p.ev(`(async () => {
            const THREE = await import('three');
            const { w, stadium, cam3 } = __g;
            const z = ${bout} * (${DEMI_LONGUEUR_M} - ${recul});
            __g.cam = 'large';
            for (let i = 0; i < ${IMAGES_CAMERA}; i++) {
              w.dir = ${-bout}; // le joueur est devant son propre but, caméra derrière lui
              Object.assign(w.human, { x: ${x}, z, vx: 0, vz: 0 });
              Object.assign(w.ball, { x: ${x} + 1, y: 0.11, z, vx: 0, vy: 0, vz: 0 });
              __g.cam = 'large';
              __g.tick(1 / 60);
            }
            cam3.updateMatrixWorld();
            const but = new THREE.Vector3(w.human.x, 1.7, w.human.z);
            const dir = but.clone().sub(cam3.position);
            const rayon = new THREE.Raycaster(cam3.position, dir.clone().normalize(), 0.1, dir.length());
            const touche = stadium.toits.filter((t) => t.toit.visible && rayon.intersectObject(t.toit, true).length).length;
            const sansCorrection = stadium.toits.filter((t) => rayon.intersectObject(t.toit, true).length).length;
            return [touche, sansCorrection, stadium.toits.filter((t) => !t.toit.visible).length, w.mode];
          })()`);
          essais++;
          caches += r[0];
          console.log(nom, 'bout', bout, 'à', recul, 'm du but, x', x, ':', JSON.stringify(r));
          if (recul === 8 && x === 0) await p.shot(nom + '_bout' + bout);
        }
      }
    }
    console.log(nom, 'erreurs', JSON.stringify(p.err));
    await p.fermer();
  }
  console.log(caches ? 'TOIT DEVANT LE JOUEUR : ' + caches : 'TOIT OK', 'sur', essais, 'positions');
};
