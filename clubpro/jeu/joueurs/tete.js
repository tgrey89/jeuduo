/* Têtes détaillées et visages des autres joueurs. */
import * as THREE from 'three';
import { caler, deformer, normales, sortir } from '../../scan/visage.js';
import { charge } from '../../scan/repere.js';
import { lu } from '../chargement.js';
import { surCrane } from '../../scan/implantation.js';
import { LONGS, STYLES, matiereMeches } from '../cheveux.js';
import { COUPE_JOUEUR, FONDUS } from '../coupes.js';
import {
  PRETE,
  chargerTete,
  couchesCheveux,
  dessinerCils,
  formeDe,
  habillerTete,
  normales as normalesTete,
  poilTete,
  surPoints,
} from '../../scan/tete.js';
import { BI, D } from './donnees.js';
import { geo, leger } from './corps.js';
import { lisi } from './calculs.js';
import { coiffer, poil, reperer } from './coiffure.js';
import { sculpterCou } from './cou.js';
import { CARTE, balance, imgData, lum3, peauScan, tete, teteRef } from './visage.js';
import { dress, farMat, racine } from './matieres.js';
import { geoMeches } from './meches.js';
import { geoBarbe } from './pilosite.js';
import { arrondir, rondeurDe } from './corpulence.js';

/* ----- Tête réaliste (scan 2) : elle remplace la tête et le cou du gabarit ----- */
const COUPE2 = {
  g: { haut: 0.95, cote: 0.7, av: 0, ar: 0, frise: 1 },
  c: { haut: 1.3, cote: 0.36, av: 0.3, ar: 0 },
  a: { haut: 2.9, cote: 1.1, av: 0.8, ar: 0 },
  d: { haut: 2.4, cote: 0.75, av: 0, ar: 0.8 },
  b: { haut: 4.2, cote: 3.4, av: 0, ar: 0, frise: 1 },
  '': { haut: 0.12, cote: 0.1, av: 0, ar: 0 },
};

export const chargeTete = () =>
  chargerTete(charge, new URL('../../scan/', import.meta.url).href, (n) => lu('tete.json', n));

/* Une chevelure réelle est peu saturée, et sa partie claire ne dépasse pas une certaine clarté. */
const POIL = { gris: 0.14, max: 0.24 };
/* couleur lue sur une photo : l'éclairage d'intérieur la rougit, on la rend plus grise et plus claire */
const LUE = { gris: 0.2, clair: 3 };
const LUE_BARBE = 2.3;
const SOUS_PEAU = 0.6; // une barbe lue sur la photo reste plus foncée que la peau
const CHOISIE = 1.35;
function couleurPoil(c, gris = POIL.gris) {
  const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11,
    k = l > POIL.max ? POIL.max / l : 1;
  return new THREE.Color().setRGB(...c.map((x) => (x + (l - x) * gris) * k));
}

