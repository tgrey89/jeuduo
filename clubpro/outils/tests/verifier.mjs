/* Tous les contrôles à verdict, en une commande : à lancer avant chaque livraison.
   node verifier.mjs [tout] [meme] [seul=nom,nom]
   tout : ajoute les contrôles longs. meme : le match doit être identique à celui du dernier commit (rangement de code).
   Règles du match : plusieurs à la fois. Navigateur : deux à la fois. Code 1 au premier « RATÉ » ou à la moindre erreur. */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.join(ICI, '../..');
const SIM = path.join(RACINE, 'jeu/sim.js');
const SORTIE = fs.mkdtempSync(path.join(os.tmpdir(), 'barre-verifier-'));
const args = process.argv.slice(2);
const seuls = (args.find((a) => a.startsWith('seul=')) || '').slice(5).split(',').filter(Boolean);
const SIMULATIONS = Math.max(2, Math.min(6, os.cpus().length >> 1));
const NAVIGATEURS = 2;
const DELAI_S = 200;
const GRAINES = 24;
const PAQUETS = 4;

const regle = (nom, fichier, ...a) => ({ nom, commande: [path.join(ICI, fichier), ...a] });
const vue = (nom, fichier, ...a) => ({
  nom,
  navigateur: true,
  commande: [path.join(ICI, 'vue.mjs'), path.join(ICI, fichier), path.join(SORTIE, nom.replace(/\W+/g, '_')), ...a],
});

const COURTS = [
  regle('structure', 'structure.mjs'),
  regle('allures', 'allures.js', SIM),
  regle('endurance', 'endurance.js', SIM, '4'),
  regle('maitrise', 'maitrise.js', SIM),
  regle('envoi', 'envoi.js', SIM),
  regle('tirs_au_but', 'tirs_au_but.js', SIM, '40'),
  regle('championnat', 'championnat.js'),
  regle('heure', 'heure.js'),
  regle('sol', 'sol.js', SIM),
  vue('fichiers', 'fichiers.mjs'),
  vue('sons', 'sons.mjs'),
  vue('nuque', 'nuque.mjs'),
  vue('regles du scan', 'regles_scan.mjs'),
  vue('scan par etapes', 'scan_etapes.mjs', 'portrait'),
  vue('repos du scan', 'repos_scan.mjs', 'portrait'),
  vue('repos du scan paysage', 'repos_scan.mjs', 'paysage'),
  vue('foulee homme', 'foulee.mjs', '3.35,4.2,5.6,7.5', 'finisseur', 'a'),
  vue('pannes', 'pannes.mjs', 'portrait'),
  vue('rotation droitier', 'rotation.mjs', 'droitier'),
  vue('rotation gaucher', 'rotation.mjs', 'gaucher'),
  vue('aide portrait', 'aide.mjs', 'portrait'),
];
/* filmé en temps réel : seul, une fois les autres finis, sinon l'ordinateur chargé le fait échouer */
const TEMPS_REEL = [vue('saisie du scan', 'saisie.mjs')];
const LONGS = [
  vue('foulee femme', 'foulee.mjs', '3,4.7,6.5', 'meneur', 'j'),
  vue('scan par etapes paysage', 'scan_etapes.mjs', 'paysage'),
  vue('coequipier paysage', 'coequipier.mjs', 'paysage'),
  vue('coequipier portrait', 'coequipier.mjs', 'portrait'),
  regle('gabarits', 'gabarits.js', SIM),
  regle('ballons du joueur', 'ballons.js', SIM, '24', '1', '120', '0', '4'),
  vue('aide paysage', 'aide.mjs', 'paysage'),
  vue('pannes paysage', 'pannes.mjs', 'paysage'),
  vue('effort paysage', 'effort.mjs', 'paysage'),
  vue('effort portrait', 'effort.mjs', 'portrait'),
  vue('reperes paysage', 'reperes.mjs', 'paysage'),
  vue('reperes portrait', 'reperes.mjs', 'portrait'),
  vue('touches', 'touches.mjs'),
  vue('tenue', 'tenue.mjs'),
  vue('heures paysage', 'heures.mjs', 'paysage'),
  vue('heures portrait', 'heures.mjs', 'portrait'),
  vue('meteo paysage', 'meteo.mjs', 'paysage'),
  vue('meteo portrait', 'meteo.mjs', 'portrait'),
  vue('accueil paysage', 'accueil.mjs', 'paysage'),
  vue('accueil portrait', 'accueil.mjs', 'portrait'),
  vue('championnat ecran paysage', 'championnat.mjs', 'paysage'),
  vue('championnat ecran portrait', 'championnat.mjs', 'portrait'),
];

