/* Sons : tout se décode, chaque nom demandé par le code existe, boucles sans raccord, niveaux tenus.
   node vue.mjs sons.mjs <sortie> */
const OCTETS_MAX = 2 * 1024 * 1024;
const CRETE_MAX = 1.1; // le mp3 dépasse un peu 1 ; le navigateur garde ces valeurs, le compresseur final les ramène
const ECART_FAMILLE_DB = 7;
/* Le bruit du mp3 abaisse un peu la ressemblance ; un décalage d'une milliseconde la ferait tomber sous 0,3. */
const RESSEMBLANCE_MIN = 0.85;
const SAUT_NIVEAU_DB = 3;
const TIRAGES = 200;
/* Noms demandés à l'intérieur de son.js, que la lecture du code ne trouve pas. */
const NOMS_INTERNES = [
  'passe',
  'tir',
  'sifc',
  'sif2',
  'siff',
  'sifl',
  'amb',
  'tension',
  'pluie',
  'ooh',
  'appl',
  'controle',
  'tete',
];

/* Chocs du terrain, tels qu'ils sortent du vrai son.js (volume, coupure, écho, compresseur, plafond) : appel, puis plafonds.
   aigu : part de l'énergie au-dessus de 1000 Hz, en % ; vif : niveau entre 2000 et 6000 Hz, en dB ;
   double : force de ce qui revient 65 à 130 ms après le coup, au-dessus de 450 Hz (ce qu'un téléphone rend), en dB sous le coup ;
   sans objet pour deux corps, dont le choc dure. */
const CHOCS = {
  'passe courte': { famille: 'passe', appel: "frappe(8, 0, 0, 'pass')", aigu: 0.6, vif: -62, double: -20 },
  'passe forte': { famille: 'passe', appel: "frappe(22, 0, 0, 'pass')", aigu: 0.6, vif: -55, double: -20 },
  tir: { famille: 'tir', appel: "frappe(24, 0, 0, 'shot')", aigu: 3, vif: -40, double: -16 },
  controle: { famille: 'controle', appel: "frappe(4, 0, 0, 'geste')", aigu: 0.6, vif: -65, double: -22 },
  tete: { famille: 'tete', appel: "frappe(15, 0, 0, 'tete')", aigu: 2, vif: -50, double: -20 },
  rebond: { famille: 'rebond', appel: "at('rebond', 0, 0, 0.7)", aigu: 1, vif: -60, double: -20 },
  gants: { famille: 'gants', appel: "at('gants', 0, 0)", aigu: 3, vif: -45, double: -17 },
  corps: { famille: 'corps', appel: "at('corps', 0, 0)", aigu: 1, vif: -55 },
};
const ECART_TIR_PASSE_DB = 5; // un tir s'entend nettement plus qu'une passe courte
const ECART_TIR_CENTRE = 1.2; // et n'est pas plus aigu : rapport des hauteurs moyennes
const ESPACE_S = 1.2; // entre deux chocs du rendu

