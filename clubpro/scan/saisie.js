/* Saisie du visage : caméra en direct, vidéo ou photos. Garde la meilleure image de face et de chaque côté.
   Sortie : liste de vues prêtes pour visage.js. Rien n'est envoyé ni enregistré ici. */
import { SCAN_SAISIE, SCAN_TRI } from '../jeu/reglages/scan.js';
import { fermer, ouvrir } from './repere.js';
import { trieur } from './tri.js';
import { lirePhoto } from './exposition.js';
import { nettete, peau } from './visage.js';
const attend = (ms) => new Promise((r) => setTimeout(r, ms));
export { fermer, trieur };
const { OUVERTURE_MS, LANCE_MS, SAUT_MS, IMAGE_MS } = SCAN_SAISIE.FILM;
const { PHOTO_MAX, PHOTOS_MAX, PAUSE_MS, COTE_MAX, MARGE, LOIN, FACE, MENTON, TENUE, DIRECT_MAX, DIRECT_MS } =
  SCAN_SAISIE;
let coteMax = COTE_MAX;
/* part : 1, ou moins quand le téléphone a déjà manqué de mémoire */
export const alleger = (part) => (coteMax = Math.round(COTE_MAX * part));
const grande = document.createElement('canvas'),
  gg = grande.getContext('2d', { willReadFrequently: true });
const toile = document.createElement('canvas'),
  tg = toile.getContext('2d', { willReadFrequently: true });
/* Donner une taille à un canvas, même la sienne, lui refait une mémoire neuve ; Safari tarde à rendre l'ancienne et finit
   par relancer la page. On n'y touche que si elle change. */
function taille(c, w, h) {
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
}
function image(src, w, h, max, vers = toile) {
  const k = Math.min(1, max / Math.max(w, h));
  taille(vers, Math.round(w * k), Math.round(h * k));
  (vers === toile ? tg : gg).drawImage(src, 0, 0, vers.width, vers.height);
  return vers;
}
/* Images de travail remises à zéro : leur mémoire est rendue. */
export function vider() {
  for (const c of [grande, toile, ...Object.values(gardees)]) c.width = c.height = 0;
}
/* Ouvre la photo, la réduit et la relâche aussitôt. Rend faux si elle est illisible. */
async function reduire(f) {
  const u = URL.createObjectURL(f);
  const i = new Image();
  try {
    i.src = u;
    await i.decode();
    image(i, i.naturalWidth, i.naturalHeight, PHOTO_MAX, grande);
    return true;
  } catch (e) {
    console.warn(e);
    return false;
  } finally {
    i.src = '';
    URL.revokeObjectURL(u);
  }
}
/* Netteté, clarté, teint et lunettes du visage : on ne lit que lui, pas l'image entière. */
function mesure(v) {
  const x = [234, 454, 10, 152].map((i) => v.p[i * 3]);
  const y = [234, 454, 10, 152].map((i) => v.p[i * 3 + 1]);
  const x0 = Math.max(0, Math.floor(Math.min(...x)) - 2);
  const y0 = Math.max(0, Math.floor(Math.min(...y)) - 2);
  const l = Math.min(toile.width, Math.ceil(Math.max(...x)) + 3) - x0;
  const h = Math.min(toile.height, Math.ceil(Math.max(...y)) + 3) - y0;
  const vu = { width: toile.width, height: toile.height, net: 0, lum: 0 };
  if (l < 4 || h < 4) return vu;
  const p = v.p.slice();
  for (let i = 0; i < p.length; i += 3) {
    p[i] -= x0;
    p[i + 1] -= y0;
  }
  const img = tg.getImageData(x0, y0, l, h),
    coupe = { ...v, p, w: l, h, img };
  return Object.assign(vu, nettete(img, p), lirePhoto(coupe, peau(coupe)));
}
/* Un canvas par angle, toujours le même : une meilleure image s'y dessine sur l'ancienne, sans mémoire neuve.
   Les pixels ne sont lus qu'à la fin, par lit(). */
