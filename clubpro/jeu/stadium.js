/* Stade de nuit : pelouse, buts et filets, panneaux LED, tribunes, public, projecteurs. */
import { STADE } from './reglages/stade.js';
import { HEURES } from './reglages/lumiere.js';
import { planSelonHeure } from './stades.js';
import * as THREE from 'three';
import { canvas, clampU } from './atelier.js';
import { creerPelouse } from './pelouse.js';
import { LOCAL, batirTribunes } from './tribunes.js';
import { creerPublic } from './public.js';
import { poserCouleurs } from './ferveur.js';
import { poserHorizon } from './horizon.js';
import { creerMats } from './decor.js';
import { poserOmbre } from './ombre_tribune.js';
const P = window.SIM.P;
/* Ballon actuel : blanc, larges virgules de couleur, coutures fines. */
export function ballTexture() {
  const W = 1024,
    H = 512,
    [c, g] = canvas(W, H),
    im = g.createImageData(W, H),
    f = (1 + Math.sqrt(5)) / 2,
    N = (v) => {
      const l = Math.hypot(...v);
      return v.map((x) => x / l);
    },
    A = [];
  for (const a of [-1, 1]) for (const b of [-f, f]) A.push(N([0, a, b]), N([a, b, 0]), N([b, 0, a]));
  const st = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const th = (y / H) * Math.PI,
        ph = (x / W) * 2 * Math.PI,
        p = [-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)];
      let b1 = -2,
        b2 = -2,
        k = 0;
      A.forEach((a, i) => {
        const d = a[0] * p[0] + a[1] * p[1] + a[2] * p[2];
        if (d > b1) {
          b2 = b1;
          b1 = d;
          k = i;
        } else if (d > b2) b2 = d;
      });
      const a = A[k],
        r = Math.acos(Math.min(1, b1)),
        u = N(Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [1, 0, 0]),
        v = [a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]],
        an = Math.atan2(p[0] * v[0] + p[1] * v[1] + p[2] * v[2], p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) + r * 3.2;
      let q = ((((an / (2 * Math.PI)) * 3) % 1) + 1) % 1,
        w = Math.abs(q - 0.5) * 2,
        arm = st(0.3, 0.24, w) * st(0.12, 0.2, r) * st(0.6, 0.5, r),
        arm2 = st(0.5, 0.45, w) * st(0.4, 0.36, w) * 0;
      const seam = st(0.022, 0.006, b1 - b2);
      const col = k % 3 === 0 ? [206, 28, 54] : k % 3 === 1 ? [18, 62, 150] : [20, 24, 34];
      let R0 = 246,
        G0 = 247,
        B0 = 249;
      const dot = st(0.085, 0.075, r);
      for (const [m, C] of [
        [arm, col],
        [dot, [24, 28, 38]],
      ]) {
        R0 += (C[0] - R0) * m;
        G0 += (C[1] - G0) * m;
        B0 += (C[2] - B0) * m;
      }
      const sh = 1 - 0.5 * seam,
        i = (y * W + x) * 4;
      im.data[i] = R0 * sh;
      im.data[i + 1] = G0 * sh;
      im.data[i + 2] = B0 * sh;
      im.data[i + 3] = 255;
    }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const { IMAGES_AVANT_VIDER } = STADE;
