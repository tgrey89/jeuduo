"""Courses de football : foulées de Gameplay Football (domaine public) enchaînées -> base de déplacements pas.json.
Usage : python -I courses.py <dossier animations> <players.json> <pas.json d'origine> <pas.json en sortie>
Chaque animation source est UN pas (0,24 s environ) d'une allure à une autre. On fabrique des prises « allure, geste, allure »
en alternant les jambes par miroir. Les captures CMU d'origine ne sont gardées que pour la marche et les petits pas."""
import base64
import gzip
import json
import os
import struct
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(sys.argv[0])))
import football as F

IPS = 30
AVANT, APRES = 3, 4  # pas d'allure régulière avant et après chaque geste
GENE_MAX = 0.62  # au-delà, le geste ne se raccorde à aucune allure
LISSAGE = 0.8  # images : les clés de la source sont rares, sans cela le geste est sec
AMPLEUR_RECUL = 0.8
RYTHMES = {  # vitesses intermédiaires, pour que chaque allure du jeu ait sa foulée
    'trot': (0.72, 0.86, 1.0, 1.14),
    'trot45': (0.72, 0.86, 1.0),
    'trot135': (0.72, 0.86, 1.0),
    'course': (0.86, 1.0, 1.1),
    'course45': (0.9, 1.0),
    'sprint': (0.93, 1.0, 1.08),
}
RECUL_LENT = 1.5  # m/s : au-dessus, le recul capté a les jambes raides
LENT = 2.7  # m/s : au-dessus, les captures d'origine sont remplacées
ALLURES = {
    # deux pas de suite : (animation, miroir) ; de biais, le corps reste tourné du même côté
    'arret': (('idleD000', False), ('idleD000', False)),
    'trot': (('dribbleD000', False), ('dribbleD000', True)),
    'trot45': (('dribbleD045', False), ('dribbleD045_left', True)),
    'trot135': (('dribbleD135', False), ('dribbleD135_left', True)),
    'course': (('walkD000', False), ('walkD000', True)),
    'course45': (('walkD045', False), ('walkD045_left', True)),
    'sprint': (('sprintD000', False), ('sprintD000', True)),
}
DOSSIERS = ('movement', 'ballcontrol')
EXCLUS = ('far', 'stretch', 'lastditch', 'close', 'ballright', 'idlelevel1')


def echange(nom):
    return nom.replace('left', '#').replace('right', 'left').replace('#', 'right')


class Pas:
    """Une animation source, évaluable à tout instant, avec son miroir."""

    def __init__(self, rep, nom):
        self.nom = nom
        self.cles, _ = F.lire(os.path.join(rep, nom + '.anim'))
        self.duree = max(c[-1][0] for c in self.cles.values()) / 100
        p = self.cles['player']
        self.v0 = self.vitesse(p[0], p[1])
        self.v1 = self.vitesse(p[-2], p[-1])

    @staticmethod
    def vitesse(a, b):
        d = F.axe(b[1] - a[1]) / (b[0] - a[0]) * 100
        return d[[0, 2]]

    def pose(self, t, miroir):
        t = np.atleast_1d(t)
        o = {}
        for k in ['player', *F.SRC]:
            v = F.courbe(self.cles[k], t, k != 'player')
            if miroir:
                v = v * (np.array([-1, 1, 1]) if k == 'player' else np.array([1, -1, -1, 1.0]))
                k = echange(k)
            o[k] = v
        return o

    def sens(self, v, miroir):
        return v * [-1, 1] if miroir else v


def lacet(q):
    h = F.rot(q, [0, 0, 1.0])
    return np.arctan2(h[..., 0], h[..., 2])


def tourne(a):
    a = np.asarray(a, float) / 2
    z = np.zeros_like(a)
    return np.stack([z, np.sin(a), z, np.cos(a)], -1)


