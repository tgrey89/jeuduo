/* Doigts détendus. Le modèle arrive en griffe et n'a pas d'os dans les doigts : chaque doigt est reconnu sur le maillage,
   puis reposé une fois pour toutes le long d'une ligne douce. */
import * as THREE from 'three';

const DEPART = 8; // sommets du poignet d'où partent les distances
const COUPE = 0.63; // part de la longueur de la main où les cinq doigts sont séparés
const RAD = Math.PI / 180;
/* recul : de la coupe à la jointure ; fondu : raccord avec la paume (parts de la longueur de la main)
   ecart : vers le pouce ; pli : flexion à la jointure, puis à chaque articulation (degrés) */
const DOIGTS = [
  { ecart: 3, pli: [10, 16, 10] },
  { ecart: 0, pli: [13, 19, 12] },
  { ecart: -2, pli: [10, 17, 10] },
  { ecart: -4, pli: [4, 13, 9] },
].map((d) => ({ ...d, recul: 0.13, fondu: [0.48, 0.66] }));
const POUCE = { ecart: 12, pli: [14, 4, 6], recul: 0.12, fondu: [0.22, 0.5] };
const JOINTURES = [0.42, 0.74]; // place des deux articulations le long du doigt
const PAS_LIGNE = 12;

const doux = (x, a, b) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/* sommets de la main soudés par leur place, et leurs voisins */
function reseau(P, index, dansMain) {
  const cles = new Map();
  const chef = new Int32Array(P.length / 3).fill(-1);
  for (const i of dansMain) {
    const c = [0, 1, 2].map((k) => Math.round(P[i * 3 + k] * 1e4)).join();
    if (!cles.has(c)) cles.set(c, i);
    chef[i] = cles.get(c);
  }
  const voisins = new Map([...cles.values()].map((i) => [i, new Set()]));
  for (let t = 0; t < index.length; t++) {
    const a = chef[index[t]];
    const b = chef[index[t % 3 === 2 ? t - 2 : t + 1]];
    if (a < 0 || b < 0 || a === b) continue;
    voisins.get(a).add(b);
    voisins.get(b).add(a);
  }
  return { chef, voisins };
}

/* chemin le plus court le long de la peau depuis les sommets de départ ; note aussi de quel départ il vient */
function chemins(points, voisins, departs) {
  const d = new Map(departs.map(([i, origine]) => [i, { d: 0, origine }]));
  const file = departs.map(([i]) => i);
  while (file.length) {
    const i = file.shift();
    const ici = d.get(i);
    for (const v of voisins.get(i)) {
      const l = ici.d + points[i].distanceTo(points[v]);
      if (d.has(v) && d.get(v).d <= l) continue;
      d.set(v, { d: l, origine: ici.origine });
      file.push(v);
    }
  }
  return d;
}

function morceaux(noeuds, voisins) {
  const reste = new Set(noeuds);
  const liste = [];
  while (reste.size) {
    const m = [reste.values().next().value];
    reste.delete(m[0]);
    for (const i of m) for (const v of voisins.get(i)) if (reste.delete(v)) m.push(v);
    liste.push(m);
  }
  return liste;
}

/* ligne du milieu d'un doigt, de la jointure au bout, à pas égaux */
function ligneSource(points, membres, dist, recul) {
  const ds = membres.map((i) => dist.get(i).d);
  const [d0, d1] = [Math.min(...ds), Math.max(...ds)];
  const large = (d1 - d0) / 5;
  const centres = [];
  for (let k = 0; k <= 5; k++) {
    const c = new THREE.Vector3();
    let poids = 0;
    membres.forEach((i, n) => {
      const p = Math.exp(-(((ds[n] - d0 - ((d1 - d0) * k) / 5) / large) ** 2) * 2);
      c.addScaledVector(points[i], p);
      poids += p;
    });
    centres.push(c.divideScalar(poids));
  }
  const vers = centres[0].clone().sub(centres[1]).normalize();
  centres.unshift(centres[0].clone().addScaledVector(vers, recul));
  const n = centres.length - 1;
  centres.push(
    centres[n].clone().addScaledVector(
      centres[n]
        .clone()
        .sub(centres[n - 1])
        .normalize(),
      large * 0.6,
    ),
  );
  return new THREE.CatmullRomCurve3(centres).getSpacedPoints(PAS_LIGNE);
}

/* même longueur, posée dans la direction voulue ; a : axe de la main, t : vers le pouce, p : vers la paume */
function ligneVoulue(source, reglage, a, t, p) {
  const pas = source[0].distanceTo(source[1]);
  const base = a
    .clone()
    .multiplyScalar(Math.cos(reglage.ecart * RAD))
    .addScaledVector(t, Math.sin(reglage.ecart * RAD));
  const ligne = [source[0].clone()];
  for (let i = 0; i < PAS_LIGNE; i++) {
    const u = (i + 0.5) / PAS_LIGNE;
    const [j1, j2] = JOINTURES;
    const pli =
      reglage.pli[0] + reglage.pli[1] * doux(u, j1 - 0.12, j1 + 0.12) + reglage.pli[2] * doux(u, j2 - 0.1, j2 + 0.1);
    const dir = base
      .clone()
      .multiplyScalar(Math.cos(pli * RAD))
      .addScaledVector(p, Math.sin(pli * RAD));
    ligne.push(ligne[i].clone().addScaledVector(dir, pas));
  }
  return ligne;
}

/* repère le long d'une ligne : direction, travers du doigt, et le troisième */
function reperes(ligne, travers) {
  return ligne.map((_, i) => {
    const x = ligne[Math.min(i + 1, PAS_LIGNE)]
      .clone()
      .sub(ligne[Math.max(0, i - 1)])
      .normalize();
    const y = travers.clone().addScaledVector(x, -travers.dot(x)).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
  });
}

