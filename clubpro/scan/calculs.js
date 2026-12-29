/* Petits calculs communs aux visages. */
export const borne = (v, a, b) => (v < a ? a : v > b ? b : v);
/* passage progressif de 0 (en a) à 1 (en b) */
export const doux = (a, b, x) => {
  const t = borne((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
