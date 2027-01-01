/* Fidélité du scan : des têtes de forme connue sont filmées sous plusieurs angles, reconstruites, puis comparées à l'original.
   node vue.mjs fidelite.mjs <sortie> mesure 0,1,2     écart moyen en mm (avant : 3 vues ; après : toutes les vues)
   node vue.mjs fidelite.mjs <sortie> biais 1,3,5      biais du repère selon l'angle -> biais_<têtes>.json, lu par biais_scan.py */
async function banc(mode, nos, graine) {
  const G = window.__g;
  const R = G.R;
  const rendu = R.render;
  const { preparer, Figure } = await import('./jeu/players.js');
  const T = await import('./scan/tete.js');
  const V = await import('./scan/multivues.js');
  const { ouvrir } = await import('./scan/repere.js');
  const u = './donnees/visages/';
  const im = async (s) => {
    const i = new Image();
    i.src = s;
    await i.decode();
    return i;
  };
  let etat = graine;
  const alea = () => {
    etat = (etat * 1664525 + 1013904223) >>> 0;
    return etat / 4294967296;
  };
  const liste = await (await fetch(u + 'visages.json')).json();
  const repere = await ouvrir();
  window.__hold = 1;
  R.render = () => {};
  G.start(null);
  for (let i = 0; i < 10; i++) G.tick(1 / 60);
  const [W, H] = [720, 960];
  R.setPixelRatio(1);
  R.setSize(W, H, false);
  const cam = G.cam3.clone();
  Object.assign(cam, { fov: 42, aspect: W / H, near: 0.05 });
  cam.updateProjectionMatrix();
  G.figs().forEach((f) => f.root.position.set(0, -50, 0));
  const { M, C } = T.PRETE;
  const NL = 468;
  const kit = {
    shirt: '#b01020',
    shorts: '#111',
    socks: '#b01020',
    trim: '#eeb',
    num: '#fff',
    boots: '#111',
    small: true,
  };

  /* Traits que le modèle ne sait pas faire : cinq bosses ou creux tirés au sort, symétriques, jusqu'à 7 mm. */
  const TRAITS = [
    { c: [6, -4, 4], r: 3.2, d: [1, 0, 0] }, // mâchoire
    { c: [5, 0, 6], r: 2.8, d: [0.9, 0, 0.5] }, // joues
    { c: [0, -0.5, 11], r: 1.6, d: [0, 0, 1] }, // nez
    { c: [0, -6.5, 8], r: 2.2, d: [0, -0.6, 0.8] }, // menton
    { c: [0, 6, 8.5], r: 3.5, d: [0, 0, 1] }, // front
  ];
  const traits = (L) => {
    const forces = TRAITS.map(() => (alea() * 2 - 1) * 0.7);
    const e = new Float32Array(NL * 3);
    for (let i = 0; i < NL; i++)
      TRAITS.forEach((t, k) => {
        for (const s of t.c[0] ? [1, -1] : [1]) {
          const d = Math.hypot(L[i * 3] - s * t.c[0], L[i * 3 + 1] - t.c[1], L[i * 3 + 2] - t.c[2]);
          const g = forces[k] * Math.exp(-((d / t.r) ** 2));
          e[i * 3] += g * s * t.d[0];
          e[i * 3 + 1] += g * t.d[1];
          e[i * 3 + 2] += g * t.d[2];
        }
      });
    return e;
  };

  /* Défauts d'un vrai téléphone : lumière venue d'un côté de la pièce, flou léger, bruit du capteur. */
  const salir = (g) => {
    const d = g.createLinearGradient(0, 0, W, H * 0.3);
    d.addColorStop(0, 'rgb(255,250,245)');
    d.addColorStop(1, 'rgb(150,150,170)');
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = d;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    g.filter = 'blur(0.6px)';
    g.drawImage(g.canvas, 0, 0);
    g.filter = 'none';
    const I = g.getImageData(0, 0, W, H);
    for (let i = 0; i < I.data.length; i += 4) {
      const n = (alea() + alea() + alea() - 1.5) * 9;
      for (let k = 0; k < 3; k++) I.data[i + k] += n;
    }
    g.putImageData(I, 0, 0);
  };
  const filmer = (fiche, angles) => {
    const f = new Figure({
      char: fiche.sexe === 'f' ? 'f' : 'a',
      visage: preparer(fiche),
      kit: { ...kit, number: 9, name: '' },
      mv: { build: 's', cad: 1, arm: 1, lean: 0 },
    });
    G.scene.add(f.root);
    f.detail(true);
    for (let i = 0; i < 60; i++) f.update({ x: 0, z: 0, vx: 0, vz: 0, fx: 0, fz: 1 }, 1 / 60);
    f.root.updateMatrixWorld(true);
    const p = f.bone('Head', cam.position.clone());
    p.y += 0.06;
    /* place exacte des points à l'écran, prise sur la tête affichée : elle donne la vraie caméra */
    let tete = null;
    f.root.traverse((o) => {
      if (!tete && o.isSkinnedMesh && o.geometry.attributes.position.count === M.n) tete = o;
    });
    const sommets = new Float32Array(M.n * 3);
    const q = cam.position.clone();
    for (const i of new Set(C.tri)) {
      tete.getVertexPosition(i, q).applyMatrix4(tete.matrixWorld);
      sommets.set([q.x, q.y, q.z], i * 3);
    }
    const surface = T.surPoints(sommets, C);
    const vues = [];
    for (const [a, b] of angles) {
      const D = 0.5;
      cam.position.set(
        p.x + Math.sin(a) * Math.cos(b) * D,
        p.y + Math.sin(b) * D,
        p.z + 0.06 + Math.cos(a) * Math.cos(b) * D,
      );
      cam.lookAt(p.x, p.y, p.z + 0.06);
      rendu.call(R, G.scene, cam);
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(R.domElement, 0, 0);
      salir(g);
      const v = repere.voir(c);
      if (!v) continue;
      v.img = g.getImageData(0, 0, W, H);
      v.vrai = (a * 180) / Math.PI;
      v.exact = [];
      for (let i = 0; i < NL; i++) {
        q.set(...surface.slice(i * 3, i * 3 + 3)).project(cam);
        v.exact.push(((q.x + 1) * W) / 2, ((1 - q.y) * H) / 2);
      }
      vues.push(v);
    }
    G.scene.remove(f.root);
    return vues;
  };

  /* Similitude qui amène A sur B au mieux : l'échelle et la place de la tête ne comptent pas dans l'écart. */
  const { caler } = await import('./scan/visage.js');
  const zone = [];
  for (let i = 0; i < M.n; i++) {
    const [x, y, z] = [M.pos[i * 3], M.pos[i * 3 + 1], M.pos[i * 3 + 2]];
    if (z > 1.5 && y > -8.5 && y < 9 && Math.abs(x) < 8) zone.push(i);
  }
  const ecart = (P, Q) => {
    const n = zone.length;
    const a = new Float64Array(n * 3);
    const b = new Float64Array(n * 3);
    zone.forEach((i, k) => {
      for (let d = 0; d < 3; d++) {
        a[k * 3 + d] = P[i * 3 + d];
        b[k * 3 + d] = Q[i * 3 + d];
      }
    });
    const c = caler(a, b, new Float64Array(n).fill(1), n);
    const e = [];
    const parties = { nez: [], machoire: [], joues: [], menton: [] };
    for (let k = 0; k < n; k++) {
      const p = [0, 1, 2].map(
        (r) => c.s * (c.R[r][0] * a[k * 3] + c.R[r][1] * a[k * 3 + 1] + c.R[r][2] * a[k * 3 + 2]) + c.t[r],
      );
      const l = Math.hypot(p[0] - b[k * 3], p[1] - b[k * 3 + 1], p[2] - b[k * 3 + 2]) * 10;
      e.push(l);
      const [x, y, z] = [Math.abs(b[k * 3]), b[k * 3 + 1], b[k * 3 + 2]];
      if (x < 2 && y > -2 && y < 3 && z > 9) parties.nez.push(l);
      if (x > 4 && y < -2) parties.machoire.push(l);
      if (x > 3 && y > -2 && y < 3) parties.joues.push(l);
      if (x < 3 && y < -5) parties.menton.push(l);
    }
    e.sort((x, y) => x - y);
    const moy = (t) => +(t.reduce((s, x) => s + x, 0) / t.length).toFixed(2);
    return [moy(e), +e[Math.floor(e.length * 0.95)].toFixed(2), ...Object.values(parties).map(moy)];
  };

  /* Oreilles : écart moyen en mm une fois les deux visages calés, sur les sommets qui dépassent du crâne. */
  const bout = [];
  for (let i = 0; i < M.n; i++) if (Math.abs(M.pos[i * 3]) > 8.1 && M.pos[i * 3 + 1] < 4) bout.push(i);
  const ecartOreilles = (P, Q) => {
    const c = caler(
      ...[P, Q].map((T0) => Float64Array.from(zone.flatMap((i) => [...T0.slice(i * 3, i * 3 + 3)]))),
      null,
      zone.length,
    );
    let t = 0;
    for (const i of bout) {
      const p = [0, 1, 2].map((r) => c.s * [0, 1, 2].reduce((s, d) => s + c.R[r][d] * P[i * 3 + d], 0) + c.t[r]);
      t += Math.hypot(...p.map((x, d) => x - Q[i * 3 + d])) * 10;
    }
    return +(t / bout.length).toFixed(2);
  };

  const rad = (d) => (d * Math.PI) / 180;
  const sortie = [];
  for (const no of nos) {
    const f0 = liste[no];
    const L0 = T.surPoints(T.forme(M, (f0.forme || f0).c, (f0.forme || f0).e), C);
    const e = traits(L0);
    /* oreilles collées ou décollées, petites ou grandes */
    const o = {
      ecart: alea() * 1.4 - 0.5,
      haut: 0.88 + alea() * 0.26,
      large: 0.92 + alea() * 0.16,
      place: alea() * 0.4 - 0.2,
    };
    const fiche = {
      ...f0,
      m: 2,
      cote: 1536,
      tk: 'p',
      forme: { c: (f0.forme || f0).c, e: (f0.forme || f0).e, l: V.rangerEcarts(e), o: mode === 'biais' ? null : o },
      img: await im(`${u}v${no}.jpg`),
      dens: await im(f0.dens),
    };
    const vraie = T.formeDe(fiche.forme);
    if (mode === 'biais') {
      const angles = [];
      for (let a = -70; a <= 70; a += 10) angles.push([rad(a + alea() * 4 - 2), rad(alea() * 16 - 8)]);
      const L = T.surPoints(vraie, C);
      sortie.push({
        no,
        L: [...L],
        vues: filmer(fiche, angles).map((v) => ({ lacet: v.lacet, vrai: v.vrai, p: [...v.p], exact: v.exact })),
      });
      continue;
    }
    const angles = [];
    for (let a = -56; a <= 56; a += 8) angles.push([rad(a + alea() * 4 - 2), rad(alea() * 12 - 6)]);
    const vues = filmer(fiche, angles);
    const proche = (l) => vues.reduce((m, v) => (Math.abs(v.lacet - l) < Math.abs(m.lacet - l) ? v : m));
    const trois = [proche(0), proche(-27), proche(27)];
    const une = [proche(0)];
    const ancien = { ...C, angles: null };
    const F3 = T.ajuster(M, ancien, trois);
    const G3 = T.modeler(M, ancien, F3, trois);
    const t0 = performance.now();
    const N = T.reconstruire(M, C, vues);
    const ms = Math.round(performance.now() - t0);
    sortie.push({
      no,
      coupe: f0.cheveux,
      vraies: o,
      lues: N.oreilles,
      oreilles: [
        ecartOreilles(T.formeDe({ ...N.F, l: V.rangerEcarts(N.ecarts) }), vraie),
        ecartOreilles(N.G.pos, vraie),
      ],
      vues: vues.map((v) => Math.round(v.vrai) + '>' + Math.round(v.lacet)).join(' '),
      ms,
      moyenne: ecart(M.pos, vraie),
      avant: ecart(G3.pos, vraie),
      apres: ecart(N.G.pos, vraie),
      uneAvant: ecart(T.modeler(M, ancien, T.ajuster(M, ancien, une), une).pos, vraie),
      uneApres: ecart(T.reconstruire(M, C, une).G.pos, vraie),
    });
  }
  R.render = rendu;
  return JSON.stringify(sortie);
}

export default async ({ page, ecrire, args }) => {
  const [mode = 'mesure', nos = '0,2', graine = '7'] = args;
  const p = await page(600, 600);
  const r = JSON.parse(await p.ev(`(${banc})('${mode}', [${nos}], ${+graine})`));
  if (mode === 'biais') ecrire(`biais_${nos.replaceAll(',', '_')}_${graine}.json`, JSON.stringify(r));
  else {
    console.log('mm : moyenne, 95e centile, nez, mâchoire, joues, menton');
    for (const t of r) {
      console.log('tête', t.no, '|', t.ms, 'ms |', t.vues);
      console.log('   coupe', t.coupe, '| oreilles vraies', JSON.stringify(t.vraies), '| lues', JSON.stringify(t.lues));
      for (const k of Object.keys(t).filter((q) => Array.isArray(t[q])))
        console.log('  ', k.padEnd(13), t[k].join('  '));
    }
  }
  console.log('erreurs', JSON.stringify(p.err));
};
