import numpy as np
def souder(P, tol=1.2e-3):
    """sommets confondus -> un seul numéro (union par distance)"""
    n = len(P); r = np.arange(n)
    def t(i):
        while r[i] != i: r[i] = r[r[i]]; i = r[i]
        return i
    o = np.argsort(P[:, 1]); Q = P[o]
    for a in range(n):
        b = a+1
        while b < n and Q[b, 1]-Q[a, 1] < tol: 
            if abs(Q[b, 0]-Q[a, 0]) < tol and ((Q[b]-Q[a])**2).sum() < tol*tol: r[t(o[b])] = t(o[a])
            b += 1
    r = np.array([t(i) for i in range(n)]); a, inv = np.unique(r, return_inverse=True); return a, inv.reshape(-1)
def bords(F):
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); return u[c == 1], int((c > 2).sum())
def boucles(e):
    v = {}
    for a, b in e: v.setdefault(a, []).append(b); v.setdefault(b, []).append(a)
    vu = set(); L = []
    for s in v:
        if s in vu: continue
        p = [s]; g = []
        while p:
            x = p.pop()
            if x in vu: continue
            vu.add(x); g.append(x); p += v[x]
        L.append(g)
    return L
