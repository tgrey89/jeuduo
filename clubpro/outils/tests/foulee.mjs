/* Foulée en ligne droite, ballon au pied : images de face, de profil et de dos, et mesures du corps comparées à un vrai coureur.
   node vue.mjs foulee.mjs <sortie> [vitesses en m/s] [profil] [visage : a à h hommes, i à p femmes] */
/* Limites d'une course humaine : [mesure, quantile (0 bas, 1 milieu, 2 haut), mini, maxi] */
const LIMITES = [
  ['buste avant', 1, 2, 18],
  ['buste côté', 2, -1, 6],
  ['épaules', 2, 3, 17],
  ['coude', 0, 65, 130],
  ['coude', 2, 80, 130],
  ['main dehors', 0, 5, 30], // en dessous, les mains se croisent devant le ventre
  ['main avant', 0, -40, -8],
  ['main avant', 2, 18, 45],
  ['pied dehors', 0, 2, 15], // en dessous, les pieds se croisent
];
/* [m/s, pas par minute mini, maxi] pour un bassin à BASSIN_CM : au-dessus, le joueur mouline.
   Des jambes plus courtes font des pas plus fréquents, selon la racine de leur longueur, comme un pendule. */
const BASSIN_CM = 90;
const COURSE_MS = 2.8; // en dessous il marche : mesures données, sans verdict
const CADENCES = [
  [3, 140, 185],
  [4.2, 145, 200],
  [5.6, 165, 245],
  [7.5, 200, 285],
];
function mesure(vitesses, profil) {
  const G = window.__g;
  const { R } = G;
  const rendu = R.render;
  const cote = 230;
  const colonnes = 8;
  const VUES = [
    ['face', 0, 6],
    ['profil', 6, 0],
    ['dos', 0, -6],
  ];
  window.__hold = 1;
  R.render = () => {};
  G.start(null);
  for (let i = 0; i < 20; i++) G.tick(1 / 60);
  R.setPixelRatio(1);
  R.setSize(cote, cote * 1.3, false);
  const cam = G.cam3.clone();
  Object.assign(cam, { fov: 21, aspect: 1 / 1.3 });
  cam.updateProjectionMatrix();
  const figs = G.figs();
  figs.forEach((f) => f.root.position.set(0, -50, 0));
  const f = figs[G.w.players.indexOf(G.w.human)];
  f.detail(true);
  /* style moyen du profil : l'écart propre à chaque joueur est tiré au sort, le verdict changerait d'une fois à l'autre */
  const hasard = Math.random;
  Math.random = () => 0.5;
  f.allure = new f.allure.constructor(profil);
  Math.random = hasard;
  const planche = document.createElement('canvas');
  planche.width = cote * colonnes;
  planche.height = cote * 1.3 * VUES.length * vitesses.length;
  const g = planche.getContext('2d');
  g.font = '14px sans-serif';
  const V = cam.position.constructor;
  const place = (os) => f.bn[os].getWorldPosition(new V());
  const deg = (r) => (r * 180) / Math.PI;
  const angle = (a, b, c) => deg(a.clone().sub(b).angleTo(c.clone().sub(b)));
  const lignes = [];
  const releves = [];
  vitesses.forEach((v, r) => {
    const m = {};
    const note = (nom, x) => (m[nom] = m[nom] || []).push(x);
    const s = { x: 0, z: 0, vx: 0, vz: v, ix: 0, iz: v, fx: 0, fz: 1, porte: true };
    const prises = new Set();
    const croise = []; // images où une cuisse dépasse l'autre : une par pas
    let devant = 0;
    f.act = null;
    f.yaw = 0;
    f.wm = 0;
    if (f.mm) f.mm.i = -1;
    let vues = 0;
    for (let i = -90; i < 240; i++) {
      s.z += v / 60;
      Object.assign(s, { lookX: s.x, lookZ: s.z + 1 });
      f.update(s, 1 / 60);
      if (i < 0) continue;
      prises.add(f.dbg.split('/').pop());
      f.root.updateMatrixWorld(true);
      const o = {};
      for (const c of ['Left', 'Right'])
        for (const p of ['Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase']) o[c + p] = place(c + p);
      const bassin = o.LeftUpLeg.clone().add(o.RightUpLeg).multiplyScalar(0.5);
      const epaules = o.LeftArm.clone().add(o.RightArm).multiplyScalar(0.5);
      const haut = epaules.clone().sub(bassin);
      note('buste avant', deg(Math.atan2(haut.z, haut.y)));
      note('buste côté', deg(Math.atan2(haut.x, haut.y)));
      const tour = (a, b) => deg(Math.atan2(-(a.z - b.z), a.x - b.x));
      note('épaules', tour(o.LeftArm, o.RightArm));
      note('bassin', tour(o.LeftUpLeg, o.RightUpLeg));
      note('hauteur bassin', bassin.y * 100);
      for (const [c, k] of [
        ['Left', 1],
        ['Right', -1],
      ]) {
        note('coude', 180 - angle(o[c + 'Arm'], o[c + 'ForeArm'], o[c + 'Hand']));
        note('main dehors', (o[c + 'Hand'].x - epaules.x) * k * 100);
        note('main avant', (o[c + 'Hand'].z - epaules.z) * 100);
        note('main haut', (o[c + 'Hand'].y - bassin.y) * 100);
        const bras = o[c + 'ForeArm'].clone().sub(o[c + 'Arm']);
        note('bras balance', deg(Math.atan2(bras.z, -bras.y)));
        const cuisse = o[c + 'Leg'].clone().sub(o[c + 'UpLeg']);
        note('cuisse', deg(Math.atan2(cuisse.z, -cuisse.y)));
        note('genou plié', 180 - angle(o[c + 'UpLeg'], o[c + 'Leg'], o[c + 'Foot']));
        const milieu = o[c + 'UpLeg'].x + (o[c + 'Foot'].x - o[c + 'UpLeg'].x) * 0.5;
        note('genou rentré', (milieu - o[c + 'Leg'].x) * k * 100);
        const pose1 = o[c + 'ToeBase'].y < 0.05;
        if (pose1) note('pied dehors', (o[c + 'Foot'].x - bassin.x) * k * 100);
      }
      const cote1 = Math.sign(o.LeftLeg.z - o.RightLeg.z);
      if (devant && cote1 !== devant) croise.push(i);
      devant = cote1;
      if (i % 5 === 0 && vues < colonnes) {
        VUES.forEach(([nom, dx, dz], k) => {
          cam.position.set(s.x + dx, 1.3, s.z + dz);
          cam.lookAt(s.x, 0.93, s.z);
          rendu.call(R, G.scene, cam);
          const y = (r * VUES.length + k) * cote * 1.3;
          g.drawImage(R.domElement, vues * cote, y);
          g.fillStyle = '#fff';
          g.fillText(vues ? '' : `${nom} ${v} m/s`, vues * cote + 5, y + 16);
        });
        vues++;
      }
    }
    const tri = (l, q) => [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * q)];
    const duree = (croise[croise.length - 1] - croise[0]) / (croise.length - 1) / 60;
    lignes.push(
      `== ${v} m/s : ${Math.round(60 / duree)} pas/min, ${(v * duree).toFixed(2)} m par pas, ${[...prises].join(' ')}`,
    );
    const valeurs = {};
    for (const [nom, l] of Object.entries(m)) {
      valeurs[nom] = [0.03, 0.5, 0.97].map((q) => tri(l, q));
      lignes.push(`${nom.padEnd(15)} ${valeurs[nom].map((x) => x.toFixed(0).padStart(5)).join('')}`);
    }
    releves.push({ v, pas: 60 / duree, valeurs });
  });
  R.render = rendu;
  return [planche.toDataURL('image/jpeg', 0.9), lignes.join('\n'), releves];
}

