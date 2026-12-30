/* Saisie du visage : caméra en direct, vidéo ou photos. Garde la meilleure image de face et de chaque côté.
   Sortie : liste de vues prêtes pour visage.js. Rien n'est envoyé ni enregistré ici. */
import { ouvrir } from './repere.js';
import { trieur } from './tri.js';
const attend = (ms) => new Promise((r) => setTimeout(r, ms));
export { trieur };
const PHOTO_MAX = 2400; // pixels : une photo de téléphone en a 4000 à 8000, soit 50 à 190 Mo une fois ouverte
const PHOTOS_MAX = 20;
const PAUSE_MS = 40; // laisse le navigateur rendre la mémoire de la photo précédente
const grande = document.createElement('canvas'),
  gg = grande.getContext('2d', { willReadFrequently: true });
const toile = document.createElement('canvas'),
  tg = toile.getContext('2d', { willReadFrequently: true });
function image(src, w, h, max, vers = toile) {
  const k = Math.min(1, max / Math.max(w, h));
  vers.width = Math.round(w * k);
  vers.height = Math.round(h * k);
  (vers === toile ? tg : gg).drawImage(src, 0, 0, vers.width, vers.height);
  return vers;
}
/* Images de travail remises à zéro : leur mémoire est rendue. */
export function vider() {
  for (const c of [grande, toile, coupe]) c.width = c.height = 0;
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
const pixels = () => tg.getImageData(0, 0, toile.width, toile.height);
/* Vue recadrée autour de la tête, reprise dans l'image d'origine : plus de détail de peau pour moins de mémoire. */
const COTE_MAX = 1300; // pixels
const MARGE = 1.05; // de part et d'autre du centre, en hauteurs de visage : cheveux et cou compris
const coupe = document.createElement('canvas'),
  cg = coupe.getContext('2d', { willReadFrequently: true });
const plein = (src, w, h) => (v) => {
  const k = v.img.width / w,
    cx = (v.p[10 * 3] + v.p[152 * 3]) / 2 / k,
    cy = (v.p[10 * 3 + 1] + v.p[152 * 3 + 1]) / 2 / k,
    m = (v.taille * MARGE) / k,
    x0 = Math.max(0, Math.floor(cx - m)),
    y0 = Math.max(0, Math.floor(cy - m)),
    l = Math.min(w, Math.ceil(cx + m)) - x0,
    e = Math.min(h, Math.ceil(cy + m)) - y0,
    z = Math.min(1, COTE_MAX / Math.max(l, e));
  coupe.width = Math.round(l * z);
  coupe.height = Math.round(e * z);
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
    img: cg.getImageData(0, 0, coupe.width, coupe.height),
  };
};
export async function depuisPhotos(fichiers, suivi, tri = trieur()) {
  const M = await ouvrir(suivi);
  let vu = 0;
  for (const f of [...fichiers].slice(0, PHOTOS_MAX)) {
    if (!(await reduire(f))) continue;
    image(grande, grande.width, grande.height, 1400);
    const v = M.voir(toile);
    if (v) {
      vu++;
      tri.ajoute(v, pixels(), plein(grande, grande.width, grande.height));
    }
    await attend(PAUSE_MS);
  }
  if (!vu) throw Error('visage');
  return tri;
}
export async function depuisVideo(f, suivi, avance) {
  const M = await ouvrir(suivi),
    u = URL.createObjectURL(f),
    v = document.createElement('video'),
    tri = trieur();
  v.muted = v.playsInline = true;
  v.setAttribute('playsinline', '');
  v.preload = 'auto';
  v.src = u;
  v.style.cssText = 'position:fixed;width:2px;height:2px;opacity:.01;pointer-events:none';
  document.body.append(v);
  try {
    await new Promise((ok, ko) => {
      v.onloadeddata = ok;
      v.onerror = () => ko(Error('video'));
      setTimeout(() => ko(Error('video')), 15000);
    });
    try {
      await v.play();
      v.pause();
    } catch (e) {}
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
      const s = new Promise((r) => {
        v.onseeked = r;
        setTimeout(r, 1500);
      });
      v.currentTime = ((i + 0.4) / n) * D;
      await s;
      image(v, v.videoWidth, v.videoHeight, 1100);
      const r = M.voir(toile);
      if (r) {
        vu++;
        tri.ajoute(r, pixels(), plein(v, v.videoWidth, v.videoHeight));
      }
      avance((i + 1) / n, tri);
      await attend(0);
    }
    if (!vu) throw Error('visage');
    return tri;
  } finally {
    v.remove();
    URL.revokeObjectURL(u);
  }
}
/* Direct : `dit(texte, avancement 0-1, étape)` à chaque image ; rend la main dès que face + deux côtés sont bons. */
const LOIN = 38; // degrés : le côté du visage est bien vu
const TENUE = 16; // images ; quelqu'un qui tourne peu la tête finit quand même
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
      image(video, video.videoWidth, video.videoHeight, 1100);
      const v = M.voir(toile);
      trait.width = toile.width;
      trait.height = toile.height;
      let m = "Placez votre visage dans l'ovale";
      if (v) {
        g.fillStyle = 'rgba(255,255,255,.75)';
        const q = toile.height / 520;
        for (let i = 0; i < 468; i += 2) g.fillRect(v.p[i * 3] - q / 2, v.p[i * 3 + 1] - q / 2, q * 1.3, q * 1.3);
        const a = Math.abs(v.lacet),
          t = v.taille / toile.height,
          img = pixels(),
          k = tri.ajoute(v, img, plein(video, video.videoWidth, video.videoHeight)),
          cotes = k && k[0];
        if (t < 0.26) m = 'Approchez un peu';
        else if (t > 0.72) m = 'Reculez un peu';
        else if (v.lum < 48) m = 'Trop sombre : mettez-vous face à une lumière';
        else if (pas === 0) {
          m = 'Regardez droit devant, bouche fermée';
          if (k === 'face' && Math.abs(v.tangage + 4) < 14) {
            if (++ok >= 8) {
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
            return tri;
          }
        }
      }
      dit(m, ok / (pas ? TENUE : 8), pas);
      await new Promise((r) => requestAnimationFrame(r));
    }
    return tri.c.face && stop.garde ? tri : null;
  } finally {
    flux.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  }
}
