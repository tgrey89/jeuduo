/* Poils de barbe en relief : mêmes mèches que les cheveux, semées sur les zones de scan/barbe.js. */
import * as THREE from 'three';
import { couverture } from '../../scan/barbe.js';
import { doux } from '../../scan/calculs.js';
import { geoMeches } from './meches.js';

const SEMIS = { n: 15000, jit: 0.34 }; // brins sur une barbe entière, désordre
const LARGE = { fin: 0.09, gros: 0.2 }; // cm : largeur des brins d'une barbe de trois jours, d'une barbe d'un centimètre
const RACINE = 0.8; // clarté minimale à la base : un poil court et sombre ferait un point noir
const PEU = 0.6; // cm : une barbe plus courte ne se voit pas de loin, l'ombre peinte suffit
const ECLAT = 0.45; // clarté ajoutée aux poils courts, que la lumière traverse

/* Sens des poils : la moustache part sur les côtés, le reste descend. */
const sens = (p) => {
  const m = doux(-4.2, -3.2, p[1]) * (1 - doux(3, 3.8, Math.abs(p[0])));
  return [0.4, Math.max(-1, Math.min(1, p[0] * 1.2)) * (0.1 + 0.65 * m), -0.9 + 0.35 * m, 0.12];
};

function style(b) {
  const pointe = b.pointe || 1;
  return {
    ...SEMIS,
    lar: LARGE.fin + (LARGE.gros - LARGE.fin) * Math.min(1, b.long),
    seg: b.long * pointe > 1.6 ? 5 : b.long > 0.6 ? 2 : 1,
    haut: b.long,
    mil: b.long,
    bas: b.long,
    bord: 0.45,
    gr: b.long > 0.9 ? 0.5 : 0.15,
    maille: 0.5,
    touffe: b.long > 0.9 ? 0.25 : 0.1,
    /* poils trop rares : des points isolés sur la joue ; l'ombre peinte suffit */
    masque: (p) => {
      const q = couverture(b, ...p);
      return q * doux(0.12, 0.4, q);
    },
    longueur: (p) => 1 + (pointe - 1) * (1 - doux(1, 5, Math.abs(p[0]))) * (1 - doux(-6.2, -4.6, p[1])),
    dir: sens,
  };
}

/* t : { M, pos, nor, si, sw, ech, part, sourire } ; sourire : déplacement de chaque sommet quand le joueur sourit */
export function geoBarbe(b, t) {
  const { M } = t,
    ref = new Float32Array(M.n * 4),
    d = new Float32Array(M.n);
  for (let i = 0; i < M.n; i++) {
    const p = [M.pos[i * 3], M.pos[i * 3 + 1], M.pos[i * 3 + 2]];
    ref.set(p, i * 4);
    d[i] = couverture(b, ...p) ? 1 : 0;
  }
  const o = { pos: t.pos, nor: t.nor, tc: ref, idx: M.peau, dens: (i) => d[i] },
    fait = (part) => {
      const g = geoMeches(o, style(b), t.ech, part, t.si, t.sw),
        src = g.userData.src,
        m = new Float32Array(src.length * 3);
      src.forEach((s, i) => m.set(t.sourire.subarray(s * 3, s * 3 + 3), i * 3));
      g.morphAttributes.position = [new THREE.BufferAttribute(m, 3)];
      g.morphTargetsRelative = true;
      const h = g.attributes.hh.array,
        base = RACINE * (1 - 0.7 * doux(0.5, 1.1, b.long));
      for (let i = 0; i < h.length; i++) h[i] = base + (1 - base) * h[i];
      const v = g.attributes.hv.array,
        eclat = 1 + ECLAT * (1 - doux(0.35, 1, b.long));
      for (let i = 0; i < v.length; i++) v[i] *= eclat;
      return g;
    },
    g = fait(t.part);
  g.userData.low = fait(b.long * (b.pointe || 1) > PEU ? 0.12 : 0);
  return g;
}
