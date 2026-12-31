/* Écran « Scanner mon visage » : de la saisie à la fiche enregistrée. Les visages restent dans ce navigateur (12 au plus). Chacun a un nom, un numéro et un rôle : moi, coéquipier, adversaire ou au repos. */
import { depuisPhotos, depuisVideo, enDirect, vider } from './saisie.js';
import { fermer } from './repere.js';
import { NB_ANGLES } from './tri.js';
import { lireMasques, teinteCheveux } from './masques.js';
import { SCAN_LISIERE_LUE } from '../jeu/reglages/scan.js';
import { peau, cheveux, teinte } from './visage.js';
import { construire } from './tete.js';
import { BARBES } from './barbe.js';
import { lire, ecrire, MAX } from './stock.js';
import { COUPES_NOMS } from '../jeu/cheveux.js';
import { carteVisage, chargeTete, preparer, jeter } from '../jeu/players.js';
const REPOS_MS = 400;
const CLAIR_SCAN = 0.4; // départ du réglage de peau : le stade éclaire moins le visage qu'un selfie
const SEXES = { m: 'Homme', f: 'Femme' },
  ROLES = { moi: 'Moi', eq: 'Avec moi', adv: 'Contre moi', non: 'Au repos' },
  TEINTES = {
    auto: null,
    noir: [24, 22, 22],
    brun: [58, 40, 28],
    chatain: [104, 74, 48],
    blond: [186, 148, 92],
    roux: [150, 78, 36],
    gris: [140, 138, 136],
    blanc: [215, 212, 206],
  };
const BARBES_NOMS = Object.fromEntries(Object.entries(BARBES).map(([k, b]) => [k, b.nom]));
/* réglages gardés quand on refait le scan d'un même visage, avec leur valeur de départ */
const LIBRES = { barbe: 'auto', btk: 'auto', poids: 0, rondeur: 0, nez: 0, pommettes: 0, oreilles: 0, machoire: 0, menton: 0, cm: 0, kg: 0 };
const TRAITS = { sRond: 'rondeur', sNez: 'nez', sPomm: 'pommettes', sOrei: 'oreilles', sMach: 'machoire', sMent: 'menton' };
const ERR = {
  visage: 'Aucun visage net trouvé. Recommencez de face, avec plus de lumière.',
  face: "Il manque une image de face. Regardez l'objectif au début.",
  video: 'Cette vidéo ne peut pas être lue ici. Essayez avec une photo.',
  camera: "La caméra en direct n'est pas disponible ici. Filmez ou prenez une photo avec les autres boutons.",
};
const img = (u) =>
  new Promise((ok, ko) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = ko;
    i.src = u;
  });
