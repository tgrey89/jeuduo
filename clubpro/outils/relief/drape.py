"""Drapé de la tenue : de combien le tissu simulé s'écarte de la tenue du jeu, sommet par sommet, le long de sa normale.
blender -b -P drape.py -- joueur.json maillot.blend short.blend sortie.json
Sortie : `mm4`, un entier par sommet de la tenue, en quarts de millimètre (0 hors maillot et short)."""
import bpy, sys, os, json, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(__file__)); from commun import *
f, A, B, sortie = sys.argv[sys.argv.index('--')+1:][:4]
DEDANS, DEHORS = .02, .04  # m : écart gardé au plus, vers le corps et vers le dehors
RENTRE_MAILLOT, RENTRE_SHORT = .012, .003  # m : ce que la tenue du jeu peut rentrer sans que la peau perce
j = lire(f); K = tab(j['kit']); pc = piece(K); M = os_poses(j, REPOS); P = bl(poser(K, M)); N = bl(poser(K, M, K['n'], True))
N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
bpy.ops.wm.read_factory_settings(use_empty=True)
def arbre(b):
    with bpy.data.libraries.load(b) as (s, d): d.objects = ['haut']
    m = d.objects[0].data; m.calc_loop_triangles()
    return BVHTree.FromPolygons([v.co[:] for v in m.vertices], [t.vertices[:] for t in m.loop_triangles])
d = np.zeros(len(P)); vu = np.zeros(len(P), bool)
for n, b in ((0, A), (1, B)):
    T = arbre(b)
    for i in np.where(pc == n)[0]:
        p, q = Vector(P[i]), Vector(N[i])
        r = T.ray_cast(p-q*DEDANS, q, DEDANS+DEHORS)
        if r[0] is not None: d[i] = r[3]-DEDANS; vu[i] = True
# sommets confondus (coutures du dépliage) : même écart des deux côtés, sinon la couture s'ouvre
cle = {}
for i, r in enumerate(map(tuple, np.round(K['p'], 4))): cle.setdefault(r, []).append(i)
# lissage le long du tissu : la maille du jeu est plus grosse que celle du tissu simulé
vois = [set() for _ in P]; tete = {i: g[0] for g in cle.values() for i in g}
for t in K['ix']:
    for a in t:
        for b in t:
            if a != b: vois[tete[a]].add(tete[b])
for _ in range(2):
    s = np.zeros(len(P)); c = np.zeros(len(P))
    for g in cle.values(): s[g[0]] = d[g][vu[g]].sum(); c[g[0]] = vu[g].sum()
    e = d.copy()
    for g in cle.values():
        h = g[0]; v = list(vois[h]); tot = s[h]*2+s[v].sum(); nb = c[h]*2+c[v].sum()
        e[g] = tot/nb if nb else 0
    d = e; vu[:] = [c[tete[i]] > 0 or any(c[x] > 0 for x in vois[tete[i]]) for i in range(len(P))]
d[pc > 1] = 0
# là où la peau percerait : manches (réglées à part dans le jeu), col et épaules, short vers le dedans
Q = K['p']; u = K['uv'][:, 0]; haut = np.clip((1.42-Q[:, 1])/.1, 0, 1)*np.clip((.2-np.abs(Q[:, 0]))/.05, 0, 1)
d = np.where(pc == 0, np.where(u > .715, 0, np.maximum(d, -RENTRE_MAILLOT)*haut), np.maximum(d, -RENTRE_SHORT))
json.dump({'mm4': np.round(d*4000).astype(int).tolist()}, open(sortie, 'w'), separators=(',', ':'))
for n, nom in ((0, 'maillot'), (1, 'short')):
    x = d[pc == n]*1000; print(nom, 'vus', int(vu[pc == n].sum()), 'sur', int((pc == n).sum()), 'mm', np.percentile(x, [2, 25, 50, 75, 98]).round(1))