def ecart_pose(A, B):
    """distance entre deux poses, lacet du corps retiré"""
    s = 0
    for k in F.SRC:
        a, b = A[k][0], B[k][0]
        if k == 'body':
            a, b = F.qmul(tourne(-lacet(a)), a), F.qmul(tourne(-lacet(b)), b)
        s += (2 * np.arccos(min(1, abs(a @ b)))) ** 2 * (2 if 'thigh' in k or 'knee' in k else 1)
    return np.sqrt(s / len(F.SRC))


def cap(v):
    return np.arctan2(v[0], v[1])


def raccord(fin, vfin, d, v0):
    """gêne du passage d'une fin de pas à un début de pas"""
    e = ecart_pose(fin, d) + 0.12 * abs(np.hypot(*vfin) - np.hypot(*v0))
    if np.hypot(*vfin) > 2 and np.hypot(*v0) > 2:
        biais = (lacet(fin['body'][0]) - cap(vfin)) - (lacet(d['body'][0]) - cap(v0))
        e += 0.5 * abs(np.arctan2(np.sin(biais), np.cos(biais)))
    return e


def allure(choix, nom, cote, i):
    """i-ème pas d'une allure ; cote : tout en miroir"""
    p, m = choix[nom][i % 2]
    return p, m ^ cote


def cherche(choix, gene):
    """allure, côté et pas (pair ou impair) les moins gênants"""
    r = []
    for nom in choix:
        for cote in (False, True):
            for i in (0, 1):
                r.append((gene(*allure(choix, nom, cote, i)), nom, cote, i))
    return min(r, key=lambda x: x[0])


def apres_geste(pas, choix):
    fin = pas.pose(pas.duree, False)
    return cherche(choix, lambda p, m: raccord(fin, pas.v1, p.pose(0, m), p.sens(p.v0, m)))


def avant_geste(pas, choix):
    d = pas.pose(0, False)
    return cherche(choix, lambda p, m: raccord(p.pose(p.duree, m), p.sens(p.v1, m), d, pas.v0))


def enchaine(suite, ips):
    """suite de (Pas, miroir) -> pose continue à ips images/s ; à chaque jointure l'écart restant s'efface en un pas"""
    morceaux = []
    t0 = 0.0
    ancre = np.zeros(2)
    angle = 0.0
    fin = None
    vfin = None
    for pas, m in suite:
        d = pas.pose(0, m)
        v0 = pas.sens(pas.v0, m)
        if fin is not None:
            if np.hypot(*v0) > 1.6 and np.hypot(*vfin) > 1.6:
                angle = cap(vfin) - cap(v0)
            else:
                angle = lacet(fin['body'][0]) - lacet(d['body'][0])
        n0 = int(np.ceil(t0 * ips - 1e-9))
        n1 = int(np.ceil((t0 + pas.duree) * ips - 1e-9))
        t = np.arange(n0, n1) / ips - t0
        T = np.append(t, pas.duree)
        o = pas.pose(T, m)
        c, s = np.cos(angle), np.sin(angle)

        def place(p):
            q = p.copy()
            q[:, 0] = c * p[:, 0] + s * p[:, 2]
            q[:, 2] = -s * p[:, 0] + c * p[:, 2]
            return q

        o['body'] = F.qmul(np.repeat(tourne(angle)[None], len(T), 0), o['body'])
        o['player'] = place(o['player'])
        d['body'] = F.qmul(tourne(angle)[None], d['body'])
        depart = place(d['player'])[0]
        o['player'][:, [0, 2]] += ancre - depart[[0, 2]]
        if fin is not None:
            e = np.clip(1 - T / max(0.2, pas.duree), 0, 1)
            e = e * e * (3 - 2 * e)
            for k in F.SRC:
                ec = F.qmul(fin[k], F.inv(d[k]))
                o[k] = F.qmul(np.concatenate([F.part(ec, x) for x in e]), o[k])
            o['player'][:, 1] += (fin['player'][0, 1] - depart[1]) * e
        fin = {k: v[-1:] for k, v in o.items()}
        ancre = fin['player'][0, [0, 2]]
        v1 = pas.sens(pas.v1, m)
        vfin = np.array([c * v1[0] + s * v1[1], -s * v1[0] + c * v1[1]])
        morceaux.append({k: v[:-1] for k, v in o.items()})
        t0 += pas.duree
    return {k: np.concatenate([x[k] for x in morceaux]) for k in morceaux[0]}


