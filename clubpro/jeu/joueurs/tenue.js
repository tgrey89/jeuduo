/* Dessin du maillot, du short et des chaussures. */
import { CORPS_TENUE } from '../reglages/corps.js';
import * as THREE from 'three';
import { peindreBlason } from '../blasons.js';
import { TX } from './donnees.js';

const { BLASON_MAILLOT, FINITIONS } = CORPS_TENUE;
let shoeImg = null;
let masques = null; // un dessin par finition, fabriqués une seule fois

/* Sépare les trois couches de `kit_f.png` : chacune devient un dessin blanc dont seule la transparence compte. */
function masquesFinitions() {
  if (masques || !TX.kit_f) return masques;
  const image = TX.kit_f.image;
  const cote = image.width;
  const lecture = document.createElement('canvas');
  lecture.width = lecture.height = cote;
  const x = lecture.getContext('2d', { willReadFrequently: true });
  x.drawImage(image, 0, 0);
  const lu = x.getImageData(0, 0, cote, cote).data;
  masques = [0, 1, 2].map((couche) => {
    const dessin = document.createElement('canvas');
    dessin.width = dessin.height = cote;
    const sortie = new ImageData(cote, cote);
    sortie.data.fill(255);
    for (let i = 0; i < cote * cote; i++) sortie.data[i * 4 + 3] = lu[i * 4 + couche];
    dessin.getContext('2d').putImageData(sortie, 0, 0);
    return dessin;
  });
  return masques;
}

