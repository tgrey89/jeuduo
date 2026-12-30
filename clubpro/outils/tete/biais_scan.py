"""Décalage moyen du repère du visage selon l'angle de la tête, ajouté à scan/carte2.json.
python biais_scan.py <scan/carte2.json> <biais_*.json de fidelite.mjs>...
Chaque fichier contient des têtes de forme connue vues sous plusieurs angles, avec la place exacte de chaque point à l'écran.
La vraie caméra se tire de ces places exactes, jamais du repère : sinon la caméra absorbe l'erreur que l'on cherche, et la
tête paraît moins tournée qu'elle ne l'est. Les deux côtés du visage servent l'un pour l'autre (symétrie)."""
import json
import sys

import numpy as np

ANGLES = [-60, -45, -30, -15, 0, 15, 30, 45, 60]  # degrés, lacet lu par le repère
LARGEUR = 7.0  # degrés : une vue compte pour les angles voisins
CENTRE = np.array([0, 1, 6.0])  # cm, comme O dans scan/camera.js
DISTANCE = 50.0  # cm, départ de la recherche
NB = 468
MODES = 8  # façons de se tromper gardées par angle


def rotation(w):
    a = np.linalg.norm(w)
    if a < 1e-9:
        return np.eye(3)
    x, y, z = w / a
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def projette(X, R, D):
    q = (X - CENTRE) @ R.T
    return q[:, :2] * (D / (D - q[:, 2:3]))


def camera(X, exact, lacet):
    """Caméra qui a pris l'image : rotation, distance, échelle, place ; et ce qui reste, en cm."""
    R, D = rotation(np.array([0, np.radians(lacet), 0])), DISTANCE
    p = projette(X, R, D)
    c = exact - exact.mean(0)
    s = np.sqrt((c**2).sum() / ((p - p.mean(0)) ** 2).sum())
    t = exact.mean(0) - s * p.mean(0)
    for _ in range(30):
        p = projette(X, R, D)
        r = (exact - t) / s - p
        J = np.zeros((NB, 2, 7))
        for k in range(3):
            w = np.zeros(3)
            w[k] = 1e-4
            J[:, :, k] = (projette(X, rotation(w) @ R, D) - p) / 1e-4
        J[:, :, 3] = p
        J[:, 0, 4] = J[:, 1, 5] = 1
        J[:, :, 6] = (projette(X, R, D * 1.0001) - p) / 1e-4
        A = np.einsum('nij,nik->jk', J, J) + 1e-6 * np.eye(7)
        d = np.linalg.solve(A, np.einsum('nij,ni->j', J, r))
        R, t, s = rotation(d[:3]) @ R, t + s * d[4:6], s * np.exp(d[3])
        D *= np.exp(np.clip(d[6], -0.2, 0.2))
    p = projette(X, R, D)
    return R, D, s, t, np.linalg.norm((exact - t) / s - p, axis=1).mean()


carte = sys.argv[1]
C = json.load(open(carte))
E, A, formes, restes, distances, ecarts_lacet = [], [], [], [], [], []
for f in sys.argv[2:]:
    for tete in json.load(open(f)):
        L = np.array(tete['L']).reshape(NB, 3)
        formes.append(L)
        for v in tete['vues']:
            lu = np.array(v['p']).reshape(-1, 3)[:NB, :2] * [1, -1]
            exact = np.array(v['exact']).reshape(NB, 2) * [1, -1]
            R, D, s, _, reste = camera(L, exact, v['lacet'])
            E.append((lu - exact) / s)
            A.append(v['lacet'])
            restes.append(reste)
            distances.append(D)
            ecarts_lacet.append(v['lacet'] - np.degrees(np.arcsin(R[0, 2])))
moyen = np.mean(formes, 0)
miroir = np.array([np.linalg.norm(moyen - q * [-1, 1, 1], axis=1).argmin() for q in moyen])
E = np.array([e for r in E for e in (r, r[miroir] * [-1, 1])])
A = np.array([a for x in A for a in (x, -x)])
W = np.exp(-((A[None] - np.array(ANGLES)[:, None]) ** 2) / (2 * LARGEUR**2))
W /= W.sum(1, keepdims=True)
B = np.einsum('av,vnk->ank', W, E)
ecart = np.sqrt(np.einsum('av,avn->an', W, ((E[None] - B[:, None]) ** 2).mean(3)))
print('vues', len(restes), '| lacet', round(A.min()), 'à', round(A.max()))
print(f'caméra : reste {np.mean(restes) * 10:.2f} mm, distance {np.min(distances):.0f} à {np.max(distances):.0f} cm')
print(f'lacet du repère : écart moyen à la vraie caméra {np.mean(np.abs(ecarts_lacet)):.1f}°')
for a, b, e in zip(ANGLES, B, ecart):
    print(f'{a:4d}° : biais moyen {np.abs(b).mean() * 10:.2f} mm, le plus fort {np.abs(b).max() * 10:.1f}, reste {e.mean() * 10:.2f}')
# Façons dont le repère se trompe d'une personne à l'autre, une fois la moyenne retirée ; les angles négatifs en sont le miroir.
modes = []
for k, a in enumerate(ANGLES):
    if a < 0:
        continue
    w = np.sqrt(W[k])[:, None]
    u, s, vt = np.linalg.svd(w * (E - B[k]).reshape(len(E), -1), full_matrices=False)
    modes.append([(m * v * 1000).round().astype(int).tolist() for m, v in zip(s[:MODES], vt[:MODES])])
    reste = np.sqrt(max(0, (s**2)[MODES:].sum()) / (2 * NB))
    print(f'{a:4d}° : {MODES} façons, écart total {np.sqrt((s**2).sum() / (2 * NB)) * 10:.2f} mm, reste {reste * 10:.2f}')
C['modes'] = modes
C['miroir'] = miroir.tolist()
C['angles'] = ANGLES
C['biaisA'] = [(b * 1000).round().astype(int).flatten().tolist() for b in B]
C['confA'] = [np.clip(0.05 / np.maximum(e, 0.02), 0.1, 2.5).round(2).tolist() for e in ecart]
json.dump(C, open(carte, 'w'), separators=(',', ':'))
