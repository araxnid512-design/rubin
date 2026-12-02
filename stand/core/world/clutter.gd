class_name ULClutter
extends RefCounted
## Мусор у стен построек (как в мобильных выживалках: каждая постройка обставлена): мешки с мусором, ящики,
## мешки цемента, газовые баллоны, консервы — модели Poly Haven (CC0), упрощённые до 300–900 треугольников
## (tools/clutter_build.py), с текстурами в одном атласе: у одной постройки весь мусор — одна сетка, один вызов
## отрисовки (и один — в карту теней). Кучки по 1–4 предмета вдоль наружных стен через 2,5–5 м, мимо дверей,
## только там, где под ногами ровная земля. Расстановка у каждой постройки всегда одна (зерно — её имя).
## Столкновений нет: кучки у самых стен, ходить мимо них не мешают.

const GLB := "res://assets/world/clutter/clutter.glb"
const TEX := "res://assets/world/clutter/clutter_"
const GAP := 0.42                 ## от стены, м
const VIS := 48.0                 ## дальше не рисуется, м
static var on := true             ## --as-noclutter — без него (сравнение)
static var _meshes := {}
static var _mat: ORMMaterial3D
static var placed := 0            ## для проверок: предметов расставлено
static var made: Array = []       ## сетки мусора этой локации (запекание тёмных углов берёт их в карту высот)


static func _load() -> bool:
	if not _meshes.is_empty():
		return true
	if not ResourceLoader.exists(GLB):
		return false
	var root: Node = (load(GLB) as PackedScene).instantiate()
	for mi in root.find_children("*", "MeshInstance3D", true, false):
		var m := mi as MeshInstance3D
		_meshes[String(m.name)] = [m.mesh, (m as Node3D).transform]
	root.free()
	_mat = ORMMaterial3D.new()
	_mat.albedo_texture = load(TEX + "c.jpg")
	_mat.normal_enabled = true
	_mat.normal_texture = load(TEX + "n.jpg")
	_mat.orm_texture = load(TEX + "orm.jpg")
	return not _meshes.is_empty()


## расставить у всех построек локации (после того, как она собрана)
static func populate(world: Node3D) -> void:
	made.clear()
	if not on or not _load():
		return
	var blds: Array = []
	for n in world.find_children("*", "Node3D", true, false):
		if n is ULBlock and (n as ULBlock).style != "cellar" and (n as ULBlock).is_visible_in_tree():
			blds.append(n)
	var space := world.get_world_3d().direct_space_state
	for b in blds:
		_one(b as ULBlock, blds, space)


static func _one(b: ULBlock, all: Array, space: PhysicsDirectSpaceState3D) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = hash("clutter|" + b.id)
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var n := 0
	var doors: Array = []
	for e in b.entrances:
		doors.append(e[0])
	for bk in b.blocks:
		var hl := float(bk.hl)
		var hw := float(bk.hw)
		# четыре стены блока: [откуда, куда по стене (местные u, v), наружу]
		for side in [[Vector2(-hl, hw), Vector2(hl, hw), Vector2(0, 1)], [Vector2(-hl, -hw), Vector2(hl, -hw), Vector2(0, -1)],
				[Vector2(hl, -hw), Vector2(hl, hw), Vector2(1, 0)], [Vector2(-hl, -hw), Vector2(-hl, hw), Vector2(-1, 0)]]:
			var a: Vector2 = side[0]
			var c: Vector2 = side[1]
			var out: Vector2 = side[2]
			var length := a.distance_to(c)
			var t := rng.randf_range(0.8, 2.5)
			while t < length - 0.8:
				var q := a.lerp(c, t / length) + out * GAP
				t += rng.randf_range(2.5, 5.0)
				if rng.randf() > 0.72:
					continue
				var p := b._w(bk, q.x, 0.0, q.y)
				var bad := false
				for d in doors:
					if Vector2((d as Vector3).x - p.x, (d as Vector3).z - p.z).length() < 2.2:
						bad = true
				for ob in all:
					if (ob as ULBlock).floor_at(p + Vector3.UP * 0.5) >= 0:
						bad = true                    # внутри соседней постройки (стык блоков)
				if bad:
					continue
				var hit := space.intersect_ray(PhysicsRayQueryParameters3D.create(p + Vector3.UP * 2.5, p + Vector3.DOWN * 1.0))
				if hit.is_empty() or absf((hit.position as Vector3).y - p.y) > 0.25:
					continue                          # не ровная земля: крыльцо, ступени, другой предмет
				var ground_y: float = (hit.position as Vector3).y
				var wall_dir := b._wd(bk, out.x, out.y).normalized()
				var along := b._wd(bk, (c - a).normalized().x, (c - a).normalized().y).normalized()
				n += _pile(st, rng, Vector3(p.x, ground_y, p.z), wall_dir, along)
	if n == 0:
		return
	var mi := MeshInstance3D.new()
	mi.name = "Clutter"
	mi.mesh = st.commit()
	mi.material_override = _mat
	mi.visibility_range_end = VIS
	b.add_child(mi)
	mi.global_transform = Transform3D.IDENTITY
	placed += n
	made.append(mi)