const gardees = {};
const plein = (src, w, h) => (v, nom) => {
  const coupe = (gardees[nom] = gardees[nom] || document.createElement('canvas')),
    cg = coupe.getContext('2d', { willReadFrequently: true });
  const k = v.img.width / w,
    cx = (v.p[10 * 3] + v.p[152 * 3]) / 2 / k,
    cy = (v.p[10 * 3 + 1] + v.p[152 * 3 + 1]) / 2 / k,
    m = (v.taille * MARGE) / k,
    x0 = Math.max(0, Math.floor(cx - m)),
    y0 = Math.max(0, Math.floor(cy - m)),
    l = Math.min(w, Math.ceil(cx + m)) - x0,
    e = Math.min(h, Math.ceil(cy + m)) - y0,
    z = Math.min(1, coteMax / Math.max(l, e));
  taille(coupe, Math.round(l * z), Math.round(e * z));
  cg.drawImage(src, x0, y0, l, e, 0, 0, coupe.width, coupe.height);
  const p = v.p.slice();
  for (let i = 0; i < p.length; i += 3) {
    p[i] = (p[i] / k - x0) * z;
    p[i + 1] = (p[i + 1] / k - y0) * z;
    p[i + 2] *= z / k;
  }
  return {
    ...v,
    p,
    w: coupe.width,
    h: coupe.height,
    taille: (v.taille * z) / k,
    img: { width: coupe.width, height: coupe.height },
    lit: () => cg.getImageData(0, 0, coupe.width, coupe.height),
  };
};
/* Fin de la saisie : chaque vue reçoit ses pixels, et son canvas est rendu. */
function lisVues(tri) {
  for (const [nom, v] of Object.entries(tri.c)) {
    if (!v.lit) continue;
    v.img = v.lit();
    delete v.lit;
    gardees[nom].width = gardees[nom].height = 0;
  }
  return tri;
}
export async function depuisPhotos(fichiers, suivi, tri = trieur()) {
  const M = await ouvrir(suivi);
  let vu = 0;
  for (const f of [...fichiers].slice(0, PHOTOS_MAX)) {
    if (!(await reduire(f))) continue;
    image(grande, grande.width, grande.height, 1400);
    const v = M.voir(toile);
    if (v) {
      vu++;
      tri.ajoute(v, mesure(v), plein(grande, grande.width, grande.height));
    }
    await attend(PAUSE_MS);
  }
  if (!vu) throw Error('visage');
  return lisVues(tri);
}
/* Attend un des événements, au plus `ms`. Rend son nom, ou '' si rien n'est venu. */
const guette = (v, noms, ms) =>
  new Promise((rend) => {
    const fini = (e) => {
      clearTimeout(minuteur);
      noms.forEach((n) => v.removeEventListener(n, fini));
      rend(e ? e.type : '');
    };
    const minuteur = setTimeout(fini, ms);
    noms.forEach((n) => v.addEventListener(n, fini));
  });
const illisible = (detail) => Object.assign(Error('video'), { detail });
/* Sur iPhone, Safari ne donne d'abord que la durée et la taille : aucune image avant d'avoir lancé la lecture. Le film
   est ouvert tout de suite, avant le téléchargement du moteur : la lecture suit alors le geste de la personne. */
