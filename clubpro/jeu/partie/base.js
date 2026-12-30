/* Raccourcis partagés : règles du match, accès à la page, bornes et amortissement. */

export const SIM = window.SIM;
export const P = SIM.P;
export const $ = (i) => document.getElementById(i);
export const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
