/* Visages enregistrés sur l'appareil : IndexedDB, sinon localStorage (trois au plus). Reprend l'ancienne liste. */
const CLE = 'clubpro-visages';
export let MAX = 12;
let base = null;
const ouvre = () =>
  (base =
    base ||
    new Promise((ok, ko) => {
      const t = setTimeout(() => ko(Error('délai')), 3000),
        r = indexedDB.open('clubpro', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('v');
      r.onsuccess = () => {
        clearTimeout(t);
        ok(r.result);
      };
      r.onerror = r.onblocked = () => {
        clearTimeout(t);
        ko(r.error || Error('base'));
      };
    }));
export const op = async (m, f) => {
  const d = await ouvre();
  return new Promise((ok, ko) => {
    const t = d.transaction('v', m),
      q = f(t.objectStore('v'));
    t.oncomplete = () => ok(q.result);
    t.onerror = t.onabort = () => ko(t.error);
  });
};
export async function lire() {
  let L = null;
  try {
    L = await op('readonly', (s) => s.get('liste'));
  } catch (e) {
    base = null;
    MAX = 3;
  }
  if (!L) {
    try {
      L = JSON.parse(localStorage.getItem(CLE) || '[]');
    } catch (e) {
      L = [];
    }
    if (L.length && MAX > 3 && (await ecrire(L)))
      try {
        localStorage.removeItem(CLE);
      } catch (e) {}
  }
  return L;
}
export async function ecrire(L) {
  try {
    if (MAX > 3) {
      await op('readwrite', (s) => s.put(L, 'liste'));
      return true;
    }
  } catch (e) {
    console.warn(e);
    return false;
  }
  try {
    localStorage.setItem(CLE, JSON.stringify(L));
    return true;
  } catch (e) {
    return false;
  }
}
