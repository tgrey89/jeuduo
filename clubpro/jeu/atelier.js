/* Outils communs aux décors : toile à dessiner et hasard toujours identique d'une partie à l'autre. */
export const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
};
export const clampU = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
let sd = 11;
export const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
/* Hasard à part, qui repart toujours de la même graine : un stade rebâti est toujours le même. */
export const tirage = (graine) => () => (graine = (graine * 16807) % 2147483647) / 2147483647;
