"""Reporte le tissu simulé sur le joueur du jeu : relief et creux, dans le dépliage du jeu.
blender -b -P report.py -- joueur.json maillot.blend short.blend sortie taille"""
import bpy, sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__)); from commun import *
f, A, B, sortie, S = sys.argv[sys.argv.index('--')+1:][:5]; S = int(S)
j = lire(f); K = tab(j['kit']); pc = piece(K); M = os_poses(j, REPOS); P = poser(K, M); N = poser(K, M, K['n'], True)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 1
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; sc.cycles.device = 'GPU'
def charge(b, n):
    with bpy.data.libraries.load(b) as (s, d): d.objects = ['haut']
    o = d.objects[0]; o.name = n; sc.collection.objects.link(o); return o
H = [charge(A, 'h0'), charge(B, 'h1')]; im = {}
for nom in ('normale', 'creux'): im[nom] = bpy.data.images.new(nom, S, S, float_buffer=True, alpha=True); im[nom].colorspace_settings.name = 'Non-Color'
mat = bpy.data.materials.new('m'); mat.use_nodes = True; noeuds = {k: mat.node_tree.nodes.new('ShaderNodeTexImage') for k in im}
for k, nd in noeuds.items(): nd.image = im[k]
L = []
for n in (0, 1):
    F = K['ix'][(pc[K['ix']] == n).all(1)]; u, F = np.unique(F, return_inverse=True); F = F.reshape(-1, 3)
    m = bpy.data.meshes.new('b%d' % n); m.from_pydata(bl(P[u]).tolist(), [], F.tolist()); uv = m.uv_layers.new(name='uv'); li = np.empty(len(m.loops), int); m.loops.foreach_get('vertex_index', li)
    q = K['uv'][u][li]; uv.data.foreach_set('uv', q.ravel().astype('f'))
    for t in m.polygons: t.use_smooth = True
    m.normals_split_custom_set_from_vertices((lambda x: (x/np.linalg.norm(x, axis=1, keepdims=True)).tolist())(bl(N[u])))
    m.materials.append(mat); o = bpy.data.objects.new('bas%d' % n, m); sc.collection.objects.link(o); L.append(o)
w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = .05
for nom, genre, ech in (('normale', 'NORMAL', 4), ('creux', 'AO', 64)):
    mat.node_tree.nodes.active = noeuds[nom]; sc.cycles.samples = ech
    for n in (0, 1):
        for x in H+L: x.hide_render = True
        H[n].hide_render = L[n].hide_render = False
        bpy.ops.object.select_all(action='DESELECT'); H[n].select_set(True); L[n].select_set(True); bpy.context.view_layer.objects.active = L[n]
        bpy.ops.object.bake(type=genre, use_selected_to_active=True, cage_extrusion=.022, max_ray_distance=.055, margin=12, use_clear=(n == 0), normal_space='TANGENT')
R = {}
for k, i in im.items(): v = np.empty(S*S*4, 'f'); i.pixels.foreach_get(v); R[k] = v.reshape(S, S, 4)[::-1]
np.savez(sortie, **R); print('report', {k: v[..., :3].mean((0, 1)).round(3).tolist() for k, v in R.items()})
