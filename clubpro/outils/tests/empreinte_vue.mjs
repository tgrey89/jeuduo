/* Empreinte de l'affichage : formes des corps, positions des os, caméra et textes à l'écran.
   Même code = même résultat. node vue.mjs empreinte_vue.mjs <sortie> [largeur] [hauteur] [f : femmes] */
function fige() {
  let a = 12345;
  window.horloge = 1e6;
  window.regraine = () => (a = 12345);
  Math.random = () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 4294967296;
  };
  performance.now = () => window.horloge;
  Date.now = () => 1.7e12 + window.horloge;
  window.requestAnimationFrame = () => 0;
}

async function releve() {
  const G = window.__g;
  window.regraine();
  window.__hold = 1;
  const rendu = G.R.render;
  G.R.render = () => {};
  const brasse = async (vues) => {
    const total = vues.reduce((n, v) => n + v.byteLength, 0);
    const tout = new Uint8Array(total);
    let place = 0;
    for (const v of vues) {
      tout.set(new Uint8Array(v.buffer, v.byteOffset, v.byteLength), place);
      place += v.byteLength;
    }
    const s = new Uint8Array(await crypto.subtle.digest('SHA-256', tout));
    return [...s.slice(0, 8)].map((o) => o.toString(16).padStart(2, '0')).join('');
  };
  const lignes = [];
  const gestes = {};
  let ralenti = 0;
  G.start(null);
  for (let bloc = 0; bloc < 8; bloc++) {
    const os = [];
    for (let i = 0; i < 600; i++) {
      window.horloge += 1000 / 60;
      G.inp.mx = Math.sin(i / 90);
      G.inp.mz = Math.cos(i / 70);
      if (i % 97 === 50)
        G.w.cmd = { type: ['pass', 'shoot', 'through'][bloc % 3], power: 0.6, ax: 0, az: G.w.dir, ttl: 0.6 };
      if (bloc === 6 && i === 100) G.startReplay();
      G.tick(1 / 60);
      if (G.state === 'replay') ralenti++;
      for (const f of G.figs()) if (f.act) gestes[f.act.nom] = (gestes[f.act.nom] || 0) + 1;
      if (i % 5) continue;
      G.scene.updateMatrixWorld(true);
      for (const f of G.figs()) f.root.traverse((o) => o.isBone && os.push(new Float64Array(o.matrixWorld.elements)));
      os.push(new Float64Array([...G.cam3.position.toArray(), ...G.cam3.quaternion.toArray(), G.cam3.fov]));
    }
    lignes.push(`bloc ${bloc} ${G.state} ${G.w.score.join('-')} ${await brasse(os)} ${os.length}`);
  }
  const formes = [];
  G.scene.traverse((o) => {
    if (!o.geometry) return;
    for (const n of Object.keys(o.geometry.attributes).sort()) formes.push(o.geometry.attributes[n].array);
    if (o.geometry.index) formes.push(o.geometry.index.array);
  });
  lignes.push(`formes ${await brasse(formes)} ${formes.length}`, `gestes ${JSON.stringify(gestes)} ralenti ${ralenti}`);
  lignes.push(`textes ${document.body.innerText.replace(/\s+/g, ' ').slice(0, 300)}`);
  G.R.render = rendu;
  return lignes.join('\n');
}

export default async ({ page, ecrire, args }) => {
  const [largeur = 844, hauteur = 390, sexe = ''] = args;
  const p = await page(+largeur, +hauteur, { len: '120', ...(sexe === 'f' ? { mix: 'f' } : {}) }, `(${fige})()`);
  const texte = await p.ev(`(${releve})()`);
  ecrire('empreinte.txt', texte);
  console.log(texte, '\nerreurs', JSON.stringify(p.err));
  await p.shot('fin');
};
