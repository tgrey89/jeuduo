/* Mémoire des têtes : chaque visage est refabriqué pour chaque corps qui le porte. Sans tri, chaque club rencontré en ajoute. */

const portees = new Map(); // visage -> { corps: nombre de joueurs qui le portent }

export function porter(visage, corps) {
  const n = portees.get(visage) || {};
  n[corps] = (n[corps] || 0) + 1;
  portees.set(visage, n);
}

export function deposer(visage, corps) {
  const n = portees.get(visage);
  if (n && n[corps]) n[corps]--;
}

/* Une forme partage des données avec le corps, encore utilisé par d'autres : on les détache avant de la jeter. */
function liberer(forme, partagees) {
  for (const nom of Object.keys(forme.attributes)) {
    if (partagees.has(forme.attributes[nom])) forme.deleteAttribute(nom);
  }
  forme.dispose();
}

/* Jette les têtes que plus personne ne porte, sauf celles des corps de base, qui resservent à chaque match.
   peau(corps) rend la forme de peau du corps. */
export function trierTetes(peau) {
  for (const [visage, n] of portees) {
    for (const corps of Object.keys(n)) {
      if (n[corps]) continue;
      delete n[corps];
      if (!corps.includes('@')) continue;
      const partagees = new Set(Object.values(peau(corps).attributes));
      for (const forme of visage.g[corps] || []) {
        if (forme.userData.low) liberer(forme.userData.low, partagees);
        liberer(forme, partagees);
      }
      delete visage.g[corps];
    }
    if (!Object.keys(n).length) portees.delete(visage);
  }
}
