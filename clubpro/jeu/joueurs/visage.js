/* Repères du visage et peau du scan. */
import { CORPS_VISAGE } from '../reglages/corps.js';
import * as THREE from 'three';
import { JOUE, points, teinte } from '../../scan/visage.js';
import { TX } from './donnees.js';
import { geo } from './corps.js';

export const { CADRE } = CORPS_VISAGE;
const { PAUME } = CORPS_VISAGE;
let CARTE = null,
  FRONT = null;

export const carteVisage = async (base = '') => {
  if (!CARTE) {
    const i = new Image();
    i.src = base + 'scan/front.jpg';
    const [c] = await Promise.all([fetch(base + 'scan/carte.json').then((r) => r.json()), i.decode()]);
    FRONT = i;
    CARTE = c;
  }
  return CARTE;
};

const tete = (u, i) => u[i * 2] > 0.636 && u[i * 2 + 1] > 0.14 && u[i * 2 + 1] < 0.83,
  oeil = (u) => (i) => (u[i * 2] > 0.858 && u[i * 2 + 1] > 0.862 ? 1 : 0);

/* Repères utiles au scan : tête de référence du gabarit `k`. */
export function teteRef(k = 'a_s') {
  const g = geo(k, 'skin'),
    u = g.attributes.uv.array,
    pos = g.attributes.position.array,
    all = g.index.array,
    idx = [];
  for (let t = 0; t < all.length; t += 3)
    if (tete(u, all[t]) && tete(u, all[t + 1]) && tete(u, all[t + 2])) idx.push(all[t], all[t + 1], all[t + 2]);
  const xo = oeil(u);
  return {
    pos,
    uv: u,
    idx,
    tous: all,
    L: points(pos, CARTE),
    zone: (i) => tete(u, i),
    oeil: (i) => (xo(i) ? (pos[i * 3] < 0.002 ? 1 : 2) : 0),
  };
}

const lum3 = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11,
  joues = {};

const imgData = (im, n) => {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, n, n);
  return g.getImageData(0, 0, n, n);
};

function joue(k) {
  if (joues[k]) return joues[k];
  const d = imgData(TX['skin_' + k].image, 512),
    r = teteRef(),
    c = JOUE.map((i) => {
      let u = 0,
        v = 0;
      for (let q = 0; q < 3; q++) {
        const s = CARTE.tri[i * 3 + q],
          w = CARTE.poids[i * 3 + q] / 1000;
        u += r.uv[s * 2] * w;
        v += r.uv[s * 2 + 1] * w;
      }
      return teinte(d, u * 512, (1 - v) * 512, 3);
    });
  return (joues[k] = [0, 1, 2].map((q) => c.map((a) => a[q]).sort((a, b) => a - b)[3]));
}

/* Balance des blancs : une peau reste dans une bande étroite de rapports rouge/vert et bleu/vert ; on y ramène la photo entière. */
import { CORPS_TEINT } from '../reglages/corps.js';
const balance = (t) => {
  const g = Math.max(1, t[1]),
    s = Math.min(1, Math.max(0, (lum3(t) - 50) / 110)),
    r = Math.min(1.72 - 0.34 * s, Math.max(CORPS_TEINT.ROUGE_MIN, t[0] / g)),
    b = Math.min(CORPS_TEINT.BLEU_MAX, Math.max(0.6, t[2] / g)),
    q = [r * g, g, b * g],
    k = lum3(t) / lum3(q);
  return q.map((x, i) => (x * k) / Math.max(1, t[i]));
};

/* y : image de peau déjà au bon teint, 4 octets par point ; ton : teint du visage */
function calmerPaumes(y, cote, ton) {
  const limite = lum3(ton) * PAUME.CLARTE;
  for (let i = Math.round(cote * PAUME.DEPUIS) * cote * 4; i < y.length; i += 4) {
    const clarte = lum3([y[i], y[i + 1], y[i + 2]]);
    if (clarte <= limite) continue;
    const visee = limite + (clarte - limite) * PAUME.RESTE;
    for (let c = 0; c < 3; c++) {
      const propre = (y[i + c] * visee) / clarte;
      const teint = (ton[c] * visee) / lum3(ton);
      y[i + c] = propre + (teint - propre) * PAUME.TEINT;
    }
  }
}

function peauScan(f0) {
  const wb = balance(f0.ton),
    f = { ...f0, ton: f0.ton.map((x, i) => x * wb[i]) };
  const S = f.cote || 2048,
    cl = Math.min(1, 176 / lum3(f.ton)) * (1 + (f.clair || 0) * 0.25),
    k = 'abcd'
      .split('')
      .sort((a, b) => Math.abs(lum3(joue(a)) - lum3(f.ton)) - Math.abs(lum3(joue(b)) - lum3(f.ton)))[0],
    b = joue(k),
    nu = document.createElement('canvas'),
    nx = ((nu.width = nu.height = 1024), nu.getContext('2d', { willReadFrequently: true }));
  nx.drawImage(TX['skin_' + k].image, 0, 0, 1024, 1024);
  nx.drawImage(FRONT, 'abcd'.indexOf(k) * 100, 0, 100, 180, 790, 440, 100, 180);
  const d = nx.getImageData(0, 0, 1024, 1024),
    y = d.data,
    g = [0, 1, 2].map((c) => (f.ton[c] / b[c]) * cl);
  for (let i = 0; i < y.length; i += 4) {
    y[i] *= g[0];
    y[i + 1] *= g[1];
    y[i + 2] *= g[2];
  }
  calmerPaumes(
    y,
    1024,
    f.ton.map((v) => v * cl),
  );
  const q = document.createElement('canvas');
  q.width = q.height = 1024;
  q.getContext('2d').putImageData(d, 0, 0);
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(q, 0, 0, S, S);
  const e = TX['skin_' + (f.yeux === 'd' || (f.yeux === 'p' && f.ib) ? 'd' : 'a')].image,
    n = e.width;
  x.drawImage(e, n * 0.858, 0, n * 0.142, n * 0.138, S * 0.858, 0, S * 0.142, S * 0.138);
  if (f.yeuxImg && f.yeux === 'p') x.drawImage(f.yeuxImg, S * 0.858, 0, S * 0.142, S * 0.138);
  if (f.img) {
    const w = CADRE[2] * S,
      h = CADRE[3] * S,
      t = document.createElement('canvas');
    t.width = f.img.width;
    t.height = f.img.height;
    const z = t.getContext('2d', { willReadFrequently: true });
    z.drawImage(f.img, 0, 0);
    {
      const a = z.getImageData(0, 0, t.width, t.height),
        q = a.data;
      for (let i = 0; i < q.length; i += 4) {
        q[i] *= wb[0];
        q[i + 1] *= wb[1];
        q[i + 2] *= wb[2];
      }
      z.putImageData(a, 0, 0);
    }
    if (cl !== 1) {
      z.globalCompositeOperation = 'source-atop';
      z.fillStyle = cl > 1 ? `rgba(255,255,255,${Math.min(0.3, (cl - 1) * 0.6)})` : `rgba(0,0,0,${1 - cl})`;
      z.fillRect(0, 0, t.width, t.height);
    }
    x.drawImage(t, CADRE[0] * S, CADRE[1] * S, w, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export { CARTE, balance, imgData, lum3, peauScan, tete };