def lisse(x, s):
    """lissage qui garde la vitesse aux bords"""
    n = len(x)
    k = min(int(4 * s) + 1, n - 1)
    m = min(6, n - 1)
    a, b = (x[m] - x[0]) / m, (x[-1] - x[-1 - m]) / m
    e = np.concatenate([x[0] + a * np.arange(-k, 0)[:, None], x, x[-1] + b * np.arange(1, k + 1)[:, None]])
    return F.gaussian_filter1d(e, s)[k : k + n]


def prise(C, suite, rythme=1.0, recule=False):
    """rythme : même foulée plus lente ou plus rapide ; recule : foulée jouée à l'envers, amplitude réduite"""
    S = enchaine(suite, IPS / rythme)
    if recule:
        S = {k: v[::-1].copy() for k, v in S.items()}
        for c in ('left', 'right'):
            for m in ('_thigh', '_knee'):
                S[c + m] = F.part(S[c + m], AMPLEUR_RECUL)
    for k in F.SRC:
        S[k] = F.norm(F.gaussian_filter1d(F.suivi(S[k]), LISSAGE))
    k = C.J[0][1] / 0.96
    hanche = S['player'] * k
    hanche[:, 1] = (S['player'][:, 1] + 0.96) * k
    _, G = C.convertit(S)
    P = C.points(G, hanche)
    bas = np.min([P[:, C.i[b], 1] - F.EP[b] for b in ('LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase')], 0)
    creux = np.array([bas[max(0, i - 8) : i + 9].min() for i in range(len(bas))])  # appui le plus proche au ras du sol
    hanche[:, 1] -= lisse(creux[:, None], 4)[:, 0]
    y = lisse(np.unwrap(lacet(S['body']))[:, None], 4)[:, 0]
    S['body'] = F.qmul(tourne(-y), S['body'])
    q, _ = C.convertit(S)
    xz = lisse(hanche[:, [0, 2]], 3)
    d = hanche[:, [0, 2]] - xz
    c, s = np.cos(-y), np.sin(-y)
    dec = np.stack([c * d[:, 0] + s * d[:, 1], hanche[:, 1], -s * d[:, 0] + c * d[:, 1]], 1)
    e = xz - xz[0]
    c, s = np.cos(-y[0]), np.sin(-y[0])
    e = np.stack([c * e[:, 0] + s * e[:, 1], -s * e[:, 0] + c * e[:, 1]], 1)
    return q, dec, e, y - y[0]


def lire_base(f):
    r = gzip.decompress(base64.b64decode(json.load(open(f))['base64']))
    n = struct.unpack('<I', r[:4])[0]
    h = json.loads(r[4 : 4 + n])
    o = 4 + n
    N, nb = h['n'], len(h['bones'])

    def bloc(o, c):
        m = N * c
        a = np.frombuffer(r, np.uint8, 2 * m, o).reshape(2, m).T.copy()
        d = np.frombuffer(a.tobytes(), '<i2').reshape(c, N)
        return np.cumsum(d.astype(np.int64), 1).astype('<i2').T, o + 2 * m

    q, o = bloc(o, nb * 4)
    p, o = bloc(o, 6)
    return h, q, p


