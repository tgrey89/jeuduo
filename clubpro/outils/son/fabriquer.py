"""Fabrique donnees/sons.json à partir d'enregistrements libres (CC0, CC BY), décrits dans sources.json.

python -I fabriquer.py <dossier des sources> <sons.json à écrire> [--telecharger] [--mp3 <dossier>]

--telecharger récupère les sources manquantes ; chaque fichier est refusé si son empreinte sha256 a changé.
--mp3 écrit aussi chaque son dans un dossier, pour l'écoute. Il faut numpy, scipy et soundfile (0.13 ou plus).
"""

import argparse
import base64
import hashlib
import io
import json
import pathlib
import time
import urllib.request

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfiltfilt

SR = 32000
BOUCLE = {'amb': 28, 'tension': 22, 'pluie': 9}  # secondes ; mêmes valeurs dans jeu/reglages/son.js
QUEUE = 0.4  # secondes du début recopiées après la boucle : le raccord tombe loin du bord du mp3
DEBIT_FOULE, DEBIT_CHANT, DEBIT_TERRAIN, DEBIT_CHOC, DEBIT_PLUIE = 56, 48, 56, 40, 32  # kbit/s
CRETE = 0.86  # terrain
CRETE_FOULE = 0.7  # le mp3 dépasse un peu la crête d'origine
CHOC_DB = -13  # force d'un choc sur ses 60 premières millisecondes ; le volume se règle dans jeu/reglages/son.js
CRETE_SIFFLET = 0.5  # l'oreille est très sensible à 2,9 kHz
VIENNE = 'WWS_FootballAustriavs.Sweden.ogg'
SIFFLET = '218318_splicesound_referee-whistle-blow-gymnasium.wav'

ici = pathlib.Path(__file__).resolve().parent
dossier = None
_cache = {}


# ---------------------------------------------------------------- sources


def verifier(telecharger):
    for s in json.loads((ici / 'sources.json').read_text(encoding='utf-8')):
        f = dossier / s['fichier']
        if not f.exists():
            if not telecharger:
                raise SystemExit(f'{f} manque : relancer avec --telecharger')
            r = urllib.request.Request(
                s['telechargement'], headers={'User-Agent': 'SoundResearch/1.0 (generic client)'}
            )
            f.write_bytes(urllib.request.urlopen(r).read())
            time.sleep(3)
        if hashlib.sha256(f.read_bytes()).hexdigest() != s['sha256']:
            raise SystemExit(f'empreinte différente : {f}')