function tete2(f) {
  const wb = balance(f.ton),
    t2 = f.ton.map((x, i) => x * wb[i]),
    cl = Math.min(1, 176 / lum3(t2)) * (1 + (f.clair || 0) * 0.25),
    k = f.cheveux || '',
    t = f.teinte || [60, 46, 36],
    auto = !f.tk || f.tk === 'auto',
    tr = t.map((x, i) => (auto ? Math.max(14, x) * wb[i] * Math.max(1, cl * 0.95) : Math.max(14, x))),
    ir = f.yeux === 'd' ? [88, 118, 142] : f.yeux === 'a' ? [92, 62, 40] : f.ir,
    H = habillerTete(
      f,
      wb.map((x) => x * cl),
      tr,
      k ? { i: 0.5, t: 0.22, m: 0.6, u: 0.85 }[k] || 1 : 0.34,
      ir,
      FONDUS[k],
      f.barbeTeinte && f.barbeTeinte.map((x) => Math.max(14, x)),
    );
  const map = new THREE.CanvasTexture(H.c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const col = couleurPoil(
      tr.map((x) => Math.pow(x / 255, 2.2) * (auto ? LUE.clair : CHOISIE)),
      auto ? LUE.gris : POIL.gris,
    ),
    dt = new THREE.DataTexture(H.t, H.g, H.g, THREE.RedFormat);
  dt.magFilter = dt.minFilter = THREE.LinearFilter;
  dt.needsUpdate = true;
  const lg = !!LONGS[k],
    fem = f.sexe === 'f';
  const cc = document.createElement('canvas');
  cc.width = cc.height = 256;
  cc.getContext('2d').putImageData(new ImageData(dessinerCils(256), 256, 256), 0, 0);
  const ct = new THREE.CanvasTexture(cc);
  ct.colorSpace = THREE.SRGBColorSpace;
  ct.anisotropy = 4;
  const mt = Object.assign(new THREE.MeshStandardMaterial({ map, roughness: 0.52, metalness: 0 }), {
    userData: { tete: true },
  });
  const enPoil = (c, x) => {
      const l = c.map((v) => Math.pow(v / 255, 2.2) * x),
        clarte = (q) => q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11,
        peau = clarte(t2.map((v) => Math.pow((v * cl) / 255, 2.2)));
      return couleurPoil(f.barbeTeinte ? l : l.map((v) => v * Math.min(1, (SOUS_PEAU * peau) / clarte(l))));
    },
    b = H.barbe;
  return {
    f,
    barbe:
      b && b.long
        ? [false, true].map((loin) =>
            matiereMeches(THREE, enPoil(H.poilBarbe, f.barbeTeinte ? CHOISIE : LUE_BARBE), loin, true, false),
          )
        : null,
    h: fem ? 'f' : 'a',
    k,
    lg,
    souple: lg || !!(STYLES[k] && STYLES[k].souple),
    g: {},
    H,
    map2: map,
    dt,
    ct,
    cils: new THREE.MeshBasicMaterial({
      map: ct,
      color: 0x8a8a8a,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    peau: dress(
      new THREE.MeshStandardMaterial({
        map: peauScan({ cote: 1024, ...f, img: null, yeuxImg: null, yeux: 'a' }),
        roughness: 0.5,
        metalness: 0,
      }),
      'skin',
      false,
      racine('r', col),
    ),
    tete: dress(mt, 'skin', false, null),
    poil:
      STYLES[k] || lg
        ? [false, true].map((loin) => matiereMeches(THREE, col, loin, lg || STYLES[k].dense, !lg && STYLES[k].frise))
        : [
            poilTete(THREE, dt, col, false, k === 'b' || k === 'g'),
            poilTete(THREE, dt, col, true, k === 'b' || k === 'g'),
          ],
  };
}

/* Visages des autres joueurs : images générées (jeu SFHQ, licence MIT), aucune vraie personne. */
const AUTRES = [];

export async function chargeVisages() {
  try {
    const u = new URL('../../donnees/visages/', import.meta.url).href,
      im = (s) =>
        new Promise((ok, ko) => {
          const i = new Image();
          i.onload = () => ok(i);
          i.onerror = ko;
          i.src = s;
        }),
      [L] = await Promise.all([fetch(u + 'visages.json').then((r) => r.json()), chargeTete()]);
    const V = await Promise.all(
      L.map(async (f, i) => ({
        ...f,
        cheveux: COUPE_JOUEUR[i] ?? f.cheveux,
        forme: { c: f.c, e: f.e },
        cote: 512,
        tk: 'p',
        barbe: 'photo',
        img: await im(u + 'v' + i + '.jpg'),
        dens: await im(f.dens),
      })),
    );
    AUTRES.push(
      ...V.map((f) => {
        const v = tete2(f);
        v.bot = true;
        return v;
      }),
    );
  } catch (e) {
    console.warn('visages', e);
  }
}

export const autre = (i) => (AUTRES.length ? AUTRES[i % AUTRES.length] : null);

const NUQUE = { haut: 0.09, debut: 5, fin: 0.8 }; // m en plus vers le haut ; cm plus haut sur la tête
function geoTete(v, bk) {
  if (v.g[bk]) return v.g[bk];
  const { M, C: C2, oe, cl } = PRETE,
    s = geo(bk, 'skin'),
    r = teteRef(bk),
    J = D.h.chars[bk].joints,
    T = caler(surPoints(M.pos, C2), r.L),
    P0 = (v.P0 = v.P0 || arrondir(sculpterCou(formeDe(v.f.forme), M.pos, v.f.sexe === 'f'), M.pos, rondeurDe(v.f))),
    n = M.n,
    pos = new Float32Array(n * 3),
    R = T.R;
  for (let i = 0; i < n; i++)
    for (let d = 0; d < 3; d++)
      pos[i * 3 + d] = T.s * (R[d][0] * P0[i * 3] + R[d][1] * P0[i * 3 + 1] + R[d][2] * P0[i * 3 + 2]) + T.t[d];
  const hd = BI('Head'),
    nk = BI('Neck'),
    s2 = BI('Spine2'),
    yN = J[nk][1],
    yH = J[hd][1],
    col = yN - 0.035;
  /* au ras du col, le cou prend la largeur de celui du corps : rien ne traverse le maillot */
  {
    const bp = s.attributes.position.array,
      bj = s.attributes.skinIndex.array,
      A = 24,
      H = 12,
      y0 = yN - 0.09,
      dy = 0.015,
      tb = new Float32Array(A * H),
      nb = new Uint16Array(A * H),
      ax = (y) => J[nk][2] + ((J[hd][2] - J[nk][2]) * (y - yN)) / (yH - yN);
    for (let i = 0; i < bp.length / 3; i++) {
      const y = bp[i * 3 + 1],
        h = Math.round((y - y0) / dy);
      if (
        h < 0 ||
        h >= H ||
        Math.abs(bp[i * 3]) > 0.12 ||
        !(
          bj[i * 4] === nk ||
          bj[i * 4] === hd ||
          bj[i * 4] === s2 ||
          bj[i * 4] === BI('Spine1') ||
          /Shoulder/.test(D.h.bones[bj[i * 4]])
        )
      )
        continue;
      const x = bp[i * 3],
        z = bp[i * 3 + 2] - ax(y),
        t = Math.round((Math.atan2(x, z) / 6.28318 + 1) * A) % A;
      tb[h * A + t] += Math.min(0.12, Math.hypot(x, z));
      nb[h * A + t]++;
    }
    for (let q = 0; q < A * H; q++) if (nb[q]) tb[q] /= nb[q];
    for (let k = 0; k < 12; k++)
      for (let h = 0; h < H; h++)
        for (let t = 0; t < A; t++) {
          const o = h * A + t;
          if (nb[o]) continue;
          let u = 0,
            c = 0;
          for (const [a, b] of [
            [0, 1],
            [0, -1],
            [1, 0],
            [-1, 0],
          ]) {
            const g = h + a;
            if (g < 0 || g >= H) continue;
            const e = g * A + ((t + b + A) % A);
            if (tb[e]) {
              u += tb[e];
              c++;
            }
          }
          if (c) tb[o] = u / c;
        }
    const lit2 = (t, h) => {
      t = ((t % A) + A) % A;
      h = Math.min(H - 1.01, Math.max(0, h));
      const a = Math.floor(t),
        b = Math.floor(h),
        u = t - a,
        v = h - b,
        q = (i, j) => tb[j * A + (i % A)];
      return (q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - v) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * v;
    };
    for (let i = 0; i < n; i++) {
      const y = pos[i * 3 + 1],
        z = pos[i * 3 + 2] - ax(y),
        x = pos[i * 3],
        /* à la nuque, le passage est plus long : trop court, il fait une bosse au-dessus du col */
        nuque = lisi(P0[i * 3 + 2], -3, 0.5, 1, 0),
        k =
          lisi(y, yN + 0.012, yN + 0.06 + NUQUE.haut * nuque, 1, 0) *
          lisi(
            P0[i * 3 + 1] + 0.25 * Math.max(0, P0[i * 3 + 2]),
            -7.4 + NUQUE.debut * nuque,
            -9.2 + NUQUE.fin * nuque,
            0,
            1,
          );
      if (k <= 0) continue;
      const l = Math.hypot(x, z) || 1,
        c = Math.min(l, lit2((Math.atan2(x, z) / 6.28318) * A, (y - y0) / dy) - 0.0035),
        m = l + (c - l) * k;
      pos[i * 3] = (x / l) * m;
      pos[i * 3 + 2] = ax(y) + (z / l) * m;
    }
  }
  const N = normalesTete(M, pos, M.peau),
    NY = normalesTete(M, pos, oe),
    oeS = new Set(oe),
    ao = new Uint8Array(n),
    si = new Uint8Array(n * 4),
    sw = new Uint8Array(n * 4),
    tc = new Float32Array(n * 4);
  const zo = (PRETE.zo = PRETE.zo || imgData(PRETE.zones, 128).data);
  for (let i = 0; i < n; i++) {
    const y = pos[i * 3 + 1],
      z = pos[i * 3 + 2] - J[hd][2],
      w = lisi(y + Math.max(0, z) * 0.55, yH - 0.045, yH + 0.015, 0, 1),
      q = lisi(y, yN - 0.02, yN + 0.035, 0, 1);
    si.set([hd, nk, s2, 0], i * 4);
    const a = Math.round(255 * w),
      b = Math.round((255 - a) * q);
    sw.set([a, b, 255 - a - b, 0], i * 4);
    ao[i] =
      oeS.has(i) || surCrane(M, i)
        ? 250
        : Math.round(
            60 +
              190 *
                Math.min(
                  1,
                  zo[
                    (Math.min(127, ((1 - M.uv[i * 2 + 1]) * 128) | 0) * 128 + Math.min(127, (M.uv[i * 2] * 128) | 0)) *
                      4
                  ] / 140,
                ),
          );
  }
  const mk = (ix) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(M.uv, 2));
    g.setAttribute('ao', new THREE.BufferAttribute(ao, 1, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
    g.setAttribute('tc', new THREE.BufferAttribute(tc, 4));
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.6);
    return g;
  };
  const nn = Float32Array.from(N);
  for (const i of oeS) for (let k = 0; k < 3; k++) nn[i * 3 + k] = NY[i * 3 + k];
  const at = new THREE.BufferAttribute(nn, 3),
    bas = (t) => {
      const o = [];
      for (let i = 0; i < t.length; i += 3)
        if (Math.max(pos[t[i] * 3 + 1], pos[t[i + 1] * 3 + 1], pos[t[i + 2] * 3 + 1]) > col - 0.04)
          o.push(t[i], t[i + 1], t[i + 2]);
      return o;
    };
  const h = mk(new Uint16Array([...bas(v.bot ? M.moy : M.peau), ...oe])),
    l = mk(new Uint16Array([...bas(M.bas), ...oe.filter((_, i) => i % 1 === 0)]));
  h.setAttribute('normal', at);
  l.setAttribute('normal', at);
  /* battement de paupières et sourire */
  const mo = (noms) => {
      const o = new Float32Array(n * 3),
        N3 = n * 3;
      for (const [m, w] of noms) {
        const k = M.ex.indexOf(m),
          q = M.exS[k] * w * T.s;
        for (let i = 0; i < n; i++) {
          const a = M.exp[k * N3 + i * 3] * q,
            b = M.exp[k * N3 + i * 3 + 1] * q,
            c = M.exp[k * N3 + i * 3 + 2] * q;
          for (let d = 0; d < 3; d++) o[i * 3 + d] += R[d][0] * a + R[d][1] * b + R[d][2] * c;
        }
      }
      return new THREE.BufferAttribute(o, 3);
    },
    ms = [
      mo([
        ['eyeBlink_L', 1],
        ['eyeBlink_R', 1],
      ]),
      mo([
        ['mouthSmile_L', 0.75],
        ['mouthSmile_R', 0.75],
        ['cheekSquint_L', 0.5],
        ['cheekSquint_R', 0.5],
      ]),
    ];
  h.morphAttributes.position = ms;
  h.morphTargetsRelative = true;
  h.userData.low = l;
  const ci = mk(M.cils);
  ci.setAttribute('normal', at);
  ci.setAttribute('uv', new THREE.BufferAttribute(cl, 2));
  ci.morphAttributes.position = ms;
  ci.morphTargetsRelative = true;
  ci.userData.low = new THREE.BufferGeometry();
  /* cheveux, calculés à l'échelle du modèle */
  const Nm = normalesTete(M, P0, M.peau),
    cp = COUPE2[v.k],
    coque = (nc, ix) => {
      const q = couchesCheveux(M, P0, Nm, v.H.D, v.H.g, cp, nc, ix),
        m = q.h.length,
        p = new Float32Array(m * 3),
        w = new Float32Array(m * 3),
        a = new Uint8Array(m * 4),
        b = new Uint8Array(m * 4);
      for (let i = 0; i < m; i++) {
        for (let d = 0; d < 3; d++) {
          p[i * 3 + d] =
            T.s * (R[d][0] * q.pos[i * 3] + R[d][1] * q.pos[i * 3 + 1] + R[d][2] * q.pos[i * 3 + 2]) + T.t[d];
          w[i * 3 + d] = R[d][0] * q.nor[i * 3] + R[d][1] * q.nor[i * 3 + 1] + R[d][2] * q.nor[i * 3 + 2];
        }
        for (let k = 0; k < 4; k++) {
          a[i * 4 + k] = si[q.src[i] * 4 + k];
          b[i * 4 + k] = sw[q.src[i] * 4 + k];
        }
      }
      const g = new THREE.BufferGeometry();
      for (const [k, x, z, o] of [
        ['position', p, 3],
        ['normal', w, 3],
        ['uv', q.uv, 2],
        ['hh', q.h, 1],
        ['skinIndex', a, 4],
        ['skinWeight', b, 4, true],
      ])
        g.setAttribute(k, new THREE.BufferAttribute(x, z, !!o));
      g.setIndex(q.idx);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.6);
      return g;
    },
    st = STYLES[v.k] || LONGS[v.k];
  let hc;
  if (st) {
    const Lp = surPoints(pos, C2),
      S = Lp[10 * 3 + 1] - Lp[152 * 3 + 1],
      cx = [0, Lp[152 * 3 + 1], (Lp[234 * 3 + 2] + Lp[454 * 3 + 2]) / 2 - 0.018],
      tt = new Float32Array(n * 4),
      de = v.H.sommets;
    for (let i = 0; i < n; i++) for (let d = 0; d < 3; d++) tt[i * 4 + d] = (pos[i * 3 + d] - cx[d]) / S;
    const o = { pos, nor: N, tc: tt, idx: M.moy, dens: (i) => de[i], fondu: v.H.plein, c0: cx, yh: yH, yn: yN };
    if (LONGS[v.k]) {
      const a = s.attributes.position.array,
        b = geo(bk, 'kit').attributes.position.array,
        q = (o.corps = new Float32Array(a.length + b.length));
      q.set(a);
      q.set(b, a.length);
    }
    hc = geoMeches(o, v.k, S / 18.5, v.bot ? 0.6 : 1, si, sw);
    hc.userData.low = geoMeches(o, v.k, S / 18.5, 0.12, si, sw);
  } else if (v.k) {
    hc = coque(14, M.moy);
    hc.userData.low = coque(5, M.bas);
  } else {
    hc = new THREE.BufferGeometry();
    hc.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    hc.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(12), 4));
    hc.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(12), 4, true));
    hc.setDrawRange(0, 0);
    hc.userData.low = hc;
  }
  if (v.k)
    for (let i = 0; i < n; i++) ao[i] *= 1 - (v.lg ? 0.5 : 0.62) * v.H.sommets[i] * (v.H.plein ? v.H.plein[i] : 1);
  /* corps sans sa tête : repérée par la texture ET par la place, sinon l'avant-bras gauche, qui déborde sur cette zone de texture, partait avec */
  const o = new THREE.BufferGeometry(),
    U = s.attributes.uv.array,
    bp = s.attributes.position.array,
    hc0 = (i) =>
      (horsCorps(U, i) && Math.abs(bp[i * 3]) < 0.16) || (bp[i * 3 + 1] > yN - 0.055 && Math.abs(bp[i * 3]) < 0.12),
    sans = (ix) => {
      const q = [];
      for (let t = 0; t < ix.length; t += 3)
        if (!(hc0(ix[t]) && hc0(ix[t + 1]) && hc0(ix[t + 2]))) q.push(ix[t], ix[t + 1], ix[t + 2]);
      return n0(q, U.length / 2);
    };
  for (const a in s.attributes) o.setAttribute(a, s.attributes[a]);
  o.setIndex(sans(s.index.array));
  o.boundingSphere = s.boundingSphere;
  o.userData.idx0 = sans(s.userData.idx0).array;
  leger(o);
  const G = [o, hc, h, ci];
  if (v.barbe) {
    const q = surPoints(pos, C2),
      ech = (q[10 * 3 + 1] - q[152 * 3 + 1]) / 18.5;
    G.push(geoBarbe(v.H.barbe, { M, pos, nor: N, si, sw, ech, part: v.bot ? 0.6 : 1, sourire: ms[1].array }));
  }
  return (v.g[bk] = G);
}

