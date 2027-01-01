/* Chargement des corps, animations et images. */
import * as THREE from 'three';
import { charge } from '../../scan/repere.js';
import { lireSuivi, lu } from '../chargement.js';
import { lireBase } from '../mm.js';
import { carteVisage } from './visage.js';

const F32 = { i8: Int8Array, f32: Float32Array, u16: Uint16Array, u8: Uint8Array, i16: Int16Array };

let D = null,
  AN = null,
  TX = {},
  PAS = null;

const bin = async (u) => {
  const s = atob((await lireSuivi(u)).base64),
    y = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) y[i] = s.charCodeAt(i);
  const b = y.buffer;
  const n = new DataView(b).getUint32(0, true);
  return { h: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), b, o: 4 + n };
};

const tex = (u, srgb) =>
  new Promise((ok, ko) =>
    new THREE.TextureLoader().load(
      u,
      (t) => {
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        ok(t);
      },
      undefined,
      ko,
    ),
  );

export async function loadPlayers(base = '') {
  await carteVisage(base);
  const names = ['skin_a.jpg', 'skin_b.jpg', 'skin_c.jpg', 'skin_d.jpg', 'kit_n.jpg', 'skin_n.jpg', 'shoe.jpg', 'kit_f.png'];
  const pas = charge('../donnees/pas.json', (n) => lu('pas.json', n)).catch((e) => {
    console.warn('pas', e);
    return null;
  });
  const main = lireSuivi(base + 'donnees/main.json');
  const drape = lireSuivi(base + 'donnees/drape.json');
  const r = await Promise.all([
    bin(base + 'donnees/players.json'),
    bin(base + 'donnees/anims.json'),
    ...names.map((n) => tex(base + 'donnees/tex/' + n, !/_n\.|shoe/.test(n))),
  ]);
  D = r[0];
  const A = r[1];
  names.forEach((n, i) => (TX[n.split('.')[0]] = r[i + 2]));
  AN = {};
  for (const k in A.h.clips) {
    const c = A.h.clips[k];
    AN[k] = {
      ...c,
      q: new Int16Array(A.b, A.o + c.q, c.n * A.h.bones.length * 4),
      p: new Int16Array(A.b, A.o + c.p, c.n * 3),
    };
  }
  {
    const u = await pas;
    if (u) PAS = lireBase(u, D.h.bones, D.h.chars.a_s.joints);
  }
  D.geo = {};
  D.main = await main;
  D.drape = await drape;
}

const arr = (a) => new F32[a[2]](D.b, D.o + a[0], a[1]);

const BI = (n) => D.h.bones.indexOf(n);

export { AN, BI, D, PAS, TX, arr };
