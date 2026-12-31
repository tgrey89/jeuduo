"""Relief de la peau : muscles, tendons, veines et grain. python muscles.py joueur.json skin_a.jpg sortie.jpg
Hauteurs en mètres, dessinées sur le corps en 3D puis converties en pentes dans le dépliage du jeu."""
import sys, numpy as np, cv2
from commun import *
jf, peau, out = sys.argv[1:4]; S = 1024; j = lire(jf); G = tab(j['peau']); O = j['os']
J = {n: -np.array(m).reshape(4, 4)[3, :3] for n, m in zip(O, j['joint'])}
dom = G['ji'][np.arange(len(G['p'])), G['jw'].argmax(1)]
px = np.stack([G['uv'][:, 0]*S, (1-G['uv'][:, 1])*S], 1); P = np.zeros((S, S, 3)); Z = np.full((S, S), -1)
for t in G['ix']:
    p = px[t]; x0, y0 = np.floor(p.min(0)-1).astype(int); x1, y1 = np.ceil(p.max(0)+1).astype(int); x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, S), min(y1, S)
    d = (p[1, 1]-p[2, 1])*(p[0, 0]-p[2, 0])+(p[2, 0]-p[1, 0])*(p[0, 1]-p[2, 1])
    if abs(d) < 1e-9 or x1 <= x0 or y1 <= y0: continue
    X, Y = np.meshgrid(np.arange(x0, x1)+.5, np.arange(y0, y1)+.5)
    a = ((p[1, 1]-p[2, 1])*(X-p[2, 0])+(p[2, 0]-p[1, 0])*(Y-p[2, 1]))/d; b = ((p[2, 1]-p[0, 1])*(X-p[2, 0])+(p[0, 0]-p[2, 0])*(Y-p[2, 1]))/d; c = 1-a-b
    m = (a > -.05)&(b > -.05)&(c > -.05); v = G['p'][t]; P[y0:y1, x0:x1][m] = a[m][:, None]*v[0]+b[m][:, None]*v[1]+c[m][:, None]*v[2]; Z[y0:y1, x0:x1][m] = dom[t[0]]
H = np.zeros((S, S)); g = lambda x, s: np.exp(-.5*(x/s)**2); ang = lambda a, c: (a-c+180) % 360-180; ps = lambda x, a, b: (lambda k: k*k*(3-2*k))(np.clip((x-a)/(b-a), 0, 1))
def cote(A, B, avant):
    """abscisse 0-1 le long de l'os et angle autour, 0 = devant, + = vers l'extérieur"""
    d = J[B]-J[A]; L = np.linalg.norm(d); d = d/L; f = avant-d*(avant@d); f /= np.linalg.norm(f); e = np.cross(d, f); q = P-J[A]; return q@d/L, np.degrees(np.arctan2(q@e, q@f)), L
def veine(t, a, pts, l, haut, rayon):
    """tracé (t, angle), largeur l et hauteur en m"""
    r = np.full(t.shape, 9.); T = np.array(pts, float); K = np.linspace(0, 1, 160); I = np.linspace(0, 1, len(T)); xs = np.interp(K, I, T[:, 0]); ys = np.interp(K, I, T[:, 1])
    ys = ys+5*np.sin(K*19+ys[0])+3*np.sin(K*41)
    for x, y in zip(xs, ys): r = np.minimum(r, np.hypot((t-x)*rayon[0], np.radians(ang(a, y))*rayon[1]))
    return haut*g(r, l)*ps(t, T[:, 0].min()-.02, T[:, 0].min()+.08)*ps(-t, -T[:, 0].max()-.02, -T[:, 0].max()+.08)