## одна кучка: что и как лежит (у стены, вдоль неё)
static func _pile(st: SurfaceTool, rng: RandomNumberGenerator, at: Vector3, out: Vector3, along: Vector3) -> int:
	var kinds := ["bags", "bags", "crates", "cement", "gas", "plastic"]
	var k: String = kinds[rng.randi() % kinds.size()]
	var items: Array = []                          # [модель, сдвиг вдоль, сдвиг от стены, высота, поворот, масштаб]
	match k:
		"bags":
			for i in rng.randi_range(1, 3):
				items.append(["trashbag", (i - 1) * 0.5 + rng.randf_range(-0.1, 0.1), rng.randf_range(-0.05, 0.15), 0.0, rng.randf() * TAU, rng.randf_range(0.85, 1.15)])
			if rng.randf() < 0.5:
				items.append(["russian_food_cans_01", rng.randf_range(-0.6, 0.9), 0.45, 0.0, rng.randf() * TAU, 1.0])
		"crates":
			items.append(["wooden_crate_02", 0.0, 0.05, 0.0, PI * 0.5 + rng.randf_range(-0.1, 0.1), 1.0])
			if rng.randf() < 0.6:
				items.append(["plastic_crate_02", rng.randf_range(-0.3, 0.3), 0.05, 0.46, rng.randf_range(-0.4, 0.4), 1.0])
		"cement":
			for i in rng.randi_range(2, 4):
				items.append(["cement_bag", rng.randf_range(-0.08, 0.08) + (0.55 if i == 3 else 0.0), rng.randf_range(-0.05, 0.05), (i % 3) * 0.17, PI * 0.5 + rng.randf_range(-0.2, 0.2), 1.0])
		"gas":
			items.append(["propane_tank", 0.0, 0.05, 0.0, rng.randf() * TAU, 1.0])
			if rng.randf() < 0.5:
				items.append(["propane_tank", 0.42, 0.05, 0.0, rng.randf() * TAU, 1.0])
			items.append(["russian_food_cans_01", -0.45, 0.25, 0.0, rng.randf() * TAU, 1.0])
		"plastic":
			items.append(["plastic_crate_02", 0.0, 0.05, 0.0, rng.randf_range(-0.3, 0.3), 1.0])
			items.append(["plastic_crate_02", rng.randf_range(-0.06, 0.06), 0.05, 0.25, rng.randf_range(-0.3, 0.3), 1.0])
			if rng.randf() < 0.5:
				items.append(["trashbag", 0.6, 0.1, 0.0, rng.randf() * TAU, 0.9])
	var n := 0
	for it in items:
		if not _meshes.has(String(it[0])):
			continue
		var m: Array = _meshes[String(it[0])]
		var pos: Vector3 = at + along * float(it[1]) + out * float(it[2]) + Vector3.UP * float(it[3])
		var basis := Basis(Vector3.UP, atan2(along.x, along.z) + float(it[4])).scaled(Vector3.ONE * float(it[5]))
		st.append_from(m[0], 0, Transform3D(basis, pos) * (m[1] as Transform3D))
		n += 1
	return n
