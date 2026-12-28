/* Saisie du visage : caméra en direct, vidéo ou photos. Garde la meilleure image de face et de chaque côté.
   Sortie : liste de vues prêtes pour visage.js. Rien n'est envoyé ni enregistré ici. */
import { ouvrir } from './repere.js';
import { nettete } from './visage.js';
const attend = (ms) => new Promise((r) => setTimeout(r, ms));
export function trieur() {
  const c = { face: null, g: null, d: null };
  return {
    c,
    ajoute(v, img) {
      const { net, lum } = nettete(img, v.p),
        a = Math.abs(v.lacet);
      v.lum = lum;
      v.net = net;
      const k = a < 11 ? 'face' : a > 16 && a < 46 ? (v.lacet > 0 ? 'd' : 'g') : null;
      if (!k || v.taille < img.height * 0.12) return null;
      const n =
        (Math.sqrt(net) * (lum < 45 ? 0.4 : 1)) /
        (k === 'face' ? 1 + a * 0.12 + Math.abs(v.tangage + 4) * 0.05 : 1 + Math.abs(a - 27) * 0.1);
      if (!c[k] || n > c[k].note) {
        v.note = n;
        v.img = img;
        c[k] = v;
      }
      return k;
    },
    vues: () => [c.face, c.g, c.d].filter(Boolean),
  };
}
const toile = document.createElement('canvas'),
  tg = toile.getContext('2d', { willReadFrequently: true });
function image(src, w, h, max) {
  const k = Math.min(1, max / Math.max(w, h));
  toile.width = Math.round(w * k);
  toile.height = Math.round(h * k);
  tg.drawImage(src, 0, 0, toile.width, toile.height);
  return toile;
}
const pixels = () => tg.getImageData(0, 0, toile.width, toile.height);
export async function depuisPhotos(fichiers, suivi, tri = trieur()) {
  const M = await ouvrir(suivi);
  let vu = 0;
  for (const f of fichiers) {
    const u = URL.createObjectURL(f),
      i = new Image();
    try {
      i.src = u;
      await i.decode();
      image(i, i.naturalWidth, i.naturalHeight, 1400);
      const v = M.voir(toile);
      if (v) {
        vu++;
        tri.ajoute(v, pixels());
      }
    } finally {
      URL.revokeObjectURL(u);
    }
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
    const n = Math.max(8, Math.min(36, Math.round(D * 5)));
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
        tri.ajoute(r, pixels());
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
          k = tri.ajoute(v, img);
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
          m = "Tournez doucement la tête d'un côté";
          if ((k === 'g' || k === 'd') && a > 20) {
            if (++ok >= 5) {
              cote = k;
              pas = 2;
              ok = 0;
            }
          }
        } else {
          m = "Parfait. Maintenant de l'autre côté";
          if ((k === 'g' || k === 'd') && k !== cote && a > 20 && ++ok >= 5) {
            dit('Terminé', 1, 3);
            return tri;
          }
        }
      }
      dit(m, ok / (pas ? 5 : 8), pas);
      await new Promise((r) => requestAnimationFrame(r));
    }
    return tri.c.face && stop.garde ? tri : null;
  } finally {
    flux.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  }
}