const toile = async (u) => {
  const i = await img(u),
    c = document.createElement('canvas');
  c.width = i.width;
  c.height = i.height;
  c.getContext('2d').drawImage(i, 0, 0);
  return c;
};
/* La peau dépliée est gardée en deux JPEG : couleurs, et zone où la photo compte. */
async function deplier(r) {
  const [a, b] = await Promise.all([img(r.coul), img(r.zone)]),
    c = document.createElement('canvas'),
    d = document.createElement('canvas');
  c.width = d.width = a.width;
  c.height = d.height = a.height;
  const g = c.getContext('2d'),
    q = d.getContext('2d');
  q.drawImage(b, 0, 0, d.width, d.height);
  g.drawImage(a, 0, 0);
  const A = g.getImageData(0, 0, c.width, c.height),
    B = q.getImageData(0, 0, c.width, c.height).data;
  for (let i = 0; i < B.length; i += 4) A.data[i + 3] = B[i] < 6 ? 0 : B[i];
  g.putImageData(A, 0, 0);
  return c;
}
/* Front haut : on cherche les cheveux plus loin au-dessus ; deux points voisins doivent donner la même teinte. */
const hautes = (v, p) => {
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (const e of [0.3, 0.36, 0.42]) {
    const c = [10, 109, 338]
      .map((i) => {
        const x = v.p[i * 3] + (v.p[i * 3] - v.p[152 * 3]) * e,
          y = v.p[i * 3 + 1] + (v.p[i * 3 + 1] - v.p[152 * 3 + 1]) * e;
        return y > 3 ? teinte(v.img, x, y, Math.max(2, Math.round(v.taille * 0.02))) : null;
      })
      .filter(Boolean);
    if (c.length < 2) return null;
    if (c.every((q) => d(q, p) > 40) && d(c[0], c[1]) < 38) return c[0];
  }
  return null;
};
/* Des cheveux sur le front ? La teinte y est alors plus proche des cheveux que de la joue. */
const frange = (v, p, h) => {
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  return (
    [10, 109, 338, 67, 297].filter((i) => {
      const c = teinte(v.img, v.p[i * 3], v.p[i * 3 + 1], Math.max(2, Math.round(v.taille * 0.015)));
      return d(c, h) < d(c, p);
    }).length >= 3
  );
};
/* tailles : taille et poids, voir jeu/partie/tailles.js */
export function creerScan({ $, C, save, ouvre, ferme, redessine, portrait, profils, repos, tailles }) {
  let sexe = 'm',
    L = [],
    prets = {},
    essai = null,
    vEssai = null,
    edite = null,
    occ = false,
    dernier = null,
    enPied = false;
  const ecrit = async () => {
    const ok = await ecrire(L);
    if (!ok) $('pMsg').textContent = 'Enregistrement impossible : stockage plein. Supprimez un visage.';
    return ok;
  };
  const boutons = (id, o, v) =>
    $(id).replaceChildren(
      ...Object.entries(o).map(([k, t]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = t;
        b.dataset.v = k;
        b.setAttribute('aria-pressed', String(k === v));
        return b;
      }),
    );
  /* un seul « moi » : l'ancien devient coéquipier */
  const donne = (id, role) => {
    L = L.map((f) => (f.id === id ? { ...f, role } : role === 'moi' && f.role === 'moi' ? { ...f, role: 'eq' } : f));
    C.vis = (L.find((f) => f.role === 'moi') || {}).id || '';
    if (role === 'moi') tailles.adopte(L.find((f) => f.id === id));
    save();
  };
  const msg = (t, p) => {
    if (t) $('scan').scrollTop = 0;
    $('sMsg').textContent = t || '';
    $('sBar').hidden = p == null;
    if (p != null) $('sBar').firstElementChild.style.width = Math.round(p * 100) + '%';
  };
  const vue = (r) => {
    $('sSrc').hidden = r;
    $('sRes').hidden = !r;
    $('sDel').hidden = !edite;
    $('sRet').textContent = r ? 'Annuler' : 'Retour';
  };
  function montre() {
    const f = essai;
    for (const [id, v] of [['sYeux', f.yeux]])
      $(id)
        .querySelectorAll('button')
        .forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v));
    $('sYeux').firstElementChild.hidden = !f.yeuxImg;
    $('sClair').value = f.clair || 0;
    $('sNom').value = f.nom || '';
    $('sNum').value = f.num || '';
    boutons('sRole', ROLES, f.role);
    boutons('sCoif', COUPES_NOMS[f.sexe || 'm'], f.cheveux);
    boutons('sSexe', SEXES, f.sexe || 'm');
    boutons('sSexe0', SEXES, sexe);
    montreGabarit(f);
    for (const [id, champ] of Object.entries(TRAITS)) $(id).value = f[champ] || 0;
    $('sPil').hidden = f.sexe === 'f';
    boutons('sPoil', BARBES_NOMS, f.barbe || 'auto');
    palette('sTei', f.tk, f.lu);
    palette('sPoilT', f.btk, vEssai && vEssai.H && vEssai.H.poilBarbe);
  }
  /* textes et curseurs seulement : appelé aussi pendant que le doigt glisse */
  function montreGabarit(f) {
    [$('sTaille').min, $('sTaille').max] = tailles.bornes;
    [$('sPoids').min, $('sPoids').max] = tailles.bornesPoids(f, f.cm);
    $('sTaille').value = f.cm;
    $('sPoids').value = f.kg;
    $('sTailleV').textContent = tailles.metres(f.cm);
    $('sPoidsV').textContent = f.kg + ' kg';
    $('sTaille').setAttribute('aria-valuetext', tailles.metres(f.cm));
    $('sPoids').setAttribute('aria-valuetext', f.kg + ' kg');
    $('sEffet').textContent = tailles.mots(f);
  }
  function palette(id, choix, photo) {
    $(id).replaceChildren(
      ...Object.entries(TEINTES).map(([k, c]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.v = k;
        b.setAttribute('aria-label', k === 'auto' ? 'Couleur de la photo' : k);
        b.setAttribute('aria-pressed', String((choix || 'auto') === k));
        const q = k === 'auto' ? photo : c;
        if (q) b.style.background = `rgb(${[...q].map(Math.round)})`;
        if (k === 'auto') b.textContent = 'Auto';
        return b;
      }),
    );
  }
  const reglages = (f) => ({
    ...Object.fromEntries(Object.entries(LIBRES).map(([k, v]) => [k, f[k] ?? v])),
    barbeTeinte: f.barbeTeinte || null,
  });
  function refait() {
    const v = vEssai;
    vEssai = preparer(essai);
    redessine();
    jeter(v);
  }
  function change(o) {
    Object.assign(essai, o);
    essai.teinte = essai.tk && essai.tk !== 'auto' ? TEINTES[essai.tk] : essai.lu;
    essai.barbeTeinte = essai.btk && essai.btk !== 'auto' ? TEINTES[essai.btk] : null;
    enPied = 'cm' in o;
    refait();
    montre();
  }
  /* poids : la même chose en part, de -1 mince à 1 fort ; c'est elle qui modèle le corps et le visage */
  function regleGabarit({ cm, kg }) {
    const [mini, maxi] = tailles.bornesPoids(essai, cm);
    const gab = { cm, kg: Math.min(maxi, Math.max(mini, kg)) };
    Object.assign(essai, gab, { poids: tailles.part(essai, gab) });
    return gab;
  }
  /* trace pour comprendre une page relancée faute de mémoire */
  const etape = (texte) => window.GARDE?.etape(texte && 'scan, ' + texte);
  async function construit(tri) {
    const V = tri.vues();
    etape(`fabrication du visage, ${V.length} vues, ${V.map((v) => v.w + 'x' + v.h).join(' ')}`);
    if (!V.length) throw Error('visage');
    if (Math.abs(V[0].lacet) > 20) throw Error('face');
    msg('Construction du visage…', 1);
    await new Promise((r) => setTimeout(r, REPOS_MS)); // affiche le message et laisse rendre la mémoire du repérage
    etape('lecture des cheveux et du contour de la tête');
    /* si les lecteurs manquent ou échouent, le scan continue sans eux, comme avant */
    await lireMasques(V).catch(() => null);
    const f = V[0],
      pe = peau(f),
      brut = teinteCheveux(f) || cheveux(f, pe) || hautes(f, pe),
      o = construire(V, brut, 1536, sexe),
      /* même correction de lumière que la peau */
      lu = brut && brut.map((x, k) => Math.min(255, x * Math.pow(o.gain[k], 1 / 2.2)));
    const garde =
      essai && dernier
        ? { cheveux: essai.cheveux, tk: essai.tk, yeux: essai.yeux, clair: essai.clair, ...reglages(essai) }
        : {
            ...LIBRES,
            /* côtés nettement plus clairs que le dessus : coupe courte en dégradé */
            cheveux: sexe === 'f' ? 'q' : lu ? (frange(f, pe, lu) ? 'a' : o.forme.f > SCAN_LISIERE_LUE.FONDU ? 'B' : 'c') : '',
            tk: 'auto',
            yeux: o.ir ? 'p' : 'a',
            clair: CLAIR_SCAN,
          };
    const libre = () => {
        for (let n = 11; n < 100; n++) if (!L.some((f) => f.num === n) && n !== +C.num) return n;
        return 99;
      },
      id0 =
        essai && dernier
          ? { nom: essai.nom, num: essai.num, role: essai.role }
          : L.some((f) => f.role === 'moi')
            ? { nom: '', num: libre(), role: 'eq' }
            : { nom: C.name, num: +C.num, role: 'moi' };
    etape('pose du visage sur le joueur');
    essai = { m: 2, sexe, ...o, ...id0, lu, yeuxImg: !!o.ir, vues: V.length, ...garde };
    if (!essai.cm) regleGabarit(tailles.depart(essai));
    essai.teinte = essai.tk !== 'auto' ? TEINTES[essai.tk] : lu;
    edite = null;
    vue(true);
    refait();
    montre();
    msg(
      V.length === 1
        ? 'Une seule vue : la vidéo donne un relief plus juste.'
        : V.some((v) => v.lacet > 20) && V.some((v) => v.lacet < -20)
          ? `Scan complet : ${V.length} angles.`
          : `${V.length} angles, mais il manque un côté : tournez la tête à gauche et à droite.`,
    );
  }
  const suivi = (p) => msg(p < 1 ? 'Préparation du scanner, ' + Math.round(p * 100) + ' %' : 'Recherche du visage…', p);
  const rendMemoire = async () => {
    vider();
    await fermer();
  };
  async function lance(f) {
    if (occ) return;
    occ = true;
    repos(true);
    etape('lecture des images');
    msg('Préparation du scanner…', 0);
    try {
      const q = chargeTete();
      q.catch(() => {});
      await carteVisage();
      const t = await f();
      await q;
      await rendMemoire();
      await construit(t);
    } catch (e) {
      console.error(e);
      msg(ERR[e.message] || 'Le scan a échoué. Vérifiez la connexion et réessayez.');
    } finally {
      await rendMemoire();
      etape('');
      occ = false;
      repos(false);
    }
  }
  const fichiers = (e) => {
    const l = [...e.target.files];
    e.target.value = '';
    if (!l.length) return;
    const v = l.find((f) => f.type.startsWith('video/'));
    lance(() =>
      v
        ? depuisVideo(v, suivi, (p, t) =>
            msg(
              'Lecture de la vidéo : ' +
                t.vues().length +
                ' angle' +
                (t.vues().length > 1 ? 's' : '') +
                ' sur ' +
                NB_ANGLES,
              p,
            ),
          )
        : depuisPhotos(l, suivi),
    );
  };
  for (const i of ['fFilm', 'fPhoto', 'fChoix']) $(i).onchange = fichiers;
  /* direct */
  let stop = null,
    direct = false;
  const B = [...document.querySelectorAll('#live .pas b')];
  $('sLive').onclick = async () => {
    if (occ || direct) return;
    direct = true;
    repos(true);
    stop = { on: false };
    $('live').hidden = false;
    etape('caméra en direct');
    $('lMsg').textContent = 'Autorisez la caméra…';
    B.forEach((b) => (b.style.width = '0'));
    let t = null,
      er = null;
    try {
      t = await enDirect(
        $('lVid'),
        $('lTr'),
        (m, p, n) => {
          if ($('lMsg').textContent !== m) {
            $('lMsg').textContent = m;
            etape('caméra en direct : ' + m);
          }
          B.forEach((b, i) => (b.style.width = i < n ? '100%' : i === n ? Math.min(1, p) * 100 + '%' : '0'));
        },
        stop,
      );
    } catch (e) {
      er = e;
    }
    $('live').hidden = true;
    direct = false;
    if (er) {
      console.warn(er.message);
      msg(ERR[er.message] || 'Le scan a échoué. Réessayez.');
      if (er.message === 'camera') $('sLive').hidden = true;
    } else if (t) lance(async () => t);
    else msg('');
    if (!t) {
      await rendMemoire();
      etape('');
      repos(false);
    }
  };
  $('lStop').onclick = () => {
    if (stop) stop.on = true;
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && stop) stop.on = true;
  });
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) $('sLive').hidden = true;
  /* sur téléphone, la vidéo passe devant : elle marche partout, y compris dans l'app */
  if (matchMedia('(pointer:coarse)').matches) {
    $('sLive').className = 'alt';
    $('sFilm').after($('sLive'));
  } else {
    $('sFilm').className = 'alt';
  }
  /* réglages */
  $('sCoif').onclick = (e) => {
    const v = e.target.dataset.v;
    if (v !== undefined) change({ cheveux: v });
  };
  $('sTei').onclick = (e) => {
    const v = e.target.dataset.v;
    if (v) change({ tk: v });
  };
  $('sYeux').onclick = (e) => {
    const v = e.target.dataset.v;
    if (v) change({ yeux: v });
  };
  $('sClair').onchange = (e) => change({ clair: +e.target.value });
  $('sPoil').onclick = (e) => {
    const v = e.target.dataset.v;
    if (v) change({ barbe: v });
  };
  $('sPoilT').onclick = (e) => {
    const v = e.target.dataset.v;
    if (v) change({ btk: v });
  };
  /* la taille change : la silhouette reste la même, le poids suit */
  const parTaille = () => regleGabarit({ cm: +$('sTaille').value, kg: tailles.suit(essai, +$('sTaille').value) });
  const parPoids = () => regleGabarit({ cm: essai.cm, kg: +$('sPoids').value });
  for (const [id, regle] of [
    ['sTaille', parTaille],
    ['sPoids', parPoids],
  ]) {
    $(id).oninput = () => {
      regle();
      montreGabarit(essai);
    };
    $(id).onchange = () => change(regle());
  }
  for (const [id, champ] of Object.entries(TRAITS)) $(id).onchange = (e) => change({ [champ]: +e.target.value });
  function fin() {
    enPied = false;
    jeter(vEssai);
    vEssai = essai = edite = null;
    dernier = null;
    msg('');
    vue(false);
  }
  $('sRet').onclick = () => {
    fin();
    ferme();
    redessine();
  };
  $('sRe').onclick = () => {
    dernier = true;
    vue(false);
    msg('');
  };
  $('sDel').onclick = () => {
    const b = $('sDel');
    if (b.dataset.sur !== '1') {
      b.dataset.sur = '1';
      b.textContent = 'Toucher encore pour supprimer';
      setTimeout(() => {
        b.dataset.sur = '';
        b.textContent = 'Supprimer ce visage';
      }, 3000);
      return;
    }
    const id = edite;
    L = L.filter((f) => f.id !== id);
    ecrit();
    if (C.vis === id) {
      C.vis = '';
      save();
    }
    const v = prets[id];
    delete prets[id];
    b.dataset.sur = '';
    b.textContent = 'Supprimer ce visage';
    fin();
    ferme();
    redessine();
    if (v) {
      jeter(v.v);
      jeter(v.b);
    }
  };
  $('sNom').oninput = (ev) => {
    essai.nom = ev.target.value.toUpperCase().slice(0, 12);
  };
  $('sNum').oninput = (ev) => {
    essai.num = Math.min(99, Math.max(1, parseInt(ev.target.value) || 0)) || '';
  };
  $('sSexe').onclick = (ev) => {
    const v = ev.target.dataset.v;
    if (v && v !== (essai.sexe || 'm')) {
      sexe = v;
      change({ sexe: v, cheveux: essai.cheveux in COUPES_NOMS[v] ? essai.cheveux : v === 'f' ? 'q' : 'c' });
    }
  };
  boutons('sSexe0', SEXES, sexe);
  $('sSexe0').onclick = (ev) => {
    const v = ev.target.dataset.v;
    if (v) {
      sexe = v;
      boutons('sSexe0', SEXES, sexe);
    }
  };
  $('sRole').onclick = (ev) => {
    const v = ev.target.dataset.v;
    if (v) {
      essai.role = v;
      montre();
    }
  };
  $('sOk').onclick = async () => {
    const { img: c, yeuxImg: yi, dens: de, ...r } = essai,
      id = edite || 'v' + Date.now().toString(36),
      anc = L.find((f) => f.id === id),
      role = r.role || 'eq',
      q = anc
        ? { coul: anc.coul, zone: anc.zone, oy: anc.oy }
        : { coul: c.toDataURL('image/jpeg', 0.88), zone: de.toDataURL('image/jpeg', 0.9), oy: null },
      n = { ...r, ...q, id, nom: r.nom || 'JOUEUR', num: r.num || 10, role };
    try {
      n.vig = portrait(vEssai);
    } catch (x) {
      console.warn(x);
      n.vig = (anc && anc.vig) || null;
    }
    L = anc ? L.map((f) => (f.id === id ? n : f)) : [...L, n];
    const old = prets[id];
    prets[id] = { img: c, yi: r.m === 2 ? null : yi, dens: de, v: vEssai };
    vEssai = null;
    donne(id, role);
    if (role === 'moi' && r.nom) {
      C.name = r.nom;
      C.num = n.num;
      save();
    }
    essai = edite = null;
    dernier = null;
    vue(false);
    msg('');
    ferme();
    redessine();
    if (old) {
      jeter(old.v);
      jeter(old.b);
    }
    allege();
    ecrit();
  };
  $('bScan').onclick = () => {
    fin();
    profils();
    cartes();
  };
  $('pAdd').onclick = () => {
    if (L.length >= MAX) {
      $('pMsg').textContent = MAX + ' visages au plus. Supprimez-en un pour continuer.';
      return;
    }
    fin();
    ouvre();
  };
  const edition = (id) => {
    const f = L.find((x) => x.id === id);
    if (!f || !prets[id]) return;
    fin();
    const gab = tailles.depart(f);
    edite = f.id;
    essai = { ...f, img: prets[id].img, yeuxImg: f.m === 2 ? !!f.ir : prets[id].yi, dens: prets[id].dens };
    regleGabarit(gab);
    vue(true);
    refait();
    montre();
    ouvre();
  };
  $('sChar').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.id) {
      if (C.vis === b.dataset.id) return edition(C.vis);
      donne(b.dataset.id, 'moi');
    } else {
      if (C.vis) donne(C.vis, 'non');
      C.vis = '';
      C.char = b.dataset.v;
    }
    save();
    ecrit();
    liste();
    redessine();
    allege();
  };
  function liste() {
    const m = (t, o, on) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = t;
        Object.assign(b.dataset, o);
        b.setAttribute('aria-pressed', String(on));
        return b;
      },
      a = actifId(),
      moi = L.find((f) => f.id === a);
    $('sChar').replaceChildren(
      ...(moi ? [m((moi.nom || 'Moi') + ' ✎', { id: a }, true)] : []),
      ...'abcdefghijklmnop'.split('').map((k, i) => m(String(i + 1), { v: k }, !a && C.char === k)),
    );
    $('bScan').textContent = L.length ? 'Mes visages (' + L.length + ')' : 'Scanner des visages';
  }
  /* liste des profils : vignette, nom, rôle */
  function cartes() {
    $('pMsg').textContent = '';
    const n = (k) => L.filter((f) => f.role === k).length;
    $('pNb').textContent = L.length
      ? `${n('eq')} coéquipier${n('eq') > 1 ? 's' : ''}, ${n('adv')} adversaire${n('adv') > 1 ? 's' : ''}. Ils remplacent les bots au prochain match.`
      : 'Aucun visage. Scannez-vous, puis vos amis : ils joueront avec ou contre vous.';
    $('pListe').replaceChildren(
      ...L.map((f) => {
        const d = document.createElement('div');
        d.className = 'carte';
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tete';
        b.setAttribute('aria-label', 'Modifier ' + (f.nom || 'ce visage'));
        const i = new Image();
        i.alt = '';
        if (f.vig) i.src = f.vig;
        b.append(i);
        b.onclick = () => edition(f.id);
        const z = document.createElement('div'),
          t = document.createElement('b'),
          s = document.createElement('select');
        t.textContent = (f.nom || 'JOUEUR') + ' ' + (f.num || '');
        s.setAttribute('aria-label', 'Rôle de ' + (f.nom || 'ce joueur'));
        for (const [k, v] of Object.entries(ROLES)) {
          const o = document.createElement('option');
          o.value = k;
          o.textContent = v;
          o.selected = (f.role || 'non') === k;
          s.append(o);
        }
        s.onchange = () => {
          donne(f.id, s.value);
          const m = L.find((x) => x.id === f.id);
          if (s.value === 'moi') {
            if (m.nom) C.name = m.nom;
            if (m.num) C.num = m.num;
            save();
          }
          ecrit();
          cartes();
          liste();
          redessine();
          allege();
        };
        const g = document.createElement('small');
        g.textContent = f.cm ? `${tailles.metres(f.cm)}, ${f.kg} kg` : 'Taille au hasard';
        z.append(t, g, s);
        d.append(b, z);
        return d;
      }),
    );
  }
  /* seul « moi » garde sa version fine en mémoire ; à appeler après redessine, quand plus personne ne la porte */
  function allege() {
    for (const [id, p] of Object.entries(prets)) {
      if (id === actifId() || !p.v) continue;
      jeter(p.v);
      p.v = null;
    }
  }
  /* chaque visage préparé a son numéro : un visage refait en reçoit un nouveau */
  let serie = 0;
  const numero = (p) => (p.no = p.no || ++serie);
  const actifId = () => (C.vis && prets[C.vis] ? C.vis : '');
  vue(false);
  return {
    liste,
    cartes,
    essai: () => essai,
    /* vrai pendant le réglage de la corpulence : la caméra recule pour montrer tout le buste */
    enPied: () => enPied,
    occupe: () => direct || occ,
    actif() {
      if (vEssai) return vEssai;
      const p = prets[actifId()];
      if (!p) return null;
      return (p.v = p.v || preparer({ ...L.find((f) => f.id === C.vis), img: p.img, yeuxImg: p.yi, dens: p.dens }));
    },
    /* change dès que la liste des visages d'un rôle change */
    cle: (role) =>
      L.filter((f) => f.role === role && f.m === 2 && prets[f.id]).map((f) => [f.nom, f.num, numero(prets[f.id])]),
    /* visages à donner aux autres joueurs : version allégée, préparée une fois */
    bots(role) {
      return L.filter((f) => f.role === role && f.m === 2 && prets[f.id]).map((f) => {
        const p = prets[f.id];
        if (!p.b) {
          const c = document.createElement('canvas'),
            k = 768 / p.img.width;
          c.width = 768;
          c.height = Math.round(p.img.height * k);
          c.getContext('2d').drawImage(p.img, 0, 0, c.width, c.height);
          p.b = preparer({ ...f, img: c, dens: p.dens, cote: 512 });
          p.b.bot = true;
        }
        return { v: p.b, nom: f.nom, num: f.num };
      });
    },
    async charge() {
      L = await lire();
      if (!L.length) return;
      L = L.map((f, i) =>
        f.role
          ? f
          : {
              ...f,
              role: f.id === C.vis ? 'moi' : 'non',
              nom: f.nom || (f.id === C.vis ? C.name : 'JOUEUR'),
              num: f.num || (f.id === C.vis ? +C.num : 11 + i),
            },
      );
      if (!L.some((f) => f.id === C.vis)) C.vis = '';
      try {
        await carteVisage();
        if (L.some((f) => f.m === 2)) await chargeTete();
        for (const f of L)
          try {
            prets[f.id] =
              f.m === 2
                ? { img: await toile(f.coul), dens: await toile(f.zone), yi: null, v: null }
                : { img: await deplier(f), yi: f.oy ? await img(f.oy) : null, v: null };
          } catch (x) {
            console.warn(x);
          }
      } catch (e) {
        console.error(e);
      }
    },
  };
}