/* Rend hors ligne les variantes de chaque choc et les mesure. L'horloge du contexte est tenue à la main. */
const RENDU = `(async () => {
  const cas = ${JSON.stringify(CHOCS)};
  const espace = ${ESPACE_S};
  const freq = 32000;
  const { AudioContext: vraiContexte } = window;
  const hasard = Math.random;
  const cles = Object.keys(await (await fetch('donnees/sons.json')).json());
  const plan = [];
  for (const [nom, c] of Object.entries(cas)) {
    for (const k of cles.filter((n) => n.replace(/[0-9]$/, '') === c.famille)) plan.push({ nom, k, appel: c.appel });
  }
  let ctx;
  let heure = 0;
  window.AudioContext = function () {
    ctx = new OfflineAudioContext(2, freq * (plan.length + 1) * espace, freq);
    ctx.resume = () => Promise.resolve();
    Object.defineProperty(ctx, 'currentTime', { get: () => heure });
    return ctx;
  };
  Math.random = () => 0.5;
  const { son } = await import('./jeu/son.js?rendu=' + performance.now());
  son.start();
  while (!son.ok) await new Promise((r) => setTimeout(r, 20));
  son.cam = { matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 8, 14, 1] } };
  const demandes = [];
  plan.forEach((p, i) => {
    heure = 0.5 + i * espace;
    son.variante = (n) => (demandes.push(n), cles.includes(p.k) && n === p.k.replace(/[0-9]$/, '') ? p.k : n + '0');
    p.joue = new Function('son', 'return son.' + p.appel);
    p.joue(son);
    p.demande = demandes[demandes.length - 1];
  });
  const b = await ctx.startRendering();
  window.AudioContext = vraiContexte;
  Math.random = hasard;
  const g = b.getChannelData(0);
  const d = b.getChannelData(1);
  const db = (e) => 10 * Math.log10(e + 1e-14);
  return plan.map((p, i) => {
    const de = Math.round((0.45 + i * espace) * freq);
    const x = Array.from({ length: 0.4 * freq }, (_, n) => (g[de + n] + d[de + n]) / 2);
    const crete = Math.max(...x.map(Math.abs));
    const debut = Math.max(0, x.findIndex((v) => Math.abs(v) > 0.02 * crete));
    const coup = x.slice(debut, debut + 0.14 * freq);
    const PAS = 20;
    let total = 0;
    let aigu = 0;
    let vif = 0;
    let centre = 0;
    for (let f = 40; f <= 8000; f += PAS) {
      let re = 0;
      let im = 0;
      const w = (2 * Math.PI * f) / freq;
      for (let n = 0; n < coup.length; n++) {
        re += coup[n] * Math.cos(w * n);
        im += coup[n] * Math.sin(w * n);
      }
      const e = re * re + im * im;
      total += e;
      centre += f * e;
      if (f >= 1000) aigu += e;
      if (f >= 2000 && f < 6000) vif += e;
    }
    const echelle = (2 * PAS) / freq / (0.05 * freq); // énergie ramenée à 50 ms
    const a = Math.exp((-2 * Math.PI * 450) / freq);
    let bas = 0;
    let bas2 = 0;
    const haut = x.map((v) => {
      bas = a * bas + (1 - a) * v;
      const h = v - bas;
      bas2 = a * bas2 + (1 - a) * h;
      return h - bas2;
    });
    const fenetre = 0.005 * freq;
    const force = (t0, t1) => {
      let m = 0;
      for (let n = debut + t0 * freq; n < debut + t1 * freq; n += fenetre) {
        m = Math.max(m, haut.slice(n, n + fenetre).reduce((s, v) => s + v * v, 0));
      }
      return db(m);
    };
    return {
      nom: p.nom,
      k: p.k,
      demande: p.demande,
      aigu: (100 * aigu) / total,
      vif: db(vif * echelle),
      niveau: db(total * echelle),
      centre: centre / total,
      double: force(0.065, 0.13) - force(0, 0.05),
    };
  });
})()`;

/* Un claquement, un écho qui double le coup, un tir pris pour une passe : tout ce qui a été signalé en v51 et en v93. */
function verifierChocs(mesures, verifier) {
  const par = {};
  for (const m of mesures) (par[m.nom] ||= []).push(m);
  const moyenne = (nom, c) => par[nom].reduce((s, m) => s + m[c], 0) / par[nom].length;
  for (const [nom, c] of Object.entries(CHOCS)) {
    if (!par[nom]) {
      verifier(false, `aucun son pour ${nom}`);
      continue;
    }
    const pire = (cle) => Math.max(...par[nom].map((m) => m[cle]));
    console.log(
      `choc ${nom.padEnd(12)} x${par[nom].length} niveau ${moyenne(nom, 'niveau').toFixed(1)} dB,`,
      `centre ${moyenne(nom, 'centre').toFixed(0)} Hz, au pire : aigu ${pire('aigu').toFixed(2)} %,`,
      `vif ${pire('vif').toFixed(1)} dB, double ${pire('double').toFixed(1)} dB`,
    );
    for (const cle of ['aigu', 'vif', 'double']) {
      if (c[cle] === undefined) continue;
      verifier(pire(cle) <= c[cle], `${nom} claque : ${cle} ${pire(cle).toFixed(2)} pour ${c[cle]} au plus`);
    }
    const autre = par[nom].find((m) => m.demande !== c.famille);
    verifier(!autre, `${nom} joue ${autre && autre.demande}`);
  }
  if (!par.tir || !par['passe courte']) return;
  const ecart = moyenne('tir', 'niveau') - moyenne('passe courte', 'niveau');
  verifier(ecart >= ECART_TIR_PASSE_DB, `tir seulement ${ecart.toFixed(1)} dB au-dessus d'une passe courte`);
  const rapport = moyenne('tir', 'centre') / moyenne('passe courte', 'centre');
  verifier(rapport <= ECART_TIR_CENTRE, `tir plus aigu qu'une passe : ${rapport.toFixed(2)}`);
}