async function ouvreFilm(v, u) {
  const pret = guette(v, ['loadedmetadata', 'error'], OUVERTURE_MS);
  v.src = u;
  v.load();
  const venu = await pret;
  if (!venu) throw illisible('pas de réponse');
  if (venu === 'error') throw illisible('erreur ' + (v.error ? v.error.code : ''));
  await Promise.race([v.play().catch(() => {}), attend(LANCE_MS)]);
  v.pause();
  if (!v.videoWidth) throw illisible('aucune image');
}
/* Va à l'instant t et attend que l'image soit vraiment affichée. */
async function vaA(v, t) {
  const arrive = guette(v, ['seeked'], SAUT_MS);
  const affichee = v.requestVideoFrameCallback ? new Promise((rend) => v.requestVideoFrameCallback(rend)) : null;
  v.currentTime = t;
  await arrive;
  if (affichee) await Promise.race([affichee, attend(IMAGE_MS)]);
}
export async function depuisVideo(f, suivi, avance) {
  const u = URL.createObjectURL(f),
    v = document.createElement('video'),
    tri = trieur();
  v.muted = v.playsInline = true;
  v.setAttribute('playsinline', '');
  v.setAttribute('muted', '');
  v.preload = 'auto';
  v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none';
  document.body.append(v);
  try {
    await ouvreFilm(v, u);
    const M = await ouvrir(suivi);
    let D = v.duration;
    if (!isFinite(D)) {
      v.currentTime = 1e6;
      await attend(400);
      D = isFinite(v.duration) ? v.duration : v.currentTime;
    }
    D = Math.min(D, 20);
    const n = Math.max(8, Math.min(45, Math.round(D * 6)));
    let vu = 0;
    for (let i = 0; i < n; i++) {
      await vaA(v, ((i + 0.4) / n) * D);
      if (v.readyState < 2) continue;
      image(v, v.videoWidth, v.videoHeight, 1100);
      const r = M.voir(toile);
      if (r) {
        vu++;
        tri.ajoute(r, mesure(r), plein(v, v.videoWidth, v.videoHeight));
      }
      avance((i + 1) / n, tri);
      await attend(0);
    }
    if (!vu) throw Error('visage');
    return lisVues(tri);
  } finally {
    v.removeAttribute('src');
    v.load();
    v.remove();
    URL.revokeObjectURL(u);
  }
}
export async function enDirect(video, trait, dit, stop) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Error('camera');
  let flux;
  try {
    flux = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } },
    });
  } catch (e) {
    throw Error('camera');
  }
  const tri = trieur(),
    g = trait.getContext('2d');
  let ok = 0,
    pas = 0,
    cote = null;
  try {
    video.srcObject = flux;
    await video.play();
    const M = await ouvrir((p) => dit('Préparation… ' + Math.round(p * 100) + ' %', 0, 0));
    while (!stop.on) {
      const debut = performance.now();
      image(video, video.videoWidth, video.videoHeight, DIRECT_MAX);
      const v = M.voir(toile);
      taille(trait, toile.width, toile.height);
      g.clearRect(0, 0, trait.width, trait.height);
      let m = "Placez votre visage dans l'ovale";
      if (v) {
        g.fillStyle = 'rgba(255,255,255,.75)';
        const q = toile.height / 520;
        for (let i = 0; i < 468; i += 2) g.fillRect(v.p[i * 3] - q / 2, v.p[i * 3 + 1] - q / 2, q * 1.3, q * 1.3);
        const a = Math.abs(v.lacet),
          t = v.taille / toile.height,
          k = tri.ajoute(v, mesure(v), plein(video, video.videoWidth, video.videoHeight)),
          cotes = k && k[0];
        if (t < 0.26) m = 'Approchez un peu';
        else if (t > 0.72) m = 'Reculez un peu';
        else if (v.lum < 48) m = 'Trop sombre : mettez-vous face à une lumière';
        else if (pas === 0) {
          const leve = v.tangage - SCAN_TRI.TANGAGE_NEUTRE; // négatif : tête baissée, ou téléphone tenu trop haut
          const droit = Math.abs(leve) < MENTON;
          if (droit) m = 'Regardez droit devant, bouche fermée';
          else m = leve < 0 ? 'Levez un peu le menton' : 'Baissez un peu le menton';
          if (k === 'face' && droit) {
            if (++ok >= FACE) {
              pas = 1;
              ok = 0;
            }
          } else ok = Math.max(0, ok - 1);
        } else if (pas === 1) {
          m = a > 20 ? 'Encore un peu, lentement' : "Tournez doucement la tête d'un côté";
          if (cotes && k !== 'face' && a > 20) {
            if ((ok += a > LOIN ? 4 : 1) >= TENUE) {
              cote = cotes;
              pas = 2;
              ok = 0;
            }
          }
        } else {
          const bon = cotes && k !== 'face' && cotes !== cote && a > 20;
          m = bon ? 'Encore un peu, lentement' : "Parfait. Maintenant de l'autre côté";
          if (bon && (ok += a > LOIN ? 4 : 1) >= TENUE) {
            dit('Terminé', 1, 3);
            return lisVues(tri);
          }
        }
      }
      dit(m, ok / (pas ? TENUE : FACE), pas);
      await attend(Math.max(0, DIRECT_MS - (performance.now() - debut)));
      await new Promise((r) => requestAnimationFrame(r));
    }
    return tri.c.face && stop.garde ? lisVues(tri) : null;
  } finally {
    trait.width = trait.height = 0;
    flux.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  }
}
