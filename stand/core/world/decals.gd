class_name ULDecals
extends RefCounted
## Наклейки на землю и стены (как в мобильных выживалках: земля «живёт»): на земле — масляные пятна, грязь, следы
## гари (чаще у построек); на стенах — рыжие подтёки из-под перекрытий и трещины в штукатурке.
## Настоящие наклейки Godot (Decal) в отрисовщике телефона (Compatibility) не работают — здесь плоские квадраты
## чуть над землёй и стеной; все из одного атласа (assets/world/decals/decals.png, tools/decals_build.py), в каждой
## ячейке — множитель цвета (белое ничего не меняет): одна сетка на всю локацию, один вызов отрисовки, умножением,
## без света, без сортировки прозрачного. Расстановка всегда одна (зерно — место).

const TEX := "res://assets/world/decals/decals.png"
const SHADER := """shader_type spatial;
render_mode unshaded, blend_mul, depth_draw_never, cull_disabled, fog_disabled, shadows_disabled;
uniform sampler2D tex : filter_linear_mipmap, repeat_disable;   // не цвет, а множитель — без перевода из sRGB
// наклейки на стенах: UV2 = (номер постройки, этаж); видны этажи ниже предела постройки (герой внутри — стены его
// этажа и выше срезаны или скрыты, наклейки на них висели бы в воздухе); на земле — номер −1
uniform float bmax[64];
varying float hide;
void vertex() {
	hide = 0.0;
	if (UV2.x >= 0.0) {
		int b = int(UV2.x + 0.5);
		hide = (b < 64 && UV2.y > bmax[b] - 0.5) ? 1.0 : 0.0;
	}
}
// выход без света переводится в линейный цвет (≈ степень 2,2) и только потом умножается на кадр: множитель 0,5
// темнил в 4,3 раза — поэтому заранее обратная степень, и пятно темнит ровно настолько, сколько записано в атласе
void fragment() {
	if (hide > 0.5) { discard; }
	ALBEDO = pow(texture(tex, UV).rgb, vec3(1.0 / 2.2));
}
"""
static var on := true                 ## --as-nodecals — без них
static var placed := 0                ## для проверок
static var _mat: ShaderMaterial
static var _limits := PackedFloat32Array()


## постройка сменила видимость этажей (ULBlock.set_state): k < 0 — снаружи (видны все), иначе — видны этажи ниже k
static func floor_limit(b: Node, k: int) -> void:
	if _mat == null or not b.has_meta("decal_id"):
		return
	var i := int(b.get_meta("decal_id"))
	if i < 0 or i >= _limits.size():
		return
	var v := 99.0 if k < 0 else float(k)
	if _limits[i] != v:
		_limits[i] = v
		_mat.set_shader_parameter("bmax", _limits)


static func cell_uv(i: int) -> Rect2:
	return Rect2(float(i % 4) / 4.0, float(i / 4) / 2.0, 0.25, 0.5)