/* Écoute ce qui part vers le haut-parleur, après le compresseur. */
const ESPION = `{
  const relier = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (cible, ...reste) {
    if (cible instanceof AudioDestinationNode && this.context instanceof AudioContext) {
      const a = this.context.createAnalyser();
      a.fftSize = 4096;
      relier.call(this, a);
      const t = new Float32Array(4096);
      window.__crete = 0;
      setInterval(() => {
        a.getFloatTimeDomainData(t);
        for (const v of t) window.__crete = Math.max(window.__crete, Math.abs(v));
      }, 30);
    }
    return relier.call(this, cible, ...reste);
  };
}`;

const MESURE = `(async () => {
  const { BOUCLE } = await import('./jeu/son.js');
  const texte = await (await fetch('donnees/sons.json')).text();
  const sons = {};
  const o = new OfflineAudioContext(1, 32000, 32000);
  for (const [k, v] of Object.entries(JSON.parse(texte))) {
    const b = await o.decodeAudioData(Uint8Array.from(atob(v), (c) => c.charCodeAt(0)).buffer);
    const x = b.getChannelData(0);
    let crete = 0;
    let somme = 0;
    for (let c = 0; c < b.numberOfChannels; c++) {
      for (const e of b.getChannelData(c)) {
        crete = Math.max(crete, Math.abs(e));
        somme += e * e;
      }
    }
    const s = { duree: b.duration, voies: b.numberOfChannels, crete };
    s.db = 10 * Math.log10(somme / (x.length * b.numberOfChannels) + 1e-12);
    if (BOUCLE[k]) {
      const n = 3200;
      const a = Math.round(0.12 * b.sampleRate);
      const f = Math.round((0.12 + BOUCLE[k]) * b.sampleRate);
      const energie = (i) => x.subarray(i, i + n).reduce((t, e) => t + e * e, 1e-12);
      let croise = 0;
      for (let i = 0; i < n; i++) croise += x[a + i] * x[f + i];
      s.ressemblance = croise / Math.sqrt(energie(a) * energie(f));
      s.saut = 10 * Math.log10(energie(a) / energie(f - n));
      s.reste = b.duration - 0.12 - BOUCLE[k];
    }
    sons[k] = s;
  }
  return { octets: texte.length, sons };
})()`;