z = np.array([0, 0, 1.]); C = np.zeros((S, S))
for s, k in (('Left', 1), ('Right', -1)):
    # bras : biceps devant, sillons de chaque côté, triceps derrière
    t, a, L = cote(s+'Arm', s+'ForeArm', z); a = a*k; m = (Z == O.index(s+'Arm'))|(Z == O.index(s+'ForeArm'))&(t < 1.02)
    h = .0042*g(ang(a, 0), 38)*g(t-.62, .2)-.0022*g(ang(a, 62), 12)*g(t-.6, .24)-.0022*g(ang(a, -66), 12)*g(t-.62, .24)
    h += .0034*g(ang(a, 125), 26)*g(t-.45, .2)+.003*g(ang(a, -140), 24)*g(t-.5, .2)-.0014*g(ang(a, 178), 11)*g(t-.72, .16)
    h += veine(t, a, [(.52, 12), (.75, 20), (1.0, 8)], .0019, .0011, (L, .046)); H[m] = h[m]
    # avant-bras : long muscle du dessus, sillons des extenseurs, tendons du poignet, veines
    t, a, L = cote(s+'ForeArm', s+'Hand', np.array([0, 1., 0])); a = a*k; m = (Z == O.index(s+'ForeArm'))&(t > -.02)
    h = .0036*g(ang(a, 20), 24)*g(t-.22, .2)-.0021*g(ang(a, 52), 9)*g(t-.36, .24)+.0026*g(ang(a, 82), 22)*g(t-.34, .2)-.0017*g(ang(a, 116), 9)*g(t-.42, .22)
    h += .0022*g(ang(a, -70), 28)*g(t-.28, .2)-.0014*g(ang(a, -28), 9)*g(t-.32, .2)
    for q, w in ((-96, 5), (-78, 5)): h += .0016*g(ang(a, q), w)*ps(t, .62, .86)
    for q in (62, 80, 98): h += .0009*g(ang(a, q), 5)*ps(t, .72, .95)
    h += .0018*g(ang(a, 128), 13)*g(t-.93, .05)
    for v in ([(.05, -8), (.4, 14), (.7, 40), (.98, 55)], [(.32, 10), (.5, -22), (.8, -34)], [(.1, 70), (.45, 78), (.75, 62), (1, 74)], [(.12, -80), (.5, -62), (.92, -70)]): h += veine(t, a, v, .0017, .0011, (L, .036))
    H[m] = (h*ps(t, -.02, .06))[m]
    # cuisse et genou : les deux côtés partagent la même image, angle sans signe
    t, a, L = cote(s+'UpLeg', s+'Leg', z); a = np.abs(a); m = (Z == O.index(s+'UpLeg'))|(Z == O.index(s+'Leg')); y = (t-1)*L
    h = .0045*g(a, 20)*g(y+.16, .085)-.0026*g(a-37, 8)*g(y+.135, .07)+.0055*g(a-52, 17)*g(y+.075, .036)-.0022*g(a-84, 10)*g(y+.12, .08)
    h += .0062*g(a*.0011*57/57*1.0, .024)*g(y+.004, .024)-.0034*g(a-33, 9)*g(y-.004, .026)-.0022*g(a, 24)*g(y+.047, .011)+.0026*g(a, 11)*g(y-.06, .022)
    h += .0036*g(a-146, 9)*g(y+.015, .05)-.0024*g(a-180, 24)*g(y-.0, .032)+.003*g(a-150, 24)*g(y+.17, .07)-.0016*g(a-180, 9)*g(y+.16, .08)-.0014*g(a-112, 9)*g(y+.14, .09)
    H[m] = h[m]
M = Z >= 0; b = cv2.GaussianBlur; H = b(H, (0, 0), .8)
dx = np.linalg.norm(np.gradient(P, axis=1), axis=2); dy = np.linalg.norm(np.gradient(P, axis=0), axis=2); bord = cv2.erode(M.astype('u1'), np.ones((5, 5), 'u1')) > 0
med = np.median(dx[bord]); dx = np.clip(np.where(bord, dx, med), 5e-4, 4e-3); dy = np.clip(np.where(bord, dy, med), 5e-4, 4e-3)
p = -np.gradient(H, axis=1)/dx*bord; q = np.gradient(H, axis=0)/dy*bord
# grain : creux et poils lus dans l'image de la peau
I = cv2.resize(cv2.cvtColor(cv2.imread(peau), cv2.COLOR_BGR2GRAY), (S, S), interpolation=cv2.INTER_AREA).astype('f')/255; D = I-b(I, (0, 0), 5); K = np.where(np.isin(Z, [O.index('Head'), O.index('Neck')]), 1.6, 3.); D = np.clip(D, -.08, .08)
R = b(np.random.default_rng(2).standard_normal((S, S)).astype('f'), (0, 0), 1.1); p -= np.gradient(D, axis=1)*K+np.gradient(R, axis=1)*.16*M; q += np.gradient(D, axis=0)*K+np.gradient(R, axis=0)*.16*M
s = np.hypot(p, q); f = 1/(1+s*.3); p, q = p*f, q*f; nz = 1/np.sqrt(1+p*p+q*q); co = (np.gradient(b(p, (0, 0), 3), axis=1)-np.gradient(b(q, (0, 0), 3), axis=0))*3
cav = np.clip(.6+co*.8+(H/.006)*.1, .1, 1); im = np.stack([p*nz*.5+.5, q*nz*.5+.5, cav], 2)
cv2.imwrite(out, np.clip(im[..., ::-1]*255+.5, 0, 255).astype('u1'), [cv2.IMWRITE_JPEG_QUALITY, 88, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
print('pente', np.percentile(s[M], [50, 90, 99]).round(2), 'creux', np.percentile(cav[M], [2, 50, 98]).round(2))
