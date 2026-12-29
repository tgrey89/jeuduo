/* Lumière de la photo, lue sur le blanc des yeux : une photo sombre ou jaune ne doit pas changer la couleur de peau. */
import { borne } from './calculs.js';

const BLANC = 190; // clarté (0-255) du blanc de l'œil sur une photo bien exposée
const GAIN_MAX = 4; // en lumière ; au-delà, la photo est trop sombre pour être fiable
const NEUTRE = [1.04, 1, 0.95]; // le blanc de l'œil tire un peu vers le rose
const TEINTE = 0.7; // part de la dominante de couleur retirée
const OEILS = [
  { iris: 468, coins: [33, 133] },
  { iris: 473, coins: [263, 362] },
];
const lin = (x) => Math.pow(x / 255, 2.2);
export const clarte = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

/* Moyenne des points les plus clairs entre l'iris et les coins de chaque œil. */
export function blancOeil(v) {
  const pts = [];
  for (const { iris, coins } of OEILS)
    for (const q of coins)
      for (const t of [0.56, 0.62, 0.7]) {
        const x = Math.round(v.p[iris * 3] * (1 - t) + v.p[q * 3] * t),
          y = Math.round(v.p[iris * 3 + 1] * (1 - t) + v.p[q * 3 + 1] * t),
          o = (y * v.img.width + x) * 4;
        if (v.img.data[o + 3] !== undefined) pts.push([v.img.data[o], v.img.data[o + 1], v.img.data[o + 2]]);
      }
  if (pts.length < 6) return null;
  pts.sort((a, b) => clarte(b) - clarte(a));
  return [0, 1, 2].map((k) => pts.slice(0, 4).reduce((s, a) => s + a[k], 0) / 4);
}

/* Gain de lumière par couleur (1 : photo bien exposée). ton : teinte de peau lue sur la photo, 0-255. */
export function gainPhoto(v, ton) {
  const b = blancOeil(v);
  /* œil fermé, lunettes noires : le « blanc » est plus sombre que la peau, on ne s'y fie pas */
  if (!b || clarte(b) < clarte(ton) * 0.85) return [1, 1, 1];
  const Y = lin(clarte(b)),
    g = borne(lin(BLANC) / Math.max(1e-3, Y), 1, GAIN_MAX);
  return b.map((x, k) => g * Math.pow(borne((NEUTRE[k] * Y) / Math.max(1e-3, lin(x)), 0.5, 2), TEINTE));
}
