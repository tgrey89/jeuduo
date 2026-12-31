/* Tenue d'un corps : celle du gabarit de référence, déplacée comme la peau qu'elle recouvre.
   Les tenues d'origine des autres corps ont des mailles déchirées sous les bras et à l'ourlet. */
import { CORPS_HABILLAGE } from '../reglages/corps.js';

const { VOISINS, PORTEE, PASSES } = CORPS_HABILLAGE;
let LIENS = null;

/* Pour chaque point du tissu, les points de peau les plus proches qui suivent les mêmes os, et leur part. */
function lier(tissu, peau, memeZone) {
  const n = tissu.length / 3;
  const m = peau.length / 3;
  const qui = new Uint32Array(n * VOISINS);
  const part = new Float32Array(n * VOISINS);
  for (let i = 0; i < n; i++) {
    const proches = [];
    for (let j = 0; j < m; j++) {
      const x = peau[j * 3] - tissu[i * 3];
      const y = peau[j * 3 + 1] - tissu[i * 3 + 1];
      const z = peau[j * 3 + 2] - tissu[i * 3 + 2];
      const d = x * x + y * y + z * z;
      if (proches.length === VOISINS && d >= proches[VOISINS - 1][0]) continue;
      if (!memeZone(i, j)) continue;
      if (proches.length === VOISINS) proches.pop();
      const k = proches.findIndex((p) => p[0] > d);
      proches.splice(k < 0 ? proches.length : k, 0, [d, j]);
    }
    const portee = PORTEE * PORTEE + proches[0][0];
    const poids = proches.map(([d]) => Math.exp(-d / portee));
    const somme = poids.reduce((s, p) => s + p, 0);
    proches.forEach(([, j], k) => {
      qui[i * VOISINS + k] = j;
      part[i * VOISINS + k] = poids[k] / somme;
    });
  }
  return { qui, part };
}

/* Points du tissu reliés par une maille ; ceux d'une couture, confondus, ne font qu'un. */
function mailler(tissu, idx) {
  const n = tissu.length / 3;
  const chef = new Uint32Array(n);
  const vus = new Map();
  for (let i = 0; i < n; i++) {
    const cle = [0, 1, 2].map((z) => Math.round(tissu[i * 3 + z] * 5000)).join();
    if (!vus.has(cle)) vus.set(cle, i);
    chef[i] = vus.get(cle);
  }
  const lies = Array.from({ length: n }, () => new Set());
  for (let t = 0; t < idx.length; t += 3)
    for (let k = 0; k < 3; k++) {
      const a = chef[idx[t + k]];
      const b = chef[idx[t + ((k + 1) % 3)]];
      if (a === b) continue;
      lies[a].add(b);
      lies[b].add(a);
    }
  return { chef, lies: lies.map((s) => [...s]) };
}

/* Étale les déplacements de maille en maille : le tissu s'agrandit sans se plisser. */
function etaler(E, { chef, lies }) {
  let a = E;
  for (let p = 0; p < PASSES; p++) {
    const b = Float32Array.from(a);
    lies.forEach((L, i) => {
      if (!L.length) return;
      for (let z = 0; z < 3; z++) {
        let s = 0;
        for (const j of L) s += a[j * 3 + z];
        b[i * 3 + z] = (a[i * 3 + z] + s / L.length) / 2;
      }
    });
    a = b;
  }
  return a.map((_, i) => a[chef[Math.floor(i / 3)] * 3 + (i % 3)]);
}

/* Rend la tenue `tissu` (corps de référence `peau`) portée par le corps `peau2`. */
export function habiller(tissu, idx, peau, peau2, memeZone) {
  LIENS = LIENS || { ...lier(tissu, peau, memeZone), ...mailler(tissu, idx) };
  const { qui, part } = LIENS;
  const E = new Float32Array(tissu.length);
  for (let i = 0; i < tissu.length / 3; i++)
    for (let k = 0; k < VOISINS; k++) {
      const j = qui[i * VOISINS + k];
      const p = part[i * VOISINS + k];
      for (let z = 0; z < 3; z++) E[i * 3 + z] += (peau2[j * 3 + z] - peau[j * 3 + z]) * p;
    }
  return etaler(E, LIENS).map((e, i) => e + tissu[i]);
}
