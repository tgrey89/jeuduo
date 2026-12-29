"""Décalage moyen du repère du visage selon l'angle de la tête, ajouté à scan/carte2.json.
python biais_scan.py <scan/carte2.json> <biais_*.json de fidelite.mjs>...
Chaque fichier contient des têtes de forme connue vues sous plusieurs angles. On cale la caméra sur la vraie forme : ce qui
reste est l'erreur du repère. Les deux côtés du visage servent l'un pour l'autre (symétrie)."""
import json
import sys

import numpy as np

ANGLES = [-60, -45, -30, -15, 0, 15, 30, 45, 60]  # degrés, lacet lu par le repère
LARGEUR = 7.0  # degrés : une vue compte pour les angles voisins
CENTRE = np.array([0, 1, 6.0])  # cm, comme O dans scan/tete.js
DISTANCE = 50.0  # cm, distance de prise de vue du banc
NB = 468


def rotation(w):
    a = np.linalg.norm(w)
    if a < 1e-9:
        return np.eye(3)
    x, y, z = w / a
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def projette(X, R):
    q = (X - CENTRE) @ R.T
    return q[:, :2] * (DISTANCE / (DISTANCE - q[:, 2:3]))


def cale(X, obs, lacet, biais):
    """Caméra au mieux (rotation, échelle, place) ; rend l'erreur restante en cm."""
    R = rotation(np.array([0, -np.radians(lacet), 0]))
    c = obs - obs.mean(0)
    p = projette(X, R)
    s = np.sqrt((c**2).sum() / ((p - p.mean(0)) ** 2).sum())
    t = obs.mean(0) - s * p.mean(0)
    for _ in range(25):
        p = projette(X, R)
        r = (obs - t) / s - p - biais
        J = np.zeros((NB, 2, 6))
        for k in range(3):
            w = np.zeros(3)
            w[k] = 1e-4
            J[:, :, k] = (projette(X, rotation(w) @ R) - p) / 1e-4
        J[:, :, 3] = p + biais
        J[:, 0, 4] = 1
        J[:, 1, 5] = 1
        w = 1 / (1 + (r**2).sum(1) / 0.3**2)
        A = np.einsum('nij,nik,n->jk', J, J, w) + 1e-6 * np.eye(6)
        d = np.linalg.solve(A, np.einsum('nij,ni,n->j', J, r, w))
        R = rotation(d[:3]) @ R
        t = t + s * d[4:6]
        s = s * np.exp(d[3])
    return (obs - t) / s - projette(X, R)


carte = sys.argv[1]
C = json.load(open(carte))
vues = []
for f in sys.argv[2:]:
    for tete in json.load(open(f)):
        L = np.array(tete['L']).reshape(NB, 3)
        for v in tete['vues']:
            p = np.array(v['p']).reshape(-1, 3)[:NB, :2] * [1, -1]
            vues.append((L, p, v['lacet']))
moyen = np.mean([v[0] for v in vues], 0)
miroir = np.array([np.linalg.norm(moyen - q * [-1, 1, 1], axis=1).argmin() for q in moyen])
B = np.zeros((len(ANGLES), NB, 2))
for tour in range(4):
    E, A = [], []
    for L, p, lacet in vues:
        k = np.interp(lacet, ANGLES, range(len(ANGLES)))
        i = min(int(k), len(ANGLES) - 2)
        b = B[i] * (i + 1 - k) + B[i + 1] * (k - i)
        r = cale(L, p, lacet, b)
        E += [r, r[miroir] * [-1, 1]]
        A += [lacet, -lacet]
    E, A = np.array(E), np.array(A)
    W = np.exp(-((A[None] - np.array(ANGLES)[:, None]) ** 2) / (2 * LARGEUR**2))
    W /= W.sum(1, keepdims=True)
    B = np.einsum('av,vnk->ank', W, E)
ecart = np.sqrt(np.einsum('av,avn->an', W, ((E[None] - B[:, None]) ** 2).mean(3)))
print('vues', len(vues), '| lacet', round(A.min()), 'à', round(A.max()))
for a, b, e in zip(ANGLES, B, ecart):
    print(f'{a:4d}° : biais moyen {np.abs(b).mean() * 10:.2f} mm, reste {e.mean() * 10:.2f} mm')
C['angles'] = ANGLES
C['biaisA'] = [(b * 1000).round().astype(int).flatten().tolist() for b in B]
C['confA'] = [np.clip(0.05 / np.maximum(e, 0.02), 0.1, 2.5).round(2).tolist() for e in ecart]
json.dump(C, open(carte, 'w'), separators=(',', ':'))