function place(ligne, v) {
  let mieux = [Infinity, 0];
  for (let i = 0; i < PAS_LIGNE; i++) {
    const s = new THREE.Vector3().subVectors(ligne[i + 1], ligne[i]);
    const k = Math.min(1, Math.max(0, v.clone().sub(ligne[i]).dot(s) / s.lengthSq()));
    const d = v.distanceTo(ligne[i].clone().addScaledVector(s, k));
    if (d < mieux[0]) mieux = [d, i + k];
  }
  return mieux[1];
}

/* travers d'un doigt : perpendiculaire au plan dans lequel il est plié, tourné vers le pouce */
function traversDe(ligne, t) {
  const n = new THREE.Vector3();
  for (let i = 1; i < PAS_LIGNE; i++) {
    n.add(
      ligne[i]
        .clone()
        .sub(ligne[i - 1])
        .cross(ligne[i + 1].clone().sub(ligne[i])),
    );
  }
  if (n.lengthSq() < 1e-12) return t.clone();
  n.normalize();
  return n.dot(t) < 0 ? n.negate() : n;
}

const entre = (l, u) => {
  const i = Math.min(PAS_LIGNE - 1, Math.floor(u));
  return l[i].clone()[l[i].isQuaternion ? 'slerp' : 'lerp'](l[i + 1], u - i);
};

/* [pouce, index, majeur, annulaire, petit doigt], chacun la liste de ses sommets, ou null */
function cinqDoigts(points, voisins, dist, long) {
  const doigts = morceaux(
    [...dist.keys()].filter((i) => dist.get(i).d > COUPE * long),
    voisins,
  );
  if (doigts.length !== 5) return null;
  const centre = (m) => m.reduce((s, i) => s.add(points[i]), new THREE.Vector3()).divideScalar(m.length);
  /* le pouce est le plus isolé des cinq */
  const seul = (m) => Math.min(...doigts.map((q) => (q === m ? Infinity : centre(q).distanceTo(centre(m)))));
  let pouce = doigts.reduce((x, y) => (seul(y) > seul(x) ? y : x));
  doigts.splice(doigts.indexOf(pouce), 1);
  /* il commence bien plus bas que les autres : on descend tant qu'il reste seul */
  for (let c = COUPE - 0.02; c > 0.3; c -= 0.02) {
    const m = morceaux(
      [...dist.keys()].filter((i) => dist.get(i).d > c * long),
      voisins,
    ).find((q) => q.includes(pouce[0]));
    if (m.includes(doigts[0][0]) || m.includes(doigts[3][0])) break;
    pouce = m;
  }
  const cp = centre(pouce);
  doigts.sort((x, y) => centre(x).distanceTo(cp) - centre(y).distanceTo(cp));
  return [pouce, ...doigts];
}

/* P, N : places et normales ; dansMain : sommets de la main ; axe : avant-bras ; paume : direction de la paume.
   Renvoie false si les cinq doigts ne sont pas reconnus : rien n'est changé. */
export function detendre(P, N, index, dansMain, poignet, axe, paume) {
  const { chef, voisins } = reseau(P, index, dansMain);
  const points = {};
  for (const i of voisins.keys()) points[i] = new THREE.Vector3().fromArray(P, i * 3);
  const bas = [...voisins.keys()].sort((i, j) => points[i].dot(axe) - points[j].dot(axe)).slice(0, DEPART);
  const dist = chemins(
    points,
    voisins,
    bas.map((i) => [i, 0]),
  );
  const long = Math.max(...[...dist.values()].map((e) => e.d));
  const membres = cinqDoigts(points, voisins, dist, long);
  if (!membres) return false;
  const rang = chemins(
    points,
    voisins,
    membres.flatMap((m, k) => m.map((i) => [i, k])),
  );

  const lignes = membres.map((m, k) => ligneSource(points, m, dist, (k ? DOIGTS[k - 1] : POUCE).recul * long));
  const base = lignes.slice(1).reduce((s, l) => s.addScaledVector(l[0], 0.25), new THREE.Vector3());
  const a = base.sub(poignet).normalize();
  const t = lignes[1][0].clone().sub(lignes[4][0]);
  t.addScaledVector(a, -t.dot(a)).normalize();
  const p = a.clone().cross(t).normalize();
  if (p.dot(paume) < 0) p.negate();

  const poses = lignes.map((source, k) => {
    const r = k ? DOIGTS[k - 1] : POUCE;
    const voulue = ligneVoulue(source, r, a, t, p);
    const travers = traversDe(source, t);
    const cible = k
      ? t
      : travers
          .clone()
          .applyQuaternion(
            new THREE.Quaternion().setFromUnitVectors(
              source[1].clone().sub(source[0]).normalize(),
              voulue[1].clone().sub(voulue[0]).normalize(),
            ),
          );
    return { r, source, voulue, avant: reperes(source, travers), apres: reperes(voulue, cible) };
  });
  const n = new THREE.Vector3();
  for (const i of dansMain) {
    const c = chef[i];
    if (!rang.has(c) || !dist.has(c)) continue;
    const pose = poses[rang.get(c).origine];
    const k = doux(dist.get(c).d / long, ...pose.r.fondu);
    if (!k) continue;
    const u = place(pose.source, points[c]);
    const tour = entre(pose.apres, u).multiply(entre(pose.avant, u).invert());
    const v = points[c].clone().sub(entre(pose.source, u)).applyQuaternion(tour).add(entre(pose.voulue, u));
    v.lerpVectors(points[c], v, k).toArray(P, i * 3);
    n.fromArray(N, i * 3)
      .applyQuaternion(new THREE.Quaternion().slerp(tour, k))
      .toArray(N, i * 3);
  }
  return true;
}
