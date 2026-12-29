/* Mains détaillées, greffées au poignet du corps léger. De loin, le corps garde ses mains d'origine (idx0). */
import * as THREE from 'three';
import { BI, D } from './donnees.js';

const DEBUT = -0.014; // m le long de l'avant-bras, 0 au poignet : bord de la manchette, donné par outils/corps/main.py
const FIN = 0.034; // m : la main a repris sa propre forme
const RECOUVRE = 0.014; // m : l'ancien avant-bras continue un peu sous la manchette
const DESSUS = 0.0004; // m : la manchette passe juste au-dessus
const RETRAIT = 0.0035; // m : l'ancienne peau s'enfonce sous la main neuve
const FEMME = 0.9; // taille de la main par rapport à celle d'un homme
const OMBRE = 215; // éclairement moyen de la peau, sur 255

const doux = (x, a, b) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

function octets(texte, Type) {
  const s = atob(texte);
  const o = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i);
  return new Type(o.buffer);
}

/* Modèle de la main droite : origine au poignet, x vers les doigts, y vers la paume, z vers le pouce. */
function modele() {
  if (D.main.places) return D.main;
  const places = Float32Array.from(octets(D.main.pos, Int16Array), (v) => v / 1e5);
  const uv = Float32Array.from(octets(D.main.uv, Uint16Array), (v) => v / 65535);
  const index = octets(D.main.idx, Uint16Array);
  return Object.assign(D.main, { places, uv, index });
}

/* Triangles du poignet d'origine, dans le repère de la main. */
function ancienPoignet(g, repere, dansBras) {
  const P = g.attributes.position.array;
  const ix = g.index.array;
  const L = [];
  for (let t = 0; t < ix.length; t += 3) {
    const v = [ix[t], ix[t + 1], ix[t + 2]];
    if (!v.every(dansBras)) continue;
    const p = v.map((i) => new THREE.Vector3().fromArray(P, i * 3).applyMatrix4(repere));
    if (p.every((q) => q.x < DEBUT - 0.02) || p.every((q) => q.x > FIN + 0.02)) continue;
    L.push({ v, p });
  }
  return L;
}

/* Peau d'origine à la hauteur x, dans la direction (y, z) depuis l'axe : rayon et part de l'os de la main. */
function sonde(triangles, x, y, z, partMain, ombre) {
  const rayon = new THREE.Ray(new THREE.Vector3(x, 0, 0), new THREE.Vector3(0, y, z).normalize());
  const ici = new THREE.Vector3();
  const poids = new THREE.Vector3();
  let loin = null;
  for (const { v, p } of triangles) {
    if (!rayon.intersectTriangle(p[0], p[1], p[2], false, ici)) continue;
    const r = Math.hypot(ici.y, ici.z);
    if (loin && loin.r >= r) continue;
    THREE.Triangle.getBarycoord(ici, p[0], p[1], p[2], poids);
    const melange = (f) => v.reduce((s, i, k) => s + f(i) * poids.getComponent(k), 0);
    loin = { r, part: melange(partMain), ombre: melange(ombre), v, poids: poids.clone() };
  }
  return loin;
}

