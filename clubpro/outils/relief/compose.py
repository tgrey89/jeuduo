"""Relief du tissu + coutures -> kit_n.jpg (rouge, vert : pente ; bleu : creux). python compose.py report.npz joueur.json sortie.jpg [force] [flou]
force : hauteur des plis (1 : tissu simulé tel quel). flou : largeur en points, sur 1024, sous laquelle un pli est effacé."""
import sys, numpy as np, cv2
from commun import *
f, jf, out = sys.argv[1:4]; force = float(sys.argv[4]) if len(sys.argv) > 4 else 1; flou = float(sys.argv[5]) if len(sys.argv) > 5 else 2.6
z = np.load(f); N = z['normale']; A = z['creux'][..., 0].astype('f'); S = N.shape[0]
j = lire(jf); K = tab(j['kit']); pc = piece(K); I = K['ix'][(pc[K['ix']] < 2).all(1)]
px = np.stack([K['uv'][:, 0]*S, (1-K['uv'][:, 1])*S], 1); M = np.zeros((S, S), 'u1')
for t in I: cv2.fillConvexPoly(M, np.round(px[t]).astype(np.int32), 255)
D = cv2.distanceTransform(M, cv2.DIST_L2, 5)*1024/S
n = N[..., :3]*2-1; n[..., 2] = np.maximum(n[..., 2], .3); p = n[..., 0]/n[..., 2]; q = n[..., 1]/n[..., 2]
b = cv2.GaussianBlur; dedans = cv2.erode(((M > 0)&(N[..., 3] > .5)&(N[..., :3].sum(2) > .3)).astype('u1'), np.ones((5, 5), 'u1')) > 0  # rayon perdu : normale nulle
def etale(x, neutre):
    """au-delà du patron : valeur du bord, pour que la couture ne tire pas une ligne"""
    y = np.where(dedans, x, 0).astype('f'); w = dedans.astype('f'); r = y.copy(); k = w.copy()
    for s in (2, 5, 12, 30):
        yy, ww = b(y, (0, 0), s), b(w, (0, 0), s); m = (k < .5)&(ww > .02); r[m] = yy[m]/ww[m]; k[m] = 1
    r[k < .5] = neutre; return r
p, q, A = etale(p, 0), etale(q, 0), etale(A, 1)
# maille de sport : pas de petits plis, seulement de grandes ondulations
p, q, A = (b(x, (0, 0), flou*S/1024) for x in (p, q, A))
# la forme générale vient du corps du jeu : le relief ne garde que les plis
for x in (p, q): x -= .8*b(np.clip(x, -1.5, 1.5), (0, 0), 38*S/1024)
# l'ombre générale du corps est déjà dans le jeu : ne garder que les plis
g = A/np.maximum(b(A, (0, 0), 60*S/1024), .05)
# zones chiffonnées (aisselles, entrejambe) : pente bornée, détail adouci
k = S/1024; s0 = np.hypot(p, q); d = b(np.minimum(s0, 4), (0, 0), 9*k); t = np.clip((d-.4)/.5, 0, 1); t = b((t*t*(3-2*t)).astype('f'), (0, 0), 5*k)
E = np.zeros((S, S), 'f')  # couture d'entrejambe : le tissu simulé s'y chiffonne, on garde un tombé lisse
for r in I:
    c = K['p'][r].mean(0)
    if pc[r[0]] == 1: cv2.fillConvexPoly(E, np.round(px[r]).astype(np.int32), float(np.clip((.075-abs(c[0]))/.04, 0, 1)*np.clip((1.06-c[1])/.06, 0, 1)))
t = np.maximum(t, b(cv2.dilate(E, np.ones((9, 9))), (0, 0), 8*k))
c = np.minimum(1, 2.2/np.maximum(s0, 1e-6)); p, q = p*c, q*c; p = p*(1-t)+b(p, (0, 0), 7*k)*t*.5; q = q*(1-t)+b(q, (0, 0), 7*k)*t*.6; g = g*(1-t)+t
s0 = np.hypot(p, q); c = 1/(1+s0*.22); p, q = p*c, q*c
# courbure : arêtes claires et creux sombres, lisibles même sans soleil
def courbe(r): P, Q = b(p, (0, 0), r*k), b(q, (0, 0), r*k); return (np.gradient(P, axis=1)-np.gradient(Q, axis=0))*r*k
co = np.clip(courbe(1.5)*.55+courbe(4)*.6+courbe(9)*.5, -.7, .5)
# coutures : sillon au bord, double piqûre à l'ourlet
h = -1.1*np.exp(-(D/1.6)**2)-.5*np.exp(-((D-8)/1.0)**2)-.35*np.exp(-((D-10.5)/1.0)**2); h = (h*(M > 0)).astype('f')*S/1024
gy, gx = np.gradient(b(h, (0, 0), .7)); p = p*force-gx*.3; q = q*force+gy*.3
nz = 1/np.sqrt(1+p*p+q*q); cav = np.clip(.64+((g-1)*.25+co*.45)*min(1, force)+h*.035, .05, 1)
im = np.stack([p*nz*.5+.5, q*nz*.5+.5, cav], 2); u = K['uv'][:, 0]
Y, X = np.mgrid[0:S, 0:S]/S; im[(Y > .725)|((X > .8)&(Y > .42))] = (.5, .5, .64)
cv2.imwrite(out, np.clip(im[..., ::-1]*255+.5, 0, 255).astype('u1'), [cv2.IMWRITE_JPEG_QUALITY, 90, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
print('pente', np.percentile(np.hypot(p, q)[M > 0], [50, 90, 99]).round(2), 'creux', np.percentile(cav[M > 0], [2, 50, 98]).round(2))