const n0 = (q, n) => new THREE.BufferAttribute(n > 65535 ? new Uint32Array(q) : new Uint16Array(q), 1),
  horsCorps = (u, i) => tete(u, i) || (u[i * 2] > 0.858 && u[i * 2 + 1] > 0.862);

export function preparer(f) {
  if (f.m === 2) return tete2(f);
  const h = f.cheveux || 'a',
    k = f.cheveux || 'r',
    t = f.teinte || [60, 46, 36],
    col = new THREE.Color().setRGB(
      ...t.map((x) => Math.pow(Math.max(14, x) / 255, 2.2) * (f.tk && f.tk !== 'auto' ? 1 : 0.8)),
    );
  return {
    f,
    h,
    k,
    pts: sortir(f.F),
    g: {},
    peau: dress(
      new THREE.MeshStandardMaterial({ map: peauScan(f), roughness: 0.5, metalness: 0 }),
      'skin',
      false,
      racine(k, col),
    ),
    poil: [poil(k, col), poil(k, col, true)],
  };
}

export function jeter(v) {
  if (!v) return;
  if (v.tete) {
    v.map2.dispose();
    v.dt.dispose();
    v.ct.dispose();
    v.cils.dispose();
    v.tete.dispose();
    const q = farMat[v.tete.uuid];
    if (q) {
      q.dispose();
      delete farMat[v.tete.uuid];
    }
  }
  v.peau.map.dispose();
  v.peau.dispose();
  v.poil.forEach((m) => m.dispose());
  if (v.barbe) v.barbe.forEach((m) => m.dispose());
  for (const k in v.g)
    for (const g of v.g[k]) {
      if (g.userData.low) g.userData.low.dispose();
      g.dispose();
    }
  for (const m of [v.peau, v.gants]) {
    if (!m) continue;
    if (m === v.gants) m.dispose();
    const q = farMat[m.uuid];
    if (q) {
      q.dispose();
      delete farMat[m.uuid];
    }
  }
}