function lance(commande) {
  return new Promise((fini) => {
    let texte = '';
    const e = spawn(process.execPath, commande, { cwd: RACINE, env: { ...process.env, DELAI: String(DELAI_S - 10) } });
    const minuteur = setTimeout(() => {
      texte += '\nDÉLAI DÉPASSÉ';
      e.kill();
    }, DELAI_S * 1000);
    e.stdout.on('data', (d) => (texte += d));
    e.stderr.on('data', (d) => (texte += d));
    e.on('close', (code) => {
      clearTimeout(minuteur);
      fini({ ok: code === 0 && !/RATÉ/.test(texte), texte });
    });
  });
}

/* Empreintes du dernier commit et du dossier actuel, sur les mêmes graines. */
function memes() {
  const avant = path.join(SORTIE, 'avant');
  fs.mkdirSync(avant);
  const archive = path.join(SORTIE, 'avant.tar');
  const git = spawnSync('git', ['archive', '--format=tar', '-o', archive, 'HEAD', 'jeu'], { cwd: RACINE });
  const tar = spawnSync('tar', ['-xf', 'avant.tar', '-C', 'avant'], { cwd: SORTIE });
  if (git.status || tar.status) throw new Error('dernier commit illisible : ' + git.stderr + tar.stderr);
  const pas = GRAINES / PAQUETS;
  return Array.from({ length: PAQUETS }, (_, i) => ({
    nom: `match identique ${i + 1}`,
    async joue() {
      const releves = [];
      for (const sim of [path.join(avant, 'jeu/sim.js'), SIM])
        releves.push(await lance([path.join(ICI, 'empreinte.js'), sim, String(i * pas), String((i + 1) * pas)]));
      const [a, b] = releves.map((r) => r.texte.trim().split('\n'));
      const autres = a.filter((l, k) => l !== b[k]);
      const ok = releves.every((r) => r.ok) && a.length === pas && b.length === pas && !autres.length;
      return { ok, texte: `${autres.length} match(s) changé(s) sur ${pas}\n` + releves[1].texte };
    },
  }));
}

async function file(liste, largeur) {
  const reste = [...liste];
  const ouvrier = async () => {
    for (let c = reste.shift(); c; c = reste.shift()) {
      const debut = Date.now();
      const r = await (c.joue ? c.joue() : lance(c.commande));
      console.log(r.ok ? 'ok   ' : 'RATÉ ', c.nom, Math.round((Date.now() - debut) / 1000) + ' s');
      if (r.ok) continue;
      rates.push(c.nom);
      const lignes = r.texte.trim().split('\n');
      const utiles = lignes.filter((l) => /RATÉ|ÉCHEC|DÉLAI|Error/.test(l));
      console.log(
        (utiles.length ? utiles : lignes)
          .slice(-8)
          .map((l) => '        ' + l.slice(0, 220))
          .join('\n'),
      );
    }
  };
  await Promise.all(Array.from({ length: largeur }, ouvrier));
}

const rates = [];
const debut = Date.now();
let liste = [...COURTS, ...(args.includes('tout') || seuls.length ? [...LONGS, ...TEMPS_REEL] : [])];
if (seuls.length) liste = liste.filter((c) => seuls.some((s) => c.nom.startsWith(s)));
if (args.includes('meme')) liste.push(...memes());
if (!liste.length) rates.push('aucun contrôle à ce nom');
await Promise.all([
  file(
    liste.filter((c) => !c.navigateur),
    SIMULATIONS,
  ),
  file(
    liste.filter((c) => c.navigateur && !TEMPS_REEL.includes(c)),
    NAVIGATEURS,
  ),
]);
await file(
  liste.filter((c) => TEMPS_REEL.includes(c)),
  1,
);
console.log(
  rates.length ? `RATÉ : ${rates.join(', ')}` : `TOUT EST BON, ${liste.length} contrôles`,
  `en ${Math.round((Date.now() - debut) / 1000)} s ; images dans ${SORTIE}`,
);
process.exitCode = rates.length ? 1 : 0;
