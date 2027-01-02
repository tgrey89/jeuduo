/* Le scan, page par page : parcours entier, page coupée par le téléphone à chaque étape, abandon.
   node vue.mjs scan_etapes.mjs <sortie> [paysage|portrait] */
import * as s from './page_scan.mjs';

const TAILLES = { paysage: [844, 390], portrait: [390, 844] };
const verifie = (nom, ok, detail) => console.log(ok ? 'ok   ' : 'RATÉ ', nom, JSON.stringify(detail ?? ''));
const ETAT = `(t) => t && [t.etape, t.enCours, t.coupures, t.vues ? t.vues.length : 0]`;
const erreur = `document.getElementById('erreur').textContent`;

const recharge = (p) => s.auPlus(p.c('Page.reload'), null).then(() => p.attendre(700));

export default async ({ page, args }) => {
  const [sens = 'portrait'] = args;
  const p = await page(...TAILLES[sens], { v: 6, aide: false, name: 'TIM', prof: 'meneur', pos: '4' });
  await p.attendre(900);
  const images = await s.photos(p, [0, -0.5, 0.5]);
  verifie('page du scan', await s.vaAuScan(p));
  await p.attendre(300);
  await p.shot(sens + '_prise');
  const charges = await p.ev(`performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /three|game|stadium/.test(n))`);
  verifie('ni jeu ni stade chargés', !charges.length, charges);

  /* une image sans visage : message clair, on reste sur la page */
  await p.ev(`(() => { const c = document.createElement('canvas'); c.width = c.height = 400; c.getContext('2d').fillRect(0, 0, 400, 400);
    c.toBlob((b) => document.getElementById('choix').onchange({ target: { files: [new File([b], 'n.jpg', { type: 'image/jpeg' })] } }), 'image/jpeg'); })(); 1`);
  verifie('sans visage', await s.attends(p, `/Aucun visage/.test(${erreur})`), await p.ev(erreur));
  await p.shot(sens + '_erreur');

  await s.donnePhotos(p, images);
  await s.auPlus(p.shot(sens + '_calcul'), null);
  verifie('visage fabriqué', await s.attends(p, s.AUX_REGLAGES));
  await p.attendre(1200);
  verifie('bilan', /angle/.test(await p.ev(`document.getElementById('sMsg').textContent`)), await p.ev(`document.getElementById('sMsg').textContent`));
  await p.shot(sens + '_reglages');
  verifie('rouvert si la page est relancée', (await s.lisTravail(p, ETAT))[0] === 'pret', await s.lisTravail(p, ETAT));
  const avant = await p.ev(`__g.R.info.memory.textures`);

  /* lecture coupée : le jeu rouvert renvoie au scan, qui explique et garde le compte des coupures */
  await s.changeTravail(p, { etape: 'lecture', enCours: true, coupures: 0, vues: null, sexe: 'm' });
  await recharge(p);
  verifie('lecture coupée : expliquée', await s.attends(p, `${s.SUR_LE_SCAN} && /mémoire/.test(${erreur})`), await p.ev(erreur));
  const etat = await s.lisTravail(p, ETAT);
  verifie('essai suivant plus léger', etat[0] === 'prise' && etat[2] === 1, etat);

  /* fabrication coupée une fois : elle reprend seule, avec une peau plus petite */
  await p.ev(`(async () => {
    const { depuisPhotos } = await import('/scan/saisie.js');
    const l = [];
    for (const u of ${JSON.stringify(images)}) l.push(new File([await (await fetch(u)).blob()], 'a.jpg', { type: 'image/jpeg' }));
    const vues = (await depuisPhotos(l, () => {})).vues();
    const gardees = [];
    for (const v of vues) {
      const c = document.createElement('canvas');
      [c.width, c.height] = [v.img.width, v.img.height];
      c.getContext('2d').putImageData(v.img, 0, 0);
      gardees.push({ ...v, img: await (await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.95))).arrayBuffer() });
    }
    const m = await import('/scan/travail.js');
    await m.garder({ etape: 'tete', enCours: true, coupures: 0, sexe: 'f', vues: gardees });
  })()`);
  await recharge(p);
  verifie('fabrication coupée : reprise seule', await s.attends(p, s.AUX_REGLAGES));
  const cote = await p.ev(`import('/scan/travail.js').then((m) => m.lireTravail()).then((t) => new Promise((r) => {
    const i = new Image(); i.onload = () => r(i.width); i.src = t.fiche.coul; }))`);
  verifie('en plus léger', cote === 1024, cote);

  /* trop de coupures : on s'arrête, jamais en boucle */
  await s.changeTravail(p, { etape: 'tete', enCours: true, coupures: 2, vues: [] });
  await recharge(p);
  verifie('abandon après trois coupures', await s.attends(p, `${s.SUR_LE_SCAN} && /mémoire/.test(${erreur})`));

  await s.auPlus(p.ev(s.clic('retour')), null);
  verifie('retour à la liste', await s.attends(p, `!!window.__g && !document.getElementById('prof').hidden`));
  verifie('rien ne reste', !(await s.lisTravail(p, ETAT)));
  await p.attendre(600);
  await p.shot(sens + '_liste');
  console.log('textures au réglage', avant, 'erreurs', JSON.stringify(p.err));
};