function geoScan(v, bk) {
  if (v.g[bk]) return v.g[bk];
  if (v.tete) return geoTete(v, bk);
  const r = teteRef(bk),
    s = geo(bk, 'skin'),
    d = deformer(v.pts, r.pos, CARTE, r.zone, r.oeil),
    N = normales(d.pos, r.idx, r.pos),
    n = new Float32Array(s.attributes.normal.array);
  for (let i = 0; i < n.length / 3; i++)
    if (r.zone(i) && (N[i * 3] || N[i * 3 + 1] || N[i * 3 + 2])) n.set(N.subarray(i * 3, i * 3 + 3), i * 3);
  const o = new THREE.BufferGeometry();
  for (const a in s.attributes) o.setAttribute(a, s.attributes[a].clone());
  o.attributes.position.array.set(d.pos);
  o.attributes.normal.array.set(n);
  o.setIndex(s.index.clone());
  o.boundingSphere = s.boundingSphere;
  o.userData.idx0 = s.userData.idx0;
  reperer(o);
  leger(o);
  const h = coiffer(o, v.k, v.k === 'r' ? 4 : 15);
  h.userData.low = coiffer(o, v.k, v.k === 'r' ? 2 : 5);
  return (v.g[bk] = [o, h]);
}

export { geoScan };
