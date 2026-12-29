/* Repères à l'écran : mini-carte et point qui montre où est le ballon. Lit l'état du match, ne le change jamais. */
import * as THREE from 'three';

const TERRAIN = { demiLargeur: 22.5, demiLongueur: 35 }; // m
const HAUT_BALLON = 0.6; // m : le point flotte au-dessus du ballon
const PRES = 1.6; // m : ballon dans les pieds, le point ne sert à rien
const MARGE = 22; // px : distance du point au bord de l'écran
const HAUT_LIBRE = 62; // px : place du score et des boutons du haut
const BAS_LIBRE = { portrait: 0.26, paysage: 0.05 }; // part de l'écran gardée par les boutons du bas
const OPACITE = { d: 0.6, n: 0.9 }; // mini-carte discrète, normale
const EFFACEE = 0.12; // opacité quand votre joueur ou le ballon passe dessous

const borne = (v, a, b) => Math.max(a, Math.min(b, v));
const pose = (e, cle, v) => {
  if (e['_' + cle] === v) return;
  e['_' + cle] = v;
  e.style[cle] = v;
};

export function creerReperes({ carte, point }) {
  const c = carte.getContext('2d');
  const v = new THREE.Vector3();

  function dessineTerrain(W, H, couche) {
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(12,30,16,.4)';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(255,255,255,.35)';
    c.lineWidth = 2;
    c.strokeRect(1, 1, W - 2, H - 2);
    c.beginPath();
    c.moveTo(couche ? W / 2 : 0, couche ? 0 : H / 2);
    c.lineTo(couche ? W / 2 : W, couche ? H : H / 2);
    c.stroke();
  }

  function rond(x, y, r, fond, bord) {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fillStyle = fond;
    c.fill();
    if (!bord) return;
    c.strokeStyle = bord;
    c.stroke();
  }

  /* place d'un point du terrain à l'écran, en pixels ; null s'il est derrière la caméra */
  function ecran(cam, x, y, z) {
    v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse);
    if (v.z > -0.1) return null;
    v.applyMatrix4(cam.projectionMatrix);
    return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
  }

  /* zone : place conseillée, ou null ; couleurs : [la nôtre, la leur] ; taille : « d » discrète, « n » normale, « 0 » masquée */
  function miniCarte(w, cam, couleurs, taille, zone) {
    pose(carte, 'visibility', taille === '0' ? 'hidden' : 'visible');
    if (taille === '0') return;
    carte.classList.toggle('grande', taille === 'n');
    const couche = innerWidth > innerHeight;
    const W = couche ? 256 : 168;
    const H = couche ? 168 : 256;
    if (carte.width !== W) {
      carte.width = W;
      carte.height = H;
    }
    dessineTerrain(W, H, couche);
    const { demiLargeur: l, demiLongueur: L } = TERRAIN;
    const place = (x, z) =>
      couche ? [((L - z) / (2 * L)) * W, ((x + l) / (2 * l)) * H] : [((x + l) / (2 * l)) * W, ((z + L) / (2 * L)) * H];
    for (const p of w.players) {
      if (p.isHuman) continue;
      rond(...place(p.x, p.z), 7, couleurs[p.team], 'rgba(255,255,255,.75)');
    }
    if (zone) rond(...place(zone.x, zone.z), 15, 'rgba(79,195,255,.35)', '#4fc3ff');
    rond(...place(w.human.x, w.human.z), 10, '#f2b705', '#17181f');
    rond(...place(w.ball.x, w.ball.z), 5, '#fff', '#000');
    const r = carte.getBoundingClientRect();
    const dessous = [w.human, w.ball].some((o) => {
      const e = ecran(cam, o.x, 1, o.z);
      return e && e[0] > r.left - 12 && e[0] < r.right + 12 && e[1] > r.top - 12 && e[1] < r.bottom + 30;
    });
    pose(carte, 'opacity', String(dessous ? EFFACEE : OPACITE[taille] || OPACITE.d));
  }

  /* Le point flotte sur le ballon s'il est à l'image, sinon il se colle au bord, du bon côté, avec une pointe.
     toujours : le montrer aussi quand le ballon est à l'image (caméra joueur). */
  function ballon(w, cam, aNous, toujours) {
    const b = w.ball;
    const h = w.human;
    const loin = Math.hypot(b.x - h.x, b.z - h.z) > PRES;
    if (!loin || w.owner === h || w.mode === 'goal') {
      point.hidden = true;
      return;
    }
    const bas = innerHeight * (1 - (innerWidth > innerHeight ? BAS_LIBRE.paysage : BAS_LIBRE.portrait));
    const vu = ecran(cam, b.x, b.y + HAUT_BALLON, b.z);
    const dedans =
      vu &&
      vu[0] > MARGE &&
      vu[0] < innerWidth - MARGE &&
      vu[1] > HAUT_LIBRE &&
      vu[1] < Math.max(bas, innerHeight - 40);
    point.hidden = !!dedans && !toujours;
    if (point.hidden) return;
    point.classList.toggle('nous', aNous);
    point.classList.toggle('bord', !dedans);
    let [x, y] = vu || [0, 0];
    if (!dedans) {
      const cx = innerWidth / 2;
      const cy = (HAUT_LIBRE + bas) / 2;
      v.set(b.x, b.y, b.z).applyMatrix4(cam.matrixWorldInverse);
      /* derrière la caméra : « plus loin derrière » se lit comme « plus bas » */
      let dx = vu ? vu[0] - cx : v.x;
      let dy = vu ? vu[1] - cy : v.z + 1;
      const n = Math.hypot(dx, dy) || 1;
      dx /= n;
      dy /= n;
      const t = Math.min((cx - MARGE) / Math.max(1e-3, Math.abs(dx)), (bas - cy) / Math.max(1e-3, Math.abs(dy)));
      x = cx + dx * t;
      y = cy + dy * t;
      pose(point.lastElementChild, 'transform', `rotate(${Math.atan2(dy, dx).toFixed(2)}rad)`);
    }
    x = borne(x, MARGE, innerWidth - MARGE);
    y = borne(y, HAUT_LIBRE, innerHeight - MARGE);
    pose(point, 'transform', `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`);
  }

  return { miniCarte, ballon };
}
