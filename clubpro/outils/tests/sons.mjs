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
const NOMS_INTERNES = ['passe', 'tir', 'sifc', 'sif2', 'siff', 'sifl', 'amb', 'tension', 'pluie', 'ooh', 'appl'];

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