function vider(arene) {
  arene.traverse((o) => {
    if (!o.geometry) return;
    o.geometry.dispose();
    const { map, uniforms } = o.material;
    if (map) map.dispose();
    if (uniforms && uniforms.map.value) uniforms.map.value.dispose();
    o.material.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
}

/* Ajoute à S : recevoir(...) bâtit le stade d'un match, setCrowd(...) habille son public. */
function accueillir(scene, S, gens, banc) {
  let arene = null;
  let voile = null;
  let ancienne = null;
  let attente = 0;
  S.toits = [];
  /* stade : voir stades.js ; hote et visiteur : { name, devise, kit, ab, id } */
  S.recevoir = (stade, hote, visiteur) => {
    const plan = planSelonHeure(stade, S.heure);
    poserOmbre(plan, S.heure);
    if (ancienne) vider(ancienne);
    ancienne = arene;
    attente = IMAGES_AVANT_VIDER;
    if (arene) scene.remove(arene);
    arene = new THREE.Group();
    scene.add(arene);
    const batie = batirTribunes(arene, plan, hote.kit.shirt);
    poserHorizon(arene, plan, batie);
    voile = poserCouleurs(arene, batie, hote, visiteur, S.u, plan.partage);
    S.toits = batie.toits;
    S.crowd = gens.asseoir([...banc, ...batie.places], plan.ferveur);
    gens.visiteurs(visiteur.kit.shirt, visiteur.kit.mot);
    scene.fog.color.set(plan.brume);
    S.billetterie(hote.name);
  };
  S.setCrowd = gens.habiller;
  S.deployer = () => voile.deployer();
  S.vie = (dt) => {
    if (voile) voile.anime(dt, S.u.t.value);
    if (ancienne && --attente <= 0) {
      vider(ancienne);
      ancienne = null;
    }
  };
}

export function buildStadium(scene, ads, moteur) {
  const S = { nets: [], cages: [] };
  S.u = {
    t: { value: 0 },
    ex: { value: 0 },
    eclat: { value: new THREE.Color() },
    lointain: { value: new THREE.Color() },
    etoffe: { value: 1 },
  };
  creerPelouse(scene, S, moteur);
  const out = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshLambertMaterial({ color: 0x23272d }));
  out.rotation.x = -Math.PI / 2;
  out.position.y = -0.03;
  scene.add(out);
  /* buts */
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
  const [nc, ng] = canvas(64, 64);
  ng.strokeStyle = 'rgba(255,255,255,.95)';
  ng.lineWidth = 5;
  ng.strokeRect(0, 0, 64, 64);
  for (const s of [-1, 1]) {
    const G = new THREE.Group();
    G.position.z = s * P.HL;
    if (s > 0) G.rotation.y = Math.PI;
    scene.add(G);
    S.cages.push({ cage: G, s });
    const cyl = (r, l, x, y, z, rz, rx) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 12), white);
      m.position.set(x, y, z);
      m.rotation.set(rx || 0, 0, rz || 0);
      m.castShadow = true;
      m.userData.poteau = r > 0.05 && !rz;
      G.add(m);
    };
    for (const q of [-1, 1]) {
      cyl(0.06, P.GH + 0.06, q * (P.GW / 2 + 0.06), P.GH / 2, 0);
      cyl(0.03, 2.0, q * (P.GW / 2 + 0.06), P.GH * 0.5, -1.75);
      cyl(0.03, 1.75, q * (P.GW / 2 + 0.06), 0.03, -0.87, 0, Math.PI / 2);
      cyl(0.03, 1.75, q * (P.GW / 2 + 0.06), P.GH, -0.87, 0, Math.PI / 2);
    }
    cyl(0.06, P.GW + 0.24, 0, P.GH + 0.06, 0, Math.PI / 2);
    cyl(0.03, P.GW + 0.12, 0, 0.03, -1.75, Math.PI / 2);
    cyl(0.03, P.GW + 0.12, 0, P.GH, -1.75, Math.PI / 2);
    const net = (w, h, seg, fn) => {
      const t = new THREE.CanvasTexture(nc);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(w * 7, h * 7);
      t.anisotropy = 4;
      const g = new THREE.PlaneGeometry(w, h, seg ? 24 : 1, seg ? 10 : 1),
        m = new THREE.Mesh(
          g,
          new THREE.MeshBasicMaterial({
            map: t,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
      fn(m);
      G.add(m);
      return m;
    };
    const back = net(P.GW, P.GH, 1, (m) => m.position.set(0, P.GH / 2, -1.75));
    S.nets.push({ m: back, s, base: back.geometry.attributes.position.array.slice(), k: 0, x: 0, y: 0 });
    net(P.GW, 1.75, 0, (m) => {
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, P.GH, -0.875);
    });
    for (const q of [-1, 1])
      net(1.75, P.GH, 0, (m) => {
        m.rotation.y = Math.PI / 2;
        m.position.set(q * (P.GW / 2 + 0.05), P.GH / 2, -0.875);
      });
  }
  /* poteaux de corner */
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6), white);
      p.position.set(x * P.HW, 0.75, z * P.HL);
      scene.add(p);
      const f = new THREE.Mesh(
        new THREE.PlaneGeometry(0.35, 0.25),
        new THREE.MeshStandardMaterial({ color: 0xf2b705, side: THREE.DoubleSide }),
      );
      f.position.set(x * P.HW - x * 0.18, 1.36, z * P.HL);
      scene.add(f);
    }
  /* LED */
  const [ac, ag] = canvas(4096, 72),
    nA = ads.length;
  const peindreAnnonce = (a, i) => {
    // un annonceur tous les 10 m : fond sombre ou sobre, sigle et nom, comme de vrais bandeaux
    const w = 4096 / nA,
      x = i * w,
      H = 72,
      gr = ag.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, a.a);
    gr.addColorStop(1, a.b);
    ag.fillStyle = gr;
    ag.fillRect(x, 0, w + 1, H);
    ag.save();
    ag.beginPath();
    ag.rect(x, 0, w, H);
    ag.clip();
    ag.fillStyle = ag.strokeStyle = a.c;
    ag.lineWidth = 7;
    ag.font = (a.p || 800) + ' ' + (a.h || 40) + 'px "Barlow Condensed","Arial Narrow",Arial,sans-serif';
    try {
      ag.letterSpacing = (a.e || 1) + 'px';
    } catch (e) {}
    ag.textBaseline = 'middle';
    const L = ag.measureText(a.t).width,
      tt = L + (a.s ? 66 : 0),
      x0 = x + (w - tt) / 2,
      cx = x0 + 24,
      cy = H / 2;
    ag.beginPath();
    if (a.s === 'rond') {
      ag.arc(cx, cy, 18, 0, 7);
      ag.stroke();
      ag.beginPath();
      ag.arc(cx, cy, 7, 0, 7);
      ag.fill();
    } else if (a.s === 'onde') {
      for (const r of [8, 17, 26]) {
        ag.beginPath();
        ag.arc(cx - 12, cy + 12, r, -1.57, 0);
        ag.stroke();
      }
    } else if (a.s === 'toit') {
      ag.moveTo(cx - 22, cy + 4);
      ag.lineTo(cx, cy - 17);
      ag.lineTo(cx + 22, cy + 4);
      ag.stroke();
      ag.fillRect(cx - 13, cy + 5, 26, 14);
    } else if (a.s === 'epi') {
      for (let k = 0; k < 3; k++) {
        ag.beginPath();
        ag.ellipse(cx - 9, cy + 14 - k * 13, 10, 4.5, 0.7, 0, 7);
        ag.ellipse(cx + 9, cy + 14 - k * 13, 10, 4.5, -0.7, 0, 7);
        ag.fill();
      }
    } else if (a.s === 'barre') {
      for (let k = 0; k < 3; k++) ag.fillRect(cx - 20 + k * 15, cy + 17 - (k + 1) * 11, 10, (k + 1) * 11);
    }
    ag.fillText(a.t, x0 + (a.s ? 66 : 0), cy + 3);
    ag.restore();
    trame(x, w);
  };
  /* trame des diodes, joints des dalles */
  const trame = (x0, w) => {
    ag.fillStyle = 'rgba(0,0,0,.16)';
    for (let y = 0; y < 72; y += 4) ag.fillRect(x0, y, w, 1);
    for (let x = Math.ceil(x0 / 4) * 4; x < x0 + w; x += 4) ag.fillRect(x, 0, 1, 72);
    ag.fillStyle = 'rgba(0,0,0,.5)';
    for (let x = Math.ceil(x0 / 136.5) * 136.5; x < x0 + w; x += 136.5) ag.fillRect(x, 0, 2, 72);
  };
  ads.forEach(peindreAnnonce);
  /* Le premier annonceur est la billetterie du club qui reçoit. */
  S.billetterie = (nom) => {
    peindreAnnonce({ ...ads[0], t: nom + '  BILLETTERIE' }, 0);
    for (const t of S.led) t.needsUpdate = true;
  };
  const board = (L, x, z, ry) => {
    const t = new THREE.CanvasTexture(ac);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.x = L / (10 * nA);
    t.anisotropy = 8;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(L, 0.95),
      new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(0.84, 0.84, 0.87) }),
    );
    m.position.set(x, 0.5, z);
    m.rotation.y = ry;
    scene.add(m);
    const b = new THREE.Mesh(new THREE.BoxGeometry(L, 1, 0.12), new THREE.MeshStandardMaterial({ color: 0x15181d }));
    b.position.set(x - Math.sin(ry) * 0.08, 0.5, z - Math.cos(ry) * 0.08);
    b.rotation.y = ry;
    scene.add(b);
    return t;
  };
  S.led = [
    board(57, 0, -39.6, 0),
    board(57, 0, 39.6, Math.PI),
    board(78, -27.2, 0, Math.PI / 2),
    board(78, 27.2, 0, -Math.PI / 2),
  ];
  const assis = [];
  const BX = new THREE.BoxGeometry(1, 1, 1);
  /* bancs de touche : abri vitré, remplaçants assis, entraîneur debout dans sa zone */
  {
    const gl = new THREE.MeshLambertMaterial({
        color: 0xa9c0d6,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
      }),
      fr = new THREE.MeshLambertMaterial({ color: 0x1b2029 });
    for (const c of [-9, 9]) {
      const B = (sx, sy, sz, x, y, z, m, rz) => {
        const b = new THREE.Mesh(BX, m);
        b.scale.set(sx, sy, sz);
        b.position.set(x, y, c + z);
        if (rz) b.rotation.z = rz;
        scene.add(b);
      };
      B(0.06, 1.7, 6.2, -26.45, 0.85, 0, gl);
      B(1.25, 0.05, 6.3, -25.9, 1.82, 0, gl, -0.16);
      B(1.2, 1.6, 0.05, -25.9, 0.8, -3.1, gl);
      B(1.2, 1.6, 0.05, -25.9, 0.8, 3.1, gl);
      B(0.5, 0.42, 6, -25.95, 0.21, 0, fr);
      B(0.07, 1.9, 0.07, -25.3, 0.95, -3.1, fr);
      B(0.07, 1.9, 0.07, -25.3, 0.95, 3.1, fr);
      for (let i = 0; i < 7; i++) assis.push([-25.85, 0.42, c - 2.4 + i * 0.8, Math.PI / 2]);
      assis.push([-24.1, 0.5, c + (c < 0 ? 2.2 : -2.2), Math.PI / 2]);
    }
  }
  const banc = assis.map(([x, y, z, tour]) => ({ x, y, z, tour, camp: LOCAL }));
  const gens = creerPublic(scene, S.u);
  S.flashs = gens.flashs;
  accueillir(scene, S, gens, banc);
  /* lueur des panneaux lumineux sur la pelouse */
  let lueur;
  {
    const [c, g] = canvas(4, 64),
      r = g.createLinearGradient(0, 0, 0, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.35, 'rgba(255,255,255,.3)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 4, 64);
    const t = new THREE.CanvasTexture(c),
      m = new THREE.MeshBasicMaterial({
        map: t,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: new THREE.Color(0.05, 0.058, 0.075),
      });
    lueur = m;
    for (const [L, x, z, ry] of [
      [57, 0, -39.5, 0],
      [57, 0, 39.5, Math.PI],
      [78, -27.1, 0, Math.PI / 2],
      [78, 27.1, 0, -Math.PI / 2],
    ]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(L, 5.5).rotateX(-Math.PI / 2).translate(0, 0, 2.75), m);
      p.position.set(x, 0.02, z);
      p.rotation.y = ry;
      scene.add(p);
    }
  }
  const reglerMats = creerMats(scene);
  /* fiche : rendue par ficheLumiere (affichage/eclairage.js). À appeler avant `recevoir`. */
  S.eclairer = (fiche) => {
    S.heure = fiche;
    reglerMats(fiche.mats);
    S.u.eclat.value.setRGB(...fiche.public.eclat);
    S.u.lointain.value.setRGB(...fiche.public.lointain);
    S.u.etoffe.value = fiche.etoffe;
    S.mouiller(fiche.eau, fiche.nom, fiche.brins);
    lueur.opacity = fiche.lueurPanneaux;
    lueur.visible = fiche.lueurPanneaux > 0;
  };
  S.eclairer({ ...HEURES.nuit, nom: 'nuit', eau: 0 });
  S.hit = (z, x, y) => {
    const q = S.nets[z < 0 ? 0 : 1];
    q.k = 1;
    q.x = z < 0 ? x : -x;
    q.y = y - P.GH / 2;
  };
  /* Caméra passée au-dessus d'un toit (vue tactique près du but) : ce toit, son mur et ses poteaux s'effacent. */
  const AVANCEE_TOIT = 1.2; // mètres, du pied de la tribune au bord du toit
  const vueLocale = new THREE.Vector3();
  S.degager = (camera) => {
    for (const { toit, tribune, hauteur } of S.toits) {
      tribune.worldToLocal(vueLocale.copy(camera.position));
      toit.visible = !(vueLocale.y > hauteur && vueLocale.z < AVANCEE_TOIT);
    }
  };
  /* Vue du gardien : la caméra est dans la cage, barre et filets passeraient devant l'écran. Les poteaux restent.
     cote : bout du terrain concerné (-1 ou 1), 0 pour tout montrer. */
  S.ouvrirCage = (cote) => {
    for (const { cage, s } of S.cages) for (const m of cage.children) m.visible = s !== cote || !!m.userData.poteau;
  };
  S.update = (dt, ex) => {
    S.u.t.value += dt;
    S.u.ex.value = ex;
    S.vie(dt);
    {
      const T = S.u.t.value / 9,
        k = Math.floor(T),
        u = clampU((T - k - 0.9) / 0.1);
      S.led.forEach((t, i) => (t.offset.x = (k + u * u * (3 - 2 * u) + i * 2) / nA));
    }
    for (const q of S.nets)
      if (q.k > 0) {
        q.k = Math.max(0, q.k - dt * 0.8);
        const a = q.m.geometry.attributes.position,
          b = q.base,
          w = q.k * q.k * (0.75 + 0.25 * Math.cos(q.k * 30));
        for (let i = 0; i < a.count; i++) {
          const dx = b[i * 3] - q.x,
            dy = b[i * 3 + 1] - q.y;
          a.array[i * 3 + 2] = -w * 0.75 * Math.exp(-(dx * dx + dy * dy) / 1.1);
        }
        a.needsUpdate = true;
      }
  };
  return S;
}
