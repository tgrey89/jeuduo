"""Masque des finitions de la tenue -> tex/kit_f.png, dans le dépliage du jeu. python finitions.py joueur.json sortie.png
rouge : bords de manches et col ; vert : bandes des flancs (maillot et short) ; bleu : ourlets du short."""
import sys, numpy as np, cv2
from collections import Counter
from commun import *
jf, out = sys.argv[1:3]; S = 1024
BORD_MANCHE, BORD_COL, BORD_SHORT = 15, 10, 7  # largeur des bords, en points sur 1024
DEMI_BANDE = .019  # m : demi-largeur de la bande du flanc
j = lire(jf); K = tab(j['kit']); P = K['p']; pc = piece(K); u = K['uv'][:, 0]
px = np.stack([K['uv'][:, 0]*S, (1-K['uv'][:, 1])*S], 1)
# bords libres du tissu : arêtes portées par un seul triangle une fois les sommets confondus réunis
cle = {tuple(r): i for i, r in enumerate(map(tuple, np.round(P, 4)))}; soude = np.array([cle[tuple(r)] for r in np.round(P, 4)])
n = Counter()
for t in K['ix']:
    for a, b in ((0, 1), (1, 2), (2, 0)): n[tuple(sorted((soude[t[a]], soude[t[b]])))] += 1
im = np.zeros((S, S, 3), 'f'); k = S/1024
def trait(canal, a, b, large):
    c = np.zeros((S, S), 'u1'); cv2.line(c, tuple(np.round(px[a]).astype(int)), tuple(np.round(px[b]).astype(int)), 255, max(1, round(large*k*2)))
    im[..., canal] = np.maximum(im[..., canal], c/255)
for t in K['ix']:
    for a, b in ((0, 1), (1, 2), (2, 0)):
        i, e = t[a], t[b]
        if n[tuple(sorted((soude[i], soude[e])))] != 1: continue
        y = (P[i, 1]+P[e, 1])/2
        if pc[i] == 0 and u[i] > .715:
            if abs(P[i, 0]) > .2: trait(0, i, e, BORD_MANCHE)  # près du corps : couture d'emmanchure, pas un bord
        elif pc[i] == 0 and y > 1.3: trait(0, i, e, BORD_COL)
        elif pc[i] == 1 and y < .75: trait(2, i, e, BORD_SHORT)
# flancs : à chaque hauteur, la bande passe au milieu de l'épaisseur du corps, sur le côté
ecart = np.full(len(P), 1.)
for p, bas, haut in ((0, .95, 1.21), (1, 0, 2)):
    qui = np.where((pc == p) & (u < .715) & (P[:, 1] > bas) & (P[:, 1] < haut))[0]
    tranche = np.round(P[qui, 1]/.03).astype(int)
    for cote in (-1, 1):
        H, L, Z = [], [], []
        for h in np.unique(tranche):
            c = qui[(tranche == h) & (P[qui, 0]*cote > 0)]
            if len(c) >= 4: H.append(h*.03); L.append(np.abs(P[c, 0]).max()); Z.append((P[c, 2].min()+P[c, 2].max())/2)
        # une droite par côté : tranche par tranche, la bande zigzaguait
        large, milieu = np.poly1d(np.polyfit(H, L, 1)), np.poly1d(np.polyfit(H, Z, 1))
        c = qui[P[qui, 0]*cote > 0]; y = P[c, 1]
        pointe = DEMI_BANDE*np.clip((y-(haut-.09))/.09, 0, 1)  # la bande finit en pointe sous le bras, pas en carré
        ecart[c] = np.where(np.abs(P[c, 0]) > .55*large(y), np.abs(P[c, 2]-milieu(y))+pointe, 1)
bande = np.zeros((S, S), 'f')
for t in K['ix']:
    if pc[t[0]] > 1 or ecart[t].min() > .2: continue
    q = px[t]; x0, y0 = np.floor(q.min(0)).astype(int); x1, y1 = np.ceil(q.max(0)).astype(int)+1
    Y, X = np.mgrid[y0:y1, x0:x1]+.5; d = (q[1, 1]-q[2, 1])*(q[0, 0]-q[2, 0])+(q[2, 0]-q[1, 0])*(q[0, 1]-q[2, 1])
    if abs(d) < 1e-9: continue
    a = ((q[1, 1]-q[2, 1])*(X-q[2, 0])+(q[2, 0]-q[1, 0])*(Y-q[2, 1]))/d; b = ((q[2, 1]-q[0, 1])*(X-q[2, 0])+(q[0, 0]-q[2, 0])*(Y-q[2, 1]))/d; c = 1-a-b
    dans = (a >= -.02) & (b >= -.02) & (c >= -.02); v = a*ecart[t[0]]+b*ecart[t[1]]+c*ecart[t[2]]
    bande[y0:y1, x0:x1][dans] = np.clip((DEMI_BANDE+.004-v[dans])/.008, 0, 1)
im[..., 1] = cv2.GaussianBlur(bande, (0, 0), .8)
im[..., 0] = cv2.GaussianBlur(im[..., 0], (0, 0), .6); im[..., 2] = cv2.GaussianBlur(im[..., 2], (0, 0), .6)
cv2.imwrite(out, np.clip(im[..., ::-1]*255+.5, 0, 255).astype('u1'), [cv2.IMWRITE_PNG_COMPRESSION, 9])
print('part couverte', im.reshape(-1, 3).mean(0).round(4))
