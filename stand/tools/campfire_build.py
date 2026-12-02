#!/usr/bin/env python3
"""Костёр (ULFire.camp): каменное кострище Poly Haven stone_fire_pit (CC0) + шалаш из обгорелых поленьев внутри
(свои цилиндры, кора bark_brown_02, низ обуглен — цвет вершин). Одна модель, два материала.

    python3 tools/campfire_build.py <папка stone_fire_pit (glTF 1k)> assets/world/campfire

Нужен Blender как модуль Python (pip install bpy)."""
import glob
import math
import os
import shutil
import sys

import bpy
import mathutils

SRC, OUT = sys.argv[-2], sys.argv[-1]
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glob.glob(os.path.join(SRC, "*.gltf"))[0])
pit = [o for o in bpy.data.objects if o.type == "MESH"][0]
# низ кострища — на землю
bpy.context.view_layer.objects.active = pit
pit.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
mn = min((pit.matrix_world @ mathutils.Vector(v)).z for v in pit.bound_box)
pit.location.z -= mn
bpy.ops.object.transform_apply(location=True)
pit.name = "pit"

# поленья: материал — кора, вершины у низа тёмные (обуглены)
wood = bpy.data.materials.new("logs")
wood.use_nodes = True
tex = bpy.data.images.load(os.path.abspath("assets/world/tex/bark_brown_02_c.jpg"))
nt = wood.node_tree
bsdf = nt.nodes["Principled BSDF"]
ti = nt.nodes.new("ShaderNodeTexImage")
ti.image = tex
vc = nt.nodes.new("ShaderNodeVertexColor")
mul = nt.nodes.new("ShaderNodeMixRGB")
mul.blend_type = "MULTIPLY"
mul.inputs[0].default_value = 1.0
nt.links.new(ti.outputs[0], mul.inputs[1])
nt.links.new(vc.outputs[0], mul.inputs[2])
nt.links.new(mul.outputs[0], bsdf.inputs["Base Color"])
bsdf.inputs["Roughness"].default_value = 0.95

logs = []
def log(p0, p1, r):
    d = mathutils.Vector(p1) - mathutils.Vector(p0)
    bpy.ops.mesh.primitive_cylinder_add(vertices=7, radius=r, depth=d.length, location=(mathutils.Vector(p0) + mathutils.Vector(p1)) / 2)
    o = bpy.context.active_object
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = mathutils.Vector((0, 0, 1)).rotation_difference(d.normalized())
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    me = o.data
    # развёртка коры: вдоль длины и по окружности
    if not me.uv_layers:
        me.uv_layers.new()
    col = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
    zmin = min(v.co.z for v in me.vertices)
    zmax = max(v.co.z for v in me.vertices)
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            k = (v.z - zmin) / max(zmax - zmin, 1e-4)
            c = 0.12 + 0.88 * min(1.0, max(0.0, (k - 0.05) / 0.6))     # низ — уголь, верх — кора
            col.data[li].color = (c, c * 0.95, c * 0.9, 1.0)
    o.data.materials.append(wood)
    logs.append(o)

# шалаш: 6 поленьев сходятся над серединой
top = (0.0, 0.0, 0.62)
for k in range(6):
    a = k / 6 * math.tau + 0.2
    log((math.cos(a) * 0.36, math.sin(a) * 0.36, 0.08), (top[0] + math.cos(a) * 0.04, top[1] + math.sin(a) * 0.04, top[2]), 0.045)
# два прогоревших полена лежат
log((-0.34, -0.12, 0.09), (0.3, 0.2, 0.07), 0.05)
log((0.05, -0.36, 0.08), (-0.18, 0.32, 0.1), 0.045)
bpy.ops.object.select_all(action="DESELECT")
for o in logs:
    o.select_set(True)
bpy.context.view_layer.objects.active = logs[0]
bpy.ops.object.join()
logs[0].name = "logs"
for o in list(bpy.data.objects):
    if o.type != "MESH":
        bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "campfire.glb"), export_format="GLB", use_selection=True, export_vertex_color="ACTIVE")
print("готово")
