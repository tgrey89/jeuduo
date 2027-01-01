/* Masques des cheveux et de la tête dans chaque vue gardée : c'est ce qui donne le crâne, les joues et l'implantation, là où
   le repère du visage ne place aucun point. Moteur : MediaPipe Image Segmenter (Google, Apache 2.0), exécuté dans la page. */
import { SCAN_MASQUES } from '../jeu/reglages/scan.js';
import { charge } from './repere.js';

const ici = new URL('.', import.meta.url).href;
const { COTE, CADRE, HAUT, ECLAT } = SCAN_MASQUES;

async function lecteur(V, wasm, nom) {
  const modele = new Uint8Array(await (await fetch(ici + nom)).arrayBuffer());
  self.Module = { wasmBinary: wasm.buffer };
  const dessin = document.createElement('canvas');
  const s = await V.ImageSegmenter.createFromOptions(
    { wasmLoaderPath: ici + 'moteur.js', wasmBinaryPath: ici + 'moteur.wasm' },
    {
      baseOptions: { modelAssetBuffer: modele, delegate: 'CPU' },
      canvas: dessin,
      runningMode: 'IMAGE',
      outputCategoryMask: false,
      outputConfidenceMasks: true,
    },
  );
  return {
    lire(image) {
      const r = s.segment(image);
      const m = r.confidenceMasks[r.confidenceMasks.length - 1];
      const d = Uint8Array.from(m.getAsFloat32Array(), (x) => x * 255);
      r.close();
      return d;
    },
    fermer() {
      s.close();
      const g = dessin.getContext('webgl2') || dessin.getContext('webgl');
      g?.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

/* Carré autour de la tête, cheveux compris : le lecteur est bien plus fin sur une tête qui remplit l'image. */
function cadrer(v) {
  let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9];
  for (let i = 0; i < 468; i++) {
    x0 = Math.min(x0, v.p[i * 3]);
    x1 = Math.max(x1, v.p[i * 3]);
    y0 = Math.min(y0, v.p[i * 3 + 1]);
    y1 = Math.max(y1, v.p[i * 3 + 1]);
  }
  const cote = (y1 - y0) * CADRE;
  const plein = document.createElement('canvas');
  plein.width = v.img.width;
  plein.height = v.img.height;
  plein.getContext('2d').putImageData(v.img, 0, 0);
  const c = document.createElement('canvas');
  c.width = c.height = COTE;
  const [x, y] = [(x0 + x1) / 2 - cote / 2, (y0 + y1) / 2 - cote * HAUT];
  c.getContext('2d').drawImage(plein, x, y, cote, cote, 0, 0, COTE, COTE);
  plein.width = plein.height = 1;
  return { c, x, y, k: COTE / cote, n: COTE };
}

/* Ajoute à chaque vue v.masques = { x, y, k, n, cheveux, tete } : origine et échelle du carré dans l'image, puis 0 à 255. */
export async function lireMasques(vues) {
  const V = await import('./vision.js');
  const wasm = await charge('moteur.json', () => {});
  const cadres = vues.map(cadrer);
  for (const [nom, fichier] of [
    ['cheveux', 'hair.tflite'],
    ['tete', 'selfie.tflite'],
  ]) {
    /* un seul lecteur ouvert à la fois : la mémoire d'un téléphone ne tient pas les deux */
    const l = await lecteur(V, wasm, fichier);
    cadres.forEach((q) => (q[nom] = l.lire(q.c)));
    l.fermer();
  }
  vues.forEach((v, k) => {
    const { c, ...m } = cadres[k];
    c.width = c.height = 1;
    v.masques = m;
  });
}

/* Valeur d'un masque (0 à 1) au pixel (x, y) de l'image de la vue. */
export function auMasque(m, d, x, y) {
  const u = (x - m.x) * m.k - 0.5;
  const w = (y - m.y) * m.k - 0.5;
  if (u < 0 || w < 0 || u >= m.n - 1 || w >= m.n - 1) return 0;
  const [i, j] = [u | 0, w | 0];
  const [a, b] = [u - i, w - j];
  const o = j * m.n + i;
  return ((d[o] * (1 - a) + d[o + 1] * a) * (1 - b) + (d[o + m.n] * (1 - a) + d[o + m.n + 1] * a) * b) / 255;
}

/* Couleur des cheveux : moyenne en lumière vraie de la moitié la plus claire du masque, les creux d'ombre faussent le reste.
   Les reflets d'une lampe ou du soleil sont d'abord écartés : ils sont blancs, des cheveux bruns étaient lus gris clair. */
export function teinteCheveux(v) {
  const m = v.masques;
  if (!m) return null;
  const lus = [];
  for (let j = 0; j < m.n; j++)
    for (let i = 0; i < m.n; i++) {
      if (m.cheveux[j * m.n + i] < 215) continue;
      const [x, y] = [Math.round(m.x + (i + 0.5) / m.k), Math.round(m.y + (j + 0.5) / m.k)];
      if (x < 0 || y < 0 || x >= v.img.width || y >= v.img.height) continue;
      const o = (y * v.img.width + x) * 4;
      lus.push([v.img.data[o], v.img.data[o + 1], v.img.data[o + 2]]);
    }
  if (lus.length < 80) return null;
  const vraie = (c) => (Math.pow(c[0] / 255, 2.2) + Math.pow(c[1] / 255, 2.2) + Math.pow(c[2] / 255, 2.2)) / 3;
  const clartes = lus.map(vraie).sort((a, b) => a - b);
  const reflet = clartes[clartes.length >> 1] * ECLAT;
  const mats = lus.filter((c) => vraie(c) <= reflet);
  mats.sort((a, b) => b[0] + b[1] + b[2] - a[0] - a[1] - a[2]);
  const clairs = mats.slice(Math.floor(mats.length * 0.1), Math.floor(mats.length * 0.6));
  return [0, 1, 2].map((k) => {
    const s = clairs.reduce((t, c) => t + Math.pow(c[k] / 255, 2.2), 0) / clairs.length;
    return Math.pow(s, 1 / 2.2) * 255;
  });
}
