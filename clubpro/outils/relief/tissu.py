"""Simule le maillot et le short sur le joueur. blender -b -P tissu.py -- joueur.json sortie.blend decoupe"""
import bpy, sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__)); from commun import *; from couture import souder
f, sortie, coupe = sys.argv[sys.argv.index('--')+1:][:3]; coupe = int(coupe)
j = lire(f); K = tab(j['kit']); pc = piece(K); PAS = 5; IMAGES = 24; FIN = 60
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.frame_end = FIN
Ms = [os_poses(j, REPOS, (1-np.cos(np.pi*i/PAS))/2) for i in range(PAS+1)]
def maille(nom, poses, faces):
    m = bpy.data.meshes.new(nom); m.from_pydata(bl(poses[0]).tolist(), [], faces.tolist()); m.validate(); o = bpy.data.objects.new(nom, m); sc.collection.objects.link(o)
    o.shape_key_add(name='B')
    for i, P in enumerate(poses[1:], 1):
        k = o.shape_key_add(name=str(i)); k.data.foreach_set('co', bl(P).ravel().astype('f'))
        t = IMAGES/PAS
        for fr, v in ((1+t*(i-1), 0), (1+t*i, 1)) + (((1+t*(i+1), 0),) if i < PAS else ()): k.value = v; k.keyframe_insert('value', frame=fr)
    if o.data.shape_keys.animation_data:
        for c in o.data.shape_keys.animation_data.action.fcurves:
            for kp in c.keyframe_points: kp.interpolation = 'LINEAR'
    return o
def extrait(n):
    ids = np.where(pc == n)[0]; a, inv = souder(K['p'][ids], 2e-4); r = np.full(len(pc), -1); r[ids] = inv
    F = r[K['ix'][(pc[K['ix']] == n).all(1)]]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; return ids[a], F
def normales(P, F):
    n = np.cross(P[F[:, 1]]-P[F[:, 0]], P[F[:, 2]]-P[F[:, 0]]); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, F[:, k], n)
    return N/np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
def sous(ids): return {'ji': K['ji'][ids], 'jw': K['jw'][ids]}
def rentre(ids, F, d):
    P = K['p'][ids]; N = normales(P, F); s = np.sign((N*K['n'][ids]).sum()); return P - s*N*d[:, None]
def boucher(o):
    import bmesh; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.holes_fill(b, edges=[e for e in b.edges if e.is_boundary], sides=0); b.to_mesh(o.data); b.free()
objs = {}
for nom, n, creux in (('maillot', 0, .012), ('short', 1, .010)):
    ids, F = extrait(n); g = sous(ids)
    Y = K['p'][ids][:, 1]; X = np.abs(K['p'][ids][:, 0])
    jeu = np.where(n == 0, np.where(X > .215, .02, .010+.022*np.clip((1.40-Y)/.25, 0, 1)), .008+.026*np.clip((.98-Y)/.2, 0, 1))
    c = maille('corps_'+nom, [poser(g, M, rentre(ids, F, jeu)) for M in Ms], F); c.modifiers.new('c', 'COLLISION'); c.collision.thickness_outer = .003; c.collision.cloth_friction = 8; c.hide_render = True
    o = maille(nom, [poser(g, M, K['p'][ids]) for M in Ms], F); P = K['p'][ids]; h = P[:, 1]
    pin = np.clip((h-1.585)/.03, 0, 1)*(np.abs(P[:, 0]) < .13) if n == 0 else np.clip((h-(h.max()-.05))/.03, 0, 1)
    vg = o.vertex_groups.new(name='pin')
    for i, w in enumerate(pin): vg.add([i], float(w), 'REPLACE')
    s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = coupe; s.subdivision_type = 'SIMPLE'
    cl = o.modifiers.new('tissu', 'CLOTH'); e = cl.settings; e.quality = 8; e.mass = .18; e.tension_stiffness = 12; e.compression_stiffness = 6; e.shear_stiffness = 3; e.bending_stiffness = .06
    e.air_damping = 1.5; e.vertex_group_mass = 'pin'; e.shrink_min = -.07 if n == 0 else -.05; e.shrink_max = e.shrink_min
    q = cl.collision_settings; q.collision_quality = 3; q.distance_min = .003; q.use_self_collision = coupe > 1; q.self_distance_min = .0025
    cl.point_cache.frame_end = FIN; objs[nom] = o; print(nom, len(P), 'sommets')
for fr in range(1, FIN+1): sc.frame_set(fr); bpy.context.evaluated_depsgraph_get().update()
dg = bpy.context.evaluated_depsgraph_get()
for nom, o in objs.items():
    m = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); h = bpy.data.objects.new(nom+'_haut', m); sc.collection.objects.link(h)
    v = np.empty(len(m.vertices)*3); m.vertices.foreach_get('co', v); v = v.reshape(-1, 3); print(nom, len(v), v.min(0).round(3), v.max(0).round(3), 'nan' if np.isnan(v).any() else '')
    for p in m.polygons: p.use_smooth = True
for o in list(bpy.data.objects):
    if not o.name.endswith('_haut'): bpy.data.objects.remove(o)
bpy.ops.wm.save_as_mainfile(filepath=sortie)