/* Places de la main droite dans le repère du corps, raccordées à l'avant-bras ; parts : poids de l'os de la main. */
function ajuster(m, taille, triangles, enfonces, partMain, ombre) {
  const places = new Float32Array(m.places.length);
  const parts = new Float32Array(m.n).fill(1);
  const ombres = new Uint8Array(m.n).fill(OMBRE);
  const bords = [];
  for (let i = 0; i < m.n; i++) {
    const x = m.places[i * 3];
    let y = m.places[i * 3 + 1] * taille;
    let z = m.places[i * 3 + 2] * taille;
    const k = doux(x, DEBUT + 0.008, FIN);
    if (k < 1) {
      const peau = sonde(triangles, x, y, z, partMain, ombre);
      if (peau) {
        const r = Math.hypot(y, z) || 1e-5;
        /* tout au bord, la manchette se pose sur la peau déjà enfoncée : aucune marche */
        const bas = sonde(enfonces, x, y, z, partMain, ombre) || peau;
        const bord = 1 - doux(x, DEBUT + 0.006, DEBUT + 0.02);
        const pose = bas.r * bord + peau.r * (1 - bord);
        const f = ((pose + DESSUS * (1 - bord)) * (1 - k) + r * k) / r;
        y *= f;
        z *= f;
        parts[i] = peau.part * (1 - k) + k;
        ombres[i] = peau.ombre * (1 - k) + OMBRE * k;
        bords.push([i, 1 - k, peau.v, peau.poids]);
      }
    }
    places.set([x < 0 ? x : x * taille, y, z], i * 3);
  }
  return { places, parts, ombres, bords };
}

/* Retire de la version détaillée les triangles que la main neuve recouvre. */
function sansAnciennes(g, cotes) {
  const P = g.attributes.position.array;
  const q = new THREE.Vector3();
  const cache = cotes.map(({ repere, dansBras }) => {
    const c = new Uint8Array(P.length / 3);
    for (let i = 0; i < c.length; i++) {
      c[i] = dansBras(i) && q.fromArray(P, i * 3).applyMatrix4(repere).x > DEBUT + RECOUVRE ? 1 : 0;
    }
    return c;
  });
  const ix = g.index.array;
  const reste = [];
  for (let t = 0; t < ix.length; t += 3) {
    if (cache.some((c) => c[ix[t]] && c[ix[t + 1]] && c[ix[t + 2]])) continue;
    reste.push(ix[t], ix[t + 1], ix[t + 2]);
  }
  return reste;
}

/* L'ancienne peau passe sous la main neuve au lieu de l'affleurer : pas de taches au poignet. */
function enfoncer(g, cotes) {
  const P = g.attributes.position.array;
  const q = new THREE.Vector3();
  for (const { repere, monde, dansBras } of cotes) {
    for (let i = 0; i < P.length / 3; i++) {
      if (!dansBras(i)) continue;
      q.fromArray(P, i * 3).applyMatrix4(repere);
      const k = doux(q.x, DEBUT - 0.002, DEBUT + 0.012) * (1 - doux(q.x, FIN, FIN + 0.02));
      if (!k) continue;
      const f = 1 - (RETRAIT * k) / Math.max(0.012, Math.hypot(q.y, q.z));
      q.y *= f;
      q.z *= f;
      q.applyMatrix4(monde).toArray(P, i * 3);
    }
  }
}

/* Normales lisses ; les sommets de même place (couture de la texture) partagent la leur. */
function normales(P, index) {
  const chef = new Map();
  const de = Array.from({ length: P.length / 3 }, (_, i) => {
    const c = [0, 1, 2].map((k) => Math.round(P[i * 3 + k] * 1e5)).join();
    if (!chef.has(c)) chef.set(c, new THREE.Vector3());
    return chef.get(c);
  });
  const s = [0, 1, 2].map(() => new THREE.Vector3());
  for (let t = 0; t < index.length; t += 3) {
    s.forEach((v, k) => v.fromArray(P, index[t + k] * 3));
    const face = s[1].clone().sub(s[0]).cross(s[2].clone().sub(s[0]));
    for (let k = 0; k < 3; k++) de[index[t + k]].add(face);
  }
  const N = new Float32Array(P.length);
  de.forEach((n, i) =>
    n
      .clone()
      .normalize()
      .toArray(N, i * 3),
  );
  return N;
}

/* Près de la manchette, la lumière accroche comme sur l'avant-bras. bords : [sommet, part, triangle d'origine, poids]. */
function raccorder(N, bords, N0) {
  const n = new THREE.Vector3();
  const a = new THREE.Vector3();
  for (const [i, part, v, poids] of bords) {
    n.fromArray(N, i * 3).multiplyScalar(1 - part);
    v.forEach((j, k) => n.addScaledVector(a.fromArray(N0, j * 3), poids.getComponent(k) * part));
    n.normalize().toArray(N, i * 3);
  }
  return N;
}

