"""Lecture du joueur sorti du jeu, pose des os (même calcul que le jeu), passage au repère de Blender."""
import json, numpy as np
def lire(f): return json.load(open(f, encoding='utf-8'))
def tab(g):
    r = {k: np.array(g[k], float).reshape(-1, n) for k, n in (('p', 3), ('n', 3), ('uv', 2))}
    r['ix'] = np.array(g['ix'], int).reshape(-1, 3)
    r['ji'] = np.array(g['ji'], int).reshape(-1, 4); w = np.array(g['jw'], float).reshape(-1, 4)
    r['jw'] = w / np.maximum(w.sum(1, keepdims=True), 1); return r
def rot(q):
    x, y, z, w = np.array(q, float) / np.linalg.norm(q)
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def slerp(q, t):
    q = np.array(q, float); q /= np.linalg.norm(q); q = q if q[3] >= 0 else -q
    a = np.arccos(min(1, q[3])); s = np.sin(a)
    return np.r_[q[:3] * (np.sin(t*a)/s if s > 1e-6 else t), np.cos(t*a)]
def os_poses(j, poses, t=1):
    J = -np.array(j['joint'], float).reshape(-1, 4, 4)[:, 3, :3]; n = len(J); R = [None]*n; T = [None]*n; M = np.zeros((n, 3, 4))
    for i in range(n):
        L = rot(slerp(poses.get(j['os'][i], [0, 0, 0, 1]), t)); p = j['parent'][i]
        R[i] = L if p < 0 else R[p] @ L; T[i] = J[i] if p < 0 else T[p] + R[p] @ (J[i] - J[p])
        M[i, :, :3] = R[i]; M[i, :, 3] = T[i] - R[i] @ J[i]
    return M
def poser(g, M, v=None, normale=False):
    v = g['p'] if v is None else v; A = np.einsum('vk,vkab->vab', g['jw'], M[g['ji']])
    return np.einsum('vab,vb->va', A[:, :, :3], v) + (0 if normale else A[:, :, 3])
bl = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)
trois = lambda p: np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)
def piece(g):
    """0 maillot, 1 short, 2 chaussettes, 3 chaussures, par sommet"""
    u, v = g['uv'][:, 0], 1 - g['uv'][:, 1]
    return np.where(v < .42, 0, np.where(u < .8, np.where((u > .69) & (v > .69), 3, 1), np.where(v > .69, 3, 2)))
REPOS = {'LeftArm': [.05, -.05, -.31, .95], 'RightArm': [.05, .05, .31, .95], 'LeftForeArm': [0, .1, 0, 1], 'RightForeArm': [0, -.1, 0, 1],
         'LeftUpLeg': [0, 0, -.06, 1], 'RightUpLeg': [0, 0, .06, 1]}
import os as _os
def tour(x, y, z):
    a = np.radians([x, y, z])/2; q = np.array([0, 0, 0, 1.])
    for i in (1, 0, 2):
        r = np.zeros(4); r[i] = np.sin(a[i]); r[3] = np.cos(a[i]); x1, y1, z1, w1 = q; x2, y2, z2, w2 = r
        q = np.array([w1*x2+x1*w2+y1*z2-z1*y2, w1*y2-x1*z2+y1*w2+z1*x2, w1*z2+x1*y2-y1*x2+z1*w2, w1*w2-x1*x2-y1*y2-z1*z2])
    return q.tolist()
if _os.environ.get('POSE') == 'vif':
    REPOS = {**REPOS, 'Spine': tour(4, 7, 3), 'Spine1': tour(4, 8, 4), 'Spine2': tour(2, 7, 3), 'LeftArm': tour(18, 0, -26), 'RightArm': tour(-16, 0, 30),
             'LeftUpLeg': tour(-14, 0, -4), 'RightUpLeg': tour(12, 0, 5)}
if _os.environ.get('POSE') == 'souple':
    REPOS = {**REPOS, 'Spine': tour(3, 4, 2), 'Spine1': tour(3, 5, 2), 'Spine2': tour(1, 4, 1), 'LeftArm': tour(12, 0, -24), 'RightArm': tour(-10, 0, 28),
             'LeftUpLeg': tour(-9, 0, -3), 'RightUpLeg': tour(7, 0, 4)}
