/* Aide des contrôles du scan : photo du joueur, passage par les pages du scan, retour au jeu. */

/* photos de votre joueur sous plusieurs angles (radians), en texte */
async function photographie(angles) {
  const G = window.__g;
  const [L, H] = [900, 1200];
  const toile = document.createElement('canvas');
  [toile.width, toile.height] = [L, H];
  const cam = G.cam3.clone();
  Object.assign(cam, { fov: 14, aspect: L / H, near: 0.05 });
  cam.updateProjectionMatrix();
  const tete = cam.position.clone();
  G.scene.updateMatrixWorld(true);
  const pres = (m) => Math.abs(m[12]) < 0.3 && Math.abs(m[14]) < 0.3;
  G.scene.traverse((o) => {
    if (o.isBone && o.name === 'Head' && pres(o.matrixWorld.elements)) tete.setFromMatrixPosition(o.matrixWorld);
  });
  G.R.setPixelRatio(1);
  G.R.setSize(L, H, false);
  return angles.map((a) => {
    cam.position.set(tete.x + Math.sin(a + 0.17) * 2, tete.y + 0.1, tete.z + Math.cos(a + 0.17) * 2);
    cam.lookAt(tete.x, tete.y + 0.05, tete.z);
    G.R.render(G.scene, cam);
    toile.getContext('2d').drawImage(G.R.domElement, 0, 0);
    return toile.toDataURL('image/jpeg', 0.95);
  });
}
async function donne(photos) {
  const fichiers = [];
  for (const [i, u] of photos.entries())
    fichiers.push(new File([await (await fetch(u)).blob()], i + '.jpg', { type: 'image/jpeg' }));
  document.getElementById('choix').onchange({ target: { files: fichiers } });
}
/* une page qui change pendant la question peut ne jamais répondre */
const REPONSE_MS = 5000;
export const auPlus = (promesse, sinon) =>
  Promise.race([promesse.catch(() => sinon), new Promise((fini) => setTimeout(() => fini(sinon), REPONSE_MS))]);
export const attends = async (p, quoi, essais = 240) => {
  for (let i = 0; i < essais; i++) {
    if (await auPlus(p.ev(quoi), false)) return true;
    await p.attendre(250);
  }
  return false;
};
export const SUR_LE_SCAN = `location.pathname === '/scan/' && !document.getElementById('prise').hidden`;
export const AUX_REGLAGES = `location.pathname === '/' && !!window.__g && !document.getElementById('scan').hidden`;
export const photos = (p, angles = [0]) => p.ev(`(${photographie})(${JSON.stringify(angles)})`);
export const donnePhotos = (p, liste) => p.ev(`(${donne})(${JSON.stringify(liste)}); 1`);
export const clic = (id) => `document.getElementById('${id}').click(); 1`;
/* de l'accueil à la page du scan */
export async function vaAuScan(p) {
  await p.ev(clic('bMoi'));
  await p.ev(clic('bScan'));
  await auPlus(p.ev(clic('pAdd')), null);
  return attends(p, SUR_LE_SCAN);
}
/* Le travail en cours, lu et modifié depuis n'importe quelle page du jeu. */
export const lisTravail = (p, quoi) =>
  p.ev(`import('/scan/travail.js').then((m) => m.lireTravail()).then((t) => (${quoi})(t))`);
export const changeTravail = (p, quoi) =>
  p.ev(`import('/scan/travail.js').then(async (m) => m.garder({ ...(await m.lireTravail()), ...${JSON.stringify(quoi)} })).then(() => 1)`);
