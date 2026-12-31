"""Simule une pièce. blender -b -P tissu2.py -- trame.npz sortie.blend images ampleur flexion"""
import bpy, sys, numpy as np
f, sortie, FIN, amp, flex = sys.argv[sys.argv.index('--')+1:][:5]; FIN = int(FIN); z = np.load(f); sc = None
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.frame_end = FIN
def obj(nom, p, F):
    m = bpy.data.meshes.new(nom); m.from_pydata(p.tolist(), [], F.tolist()); o = bpy.data.objects.new(nom, m); sc.collection.objects.link(o); return o
c = obj('corps', z['cv'], z['cf']); c.modifiers.new('c', 'COLLISION'); c.collision.thickness_outer = .002; c.collision.cloth_friction = 5
o = obj('tissu', z['pose'], z['quads']); o.shape_key_add(name='pose'); k = o.shape_key_add(name='coupe'); k.data.foreach_set('co', z['ecarte'].ravel().astype('f')); k.value = 0
P = z['ecarte']; haut = P[:, 2]; court = haut.max() < 1.3
pin = np.clip((haut-(haut.max()-.05))/.03, 0, 1) if court else np.clip((haut-1.59)/.03, 0, 1)*(np.abs(P[:, 0]) < .12)
vg = o.vertex_groups.new(name='pin')
for i, w in enumerate(pin): vg.add([i], float(w), 'REPLACE')
e = o.modifiers.new('t', 'CLOTH'); q = e.collision_settings; s = e.settings; s.rest_shape_key = k; s.vertex_group_mass = 'pin'; s.shrink_min = s.shrink_max = -float(amp)
s.quality = 7; s.mass = .2; s.tension_stiffness = 15; s.compression_stiffness = 15; s.shear_stiffness = 5; s.bending_model = 'ANGULAR'; s.bending_stiffness = float(flex); s.air_damping = 2
s.tension_damping = s.compression_damping = 5; s.bending_damping = .5
q.collision_quality = 2; q.distance_min = .002; q.use_self_collision = True; q.self_distance_min = .002; e.point_cache.frame_end = FIN
for fr in range(1, FIN+1): sc.frame_set(fr); bpy.context.evaluated_depsgraph_get().update()
s2 = o.modifiers.new('s', 'SUBSURF'); s2.levels = 1; dg = bpy.context.evaluated_depsgraph_get(); m = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); h = bpy.data.objects.new('haut', m); sc.collection.objects.link(h)
for p in m.polygons: p.use_smooth = True
v = np.empty(len(m.vertices)*3); m.vertices.foreach_get('co', v); v = v.reshape(-1, 3); print('fin', len(v), v.min(0).round(3), v.max(0).round(3))
bpy.data.objects.remove(o); bpy.data.objects.remove(c); bpy.ops.wm.save_as_mainfile(filepath=sortie)
