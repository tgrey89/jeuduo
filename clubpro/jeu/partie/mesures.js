/* Mesures de fluidité sur l’appareil. */
import { NOM, VERSION } from '../version.js';
import { $ } from './base.js';
import { C } from './sauvegarde.js';
import { etat } from './etat.js';
import { canvas } from '../affichage/scene.js';

export const M = { t0: 0, lat: [], ft: [], cpu: 0, n: 0, time: 0, slow: 0 };
let measT = 0;
export function measReset() {
  M.t0 = 0;
  M.lat.length = 0;
  M.ft.length = 0;
  M.cpu = M.n = M.time = M.slow = 0;
}
export function measAdd(ms, cpu) {
  if (etat.warm > 0) {
    etat.warm--;
    return;
  }
  if (ms > 1500) return;
  M.n++;
  M.time += ms;
  M.cpu += cpu;
  if (ms > (etat.capMs || 16.7) * 1.4) M.slow++;
  M.ft.push(ms);
  if (M.ft.length > 18000) M.ft.shift();
}
export const med = (a) => {
  if (!a.length) return 0;
  const b = [...a].sort((x, y) => x - y);
  return b[b.length >> 1];
};
export function measData() {
  const f = [...M.ft].sort((a, b) => b - a),
    k = Math.max(1, Math.ceil(f.length / 100)),
    worst = f.slice(0, k).reduce((a, b) => a + b, 0) / k,
    S = etat.w ? etat.w.cmdStat : { given: 0, done: 0, lost: 0, waitMax: 0, cut: 0 },
    h = etat.w ? etat.w.hs : { aimed: 0, hit: 0 };
  return [
    ['Images par seconde', M.n ? ((1000 * M.n) / M.time).toFixed(0) : '-'],
    ['Pires moments (1 %)', f.length ? (1000 / worst).toFixed(0) + ' i/s' : '-'],
    ['Maximum permis par le téléphone', etat.capMs ? (1000 / etat.capMs).toFixed(0) + ' i/s' : '-'],
    ['Images en retard', M.n ? ((M.slow / M.n) * 100).toFixed(1).replace('.', ',') + ' %' : '-'],
    ['Niveau de qualité', 5 - etat.ql + ' sur 5'],
    ['Calcul par image', M.n ? (M.cpu / M.n).toFixed(1).replace('.', ',') + ' ms' : '-'],
    [
      'Geste : relâcher → ballon',
      M.lat.length ? med(M.lat).toFixed(0) + ' ms (max ' + Math.max(...M.lat).toFixed(0) + ')' : '-',
    ],
    ['Ordres donnés / perdus / coupés par un adversaire', S.given + ' / ' + S.lost + ' / ' + S.cut],
    ['Passes au joueur visé', h.hit + ' / ' + h.aimed],
    ['Résolution', canvas.width + ' × ' + canvas.height + ' (×' + etat.dpr.toFixed(2) + ')'],
    ['Écran', innerWidth + ' × ' + innerHeight],
  ];
}
export const measHTML = () =>
  '<div class="ms">' +
  measData()
    .map(([a, b]) => `<span>${a}</span><b>${b}</b>`)
    .join('') +
  '</div>';
export function measLive(dt) {
  const e = $('meas');
  e.hidden = !C.meas || etat.phase !== 'play';
  if (e.hidden) return;
  if ((measT -= dt) > 0) return;
  measT = 0.5;
  e.innerHTML = measHTML();
}
export async function measCopy(b) {
  const t =
    `${NOM}, version ${VERSION}\n` +
    measData()
      .map((x) => x.join(' : '))
      .join('\n') +
    '\n' +
    window.GARDE.erreurs.map((e) => 'Erreur : ' + e + '\n').join('') +
    navigator.userAgent;
  try {
    await navigator.clipboard.writeText(t);
    b.textContent = 'Mesures copiées';
  } catch (e) {
    b.textContent = "Copie refusée : faites une capture d'écran";
  }
}
