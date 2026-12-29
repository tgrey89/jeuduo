/* Mèches posées sur le crâne. */
import * as THREE from 'three';
import { points } from '../../scan/visage.js';
import { LONGS, STYLES, longues, meches } from '../cheveux.js';
import { BI, D } from './donnees.js';
import { geo } from './corps.js';
import { COUPES, coiffer } from './coiffure.js';
import { bord, lisi } from './calculs.js';
import { CARTE } from './visage.js';

/* Géométrie des mèches, attachée au squelette. k : coupe, ou réglages de mèches. */
function geoMeches(o, k, ech, part, si, sw) {
  const lg = LONGS[k],
    q = lg ? longues(o, lg, ech, part) : meches(o, STYLES[k] || k, ech, part),
    m = q.h.length,
    a = new Uint8Array(m * 4),
    b = new Uint8Array(m * 4),
    g = new THREE.BufferGeometry();
  for (let i = 0; i < m; i++) {
    if (lg) {
      /* sous la mâchoire, la chevelure repose sur le cou puis le dos */ const y = q.pos[i * 3 + 1],
        c = lisi(y, o.yh - (lg.long && lg.long < 25 ? 0.15 : 0.11), o.yh - 0.02, 0, 1),
        t = lisi(y, o.yn - 0.06, o.yn + 0.05, 0, 1),
        x = q.src[i] < 0 ? Math.max(c, 0.55) : c;
      a[i * 4] = BI('Head');
      a[i * 4 + 1] = BI('Neck');
      a[i * 4 + 2] = BI('Spine2');
      const w = Math.round(255 * x),
        n = Math.round((255 - w) * t);
      b[i * 4] = w;
      b[i * 4 + 1] = n;
      b[i * 4 + 2] = 255 - w - n;
      continue;
    }
    for (let k = 0; k < 4; k++) {
      a[i * 4 + k] = si[q.src[i] * 4 + k];
      b[i * 4 + k] = sw[q.src[i] * 4 + k];
    }
  }
  if (q.bal) g.setAttribute('hb', new THREE.BufferAttribute(q.bal, 1));
  for (const [k, x, z, o] of [
    ['position', q.pos, 3],
    ['normal', q.nor, 3],
    ['tg', q.tan, 3],
    ['uv', q.uv, 2],
    ['hh', q.h, 1],
    ['hv', q.v, 1],
    ['skinIndex', a, 4],
    ['skinWeight', b, 4, true],
  ])
    g.setAttribute(k, new THREE.BufferAttribute(x, z, !!o));
  g.setIndex(q.idx);
  g.userData.src = q.src;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.6);
  return g;
}

function mechesCorps(g, k, part) {
  const at = g.attributes,
    T = at.tc.array,
    s = COUPES[k],
    dens = (i) =>
      T[i * 4 + 1] <= 0.1
        ? 0
        : lisi(T[i * 4 + 1] - bord([T[i * 4], T[i * 4 + 1], T[i * 4 + 2]]) - s.ligne, -0.03, 0.05, 0, 1) * T[i * 4 + 3];
  const L = points(at.position.array, CARTE),
    S = L[10 * 3 + 1] - L[152 * 3 + 1];
  return geoMeches(
    { pos: at.position.array, nor: at.normal.array, tc: T, idx: g.index.array, dens },
    k,
    S / 18.5,
    part,
    at.skinIndex.array,
    at.skinWeight.array,
  );
}

function couches(bk, k) {
  const q = bk + k + 'poil';
  if (!D.geo[q] && STYLES[k]) {
    const g = geo(bk, 'skin'),
      h = mechesCorps(g, k, 0.62);
    h.userData.low = mechesCorps(g, k, 0.22);
    D.geo[q] = h;
  }
  if (!D.geo[q]) {
    const g = geo(bk, 'skin'),
      h = coiffer(g, k, k === 'r' ? 4 : 15);
    h.userData.low = coiffer(g, k, k === 'r' ? 2 : 5);
    D.geo[q] = h;
  }
  return D.geo[q];
}

export { couches, geoMeches };
