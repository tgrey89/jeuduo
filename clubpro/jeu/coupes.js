/* Coupes de footballeurs : fondus de la peau vers les cheveux, dessus travaillé.
   Repère des directions : celui de cheveux.js (p : tête normalisée, h : 1 sur le dessus, 0 sur les côtés).
   bord : longueur à la lisière, en part de la longueur normale ; croix : mèche en volume ; dense : brins serrés.
   dir -> [vers l'extérieur, x, y, z] ; longueurs et largeurs en cm ; touffe : force avec laquelle les pointes se rejoignent. */
import { doux } from '../scan/calculs.js';

/* Fondu : hauteur (cm, tête de référence, au-dessus de l'oreille) où la peau est nue, puis où les cheveux sont pleins.
   reste : part de repousse visible en bas ; raie : trait rasé sur le côté {x, large} */
export const FONDUS = {
  c: { bas: 2.5, haut: 9, reste: 0.12 },
  f: { bas: 3.5, haut: 10, reste: 0.1 },
  p: { bas: 2.5, haut: 9.5, reste: 0.12 },
  k: { bas: 4, haut: 10, reste: 0.2, raie: { x: 4.4, large: 0.32 } },
  o: { bas: 3.5, haut: 9.5, reste: 0.1 },
  v: { bas: 4, haut: 10, reste: 0.12 },
  j: { bas: 4, haut: 11, reste: 0.15 },
  u: { bas: 0, haut: 7, reste: 0.45 },
  s: { bas: 0.5, haut: 8, reste: 0.3 },
};

/* 1 à l'avant de la tête, 0 à l'arrière */
const devant = (p) => doux(-0.25, 0.3, p[2]);

/* Coupe de chaque visage généré (rang dans visages.json) ; les autres gardent celle de leur fiche. */
export const COUPE_JOUEUR = { 0: 'p', 1: 'f', 2: 'o', 3: 'c', 4: 'k', 5: 'b', 6: 'c', 11: 'z', 14: 'x' };

export const MODERNES = {
  /* dégradé : dessus court, un peu en avant, en petites touffes */
  c: {
    n: 13000,
    seg: 2,
    lar: 0.3,
    haut: 2.3,
    bas: 0.35,
    mil: 0.9,
    jit: 0.3,
    touffe: 0.35,
    gr: 0.15,
    dir: (p, h) => [0.4 + 0.3 * h, p[0] * 0.3 * h, -0.6 * (1 - h), 0.55 * h - 0.15 * (1 - h)],
  },
  /* crop : dessus texturé ramené vers l'avant, frange courte et droite */
  f: {
    n: 9500,
    seg: 3,
    lar: 0.4,
    haut: 3.5,
    bas: 0.5,
    mil: 1.4,
    jit: 0.3,
    touffe: 0.6,
    bord: 0.8,
    gr: 0.7,
    dir: (p, h) => [0.3 + 0.15 * h, p[0] * 0.3 * h, -0.6 * (1 - h), 0.95 * h + 0.1],
  },
  /* volume : relevé au front, couché vers l'arrière */
  p: {
    souple: 0.012,
    n: 7000,
    seg: 4,
    lar: 0.45,
    haut: 6,
    bas: 0.6,
    mil: 2,
    jit: 0.07,
    touffe: 0.18,
    gr: 0.85,
    dir: (p, h) => [0.16 + 0.5 * h * devant(p), p[0] * 0.15, -0.45 * (1 - h), -0.85],
  },
  /* raie rasée : dessus peigné sur le côté */
  k: {
    souple: 0.015,
    n: 7500,
    seg: 4,
    lar: 0.42,
    haut: 4.8,
    bas: 0.5,
    mil: 1.4,
    jit: 0.07,
    touffe: 0.18,
    gr: 0.85,
    dir: (p, h) => [0.18 + 0.25 * h * devant(p), -0.85 * h, -0.6 * (1 - h), -0.2 * h],
  },
  /* bouclé : vraies boucles sur le dessus */
  o: {
    frise: 2,
    n: 4200,
    seg: 2,
    lar: 1.7,
    haut: 4.4,
    bas: 0.8,
    mil: 2.4,
    jit: 0.75,
    gr: 0.35,
    dir: (p, h) => [0.8, p[0] * 0.4, 0, 0.35 * h],
  },
  /* vanilles courtes : petites mèches torsadées, séparées */
  v: {
    dense: true,
    croix: true,
    n: 1500,
    seg: 3,
    lar: 0.62,
    haut: 3.6,
    bas: 0.8,
    mil: 2,
    jit: 0.75,
    gr: 0.7,
    dir: (p, h) => [0.75, p[0] * 0.9, 0, 0.3 * h],
  },
  /* crête douce : tout remonte vers le milieu */
  j: {
    n: 8500,
    seg: 3,
    lar: 0.38,
    haut: 4,
    bas: 0.4,
    mil: 1.2,
    jit: 0.22,
    touffe: 0.45,
    gr: 0,
    dir: (p, h) => [0.6, -p[0] * 3.2 * h, 0.4 * h - 0.5 * (1 - h), 0.1],
  },
};