def source(nom, a=0, b=None):
    """Extrait de a à b secondes, en deux voies (identiques si la source est mono)."""
    nom = nom if '.' in nom else nom + '.wav'
    if nom not in _cache:
        x, sr = sf.read(dossier / nom, always_2d=True)
        d = np.gcd(sr, SR)
        _cache[nom] = resample_poly(x, SR // d, sr // d, axis=0)[:, [0, -1]]
    return _cache[nom][int(a * SR) : int(b * SR) if b else None].copy()


# ---------------------------------------------------------------- outils


def filtre(x, genre, f, ordre=2):
    return sosfiltfilt(butter(ordre, f, genre, fs=SR, output='sos'), x, axis=0, padlen=min(len(x) - 1, 300))


def bords(x, entree=0.005, sortie=0.05):
    a, b = int(entree * SR), int(sortie * SR)
    x = x.copy()
    x[:a] *= np.linspace(0, 1, a)[:, None]
    x[-b:] *= (0.5 + 0.5 * np.cos(np.linspace(0, np.pi, b)))[:, None]
    return x


def hauteur(x, r):
    """Lit plus vite (r > 1) ou plus lentement : change la hauteur et la durée."""
    i = np.arange(int(len(x) / r)) * r
    return np.stack([np.interp(i, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)


def niveau(x, db):
    return x / np.sqrt(np.mean(x**2) + 1e-12) * 10 ** (db / 20)


def crete(x, c=CRETE):
    return x / np.abs(x).max() * c


def limiter(x, c=CRETE):
    """Écrête en douceur au-dessus de 0,6 fois le plafond ; rien ne change en dessous."""
    s = 0.6 * c
    a = np.abs(x)
    return np.where(a < s, x, np.sign(x) * (s + (c - s) * np.tanh((a - s) / (c - s))))


def poser(dest, x, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    x = x[: max(0, len(dest) - i)]
    dest[i : i + len(x)] += gain * x * np.array([np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2)]) * np.sqrt(2)


def courbe(x, temps, valeurs):
    return x * np.interp(np.arange(len(x)) / SR, temps, valeurs)[:, None]


def elargir(x, graine, melange=0.5):
    """Ouvre en stéréo un son mono : une réponse diffuse courte, différente à gauche et à droite."""
    r = np.random.default_rng(graine)
    n = int(0.09 * SR)
    h = r.standard_normal((n, 2)) * np.exp(-np.arange(n) / (0.022 * SR))[:, None]
    h /= np.sqrt((h**2).sum(0))
    y = np.stack([fftconvolve(x[:, c], h[:, c])[: len(x)] for c in (0, 1)], 1)
    return (1 - melange) * x + melange * y


def tribune(x, graine, mouille=0.5):
    """Résonance d'une enceinte ouverte : traîne diffuse courte, aigus vite amortis."""
    r = np.random.default_rng(graine)
    n = int(1.3 * SR)
    t = np.arange(n)[:, None] / SR
    h = filtre(r.standard_normal((n, 2)) * np.exp(-t / 0.3) * np.clip(t / 0.04, 0, 1), 'low', 2200)
    h /= np.sqrt((h**2).sum(0))
    y = np.zeros((len(x) + n - 1, 2))
    y[: len(x)] += x
    return y + mouille * np.stack([fftconvolve(x[:, c], h[:, c]) for c in (0, 1)], 1)


def aplanir(x, force=0.75, fenetre=2.5):
    """Réduit les variations lentes de niveau, sinon on entend revenir la boucle."""
    n = int(fenetre * SR)
    w = np.hanning(n) / np.hanning(n).sum()
    e = np.pad((x**2).mean(1), n, mode='reflect')
    e = np.sqrt(fftconvolve(e, w, 'same')[n:-n])
    return x * ((e.mean() / (e + 1e-9)) ** force)[:, None]


def texture(morceaux, duree, graine, grain=2.4):
    """Matière continue : grains pris au hasard dans les morceaux, fondus les uns dans les autres."""
    r = np.random.default_rng(graine)
    g = int(grain * SR)
    y = np.zeros((int(duree * SR) + 3 * g, 2))
    morceaux = [niveau(m, -20) for m in morceaux]
    for k, p in enumerate(range(0, len(y) - g, g // 3)):
        for c in (0, 1):
            m = morceaux[(k + c) % len(morceaux)]
            v = r.uniform(0.96, 1.04)
            a = r.integers(0, max(1, int(len(m) - g * v - 2)))
            e = hauteur(m[a : a + int(g * v) + 2], v)[:g, c]
            y[p : p + len(e), c] += e * np.hanning(g)[: len(e)]
    return y[g : g + int(duree * SR)]


def boucler(x, duree, fondu=2.0):
    """Le début est fondu avec la suite de la fin : la fin s'enchaîne donc sur le début."""
    n, k = int(duree * SR), int(fondu * SR)
    y = x[: n + k].copy()
    w = np.linspace(0, np.pi / 2, k)[:, None]
    y[:k] = y[:k] * np.sin(w) + y[n : n + k] * np.cos(w)
    return y[:n]


def attaque(x, seuil=0.25):
    """Coupe ce qui précède l'attaque, en gardant 2 ms."""
    m = np.abs(x).max(1)
    return x[max(0, int(np.argmax(m > seuil * m.max())) - SR // 500) :]


def coup(nom, a, b, r=1.0, bas=None, haut=None, sortie=0.06):
    x = source(nom, a, b)
    if haut:
        x = filtre(x, 'high', haut)
    x = attaque(x)
    if bas:
        x = filtre(x, 'low', bas)
    return crete(bords(hauteur(x, r), 0.001, sortie), 1)


# ---------------------------------------------------------------- public


def boucles():
    n = BOUCLE['amb'] + 3
    calme = aplanir(source(VIENNE, 13.2, 13.2 + n))
    fond = texture([source(VIENNE, 98.5, 118), source(VIENNE, 22, 43)], n, 3)
    loin = filtre(texture([source('369419', 0, 14), source('410866', 1, 13)], n, 5, 1.7), 'low', 1600)
    amb = niveau(calme, -20) + niveau(fond, -23) + niveau(loin, -27)
    n = BOUCLE['tension'] + 3
    serre = texture(
        [source('201203'), source('410866', 0, 8), source('369419', 0, 14), source('130568', 1, 18)], n, 7, 1.8
    )
    vif = texture([source(VIENNE, 59.5, 66), source(VIENNE, 126.5, 135), source('397434', 0.5, 9)], n, 9, 1.8)
    tension = aplanir(niveau(serre, -20) + niveau(vif, -24))
    return {
        'amb': niveau(boucler(amb, BOUCLE['amb']), -22),
        'tension': niveau(boucler(tension, BOUCLE['tension']), -18),
    }


def buts():
    """Clameur : trois mélanges de foules différentes, départ immédiat, 3 à 4 s de plein puis descente."""
    recettes = {
        'but': [('397434', 0.3, 1.0), ('201203', 0.5, 0.9), ('237684', 9.0, 0.7)],
        'but1': [('130568', 0.4, 1.0), ('201203', 4.5, 0.8), ('410866', 0.2, 0.7)],
        'but2': [('397434', 7.0, 0.8), ('130568', 9.0, 0.9), ('237684', 10.5, 0.9)],
    }
    s = {}
    for i, (k, couches) in enumerate(recettes.items()):
        y = np.zeros((int(8.6 * SR), 2))
        for j, (nom, a, g) in enumerate(couches):
            x = niveau(source(nom, a, a + 8.6), -20)
            poser(y, bords(elargir(x, 40 + 7 * i + j), 0.05, 0.4), 0, g)
        poser(y, bords(niveau(source(VIENNE, 130.7, 134.5), -20), 0.02, 1), 0, 0.8)
        y = courbe(y, [0, 0.12, 0.7, 3.4, 6.5, 8.6], [0.15, 0.8, 1, 0.9, 0.5, 0.12])
        s[k] = niveau(bords(tribune(y, 50 + i, 0.3)[: int(9 * SR)], 0.005, 1), -13)
    return s


def reactions():
    s = {}
    for k, nom, a, b in (
        ('ooh', '237675', 3.35, 7.2),
        ('ooh1', '237683', 4.2, 8.4),
        ('ooh2', '237682', 5.75, 9.8),
        ('ooh3', VIENNE, 130.65, 134.6),
    ):
        x = source(nom, a, b)
        x = x if nom == VIENNE else elargir(x, len(s) + 60)
        s[k] = niveau(bords(tribune(x, 65, 0.25)[: len(x)], 0.12, 1.4), -16)
    ap = {
        'appl': elargir(source('57587', 0, 5.6), 70),
        'appl1': elargir(source('237684', 9.6, 16), 71),
        'appl2': elargir(niveau(source('324189', 1, 7), -20) + 0.8 * niveau(source('324182', 1.5, 7.5), -20), 72),
    }
    for k, x in ap.items():
        s[k] = niveau(bords(tribune(filtre(x, 'low', 7000), 73, 0.35)[: len(x)], 0.35, 2.4), -20)
    hue = niveau(elargir(source('263680', 5.15, 13), 80), -20)
    poser(hue, bords(elargir(niveau(source('336997', 0.2, 5.3), -20), 81), 0.4, 1), 0.3, 0.45)
    s['boo'] = niveau(bords(tribune(hue, 82, 0.3)[: len(hue)], 0.25, 2), -20)
    s['boo1'] = niveau(bords(source(VIENNE, 58.6, 67), 0.15, 2.5), -20)
    return s


def frappe_mains(i):
    """Un claquement de milliers de mains, relevé dans l'accélération d'un public de Vienne."""
    t = (146.10, 147.40, 148.35, 149.40, 150.25, 151.10)[i % 6]
    return bords(niveau(source(VIENNE, t, t + 0.42), -20), 0.03, 0.22)


def cri(r, graine, duree=0.6):
    """Cri bref d'un groupe, épaissi : plusieurs exemplaires décalés, légèrement plus graves ou plus aigus."""
    g = np.random.default_rng(graine)
    y = np.zeros((int((duree + 0.3) * SR), 2))
    for _ in range(7):
        x = hauteur(source('99636', 0.12, 1.3), r * g.uniform(0.95, 1.05))[: int(duree * SR)]
        poser(y, bords(niveau(x, -20), 0.03, 0.25), g.uniform(0, 0.07), 0.5, g.uniform(-0.8, 0.8))
    return filtre(y, 'low', 2600)


def note(r, duree, graine):
    """Voyelle tenue d'une foule (huée d'un grand groupe), transposée : sert aux « oh » chantés."""
    g = np.random.default_rng(graine)
    y = np.zeros((int((duree + 0.2) * SR), 2))
    for _ in range(6):
        a = g.uniform(0.5, 1.6)
        x = hauteur(source('336997', a, a + duree * r * 1.1 + 0.1), r * g.uniform(0.988, 1.012))[: int(duree * SR)]
        poser(y, bords(niveau(x, -20), 0.07, 0.16), g.uniform(0, 0.05), 0.5, g.uniform(-0.8, 0.8))
    return filtre(y, 'low', 2400)


def tambour(i):
    t = (1.10, 2.20, 4.37, 6.57)[i % 4]
    return bords(filtre(niveau(source('340936', t, t + 0.5), -20), 'low', 900), 0.004, 0.3)


def chants():
    s = {}
    # 1 et 2 : vrais claquements d'un stade, qui accélèrent jusqu'à la clameur
    s['chant1'] = bords(source(VIENNE, 142.6, 158.6), 0.4, 2)
    s['chant2'] = bords(source(VIENNE, 162.9, 175.2), 0.4, 2)
    # 3 : appel aux mains 2-3-4, réponse criée
    y = np.zeros((int(10.4 * SR), 2))
    k = 0
    for tour in range(2):
        for t in (0, 0.42, 1.05, 1.36, 1.67, 2.3, 2.61, 2.92, 3.23):
            poser(y, frappe_mains(k), 0.2 + tour * 4.7 + t)
            k += 1
        for j in (0, 0.38):
            poser(y, cri(1.0, 90 + tour), 0.2 + tour * 4.7 + 3.75 + j * 0.9, 0.9)
    s['chant3'] = tribune(y, 91, 0.45)[: len(y)]
    # 4 : « Sí se puede », scandé par un vrai public
    s['chant4'] = bords(tribune(elargir(source('240760', 1.7, 14.6), 92), 93, 0.3)[: int(12.9 * SR)], 0.4, 1.8)
    # 5 : tambour deux fois, puis toutes les mains et un cri ; l'attente raccourcit
    y = np.zeros((int(13.4 * SR), 2))
    t = 0.2
    for i, pause in enumerate((2.7, 2.4, 2.1, 1.8, 1.5, 1.3)):
        poser(y, tambour(i), t, 1.1)
        poser(y, tambour(i + 1), t + 0.3, 1.2)
        poser(y, frappe_mains(i), t + 0.72, 1.2)
        poser(y, cri(0.82, 100 + i, 0.5), t + 0.74, 0.9)
        t += pause
    s['chant5'] = tribune(y, 94, 0.5)[: len(y)]
    # 6 : quatre notes inventées pour le jeu, tambour et mains sur le temps
    y = np.zeros((int(11.2 * SR), 2))
    temps = 0.52
    air = [(0, 1, 1.0), (1, 1, 1.0), (2, 2, 1.189), (4, 1, 1.122), (5, 1, 1.0), (6, 3, 0.891)]
    for tour in (0, 1):
        for i, (d, n, r) in enumerate(air):
            poser(y, note(r * 1.12, n * temps * 1.02, 110 + i + 9 * tour), 0.2 + (tour * 10 + d) * temps, 0.9)
        for i in range(10):
            poser(y, tambour(i), 0.2 + (tour * 10 + i) * temps, 0.7 if i % 2 else 1.0)
            if i > 7:
                poser(y, frappe_mains(i), 0.2 + (tour * 10 + i) * temps, 0.9)
    s['chant6'] = tribune(y, 95, 0.5)[: len(y)]
    # une rumeur légère lie les frappes montées une à une
    for k in ('chant3', 'chant5', 'chant6'):
        n = len(s[k])
        s[k] = bords(niveau(s[k], -20) + 0.16 * niveau(source(VIENNE, 98.5, 118)[:n], -20), 0.3, 1.8)
    return {k: niveau(filtre(x, 'low', 6500), -19) for k, x in s.items()}


# ---------------------------------------------------------------- pluie


PLUIE = ((1.0, 2.9), (5.6, 11.6))  # secondes sans vent ni manipulation dans l'enregistrement
PLUIE_BANDE = [350, 7000]  # Hz : sous 350 il ne reste que du grondement de vent
PLUIE_GOUTTE = 3.0  # une goutte tombée près du micro ne dépasse pas 3 fois le niveau moyen
PLUIE_DB = -24


def adoucir(x, plafond):
    """Couche en douceur ce qui dépasse : une grosse goutte isolée ferait entendre le retour de la boucle."""
    p = plafond * np.sqrt(np.mean(x**2))
    return p * np.tanh(x / p)


def pluie():
    morceaux = [adoucir(filtre(source('329760', a, b), 'band', PLUIE_BANDE), PLUIE_GOUTTE) for a, b in PLUIE]
    x = aplanir(texture(morceaux, BOUCLE['pluie'] + 2, 31, 1.6))
    return {'pluie': niveau(boucler(x, BOUCLE['pluie'], 1.0)[:, :1], PLUIE_DB)}


# ---------------------------------------------------------------- terrain : sons secs, son.js ajoute distance et écho


BALLON = (3.24, 3.86, 4.52, 8.91, 10.82, 11.91, 12.96, 14.95, 16.11, 17.38)  # frappes nettes sur un ballon
PAS = (3.43, 10.49, 12.47, 13.71, 15.35, 19.90, 21.17, 24.83)  # appuis nets, chaussures de sport sur terre
SAC = (0.50, 1.20, 2.12, 7.36)  # sac lourd qui tombe
# Vrais ballons de football : (fichier, seconde du coup, lecture). Lecture sous 1 : plus grave, donc plus lourd.
PASSES = tuple(('127456', t, 1.0) for t in (45.95, 54.51, 61.45, 83.06, 125.42, 138.54))
TIRS = (('813402', 0.59, 0.9), ('555042', 0.07, 0.82), ('433722', 0.40, 0.88), ('37157', 0.35, 0.9),
        ('428260', 11.86, 0.9))
CONTROLES = (('788268', 10.12, 0.95), ('788268', 13.99, 0.95), ('788268', 36.20, 0.95))
REBONDS = (('788268', 1.63, 1.0), ('788268', 15.75, 1.0), ('788268', 31.30, 1.0))
TETES = (('446639', 0.07, 1.15), ('261267', 0.07, 0.95))
LOURD = 0.62
CHOCS = ('passe', 'tir', 'controle', 'rebond', 'tete', 'gants', 'corps', 'pas')
POTEAUX = (('420164', 20.32), ('420164', 15.68))


def ballon(i, r, bas=None):
    t = BALLON[i % len(BALLON)] - 0.03
    return coup('88499', t, t + 0.3, r, bas, 60, 0.12)


def herbe(i, r=1.0):
    t = (0.36, 0.86, 1.70, 2.34)[i % 4]
    return coup('157037', t, t + 0.24, r, 7000, 500, 0.16)


def mat(x, bas, montee, tenue, chute, corps=0.0):
    """Coup entendu du bord du terrain : aigus en pente douce, départ arrondi, fin qui s'éteint seule.
    bas en Hz ; montee, tenue et chute en secondes. corps relève 250-700 Hz, seule partie d'un choc sourd
    qu'un haut-parleur de téléphone sait rendre. Aucun écrêtage : c'est lui qui faisait claquer."""
    x = np.repeat(x.mean(1, keepdims=True), 2, 1)
    x = filtre(filtre(x, 'low', bas, 1), 'low', 2.2 * bas)
    x += corps * filtre(x, 'band', [250, 700], 1)
    t = np.arange(len(x)) / SR
    y = x * np.exp(-np.clip(t - tenue, 0, None) / chute)[:, None]
    n = int(montee * SR)
    y[:n] *= (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, n)))[:, None]
    return bords(y, 0.0005, 0.04)


def vrai(coup_, bas, montee, tenue, chute, corps=0.0, duree=0.26, poids=0.6):
    """poids : part du même coup relu à LOURD fois la vitesse ; il allonge un choc pris de près, trop bref."""
    nom, t, r = coup_
    x = attaque(filtre(source(nom + '.mp3', max(0, t - 0.04), t + duree), 'high', 60))
    y = np.zeros((int((duree + 0.06) * SR), 2))
    poser(y, hauteur(x, r), 0)
    poser(y, hauteur(x, r * LOURD), 0.004, poids)
    return mat(y, bas, montee, tenue, chute, corps)


def egaliser(x):
    """Même force d'une variante à l'autre : 60 premières millisecondes, là où l'oreille juge un coup."""
    return x / np.sqrt(np.mean(x[: int(0.06 * SR)] ** 2) + 1e-12) * 10 ** (CHOC_DB / 20)


def terrain():
    s = {}
    for i, c in enumerate(PASSES):
        s[f'passe{i}'] = egaliser(vrai(c, 1700, 0.006, 0.035, 0.024, 2.0, 0.24))
    for i, c in enumerate(TIRS):
        s[f'tir{i}'] = egaliser(vrai(c, 1700, 0.005, 0.045, 0.042, 1.8, 0.32, 1.0))
    for i, c in enumerate(CONTROLES):
        s[f'controle{i}'] = egaliser(vrai(c, 900, 0.009, 0.035, 0.025, 2.0, 0.2))
    for i, c in enumerate(REBONDS):
        s['rebond' + (str(i) if i else '')] = egaliser(vrai(c, 1400, 0.006, 0.035, 0.025, 2.0, 0.2))
    for i, c in enumerate(TETES):
        s['tete' + (str(i) if i else '')] = egaliser(vrai(c, 1900, 0.006, 0.035, 0.03, 2.4, 0.2))
    paume = mat(coup('321810', 0.08, 0.3, 0.8, 1500, 120, 0.12), 900, 0.005, 0.03, 0.04)
    for i, c in enumerate((TIRS[1], PASSES[4])):
        y = vrai(c, 1700, 0.006, 0.045, 0.045, 1.6)
        poser(y, crete(paume, np.abs(y).max()), 0.004, 0.35)
        s['gants' + (str(i) if i else '')] = egaliser(y)
    chutes = (('346692', 0.44, 1.0), ('346695', 0.6, 0.95), ('346693', 0.8, 1.05), ('389665', 0.5, 1.05))
    for i, (nom, a, r) in enumerate(chutes):
        y = np.zeros((int(0.34 * SR), 2))
        poser(y, coup(nom, a, a + 0.42, r, 1600), 0, 0.7)
        poser(y, coup('232358', SAC[i], SAC[i] + 0.4, 1.0, 1200), 0.003, 0.7)
        s['corps' + (str(i) if i else '')] = egaliser(mat(filtre(y, 'high', 60), 1100, 0.012, 0.05, 0.05, 1.0))
    for i in range(2):
        y = np.zeros((int(0.95 * SR), 2))
        for j, t in enumerate((0, 0.12, 0.27, 0.43)):
            poser(
                y,
                hauteur(
                    filtre(source('157037', 0.3 + 0.52 * ((j + i) % 4), 0.75 + 0.52 * ((j + i) % 4)), 'high', 350), 0.72
                ),
                t,
            )
        y = courbe(crete(y, 1), [0, 0.04, 0.35, 0.95], [0.2, 1, 0.7, 0])
        poser(y, coup('346694', 0.45, 0.9, 1, 1800), 0.01, 0.3)
        s['glisse' + (str(i) if i else '')] = np.tanh(2 * crete(y, 1))
    for i in range(2):
        # pas d'enregistrement de filet libre : froissement d'herbes sèches, montée vive puis retombée
        y = np.zeros((int(0.8 * SR), 2))
        for t, g, r in ((0, 1, 1.35), (0.05, 0.8, 1.6), (0.17, 0.3, 1.2), (0.3, 0.15, 1.4)):
            poser(
                y,
                bords(
                    hauteur(filtre(source('157037', 0.34 + 0.5 * i, 0.72 + 0.5 * i), 'band', [900, 6000]), r),
                    0.012,
                    0.15,
                ),
                t,
                g,
            )
        y = np.tanh(2.5 * crete(y, 1)) * 0.8
        poser(y, ballon(i + 2, 0.75, 1200), 0, 0.6)
        s['filet' + (str(i) if i else '')] = bords(y, 0.001, 0.3)
    metal = coup('400866', 1.70, 2.35, 1.5, 3500, 90, 0.3)
    for i, (nom, t) in enumerate(POTEAUX):
        # vrai ballon sur un vrai poteau ; un peu de tube en plus, sinon rien ne le distingue d'un tir au téléphone
        x = attaque(filtre(source(nom + '.mp3', t - 0.04, t + 0.6), 'high', 70))
        y = mat(crete(x, 1), 2600, 0.004, 0.08, 0.16, 0.8)
        poser(y, mat(metal, 2200, 0.006, 0.1, 0.18), 0.002, 0.3 * np.abs(y).max())
        s['poteau' + (str(i) if i else '')] = egaliser(y)
    for i, t in enumerate(PAS):
        x = coup('278927', t, t + 0.22, 1, 3800, 90, 0.12)
        poser(x, herbe(i), 0.004, 0.12)
        s[f'pas{i}'] = mat(x, 1200, 0.006, 0.05, 0.05)
    for k in ('glisse', 'glisse1'):
        s[k] = filtre(s[k], 'low', 2600, 1)
    # pas, glissades et filets : même niveau d'une variante à l'autre ; les autres chocs sont passés par egaliser
    egal = ('pas', 'glisse', 'filet')
    return {k: (niveau(x, -20) if k.rstrip('0123456789') in egal else x)[:, :1] for k, x in s.items()}


def siffler(duree):
    """Coup de sifflet de la durée voulue : le milieu du vrai coup est prolongé, collé là où les ondes coïncident."""
    x = crete(filtre(source(SIFFLET, 0.10, 0.56), 'high', 1200), 1)[:, 0]
    n, k = int(duree * SR), int(0.03 * SR)
    y = x[: int(0.38 * SR)]
    r = np.random.default_rng(12)
    while len(y) < n:
        fin = y[-k:]
        a = int(r.uniform(0.09, 0.14) * SR)
        c = np.correlate(x[a : a + k + 900], fin, 'valid')
        a += int(np.argmax(c))
        w = np.linspace(0, 1, k)
        y = np.concatenate([y[:-k], fin * (1 - w) + x[a : a + k] * w, x[a + k : int(0.38 * SR)]])
    y = y[:n]
    return np.repeat(bords(y[:, None], 0.004, 0.06), 2, 1)


def sifflets():
    s = {}
    for k, coups, total in (
        ('sifc', [(0, 0.36)], 0.6),
        ('sifl', [(0, 0.95)], 1.2),
        ('sif2', [(0, 0.3), (0.45, 0.6)], 1.3),
        ('siff', [(0, 0.32), (0.5, 0.32), (1.0, 1.25)], 2.5),
    ):
        y = np.zeros((int(total * SR), 2))
        for t, d in coups:
            poser(y, siffler(d), t)
        s[k] = crete(y, CRETE_SIFFLET)[:, :1]
    return s


# ---------------------------------------------------------------- écriture


def encoder(x, debit):
    f = io.BytesIO()
    sf.write(
        f,
        x,
        SR,
        format='MP3',
        subtype='MPEG_LAYER_III',
        bitrate_mode='CONSTANT',
        compression_level=min(0.999, 1 - (debit - 32) / 288),  # la bibliothèque refuse 1
    )
    return f.getvalue()


def main():
    global dossier
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('sources', type=pathlib.Path)
    p.add_argument('sortie', type=pathlib.Path)
    p.add_argument('--telecharger', action='store_true')
    p.add_argument('--mp3', type=pathlib.Path)
    o = p.parse_args()
    dossier = o.sources
    verifier(o.telecharger)
    foule = {**boucles(), **chants(), **buts(), **reactions()}
    temps = pluie()
    tout = {}
    for k, x in {**foule, **temps, **terrain(), **sifflets()}.items():
        x = limiter(x, CRETE_FOULE if k in foule else CRETE)
        if k in BOUCLE:
            x = np.concatenate([x, x[: int(QUEUE * SR)]])
        debit = DEBIT_CHANT if k.startswith('chant') else DEBIT_FOULE if k in foule else DEBIT_TERRAIN
        if k.rstrip('0123456789') in CHOCS:
            debit = DEBIT_CHOC  # rien d'utile au-dessus de 3 kHz
        if k in temps:
            debit = DEBIT_PLUIE
        d = encoder(x, debit)
        tout[k] = base64.b64encode(d).decode()
        if o.mp3:
            o.mp3.mkdir(parents=True, exist_ok=True)
            (o.mp3 / (k + '.mp3')).write_bytes(d)
    o.sortie.write_text(json.dumps(tout), encoding='utf-8')
    print(len(tout), 'sons,', o.sortie.stat().st_size // 1024, 'Ko')


if __name__ == '__main__':
    main()