function nomsDemandes(code) {
  const noms = new Set();
  for (const m of code.matchAll(/son\.(?:at|foule|play)\(([^,]*),/g)) {
    for (const n of m[1].matchAll(/'([^']+)'/g)) noms.add(n[1]);
  }
  return noms;
}

export default async ({ page }) => {
  const p = await page(844, 390, null, ESPION);
  const fautes = [];
  const verifier = (vrai, texte) => vrai || fautes.push(texte);
  const { octets, sons } = await p.ev(MESURE);
  const cles = Object.keys(sons);
  verifier(octets <= OCTETS_MAX, `poids ${octets}`);

  const familles = {};
  for (const k of cles) (familles[k.replace(/\d$/, '')] ||= []).push(k);
  for (const k of cles) {
    const s = sons[k];
    verifier(s.crete <= CRETE_MAX && s.crete > 0.2, `crête de ${k} : ${s.crete.toFixed(2)}`);
    verifier(s.duree > 0.15 && s.duree < 30, `durée de ${k} : ${s.duree.toFixed(2)}`);
    if (s.saut === undefined) continue;
    console.log(
      `boucle ${k} : ressemblance ${s.ressemblance.toFixed(4)}, écart au raccord ${s.saut.toFixed(1)} dB,`,
      `reste ${s.reste.toFixed(2)} s`,
    );
    verifier(s.ressemblance > RESSEMBLANCE_MIN, `raccord de ${k}`);
    verifier(Math.abs(s.saut) < SAUT_NIVEAU_DB && s.reste > 0.1, `niveau ou longueur au raccord de ${k}`);
  }
  for (const [f, l] of Object.entries(familles)) {
    const db = l.map((k) => sons[k].db);
    const c = Math.max(...l.map((k) => sons[k].crete));
    console.log(
      `${f.padEnd(8)} x${l.length}  ${db.map((v) => v.toFixed(1)).join(' ')} dB  crête ${c.toFixed(2)}`,
      ` ${l.map((k) => sons[k].duree.toFixed(1)).join(' ')} s`,
    );
    verifier(Math.max(...db) - Math.min(...db) < ECART_FAMILLE_DB, `niveaux inégaux : ${f}`);
  }

  verifierChocs(await p.ev(RENDU), verifier);

  /* le code qui demande des sons : tous les fichiers de l'assemblage chargés par la page */
  const code = await p.ev(`(async () => {
    const dossiers = ['/partie/', '/affichage/', '/commandes/', '/menus/'];
    const adresses = performance.getEntriesByType('resource').map((r) => r.name);
    const voulus = adresses.filter((n) => dossiers.some((d) => n.includes('/jeu' + d)));
    const textes = await Promise.all(voulus.map((n) => fetch(n).then((r) => r.text())));
    return textes.join(' ');
  })()`);
  const demandes = nomsDemandes(code);
  for (const n of NOMS_INTERNES) demandes.add(n);
  for (let i = 1; i <= 6; i++) demandes.add('chant' + i);
  for (const n of demandes) verifier(sons[n] || familles[n], `son absent : ${n}`);
  console.log(`${demandes.size} noms demandés par le code, ${cles.length} sons, ${octets} octets`);

  await p.ev('__g.start(null)');
  await p.c('Runtime.evaluate', { expression: '__g.son.start()', userGesture: true });
  for (let i = 0; i < 40 && !(await p.ev('__g.son.ok')); i++) await p.attendre(250);
  verifier(await p.ev('__g.son.ok'), 'son jamais prêt');
  const repetitions = await p.ev(`(() => {
    let n = 0;
    for (const f of ['passe', 'tir', 'pas', 'ooh', 'appl', 'but', 'corps', 'rebond']) {
      for (let i = 0, a = ''; i < ${TIRAGES}; i++) {
        const b = __g.son.variante(f);
        if (b === a) n++;
        a = b;
      }
    }
    return n;
  })()`);
  verifier(repetitions === 0, `${repetitions} répétitions immédiates`);
  const doubles = await p.ev(`(() => {
    const s = __g.son;
    return ['passe', 'corps', 'poteau'].filter((n) => !s.at(n, 0, 0, 0.01) || s.at(n, 0, 0, 0.01));
  })()`);
  verifier(!doubles.length, `joués deux fois au même instant : ${doubles}`);
  const muets = await p.ev(`${JSON.stringify([...demandes])}.filter((n) => !__g.son.play(n, { v: 0.01 }))`);
  verifier(!muets.length, 'refusés par play : ' + muets);
  await p.attendre(500);
  await p.ev(`(() => {
    const s = __g.son;
    s.corner();
    s.at('poteau', 0, 0, 1.6);
    s.at('filet', 0, 0, 1.2);
    s.foule('but', 1.05);
    s.manque(0.5);
    s.manque(6);
    s.manque(0.2, 0.4);
  })()`);
  await p.attendre(3000);
  const sortie = await p.ev('[__g.son.ctx.state, window.__crete]');
  console.log(`sortie : ${sortie[0]}, crête après compresseur au pire moment ${sortie[1].toFixed(2)}`);
  verifier(sortie[0] === 'running' && sortie[1] > 0.05, 'rien ne sort');
  verifier(sortie[1] <= 1, `saturation en sortie ${sortie[1].toFixed(2)}`);
  verifier(!p.err.length, 'erreurs ' + JSON.stringify(p.err));
  if (fautes.length) throw new Error(fautes.join(' ; '));
  console.log('SONS OK');
};
