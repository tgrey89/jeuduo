"""Main détaillée : maillage de base de MakeHuman (CC0), doigts repliés au repos avec leurs vrais os.
   python -I main.py <dossier avec base.obj, default.mhskel, default_weights.mhw> <sortie main.json>
   Sources : dépôt GitHub makehumancommunity/makehuman, makehuman/data/3dobjs et makehuman/data/rigs.
   Repère de sortie, en mètres : origine au poignet, x vers les doigts, y vers la paume, z vers le pouce ; main droite."""
import base64, json, sys
import numpy as np

DEBUT = -0.022     # m, avant le poignet : la manchette recouvre le bout de l'avant-bras
# flexion à la jointure puis aux deux articulations ; dernier : direction du doigt, vers le pouce (degrés)
PLIS = {2: (12, 20, 11, 2), 3: (16, 24, 13, 0), 4: (20, 28, 15, -1), 5: (24, 30, 17, -3)}
POUCE = (0, 10, 12)
POUCE_VERS = (0.92, 0.25, 0.29)  # direction du pouce : il longe la main, un peu devant la paume
ECHELLE = 0.1      # dm vers m


def tourne(axe, degres):
    x, y, z = axe / np.linalg.norm(axe)
    a = np.radians(degres)
    k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(a) * k + (1 - np.cos(a)) * k @ k


def lire(dossier):
    sommets, uv, faces, groupe = [], [], [], None
    for ligne in open(dossier + '/base.obj'):
        s = ligne.split()
        if not s:
            continue
        if s[0] == 'v':
            sommets.append([float(x) for x in s[1:4]])
        elif s[0] == 'vt':
            uv.append([float(x) for x in s[1:3]])
        elif s[0] == 'g':
            groupe = s[1]
        elif s[0] == 'f' and groupe == 'body':
            faces.append([tuple(int(i) - 1 for i in t.split('/')[:2]) for t in s[1:]])
    return np.array(sommets) * ECHELLE, np.array(uv), faces


def depart(d, sens, reglage, x, y, z):
    """Rotation de tout le doigt autour de sa jointure, avant de le plier."""
    if d == 1:
        ici = sens / np.linalg.norm(sens)
        vers = np.array(POUCE_VERS) @ np.array([x, y, z])
        vers /= np.linalg.norm(vers)
        return tourne(np.cross(ici, vers), np.degrees(np.arccos(ici @ vers)))
    angle = np.degrees(np.arctan2(sens @ z, sens @ x))
    return tourne(np.cross(x, z), reglage[3] - angle)


def main(dossier, sortie):
    V, UV, faces = lire(dossier)
    os_ = json.load(open(dossier + '/default.mhskel'))
    poids = json.load(open(dossier + '/default_weights.mhw'))['weights']
    lieu = lambda b, bout='head': V[os_['joints'][os_['bones'][b + '.R'][bout]]].mean(0)
    poignet = lieu('wrist')
    x = lieu('finger3-1') - poignet
    x /= np.linalg.norm(x)
    z = lieu('finger2-1') - lieu('finger5-1')
    z -= x * (z @ x)
    z /= np.linalg.norm(z)
    y = np.cross(z, x)
    if (lieu('finger3-3', 'tail') - lieu('finger3-1')) @ y < 0:
        y = -y
    droite = np.sign(np.linalg.det([x, y, z]))
    P = V.copy()
    for d in range(1, 6):
        reglage = POUCE if d == 1 else PLIS[d]
        R, t = np.eye(3), np.zeros(3)
        for k in (1, 2, 3):
            nom = f'finger{d}-{k}'
            p = lieu(nom)
            sens = lieu(nom, 'tail') - p
            pli = np.cross(sens, y)                       # tourne le doigt vers la paume
            r = tourne(pli, reglage[k - 1])
            if k == 1:
                r = r @ depart(d, sens, reglage, x, y, z)
            t = t + R @ (p - r @ p)
            R = R @ r
            w = np.zeros(len(V))
            for i, a in poids[nom + '.R']:
                w[i] = a
            P += w[:, None] * (V @ R.T + t - V)
    Q = (P - poignet) @ np.array([x, y, z]).T
    # tout ce qui est relié aux doigts, à partir de la manchette
    garde = [f for f in faces if all(Q0 > DEBUT for Q0 in ((V[i] - poignet) @ x for i, _ in f))
             and all(np.linalg.norm(V[i] - poignet) < 0.25 for i, _ in f)]
    num, pos, tex, idx = {}, [], [], []
    for f in garde:
        ids = [num.setdefault(c, len(num)) for c in f]
        for a, b in zip(ids[1:], ids[2:]):
            idx += [ids[0], a, b]
    for i, u in num:
        pos.append(Q[i])
        tex.append(UV[u])
    pos, tex = np.array(pos), np.array(tex)
    code = lambda a, t: base64.b64encode(a.astype(t).tobytes()).decode()
    json.dump({'n': len(pos), 'pos': code(np.round(pos * 1e5), '<i2'), 'uv': code(np.round(tex * 65535), '<u2'),
               'idx': code(np.array(idx), '<u2')}, open(sortie, 'w'))
    print(len(pos), 'sommets', len(idx) // 3, 'triangles, étendue', pos.min(0).round(3), pos.max(0).round(3), 'sens', droite)


main(*sys.argv[1:3])
