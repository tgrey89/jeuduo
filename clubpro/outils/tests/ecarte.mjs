/* Corps entier, bras et jambes écartés, sous plusieurs angles, plus le visage de près : pour juger les proportions.
   node vue.mjs ecarte.mjs <sortie> [m, f] [premier joueur] [nombre] */
function filme(premier, nombre) {
  const G = window.__g;
  const R = G.R;
  const rendu = R.render;
  window.__hold = 1;
  R.render = () => {};
  G.start(null);
  for (let i = 0; i < 10; i++) G.tick(1 / 60);
  const L = 560;
  const H = 640;
  const vues = [0, 45, 90, 135, 180, 270];
  R.setPixelRatio(1);
  R.setSize(L, H, false);
  const cam = G.cam3.clone();
  const figs = G.figs();
  figs.forEach((f) => f.root.position.set(0, -50, 0));
  const planche = document.createElement('canvas');
  planche.width = L * (vues.length + 1);
  planche.height = H * nombre;
  const g = planche.getContext('2d');
  const V = cam.position.constructor;
  const Q = cam.quaternion.constructor;
  /* tourne un os pour que le segment os -> bout prenne la direction voulue */
  const oriente = (f, os, bout, x, y, z) => {
    f.root.updateMatrixWorld(true);
    const o = f.bn[os];
    const a = o.getWorldPosition(new V());
    const u = f.bn[bout].getWorldPosition(new V()).sub(a).normalize();
    const q = new Q().setFromUnitVectors(u, new V(x, y, z).normalize());
    const parent = o.parent.getWorldQuaternion(new Q());
    o.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent));
  };
  for (let r = 0; r < nombre; r++) {
    const f = figs[premier + r];
    f.detail(true);
    f.act = null;
    for (let i = 0; i < 60; i++) f.update({ x: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: 1, lookX: 0, lookZ: 30 }, 1 / 60);
    f.bones.forEach((b, i) => i && b.quaternion.identity());
    f.bones[0].quaternion.identity();
    for (const [c, s] of [
      ['Left', 1],
      ['Right', -1],
    ]) {
      oriente(f, c + 'Arm', c + 'ForeArm', s, -0.45, 0);
      oriente(f, c + 'ForeArm', c + 'Hand', s, -0.45, 0.12);
      oriente(f, c + 'UpLeg', c + 'Leg', s * 0.3, -1, 0.02);
      oriente(f, c + 'Leg', c + 'Foot', s * 0.26, -1, -0.04);
    }
    f.root.updateMatrixWorld(true);
    const tete = f.bn.Head.getWorldPosition(new V());
    const image = (a, d, cible, fov, k) => {
      Object.assign(cam, { fov, aspect: L / H });
      cam.updateProjectionMatrix();
      cam.position.set(cible.x + d * Math.sin(a), cible.y + 0.12, cible.z + d * Math.cos(a));
      cam.lookAt(cible);
      rendu.call(R, G.scene, cam);
      g.drawImage(R.domElement, k * L, r * H, L, H);
    };
    const milieu = new V(tete.x, tete.y - 0.68, tete.z);
    vues.forEach((a, k) => image((a * Math.PI) / 180, 5.6, milieu, 21, k));
    image(0.5, 1.6, new V(tete.x, tete.y + 0.06, tete.z), 14, vues.length);
    f.root.position.set(0, -50, 0);
    f.root.updateMatrixWorld(true);
  }
  R.render = rendu;
  return planche.toDataURL('image/jpeg', 0.92);
}
export default async ({ page, ecrire, args }) => {
  const [sexe = 'm', premier = 1, nombre = 2] = args;
  const p = await page(600, 600, sexe === 'f' ? { mix: 'f' } : null);
  ecrire(`ecarte_${sexe}.jpg`, await p.ev(`(${filme})(${+premier}, ${+nombre})`));
  console.log('erreurs', JSON.stringify(p.err));
};
