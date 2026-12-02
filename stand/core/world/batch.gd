class_name ULBatch
extends RefCounted
## Одинаковые украшения локации — пачками (MultiMesh): папоротники, кусты, фонари, лавки, тюки, шины, камни…
## Каждая модель, поставленная отдельно, — свой вызов отрисовки (у папоротника — четыре сетки, на экране их десятки).
## Пачка — по виду сетки и по квадрату 24 м: видимых квадратов вокруг героя — 4–6, вызов на квадрат и вид. Исходные
## модели скрываются (столкновения у них — отдельными телами, остаются). Не трогаются: всё, что стоит на постройке
## (окна, кондиционеры — их прячет срез этажа), деревья (растворяются, когда закрывают героя — ULCanopy), то, что
## подсвечивается или открывается (ящики, тайники, находки), и одиночки (меньше трёх одинаковых).

const CELL := 24.0
const MIN_N := 3
## какие модели можно собирать в пачки (имя файла модели без расширения, начало имени)
const KINDS := ["ph_fern", "ph_bush", "ul_bush", "ph_rock", "ph_tyre", "ph_trunk", "ph_picnic", "sn_lamp", "sn_bench", "sn_urn", "kh_fence", "kh_bench", "kh_woodpile", "kh_sacks", "cs_bale", "cs_trough", "cs_hayrack", "qr_boulder", "qr_gravel", "qr_ore", "qr_ridge", "qr_vein", "qr_concblocks", "qr_sleepers", "qr_pallets", "cv_sandbags", "cv_hedgehog", "ul_cow_bones", "ap_seats", "ap_luggage", "pt_bollard"]
static var on := true            ## --as-nobatch — без пачек (сравнение)
static var made := 0             ## для проверок: пачек
static var hidden := 0           ## моделей (сеток), собранных в пачки


static func _kind_ok(path: String) -> bool:
	var f := path.get_file().get_slice("::", 0).get_basename()
	for k in KINDS:
		if f.begins_with(k):
			return true
	return false


static func run(root: Node3D) -> void:
	made = 0
	hidden = 0
	if not on:
		return
	var groups := {}
	for n in root.find_children("*", "MeshInstance3D", true, false):
		var mi := n as MeshInstance3D
		if mi.mesh == null or mi.skin != null or not mi.is_visible_in_tree() or mi.material_overlay != null:
			continue
		var src := mi.mesh.resource_path
		if src == "" or not _kind_ok(src):
			continue
		var p := mi.get_parent()
		var bad := false
		while p != null and p != root:
			if p is ULBlock or p is CollisionObject3D and not (p is StaticBody3D):
				bad = true
				break
			p = p.get_parent()
		if bad:
			continue
		var mats: Array = []
		var mk := ""
		for si in mi.mesh.get_surface_count():
			var m: Material = mi.get_surface_override_material(si)
			if m == null:
				m = mi.material_override
			mats.append(m)
			mk += str(m.get_instance_id() if m != null else 0) + ","
		var key := "%d|%s|%d|%d|%.0f" % [mi.mesh.get_instance_id(), mk, mi.cast_shadow, mi.layers, mi.visibility_range_end]
		if not groups.has(key):
			groups[key] = {"mesh": mi.mesh, "mats": mats, "shadow": mi.cast_shadow, "layers": mi.layers, "vis": mi.visibility_range_end, "items": []}
		(groups[key].items as Array).append(mi)
	for key in groups:
		var g: Dictionary = groups[key]
		var items: Array = g.items
		if items.size() < MIN_N:
			continue
		# сетка с материалами экземпляров (у исходных — замена материала на сетке-экземпляре)
		var mesh: Mesh = g.mesh
		var need_copy := false
		for m in g.mats:
			if m != null:
				need_copy = true
		if need_copy:
			mesh = (g.mesh as Mesh).duplicate()
			for si in mesh.get_surface_count():
				if g.mats[si] != null:
					mesh.surface_set_material(si, g.mats[si])
		var cells := {}
		for it in items:
			var mi := it as MeshInstance3D
			var o := mi.global_position
			var ck := Vector2i(floori(o.x / CELL), floori(o.z / CELL))
			if not cells.has(ck):
				cells[ck] = []
			(cells[ck] as Array).append(mi)
		for ck in cells:
			var list: Array = cells[ck]
			var mm := MultiMesh.new()
			mm.transform_format = MultiMesh.TRANSFORM_3D
			mm.mesh = mesh
			mm.instance_count = list.size()
			for i in list.size():
				mm.set_instance_transform(i, (list[i] as MeshInstance3D).global_transform)
			var mmi := MultiMeshInstance3D.new()
			mmi.name = "Batch_" + String((g.mesh as Mesh).resource_path.get_file().get_slice("::", 0).get_basename())
			mmi.multimesh = mm
			mmi.cast_shadow = g.shadow
			mmi.layers = g.layers
			if float(g.vis) > 0.0:
				mmi.visibility_range_end = float(g.vis) + CELL * 0.5
			root.add_child(mmi)
			mmi.global_transform = Transform3D.IDENTITY
			made += 1
			for mi in list:
				(mi as MeshInstance3D).visible = false
				hidden += 1


const TREES := ["ul_oak", "ul_pine", "ul_birch", "ul_apple", "ul_dead_tree", "ph_bush", "ul_bush", "ph_fern"]


## Деревья и кусты (модели и пачки): насколько смело упрощать с расстоянием (lod_bias: 1 — как всё, меньше — смелее)
static func tree_lod(root: Node, bias: float) -> int:
	var n := 0
	for g in root.find_children("*", "GeometryInstance3D", true, false):
		var gi := g as GeometryInstance3D
		var m: Mesh = null
		if gi is MeshInstance3D:
			m = (gi as MeshInstance3D).mesh
		elif gi is MultiMeshInstance3D and (gi as MultiMeshInstance3D).multimesh != null:
			m = (gi as MultiMeshInstance3D).multimesh.mesh
		if m == null:
			continue
		var f := m.resource_path.get_file().get_slice("::", 0).get_basename()
		if f == "" and gi is MultiMeshInstance3D:
			f = String(gi.name).trim_prefix("Batch_")
		for t in TREES:
			if f.begins_with(t):
				gi.lod_bias = bias
				n += 1
				break
	return n
