"""Trame régulière du maillot ou du short, corps de collision. blender -b -P trame.py -- joueur.json sortie.npz piece faces"""
import bpy, bmesh, sys, os, numpy as np
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc
sys.path.insert(0, os.path.dirname(__file__)); from commun import *; from couture import *
f, sortie, n, nf = sys.argv[sys.argv.index('--')+1:][:4]; n = int(n)
j = lire(f); K = tab(j['kit']); pc = piece(K); M = os_poses(j, REPOS)
ids = np.where(pc == n)[0]; a, inv = souder(K['p'][ids], 2e-4); r = np.full(len(pc), -1); r[ids] = inv
F = r[K['ix'][(pc[K['ix']] == n).all(1)]]; ids = ids[a]; P = K['p'][ids]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def obj(nom, p, F):
    m = bpy.data.meshes.new(nom); m.from_pydata(p.tolist(), [], F.tolist()); o = bpy.data.objects.new(nom, m); sc.collection.objects.link(o); return o
def actif(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def lit(o):
    m = o.data; v = np.empty(len(m.vertices)*3); m.vertices.foreach_get('co', v); m.calc_loop_triangles(); t = np.empty(len(m.loop_triangles)*3, int); m.loop_triangles.foreach_get('vertices', t); return v.reshape(-1, 3), t.reshape(-1, 3)
o = obj('t', bl(P), F); actif(o)
b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary], sides=6); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free()
base = o.data.copy()
for essai in range(16):
    # le découpage en carrés rate parfois : on recommence avec un autre nombre
    o.data = base.copy(); bpy.ops.object.quadriflow_remesh(use_preserve_boundary=True, use_mesh_symmetry=False, target_faces=int(int(nf)*(1+.06*essai)), seed=essai)
    w = np.array([(o.data.vertices[e.vertices[0]].co-o.data.vertices[e.vertices[1]].co).length for e in o.data.edges])
    if w.max() < .045: break
d = o.modifiers.new('d', 'SUBSURF'); d.levels = 1; bpy.ops.object.modifier_apply(modifier='d')
V, _ = lit(o); Q = np.array([list(p.vertices) for p in o.data.polygons if len(p.vertices) == 4]); T = trois(V)
bv = BVHTree.FromPolygons(P.tolist(), F.tolist()); W = np.zeros((len(T), len(j['os'])))
for i, t in enumerate(T):
    q, _, k, d = bv.find_nearest(t.tolist()); w = poly_3d_calc([P[x].tolist() for x in F[k]], q)
    for x, c in zip(F[k], w): np.add.at(W[i], K['ji'][ids[x]], c*K['jw'][ids[x]])
W /= W.sum(1, keepdims=True); A = np.einsum('vk,kab->vab', W, M); R = np.einsum('vab,vb->va', A[:, :, :3], T)+A[:, :, 3]
def prolonge(b, L=.09):
    """le corps dépasse des ouvertures, sinon l'ourlet s'accroche au bord"""
    b.verts.ensure_lookup_table(); E = [e for e in b.edges if e.is_boundary]; G = boucles([(e.verts[0].index, e.verts[1].index) for e in E]); H = [np.mean([b.verts[i].co.z for i in g]) for g in G]; sens = {i: (1 if h == max(H) else -1) for g, h in zip(G, H) for i in g}
    r = bmesh.ops.extrude_edge_only(b, edges=E); neufs = [v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]
    for v in neufs:
        o = min((e.other_vert(v) for e in v.link_edges if e.other_vert(v) not in neufs), key=lambda w: (w.co-v.co).length); v.co.z += L*sens[o.index]
# corps : enveloppe fermée de la tenue posée, lissée, rentrée
g = {'ji': K['ji'][ids], 'jw': K['jw'][ids]}; c = obj('c', bl(poser(g, M, P)), F); b = bmesh.new(); b.from_mesh(c.data)
prolonge(b); bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary], sides=0); bmesh.ops.triangulate(b, faces=b.faces); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(c.data); b.free()
actif(c); c.data.remesh_voxel_size = .009; bpy.ops.object.voxel_remesh(); s = c.modifiers.new('l', 'SMOOTH'); s.iterations = 6; s.factor = .5; bpy.ops.object.modifier_apply(modifier='l')
CV, CF = lit(c); nn = np.empty(len(CV)*3); c.data.vertices.foreach_get('normal', nn); nn = nn.reshape(-1, 3); h = CV[:, 2]
jeu = np.where(np.abs(CV[:, 0]) > .2, .014, float(os.environ.get("CREUX", ".012"))*np.clip((1.36-h)/.22, 0, 1)+.008) if n == 0 else .006+.022*np.clip((.98-h)/.2, 0, 1)
CV = CV-nn*jeu[:, None]
e = np.linalg.norm(T[Q[:, 0]]-T[Q[:, 1]], axis=1)
if e.max() > .025: sys.exit('trame déchirée : maille de %d mm' % (e.max()*1000))
print('trame', len(T), len(Q), 'maille mm', (np.percentile(e, [2, 50, 98])*1000).round(1), 'corps', len(CV), len(boucles(bords(np.concatenate([Q[:, :3], Q[:, [0, 2, 3]]]))[0])), 'ouvertures')
np.savez(sortie, ecarte=bl(T), pose=bl(R), quads=Q, cv=CV, cf=CF)
