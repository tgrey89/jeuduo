/* Coutures de la peau : le visage et l'arrière du crâne sont deux morceaux d'image. À leur rencontre (cou, tempes),
   la teinte rejoint en douceur celle du crâne des deux côtés, sinon un trait net se voit sous l'oreille.
   Le grain de la peau est gardé. Longueurs en cm. */
import { borne, doux } from './calculs.js';
import { conflits, patron } from './implantation.js';

const PAS = 4; // le calcul se fait sur une grille 4 fois plus petite
const LARGE = [0.4, 3.6]; // distance à la couture où la teinte est tout à fait, puis plus du tout, celle du crâne
const VISAGE = [3, 5]; // profondeur à partir de laquelle on ne touche à rien : les traits
const CASE = 0.6; // tri des points de couture par cases
const FLOU = 0.01; // en fraction du patron

/* Points de la tête où deux morceaux se touchent : sommets dédoublés dont les places dans l'image sont éloignées. */
function sommetsCouture(M) {
  const lieux = new Map();
  for (const i of new Set(M.peau)) {
    const cle = [0, 1, 2].map((k) => Math.round(M.pos[i * 3 + k] * 500)).join();
    if (!lieux.has(cle)) lieux.set(cle, []);
    lieux.get(cle).push(i);
  }
  const loin = (i, j) => Math.hypot(M.uv[i * 2] - M.uv[j * 2], M.uv[i * 2 + 1] - M.uv[j * 2 + 1]) > 0.01;
  return [...lieux.values()].filter((l) => l.some((i) => loin(i, l[0]))).map((l) => l[0]);
}

/* Part de chaque case à raccorder, 0 à 1. */
const PARTS = {};
function parts(M, S, g) {
  if (PARTS[S]) return PARTS[S];
  const { P, vu } = patron(M, g);
  const points = new Map();
  const ajoute = (x, y, z) => {
    if (z < VISAGE[1]) points.set([x, y, z].map((v) => Math.round(v / CASE)).join(), [x, y, z]);
  };
  for (const i of sommetsCouture(M)) ajoute(M.pos[i * 3], M.pos[i * 3 + 1], M.pos[i * 3 + 2]);
  for (const o of conflits(M, S)) {
    const i = Math.min(g - 1, ((o / S / PAS) | 0)) * g + Math.min(g - 1, ((o % S) / PAS) | 0);
    if (vu[i]) ajoute(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  }
  const liste = [...points.values()];
  const W = new Float32Array(g * g);
  for (let o = 0; o < g * g; o++) {
    if (!vu[o] || P[o * 3 + 2] > VISAGE[1]) continue;
    let d2 = LARGE[1] ** 2;
    for (const [x, y, z] of liste) {
      const d = (P[o * 3] - x) ** 2 + (P[o * 3 + 1] - y) ** 2 + (P[o * 3 + 2] - z) ** 2;
      if (d < d2) d2 = d;
    }
    W[o] = (1 - doux(...LARGE, Math.sqrt(d2))) * (1 - doux(...VISAGE, P[o * 3 + 2]));
  }
  return (PARTS[S] = W);
}

/* d : pixels S×S, modifiés sur place ; teinte : couleur du crâne (0-255) ; flouter : voir teint.js. */
export function raccorder(M, d, S, teinte, flouter) {
  const g = Math.floor(S / PAS);
  const W = parts(M, S, g);
  const { vu } = patron(M, g);
  const A = new Float32Array(g * g * 4);
  for (let o = 0; o < g * g; o++) {
    if (!vu[o]) continue;
    const i = ((((o / g) | 0) * PAS + 2) * S + (o % g) * PAS + 2) * 4;
    for (let k = 0; k < 3; k++) A[o * 4 + k] = d[i + k];
    A[o * 4 + 3] = 1;
  }
  flouter(A, g, 4, Math.max(1, Math.round(g * FLOU)));
  const K = new Float32Array(g * g * 3).fill(1);
  for (let o = 0; o < g * g; o++) {
    if (!W[o] || A[o * 4 + 3] < 1e-3) continue;
    for (let k = 0; k < 3; k++) {
      const rapport = (teinte[k] * A[o * 4 + 3]) / Math.max(4, A[o * 4 + k]);
      K[o * 3 + k] = borne(rapport, 0.4, 2.5) ** W[o];
    }
  }
  return K;
}