/* Bords de manches, col, bandes des flancs, bas du short : ce qui fait lire une tenue de football et non un t-shirt. */
function peindreFinitions(g, k, S) {
  const m = masquesFinitions();
  if (!m) return;
  const cote = m[0].width;
  const teinte = document.createElement('canvas');
  teinte.width = teinte.height = cote;
  const x = teinte.getContext('2d');
  [FINITIONS.BORDS, FINITIONS.FLANCS, FINITIONS.OURLET_SHORT].forEach((force, couche) => {
    x.globalCompositeOperation = 'copy';
    x.drawImage(m[couche], 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = k.trim;
    x.fillRect(0, 0, cote, cote);
    g.globalAlpha = force;
    g.drawImage(teinte, 0, 0, S, S);
  });
  g.globalAlpha = 1;
}

export function kitTexture(k) {
  const S = 1024,
    Z = k.small ? 640 : 1024,
    cv = document.createElement('canvas');
  cv.width = cv.height = Z;
  const g = cv.getContext('2d');
  g.scale(Z / S, Z / S);
  g.fillStyle = k.shirt;
  g.fillRect(0, 0, S, S * 0.42);
  if (k.pat === 'cerceaux') {
    g.fillStyle = k.mot;
    for (let y = 0; y < 4; y++) g.fillRect(0, (0.05 + y * 0.094) * S, S * 0.715, 0.045 * S);
  }
  if (k.pat === 'moitie') {
    g.fillStyle = k.mot;
    g.fillRect(0.165 * S, 0, 0.397 * S, S * 0.42);
  }
  if (k.stripes) {
    g.fillStyle = k.stripes;
    for (let x = 0; x < 8; x++) g.fillRect((x * 0.094 + 0.018) * S, 0, 0.044 * S, S * 0.42);
  }
  if (k.sash) {
    g.save();
    g.strokeStyle = k.sash;
    g.lineWidth = 70;
    g.beginPath();
    g.moveTo(0.4 * S, 0.02 * S);
    g.lineTo(0.74 * S, 0.4 * S);
    g.stroke();
    g.restore();
  }
  if (k.eclair) {
    // un éclair devant et un derrière, du col à l'ourlet
    for (const milieu of [0.165, 0.562]) {
      const X = (x) => (milieu + x) * S;
      g.fillStyle = k.eclair;
      g.beginPath();
      g.moveTo(X(0.13), 0);
      g.lineTo(X(-0.12), 0.225 * S);
      g.lineTo(X(-0.01), 0.225 * S);
      g.lineTo(X(-0.12), 0.42 * S);
      g.lineTo(X(0.13), 0.165 * S);
      g.lineTo(X(0.03), 0.165 * S);
      g.lineTo(X(0.18), 0);
      g.fill();
    }
  }
  g.fillStyle = k.sleeve || k.shirt;
  g.fillRect(0.715 * S, 0, 0.285 * S, S * 0.42);
  if (!k.small) {
    // motif sublimé ton sur ton, dégradé, empiècements sur les flancs
    g.save();
    g.beginPath();
    g.rect(0, 0, S, S * 0.385);
    g.clip();
    g.globalAlpha = 0.03; // à peine visible : plus marqué, le motif se lit comme une ombre
    g.strokeStyle = '#000';
    g.lineWidth = 5;
    for (let x = -420; x < S + 420; x += 17) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 150, S * 0.2);
      g.lineTo(x, S * 0.4);
      g.stroke();
    }
    g.globalAlpha = 0.02;
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    for (let x = -412; x < S + 420; x += 17) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 150, S * 0.2);
      g.lineTo(x, S * 0.4);
      g.stroke();
    }
    const d = g.createLinearGradient(0, 0, 0, S * 0.4);
    d.addColorStop(0, 'rgba(255,255,255,.07)');
    d.addColorStop(0.45, 'rgba(0,0,0,0)');
    d.addColorStop(1, 'rgba(0,0,0,.20)');
    g.globalAlpha = 1;
    g.fillStyle = d;
    g.fillRect(0, 0, S * 0.715, S * 0.4);
    g.fillStyle = 'rgba(0,0,0,.24)';
    for (const [x, q] of [
      [0.012, 1],
      [0.342, -1],
      [0.418, 1],
      [0.702, -1],
    ]) {
      g.beginPath();
      g.moveTo(x * S, 0.185 * S);
      g.quadraticCurveTo((x + q * 0.04) * S, 0.27 * S, (x + q * 0.03) * S, 0.4 * S);
      g.lineTo(x * S, 0.4 * S);
      g.fill();
    }
    g.restore();
  }
  g.strokeStyle = k.trim;
  g.lineWidth = 9; // liserés : bas de maillot, col, manches
  g.fillStyle = k.trim;
  g.fillRect(0, 0.385 * S, 0.715 * S, 0.012 * S);
  g.beginPath();
  g.ellipse(0.562 * S, 0.028 * S, 0.055 * S, 0.036 * S, 0, 0, Math.PI);
  g.stroke();
  g.beginPath();
  g.ellipse(0.165 * S, 0.02 * S, 0.055 * S, 0.018 * S, 0, 0, Math.PI);
  g.stroke();
  g.textAlign = 'center';
  g.fillStyle = k.num;
  g.font = '800 30px "Arial Narrow",Arial,sans-serif';
  g.fillText((k.name || '').toUpperCase().slice(0, 12), 0.167 * S, 0.108 * S);
  g.font = '900 168px "Arial Narrow",Impact,Arial,sans-serif';
  if (k.edge) {
    g.strokeStyle = k.edge;
    g.lineWidth = 14;
    g.lineJoin = 'round';
    g.strokeText(String(k.number), 0.167 * S, 0.282 * S);
  }
  g.fillText(String(k.number), 0.167 * S, 0.282 * S);
  g.font = '800 38px "Barlow Condensed","Arial Narrow",Arial,sans-serif';
  try {
    g.letterSpacing = '2px';
  } catch (e) {}
  g.fillText(k.sponsor || '', 0.562 * S, 0.205 * S);
  try {
    g.letterSpacing = '0px';
  } catch (e) {}
  g.font = '800 27px "Barlow Condensed","Arial Narrow",Arial,sans-serif';
  g.fillText(String(k.number), 0.505 * S, 0.124 * S);
  if (k.club) peindreBlason(g, k.club, 0.611 * S, 0.113 * S, BLASON_MAILLOT);
  g.fillStyle = k.shorts;
  g.fillRect(0, 0.42 * S, 0.8 * S, 0.58 * S);
  g.fillStyle = k.socks;
  g.fillRect(0.8 * S, 0.42 * S, 0.2 * S, 0.25 * S);
  g.fillStyle = k.trim;
  g.fillRect(0.8 * S, 0.455 * S, 0.2 * S, 0.012 * S);
  g.fillRect(0.8 * S, 0.477 * S, 0.2 * S, 0.008 * S);
  peindreFinitions(g, k, S);
  /* chaussure dépliée : u talon-pointe, v tour du pied (0 et 1 dessus, .5 semelle) */
  {
    const X = (u) => (0.7 + 0.28 * u) * S,
      Y = (v) => (1 - (0.02 + 0.28 * v)) * S;
    g.fillStyle = k.boots;
    g.fillRect(0.69 * S, 0.69 * S, 0.31 * S, 0.31 * S);
    const lum = new THREE.Color(k.boots).getHSL({}).l,
      enc = lum > 0.35 ? 'rgba(12,14,20,' : 'rgba(245,247,250,';
    g.fillStyle = enc + '.9)';
    g.fillRect(X(-0.03), Y(0.635), 0.32 * S, Y(0.365) - Y(0.635));
    g.fillStyle = k.boots;
    g.fillRect(X(-0.03), Y(0.6), 0.32 * S, Y(0.4) - Y(0.6));
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.fillRect(X(-0.03), Y(0.6), 0.32 * S, Y(0.4) - Y(0.6)); // semelle
    for (const m of [0, 1]) {
      const V = (v) => Y(m ? 1 - v : v);
      g.fillStyle = enc + '.88)';
      g.beginPath();
      g.moveTo(X(0.02), V(0.3));
      g.lineTo(X(0.3), V(0.16));
      g.lineTo(X(0.42), V(0.17));
      g.lineTo(X(0.18), V(0.345));
      g.lineTo(X(0.02), V(0.345));
      g.fill(); // flèche latérale
      g.strokeStyle = enc + '.30)';
      g.lineWidth = 2;
      for (let u = 0.5; u < 0.96; u += 0.055) {
        g.beginPath();
        g.moveTo(X(u), V(0.05));
        g.lineTo(X(u + 0.03), V(0.3));
        g.stroke();
      } // nervures de frappe
      g.strokeStyle = enc + '.85)';
      g.lineWidth = 4;
      for (let u = 0.36; u < 0.6; u += 0.05) {
        g.beginPath();
        g.moveTo(X(u), V(0));
        g.lineTo(X(u + 0.012), V(0.075));
        g.stroke();
      } // lacets
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.fillRect(X(0.04), Math.min(V(0), V(0.05)), X(0.33) - X(0.04), Math.abs(V(0.05) - V(0)));
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
