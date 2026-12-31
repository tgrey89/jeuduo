/* Grain de la peau d'un visage scanné : seul le détail fin de la photo (pores, rides, poils) devient du relief. Les grandes
   taches sombres (sourcils, barbe, ombres) n'en sont pas : prises pour des creux, elles cernaient les yeux de noir. */
import * as THREE from 'three';
import { CORPS_TETE } from '../reglages/corps.js';

const { COTE, FLOU, FORCE, PORES } = CORPS_TETE.GRAIN;

/* Bruit toujours le même, entre -1 et 1, lissé sur `pas` points : un grain de peau, pas de la neige. */
function grainRegulier(x, y, pas) {
  const hasard = (i, j) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return (s - Math.floor(s)) * 2 - 1;
  };
  const i = Math.floor(x / pas),
    j = Math.floor(y / pas),
    a = x / pas - i,
    b = y / pas - j,
    u = a * a * (3 - 2 * a),
    v = b * b * (3 - 2 * b);
  return (
    (hasard(i, j) * (1 - u) + hasard(i + 1, j) * u) * (1 - v) + (hasard(i, j + 1) * (1 - u) + hasard(i + 1, j + 1) * u) * v
  );
}

/* Relief moyen du détail lu sur la photo, puis pores ajoutés pour atteindre la cible : une photo de téléphone prise de
   loin donne une peau lisse comme du plastique à côté d'un visage scanné de près. d : gris du relief, 128 = à plat. */
function ajouterPores(d) {
  let somme = 0;
  for (let i = 0; i < d.length; i += 16) somme += Math.abs(d[i] - 128);
  const manque = PORES.cible - somme / (d.length / 16);
  if (manque <= 0) return;
  for (let y = 0; y < COTE; y++)
    for (let x = 0; x < COTE; x++) {
      const i = (y * COTE + x) * 4,
        pore = grainRegulier(x, y, PORES.fin) * (1 - PORES.partLarge) + grainRegulier(x, y, PORES.large) * PORES.partLarge;
      d[i] = d[i + 1] = d[i + 2] = d[i] + pore * manque * 2;
    }
}

/* image : canvas de la peau habillée. Rend une texture grise, 128 = à plat. */
export function grainPeau(image) {
  const net = document.createElement('canvas');
  net.width = net.height = COTE;
  const gn = net.getContext('2d', { willReadFrequently: true });
  gn.drawImage(image, 0, 0, COTE, COTE);
  /* flou sans filtre de canvas (Safari n'en a pas) : on réduit puis on agrandit */
  const petit = document.createElement('canvas');
  petit.width = petit.height = Math.round(COTE / FLOU);
  petit.getContext('2d').drawImage(net, 0, 0, petit.width, petit.height);
  const flou = document.createElement('canvas');
  flou.width = flou.height = COTE;
  const gf = flou.getContext('2d', { willReadFrequently: true });
  gf.drawImage(petit, 0, 0, COTE, COTE);
  const a = gn.getImageData(0, 0, COTE, COTE);
  const b = gf.getImageData(0, 0, COTE, COTE).data;
  const d = a.data;
  for (let i = 0; i < d.length; i += 4) {
    const fin = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 - (b[i] * 0.3 + b[i + 1] * 0.59 + b[i + 2] * 0.11);
    d[i] = d[i + 1] = d[i + 2] = 128 + fin * FORCE;
  }
  ajouterPores(d);
  gn.putImageData(a, 0, 0);
  petit.width = petit.height = flou.width = flou.height = 1;
  const t = new THREE.CanvasTexture(net);
  t.anisotropy = 4;
  return t;
}
