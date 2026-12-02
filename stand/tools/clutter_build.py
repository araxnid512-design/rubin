#!/usr/bin/env python3
"""Мусор у стен (ULClutter): модели Poly Haven (CC0) → одна сетка на предмет, упрощённая, с развёрткой в своей
ячейке общего атласа (4×2 ячейки по 512 точек): у одной постройки весь мусор — одна сетка, один вызов отрисовки.

    python3 tools/clutter_build.py <папка с моделями Poly Haven (glTF 1k)> <assets/world/clutter>

Нужен Blender как модуль Python (pip install bpy). Модели: trashbag, plastic_crate_02, wooden_crate_02,
cement_bag, propane_tank, russian_food_cans_01 (polyhaven.com, CC0).
"""
import glob
import os
import sys

import bpy
from PIL import Image

SRC, OUT = sys.argv[-2], sys.argv[-1]
ITEMS = [  # id, ячейка (столбец, строка сверху), сколько треугольников оставить
    ("trashbag", 0, 0, 800),
    ("plastic_crate_02", 1, 0, 900),
    ("wooden_crate_02", 2, 0, 700),
    ("cement_bag", 3, 0, 844),
    ("propane_tank", 0, 1, 700),
    ("russian_food_cans_01", 1, 1, 360),
]
COLS, ROWS, CELL = 4, 2, 512

bpy.ops.wm.read_factory_settings(use_empty=True)
made = []
for pid, cx, cy, target in ITEMS:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glob.glob(os.path.join(SRC, pid, "*.gltf"))[0])
    objs = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    me = ob.data
    me.calc_loop_triangles()
    n0 = len(me.loop_triangles)
    if n0 > target:
        mod = ob.modifiers.new("dec", "DECIMATE")
        mod.ratio = target / n0
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
    # развёртка — в свою ячейку атласа (v в Blender — снизу вверх)
    uv = ob.data.uv_layers.active.data
    for l in uv:
        u, v = l.uv
        l.uv = ((u + cx) / COLS, (v + (ROWS - 1 - cy)) / ROWS)
    ob.data.materials.clear()
    ob.name = pid
    ob.data.name = pid
    me = ob.data
    me.calc_loop_triangles()
    made.append(ob)
    print("%s: %d → %d треугольников" % (pid, n0, len(me.loop_triangles)))
# лишнее (пустые узлы из glTF) — прочь
for o in list(bpy.data.objects):
    if o not in made:
        bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.object.select_all(action="SELECT")
os.makedirs(OUT, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "clutter.glb"), export_format="GLB", export_materials="NONE", use_selection=True)

# атласы: цвет, нормали, ORM (у Poly Haven — arm: затенение, шероховатость, металличность — тот же порядок)
for kind, suf, ext in [("c", "diff", "jpg"), ("n", "nor_gl", "jpg"), ("orm", "arm", "jpg")]:
    at = Image.new("RGB", (COLS * CELL, ROWS * CELL), (128, 128, 255) if kind == "n" else (128, 128, 128))
    for pid, cx, cy, _ in ITEMS:
        f = glob.glob(os.path.join(SRC, pid, "textures", "*_%s_1k.*" % suf))
        if f:
            at.paste(Image.open(f[0]).convert("RGB").resize((CELL, CELL), Image.LANCZOS), (cx * CELL, cy * CELL))
    at.save(os.path.join(OUT, "clutter_%s.%s" % (kind, ext)), quality=90)
print("готово:", OUT)