function bornes(v) {
  const i = Math.max(
    1,
    CADENCES.findIndex(([vitesse]) => v <= vitesse),
  );
  const [[va, ...a], [vb, ...b]] = [CADENCES[i - 1], CADENCES[i]];
  return a.map((x, k) => x + ((b[k] - x) * (v - va)) / (vb - va));
}

function juger({ v, pas, valeurs }) {
  if (v < COURSE_MS) return;
  const jambes = Math.sqrt(BASSIN_CM / valeurs['hauteur bassin'][2]);
  const [mini, maxi] = bornes(v).map((x) => x * jambes);
  const fautes = LIMITES.filter(([nom, q, a, b]) => !(valeurs[nom][q] >= a && valeurs[nom][q] <= b)).map(
    ([nom, q]) => `${nom} ${valeurs[nom][q].toFixed(0)}`,
  );
  if (!(pas >= mini && pas <= maxi))
    fautes.push(`${pas.toFixed(0)} pas/min hors de ${mini.toFixed(0)} à ${maxi.toFixed(0)}`);
  console.log(fautes.length ? 'RATÉ ' : 'ok   ', `course à ${v} m/s`, fautes.join(', '));
}

export default async ({ page, ecrire, args }) => {
  const [vitesses = '3.35,4.7,7.5', profil = 'finisseur', visage = 'a'] = args;
  const p = await page(600, 600, { v: 6, aide: false, heure: 'jour', len: '120', char: visage });
  const [image, texte, releves] = await p.ev(
    `(${mesure})(${JSON.stringify(vitesses.split(',').map(Number))}, '${profil}')`,
  );
  ecrire('foulee.jpg', image);
  ecrire('foulee.txt', texte);
  console.log(texte);
  releves.forEach(juger);
  console.log(p.err.length ? 'RATÉ ' : 'ok   ', 'aucune erreur', JSON.stringify(p.err));
};