static func populate(world: Node3D, place: String, span: float) -> MeshInstance3D:
	placed = 0
	if not on or not ResourceLoader.exists(TEX):
		return null
	if _mat == null:
		var sh := Shader.new()
		sh.code = SHADER
		_mat = ShaderMaterial.new()
		_mat.shader = sh
		_mat.set_shader_parameter("tex", load(TEX))
		_limits.resize(64)
		_limits.fill(99.0)
		_mat.set_shader_parameter("bmax", _limits)
		for a in OS.get_cmdline_user_args():
			if a.begins_with("--as-decalk="):
				var dsh := Shader.new()
				dsh.code = SHADER.replace("ALBEDO = pow(texture(tex, UV).rgb, vec3(1.0 / 2.2));", "ALBEDO = vec3(%s);" % a.substr(12))
				_mat.shader = dsh
	var rng := RandomNumberGenerator.new()
	rng.seed = hash("decals|" + place)
	var space := world.get_world_3d().direct_space_state
	var blds: Array = []
	for n in world.find_children("*", "Node3D", true, false):
		if n is ULBlock and (n as ULBlock).style != "cellar":
			blds.append(n)
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	_limits.fill(99.0)
	if _mat != null:
		_mat.set_shader_parameter("bmax", _limits)
	var half := span * 0.5 - 8.0
	var want := int(span * span / 65.0)
	var taken := {}                                   # клетка 3 м → [x, размер, z] уже лежащих
	var tries := 0
	while placed < want and tries < want * 6:
		tries += 1
		var p := Vector3(rng.randf_range(-half, half), 0, rng.randf_range(-half, half))
		if not blds.is_empty() and rng.randf() < 0.7:
			# чаще — у построек: в 1–9 м от стены
			var b: ULBlock = blds[rng.randi() % blds.size()]
			var r := b.rect.grow(rng.randf_range(1.0, 9.0))
			var t := rng.randf()
			match rng.randi() % 4:
				0: p = Vector3(lerpf(r.position.x, r.end.x, t), 0, r.position.y)
				1: p = Vector3(lerpf(r.position.x, r.end.x, t), 0, r.end.y)
				2: p = Vector3(r.position.x, 0, lerpf(r.position.y, r.end.y, t))
				_: p = Vector3(r.end.x, 0, lerpf(r.position.y, r.end.y, t))
		var kind := rng.randf()
		var cell := 0
		var size := 2.0
		if kind < 0.35:
			cell = rng.randi_range(0, 1)               # масляное пятно
			size = rng.randf_range(1.0, 2.2)
		elif kind < 0.82:
			cell = 5                                   # грязь
			size = rng.randf_range(1.4, 3.0)
		else:
			cell = 4                                   # гарь
			size = rng.randf_range(1.4, 2.6)
		# не друг на друга: умножение складывается, три пятна в одном месте — чёрная дыра
		var key := Vector2i(floori(p.x / 3.0), floori(p.z / 3.0))
		var near := false
		for dx in [-1, 0, 1]:
			for dz in [-1, 0, 1]:
				for q in taken.get(key + Vector2i(dx, dz), []):
					if Vector2((q as Vector3).x - p.x, (q as Vector3).z - p.z).length() < (size + float((q as Vector3).y)) * 0.45:
						near = true
		if near:
			continue
		if _ground_quad(st, space, blds, p, size, rng.randf() * TAU, cell):
			placed += 1
			if not taken.has(key):
				taken[key] = []
			taken[key].append(Vector3(p.x, size, p.z))
	# подтёки на стенах: из-под перекрытий, по одному-два на сторону этажа
	for bi_ in blds.size():
		var bb := blds[bi_] as ULBlock
		if bi_ >= 64:
			break
		bb.set_meta("decal_id", bi_)
		for bk in bb.blocks:
			var hl := float(bk.hl)
			var hw := float(bk.hw)
			var fl := int(bk.get("floors", 1))
			for side in [[Vector2(-hl, hw), Vector2(hl, hw), Vector2(0, 1)], [Vector2(-hl, -hw), Vector2(hl, -hw), Vector2(0, -1)],
					[Vector2(hl, -hw), Vector2(hl, hw), Vector2(1, 0)], [Vector2(-hl, -hw), Vector2(-hl, hw), Vector2(-1, 0)]]:
				var a: Vector2 = side[0]
				var c: Vector2 = side[1]
				var out: Vector2 = side[2]
				var length := a.distance_to(c)
				var t := rng.randf_range(1.0, 4.0)
				while t < length - 1.0:
					var q := a.lerp(c, t / length) + out * 0.03
					t += rng.randf_range(4.0, 8.0)
					if rng.randf() > 0.5:
						continue
					var f := rng.randi_range(0, fl - 1)
					var top := (f + 1) * bb.storey - 0.12
					var h := rng.randf_range(1.2, minf(2.6, bb.storey * 0.85))
					var w := rng.randf_range(0.8, 1.5)
					var along := bb._wd(bk, (c - a).normalized().x, (c - a).normalized().y).normalized()
					var p0 := bb._w(bk, q.x, top, q.y)
					var inside := false
					for ob in blds:
						if ob != bb and (ob as ULBlock).floor_at(p0 - Vector3.UP * 0.5) >= 0:
							inside = true
					if inside:
						continue
					if rng.randf() < 0.45:
						# трещина в штукатурке: на стене этажа, на высоте 0,4–1,6 м от пола
						var cs := rng.randf_range(0.9, 1.6)
						var cy := f * bb.storey + rng.randf_range(0.4, 1.6) + cs
						_quad(st, bb._w(bk, q.x, cy, q.y) - along * cs * 0.5, along * cs, Vector3.DOWN * cs, rng.randi_range(2, 3), Vector2(bi_, f))
					else:
						_quad(st, p0 - along * w * 0.5, along * w, Vector3.DOWN * h, 6, Vector2(bi_, f))
					placed += 1
	if placed == 0:
		return null
	var mi := MeshInstance3D.new()
	mi.name = "Decals"
	mi.mesh = st.commit()
	mi.material_override = _mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	world.add_child(mi)
	return mi


## квадрат на земле: углы — по земле (луч сверху), чуть выше неё; на неровном месте и в постройке — нет
static func _ground_quad(st: SurfaceTool, space: PhysicsDirectSpaceState3D, blds: Array, c: Vector3, size: float, ang: float, cell: int) -> bool:
	for b in blds:
		if (b as ULBlock).floor_at(c + Vector3.UP * 0.5) >= 0 or (b as ULBlock).rect.grow(0.3).has_point(Vector2(c.x, c.z)):
			return false
	var ax := Vector3(cos(ang), 0, sin(ang)) * size * 0.5
	var az := Vector3(-sin(ang), 0, cos(ang)) * size * 0.5
	var pts: Array = []
	for k in [[-1, -1], [1, -1], [1, 1], [-1, 1]]:
		var p: Vector3 = c + ax * float(k[0]) + az * float(k[1])
		var hit := space.intersect_ray(PhysicsRayQueryParameters3D.create(p + Vector3.UP * 3.0, p + Vector3.DOWN * 3.0))
		if hit.is_empty():
			return false
		pts.append(hit.position as Vector3)
	var ys := [pts[0].y, pts[1].y, pts[2].y, pts[3].y]
	if ys.max() - ys.min() > 0.35:
		return false                                  # склон, ступенька, предмет
	var uv := cell_uv(cell)
	var uvs := [uv.position, Vector2(uv.end.x, uv.position.y), uv.end, Vector2(uv.position.x, uv.end.y)]
	for i in [0, 1, 2, 0, 2, 3]:
		st.set_uv(uvs[i])
		st.set_uv2(Vector2(-1.0, 0.0))
		st.set_normal(Vector3.UP)
		st.add_vertex((pts[i] as Vector3) + Vector3.UP * 0.03)
	return true


## квадрат на стене: p — верхний левый угол, u — вдоль стены, v — вниз
static func _quad(st: SurfaceTool, p: Vector3, u: Vector3, v: Vector3, cell: int, bf := Vector2(-1.0, 0.0)) -> void:
	var uv := cell_uv(cell)
	var pts := [p, p + u, p + u + v, p + v]
	var uvs := [uv.position, Vector2(uv.end.x, uv.position.y), uv.end, Vector2(uv.position.x, uv.end.y)]
	for i in [0, 1, 2, 0, 2, 3]:
		st.set_uv(uvs[i])
		st.set_uv2(bf)
		st.add_vertex(pts[i])