def ecrire_base(f, os_, clips):
    tot = 0
    entete = []
    for nom, q, p in clips:
        entete.append(dict(f=nom, n=len(q), o=tot))
        tot += len(q)

    def bloc(a):
        d = np.diff(a, axis=0, prepend=np.zeros((1, a.shape[1]), '<i2')).astype('<i2').T.copy()
        return np.frombuffer(d.tobytes(), np.uint8).reshape(-1, 2).T.copy().tobytes()

    Q = np.concatenate([c[1] for c in clips]).astype('<i2')
    R = np.concatenate([c[2] for c in clips]).astype('<i2')
    h = json.dumps(dict(n=tot, bones=os_, clips=entete)).encode()
    z = gzip.compress(struct.pack('<I', len(h)) + h + bloc(Q) + bloc(R), 9)
    json.dump({'base64': base64.b64encode(z).decode()}, open(f, 'w'))
    print(f'{len(clips)} prises, {tot / IPS:.0f} s, {len(z) * 4 / 3 / 1e6:.2f} Mo')


def marche(h, q, p):
    """morceaux lents des captures d'origine"""
    garde = []
    for c in h['clips']:
        if c['f'].startswith('102_2') or (c['f'][0] == '*' and c['f'] != '*walk'):
            continue
        i = slice(c['o'], c['o'] + c['n'])
        P = p[i].astype(float)
        dx, dz = (np.gradient(P[:, 3:5], axis=0) / 1000 * 30).T
        v = np.hypot(dx, dz)
        avance = dx * np.sin(P[:, 5] / 5000) + dz * np.cos(P[:, 5] / 5000)
        ok = (v < LENT) & (avance > -RECUL_LENT)
        a = 0
        while a < len(v):
            if not ok[a]:
                a += 1
                continue
            b = a
            while b < len(v) and ok[b]:
                b += 1
            if b - a >= 30 and v[a:b].max() > 0.5:
                garde.append((c['f'], q[i][a:b], p[i][a:b]))
            a = b
    return garde


if __name__ == '__main__':
    rep, corps, entree, sortie = sys.argv[1:5]
    C = F.Corps(F.ouvre(corps)[0])
    h, q0, p0 = lire_base(entree)
    choix = {k: [(Pas(rep, 'templates/' + n), m) for n, m in v] for k, v in ALLURES.items()}
    sources = []
    for d in DOSSIERS:
        for r, _, fs in os.walk(os.path.join(rep, d)):
            for f in fs:
                n = os.path.relpath(os.path.join(r, f), rep).replace('\\', '/')
                if n.endswith('.anim') and not any(x in n for x in EXCLUS):
                    sources.append(n[:-5])
    clips = []

    def ajoute(nom, suite, *reste):
        q, dec, xz, y = prise(C, suite, *reste)
        p = np.concatenate([dec * 1000, xz * 1000, ((y + np.pi) % (2 * np.pi) - np.pi)[:, None] * 5000], 1)
        clips.append((nom, np.round(q.reshape(len(q), -1) * 32767).astype('<i2'), np.round(p).astype('<i2')))

    for nom, rythmes in RYTHMES.items():
        for r in rythmes:
            ajoute(f'g/{nom}*{r}', [allure(choix, nom, False, i) for i in range(10)], r)
    for r in (0.55, 0.7, 0.85, 1.0):
        ajoute(f'g/recul*{r}', [allure(choix, 'trot', False, i) for i in range(10)], r, True)
    for n in sorted(sources):
        p = Pas(rep, n)
        ea, na, ca, ia = avant_geste(p, choix)
        eb, nb, cb, ib = apres_geste(p, choix)
        if max(ea, eb) > GENE_MAX:
            print('écarté', n, na, round(ea, 2), nb, round(eb, 2))
            continue
        avant = [allure(choix, na, ca, ia + i) for i in range(-AVANT + 1, 1)]
        apres = [allure(choix, nb, cb, ib + i) for i in range(APRES)]
        ajoute('g/' + n, avant + [(p, False)] + apres)
        print(f'{n:56} {na:9} {ea:.2f}  -> {nb:9} {eb:.2f}')
    ecrire_base(sortie, h['bones'], clips + marche(h, q0, p0))