function agrandir(g, nom, ajout) {
  const a = g.attributes[nom];
  const neuf = new a.array.constructor(a.array.length + ajout.length);
  neuf.set(a.array);
  neuf.set(ajout, a.array.length);
  g.setAttribute(nom, new THREE.BufferAttribute(neuf, a.itemSize, a.normalized));
}

/* Repère d'une main : la paume est celle qu'utilise l'animation (J.paume, main droite). */
function repereMain(J, cote) {
  const S = cote > 0 ? 'Left' : 'Right';
  const poignet = new THREE.Vector3().fromArray(J[BI(S + 'Hand')]);
  const x = poignet
    .clone()
    .sub(new THREE.Vector3().fromArray(J[BI(S + 'ForeArm')]))
    .normalize();
  const y = J.paume.clone();
  if (cote > 0) y.x *= -1;
  y.addScaledVector(x, -y.dot(x)).normalize();
  const z = x.clone().cross(y);
  if (cote > 0) z.negate();
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(poignet);
}

/* g : peau du corps, déjà affinée ; J : os au repos ; femme : corps de femme. À faire avant les repères de coiffure. */
export function greffer(g, J, femme) {
  const m = modele();
  const I = g.attributes.skinIndex.array;
  const W = g.attributes.skinWeight.array;
  const A = g.attributes.ao.array;
  const cotes = [-1, 1].map((cote) => {
    const S = cote > 0 ? 'Left' : 'Right';
    const [main, bras] = [BI(S + 'Hand'), BI(S + 'ForeArm')];
    const monde = repereMain(J, cote);
    return {
      cote,
      main,
      bras,
      monde,
      repere: monde.clone().invert(),
      dansBras: (i) => I[i * 4] === main || I[i * 4] === bras,
      partMain: (i) => [0, 1, 2, 3].reduce((s, k) => s + (I[i * 4 + k] === main ? W[i * 4 + k] / 255 : 0), 0),
    };
  });
  const N0 = g.attributes.normal.array;
  const index = sansAnciennes(g, cotes);
  const poignets = () => cotes.map((c) => ancienPoignet(g, c.repere, c.dansBras));
  const avant = poignets();
  enfoncer(g, cotes);
  const apres = poignets();
  const pieces = cotes.map((c, n) => ajuster(m, femme ? FEMME : 1, avant[n], apres[n], c.partMain, (i) => A[i]));
  cotes.forEach((c, n) => {
    const { places, parts, ombres, bords } = pieces[n];
    const P = new Float32Array(places.length);
    const v = new THREE.Vector3();
    for (let i = 0; i < m.n; i++)
      v.fromArray(places, i * 3)
        .applyMatrix4(c.monde)
        .toArray(P, i * 3);
    const sens = [];
    for (let t = 0; t < m.index.length; t += 3) {
      const [a, b, d] = [m.index[t], m.index[t + 1], m.index[t + 2]];
      sens.push(...(c.cote > 0 ? [a, d, b] : [a, b, d]));
    }
    const depart = g.attributes.position.count;
    agrandir(g, 'position', P);
    agrandir(g, 'normal', raccorder(normales(P, sens), bords, N0));
    agrandir(g, 'uv', m.uv);
    agrandir(g, 'ao', ombres);
    agrandir(
      g,
      'skinIndex',
      [...parts].flatMap(() => [c.main, c.bras, 0, 0]),
    );
    agrandir(
      g,
      'skinWeight',
      [...parts].flatMap((p) => [Math.round(p * 255), 255 - Math.round(p * 255), 0, 0]),
    );
    for (const i of sens) index.push(depart + i);
  });
  g.setIndex(index);
}
