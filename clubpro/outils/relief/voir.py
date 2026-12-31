"""Rend un .blend : blender -b x.blend -P voir.py -- image.png"""
import bpy, sys, math
from mathutils import Vector
sc = bpy.context.scene; a = sys.argv[sys.argv.index('--')+1]; sc.render.engine = 'BLENDER_EEVEE_NEXT'
m = bpy.data.materials.new('g'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.55, .05, .04, 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .7
for o in bpy.data.objects:
    if o.type == 'MESH': o.data.materials.clear(); o.data.materials.append(m)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.3, .33, .38, 1)
l = bpy.data.lights.new('s', 'SUN'); l.energy = 4; s = bpy.data.objects.new('s', l); s.rotation_euler = (math.radians(50), 0, math.radians(-40)); sc.collection.objects.link(s)
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 1.1; co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co; sc.render.resolution_x = sc.render.resolution_y = 800
for i, an in enumerate((0, 50, 180)):
    r = math.radians(an); d = Vector((math.sin(r), -math.cos(r), .1)); co.location = Vector((0, 0, 1.22))+d*4; co.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = a.replace(".png", '%d.png' % i); bpy.ops.render.render(write_still=True)
