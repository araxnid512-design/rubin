class_name ULFire
extends Node3D
## Огонь (костёр, горящая бочка): три языка пламени лицом к камере (шум плывёт вверх, непрозрачные — видны и днём),
## искры летят вверх, дым поднимается и сносится ветром, на земле — тёплый отсвет, мерцающий; со «Средней» —
## настоящий мерцающий свет (на «Низкой» — только отсвет: лампа в отрисовщике телефона — лишняя работа каждому
## предмету рядом). Дальше FAR не рисуется. Дым из печной трубы — smoke() (без пламени).

const FAR := 60.0
const NOISE := "res://assets/world/tex/clouds.png"
const FLAME := """shader_type spatial;
render_mode unshaded, cull_disabled, blend_mix, depth_draw_never, fog_disabled, shadows_disabled;
uniform sampler2D noise : filter_linear, repeat_enable;
uniform float seed = 0.0;
// языки пламени всегда лицом к камере: камера сверху видела вертикальные полотнища ребром — огня не было видно
void vertex() {
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0], INV_VIEW_MATRIX[1], INV_VIEW_MATRIX[2], MODEL_MATRIX[3]);
}
void fragment() {
	float t = TIME + seed;
	float h = 1.0 - UV.y;                     // высота по языку: 0 — низ (у квадрата UV.y идёт сверху вниз)
	float x = abs(UV.x - 0.5) * 2.0;
	float n = texture(noise, vec2(UV.x * 0.55 + seed, h * 0.7 - t * 0.55)).r;
	float n2 = texture(noise, vec2(UV.x * 1.4 + 0.3 + seed, h * 1.3 - t * 1.1)).r;
	// язык: широкий у основания, к верху сужается и рвётся по шуму
	// к краям квадрата язык сходит на нет (иначе по бокам — прямые кромки)
	float shape = ((1.0 - h) * (1.0 - x * x * 1.3) + (n - 0.5) * 0.5 * h) * smoothstep(1.0, 0.45, x + (n2 - 0.5) * 0.25);
	float a = smoothstep(0.18, 0.5, shape * (0.7 + n * 0.6) + (n2 - 0.5) * 0.25);
	a *= smoothstep(0.0, 0.08, h) * (1.0 - smoothstep(0.85, 1.0, h));
	// непрозрачные языки (не сложение со светом кадра: на солнечной земле пламя тонуло): снаружи — красно-оранжевое,
	// внутри и у основания — жёлтое
	vec3 c = mix(vec3(0.95, 0.28, 0.04), vec3(1.0, 0.84, 0.42), clamp(shape * 1.3 - h * 0.4, 0.0, 1.0));
	ALBEDO = c * 1.2;
	ALPHA = clamp(a, 0.0, 0.95);
}
"""
const GLOW := """shader_type spatial;
render_mode unshaded, cull_disabled, blend_add, depth_draw_never, fog_disabled, shadows_disabled;
uniform float k = 1.0;
void fragment() {
	float r = length(UV - 0.5) * 2.0;
	float f = 0.82 + 0.18 * sin(TIME * 13.0) * sin(TIME * 7.3 + 1.7);
	ALBEDO = vec3(1.0, 0.45, 0.12) * pow(max(1.0 - r, 0.0), 2.2) * 0.55 * k * f;
}
"""
static var _flame_mat: ShaderMaterial
static var _glow_mat: ShaderMaterial
static var _noise: Texture2D
static var _puff: Texture2D
static var _flame_tex: Texture2D
static var count := 0              ## для проверок: огней на локации

var light: OmniLight3D
var _e0 := 1.0
var _t := 0.0


static func _mats() -> void:
	if _flame_mat != null:
		return
	_noise = load(NOISE)
	var sh := Shader.new()
	sh.code = FLAME
	_flame_mat = ShaderMaterial.new()
	_flame_mat.shader = sh
	_flame_mat.set_shader_parameter("noise", _noise)
	# прозрачное рисуется по удалению от камеры: пятно «вытертого асфальта» под костром (ULGroundDetail.patches)
	# ложилось поверх пламени (оно глубину не пишет) и прятало его — огонь, отсвет, искры и дым рисуются после
	# покрытий земли и наклеек
	_flame_mat.render_priority = 20
	var sg := Shader.new()
	sg.code = GLOW
	_glow_mat = ShaderMaterial.new()
	_glow_mat.shader = sg
	_glow_mat.render_priority = 19
	# мягкий клуб дыма: круглое пятно с рваным краем
	var n := 64
	var im := Image.create(n, n, false, Image.FORMAT_RGBA8)
	var rng := RandomNumberGenerator.new()
	rng.seed = 5
	var fn := FastNoiseLite.new()
	fn.frequency = 0.09
	for y in n:
		for x in n:
			var p := Vector2(x + 0.5, y + 0.5) / n - Vector2(0.5, 0.5)
			var r := p.length() * 2.0 + fn.get_noise_2d(x, y) * 0.35
			var a := clampf(1.0 - r, 0.0, 1.0)
			im.set_pixel(x, y, Color(1, 1, 1, a * a * (3.0 - 2.0 * a)))
	_puff = ImageTexture.create_from_image(im)
	# язык пламени: капля, острая вверх, мягкий край
	var fl := Image.create(n, n, false, Image.FORMAT_RGBA8)
	for y in n:
		for x in n:
			var u := (x + 0.5) / n - 0.5
			var v := (y + 0.5) / n                       # 0 — верх, 1 — низ
			var w := 0.5 * pow(clampf(v, 0.0, 1.0), 0.7) * (1.0 - smoothstep(0.75, 1.0, v) * 0.6)
			var a := 1.0 - smoothstep(w * 0.55, w, absf(u))
			a *= smoothstep(0.0, 0.25, v) * (1.0 - smoothstep(0.9, 1.0, v))
			fl.set_pixel(x, y, Color(1, 1, 1, clampf(a, 0.0, 1.0)))
	_flame_tex = ImageTexture.create_from_image(fl)


const CAMP := "res://assets/world/campfire/campfire.glb"
const EMBERS := """shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled, shadows_disabled;
// угли и зола в кострище: тёмная зола, по ней тлеющие трещины — пульсируют
uniform sampler2D noise : filter_linear, repeat_enable;
void fragment() {
	vec2 c = UV - 0.5;
	float r = length(c) * 2.0;
	float n = texture(noise, UV * 1.7).r;
	float n2 = texture(noise, UV * 4.3 + vec2(TIME * 0.03, 0.0)).r;
	float glow = smoothstep(0.55, 0.8, n2) * (1.0 - smoothstep(0.35, 0.95, r)) * (0.65 + 0.35 * sin(TIME * 3.0 + n * 9.0));
	vec3 ash = mix(vec3(0.05, 0.045, 0.04), vec3(0.16, 0.15, 0.14), n);
	ALBEDO = ash + vec3(1.0, 0.36, 0.06) * glow * 1.6;
	ALPHA = 1.0 - smoothstep(0.85, 1.0, r);
	if (ALPHA < 0.5) { discard; }
}
"""


## Костёр целиком: каменное кострище с шалашом поленьев (модель, tools/campfire_build.py), угли и зола внутри,
## пламя над поленьями. at — середина кострища на земле.
static func camp(parent: Node, at: Vector3) -> ULFire:
	_mats()
	if ResourceLoader.exists(CAMP):
		var m := (load(CAMP) as PackedScene).instantiate() as Node3D
		m.position = at
		m.rotation.y = 0.7
		parent.add_child(m)
		var ash := MeshInstance3D.new()
		var pm := PlaneMesh.new()
		pm.size = Vector2(0.95, 0.95)
		ash.mesh = pm
		var sh := Shader.new()
		sh.code = EMBERS
		var am := ShaderMaterial.new()
		am.shader = sh
		am.set_shader_parameter("noise", _noise)
		ash.material_override = am
		ash.position = at + Vector3.UP * 0.06
		ash.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		parent.add_child(ash)
	return make(parent, at + Vector3.UP * 0.1, 0.8, 1.0)


## огонь размером size (1 — костёр, 0,55 — в бочке) в точке at (основание пламени)
static func make(parent: Node, at: Vector3, size := 1.0, fw := 1.0) -> ULFire:
	_mats()
	var f := ULFire.new()
	f.name = "Fire"
	f.position = at                       # в системе родителя: локация строится до того, как попадёт в сцену
	f.size = size
	f.flame_w = fw
	parent.add_child(f)
	if not f.is_inside_tree():
		# локация ещё не в сцене: сетки пламени, созданные до входа, в кадре не рисовались — части огня
		# добавляются, когда огонь попадёт в сцену
		f.tree_entered.connect(f._build, CONNECT_ONE_SHOT)
	else:
		f._build()
	count += 1
	return f


var size := 1.0
var flame_w := 1.0                 ## ширина языков к высоте (костёр — уже: видны поленья)


func _build() -> void:
	var f := self
	var at := position
	# пламя — частицами (как в мобильных выживалках): мягкие языки поднимаются, сужаются и гаснут; ядро —
	# жёлто-белое, края — оранжевые, верх — тёмно-красный с дымом. Плоские скрещённые квадраты с камеры сверху
	# смотрелись столбом.
	f.add_child(_flame(size, flame_w))
	# отсвет на земле
	var g := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2.ONE * 5.0 * size
	g.mesh = pm
	g.material_override = _glow_mat
	g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	g.visibility_range_end = FAR
	f.add_child(g)
	g.position = Vector3(0, (0.0 if size >= 0.8 else -0.86) + 0.04, 0)   # у бочки — на земле под ней
	f.add_child(_embers(size))
	f.add_child(_smoke(size, Color(0.46, 0.45, 0.43, 0.22), 1.5 * size))
	if ULSettings.gfx >= 1:
		f.light = OmniLight3D.new()
		f.light.light_color = Color(1.0, 0.6, 0.3)
		f.light.light_energy = 1.4 * size
		f.light.omni_range = 7.0 * size
		f.light.position = Vector3(0, 0.9 * size, 0)
		f.light.shadow_enabled = false
		f.light.distance_fade_enabled = true
		f.light.distance_fade_begin = 30.0
		f.light.distance_fade_length = 10.0
		f._e0 = f.light.light_energy
		f.add_child(f.light)


func _process(delta: float) -> void:
	if light == null:
		set_process(false)
		return
	_t += delta
	light.light_energy = _e0 * (0.82 + 0.12 * sin(_t * 13.0) * sin(_t * 7.3 + 1.7) + 0.06 * sin(_t * 23.0))


static func _flame(size: float, fw: float) -> CPUParticles3D:
	var p := CPUParticles3D.new()
	p.amount = int(26 * size) + 10
	p.lifetime = 0.75
	p.preprocess = 1.0
	p.position = Vector3(0, 0.08 * size, 0)
	p.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	p.emission_sphere_radius = 0.22 * size * fw
	p.direction = Vector3.UP
	p.spread = 10.0
	p.gravity = Vector3(0, 1.2, 0)
	p.initial_velocity_min = 0.5 * size + 0.3
	p.initial_velocity_max = 1.1 * size + 0.4
	p.scale_amount_min = 0.8
	p.scale_amount_max = 1.25
	var cur := Curve.new()
	cur.add_point(Vector2(0, 0.7))
	cur.add_point(Vector2(0.25, 1.0))
	cur.add_point(Vector2(1, 0.15))
	p.scale_amount_curve = cur
	var gr := Gradient.new()
	gr.offsets = PackedFloat32Array([0.0, 0.3, 0.7, 1.0])
	gr.colors = PackedColorArray([Color(1.0, 0.93, 0.6, 0.95), Color(1.0, 0.62, 0.15, 0.9), Color(0.85, 0.22, 0.04, 0.55), Color(0.3, 0.06, 0.02, 0.0)])
	p.color_ramp = gr
	var q := QuadMesh.new()
	q.size = Vector2(0.55, 0.7) * size
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	m.vertex_color_use_as_albedo = true
	m.albedo_texture = _flame_tex
	m.render_priority = 20
	q.material = m
	p.mesh = q
	p.visibility_range_end = FAR
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return p


static func _embers(size: float) -> CPUParticles3D:
	var p := CPUParticles3D.new()
	p.amount = int(12 * size) + 4
	p.lifetime = 1.6
	p.position = Vector3(0, 0.5 * size, 0)
	p.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	p.emission_sphere_radius = 0.3 * size
	p.direction = Vector3.UP
	p.spread = 25.0
	p.gravity = Vector3(0, 0.6, 0)
	p.initial_velocity_min = 0.8
	p.initial_velocity_max = 1.9
	p.tangential_accel_min = -1.5
	p.tangential_accel_max = 1.5
	p.scale_amount_min = 0.6
	p.scale_amount_max = 1.2
	var q := QuadMesh.new()
	q.size = Vector2(0.05, 0.05)
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	m.vertex_color_use_as_albedo = true
	m.render_priority = 21
	q.material = m
	p.mesh = q
	var gr := Gradient.new()
	gr.set_color(0, Color(1.0, 0.75, 0.3))
	gr.set_color(1, Color(0.6, 0.1, 0.0))
	p.color_ramp = gr
	p.visibility_range_end = FAR
	return p


static func _smoke(size: float, col: Color, height: float) -> CPUParticles3D:
	_mats()
	var sm := CPUParticles3D.new()
	sm.amount = int(10 * size) + 4
	sm.lifetime = 4.5
	sm.position = Vector3(0, height, 0)
	sm.direction = Vector3(0.2, 1, 0.1)
	sm.spread = 12.0
	sm.gravity = Vector3(0.18, 0.25, 0.05)
	sm.initial_velocity_min = 0.8
	sm.initial_velocity_max = 1.4
	sm.scale_amount_min = 1.0 * size
	sm.scale_amount_max = 1.9 * size
	var cur := Curve.new()
	cur.add_point(Vector2(0, 0.3))
	cur.add_point(Vector2(1, 1.9))
	sm.scale_amount_curve = cur
	var gr := Gradient.new()
	gr.set_color(0, col)
	gr.set_color(1, Color(minf(col.r * 1.4, 0.8), minf(col.g * 1.4, 0.8), minf(col.b * 1.4, 0.8), 0.0))
	sm.color_ramp = gr
	var pq := QuadMesh.new()
	pq.size = Vector2.ONE
	var pmat := StandardMaterial3D.new()
	pmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	pmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	# цвет частиц (color_ramp) у дыма в этом отрисовщике давал чёрный непрозрачный ком — цвет постоянный, тает дым
	# размером (кривая) и прозрачностью текстуры
	pmat.albedo_color = col
	pmat.render_priority = 21
	pmat.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	pmat.albedo_texture = _puff
	pq.material = pmat
	sm.mesh = pq
	sm.visibility_range_end = FAR
	sm.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return sm


## дым из печной трубы (без пламени): светлее и реже
static func smoke(parent: Node, at: Vector3) -> void:
	var s := _smoke(0.8, Color(0.55, 0.55, 0.55, 0.3), 0.0)
	s.amount = 7
	s.lifetime = 6.0
	s.position = at
	parent.add_child(s)


## Горящие бочки у построек (2–3 на локацию, места всегда одни) и дым из печных труб; лужи там, где их не было
static func populate(world: Node3D, place: String, span: float) -> void:
	count = 0
	if not on:
		return
	_mats()
	var blds: Array = []
	for n in world.find_children("*", "Node3D", true, false):
		if n is ULBlock and (n as ULBlock).style != "cellar":
			blds.append(n)
	var rng := RandomNumberGenerator.new()
	rng.seed = hash("fire|" + place)
	var space := world.get_world_3d().direct_space_state
	var barrel: PackedScene = load("res://assets/world/ph_barrel.glb") if ResourceLoader.exists("res://assets/world/ph_barrel.glb") else null
	var want := clampi(blds.size() / 3, 1, 3) if not blds.is_empty() else 0
	var tries := 0
	var made := 0
	while made < want and tries < 40 and barrel != null:
		tries += 1
		var b: ULBlock = blds[rng.randi() % blds.size()]
		var r := b.rect.grow(rng.randf_range(1.6, 3.0))
		var corners := [r.position, Vector2(r.end.x, r.position.y), r.end, Vector2(r.position.x, r.end.y)]
		var c: Vector2 = corners[rng.randi() % 4]
		var p := Vector3(c.x, 0, c.y)
		var bad := false
		for ob in blds:
			if (ob as ULBlock).rect.grow(0.8).has_point(c):
				bad = true
		for d in b.entrances:
			if Vector2((d[0] as Vector3).x - c.x, (d[0] as Vector3).z - c.y).length() < 3.0:
				bad = true
		if bad:
			continue
		var hit := space.intersect_ray(PhysicsRayQueryParameters3D.create(p + Vector3.UP * 3.0, p + Vector3.DOWN * 2.0))
		if hit.is_empty() or absf((hit.position as Vector3).y) > 0.4:
			continue
		p.y = (hit.position as Vector3).y
		var m := barrel.instantiate() as Node3D
		world.add_child(m)
		m.global_position = p
		m.rotation.y = rng.randf() * TAU
		m.scale = Vector3.ONE * 0.9
		var body := StaticBody3D.new()
		var cs := CollisionShape3D.new()
		var cyl := CylinderShape3D.new()
		cyl.radius = 0.32
		cyl.height = 0.9
		cs.shape = cyl
		cs.position = Vector3.UP * 0.45
		body.add_child(cs)
		world.add_child(body)
		body.global_position = p
		make(world, p + Vector3.UP * 0.86, 0.55)
		made += 1
		print("[fire] горящая бочка: %.1f, %.1f" % [p.x, p.z])
	# лужи там, где их ещё нет (коровник и хутор ставят свои): не у построек, на ровной земле
	if place not in ["cowshed", "khutor", "home"] and not place.begins_with("externals"):
		var pr := RandomNumberGenerator.new()
		pr.seed = hash("puddles|" + place)
		ULGroundDetail.puddles(world, func(q: Vector3) -> bool:
			for ob in blds:
				if (ob as ULBlock).rect.grow(2.5).has_point(Vector2(q.x, q.z)):
					return false
			if pr.randf() > 0.3:
				return false
			var h := space.intersect_ray(PhysicsRayQueryParameters3D.create(q + Vector3.UP * 3.0, q + Vector3.DOWN * 2.0))
			return not h.is_empty() and absf((h.position as Vector3).y) < 0.15, span, hash("pud|" + place), int(span * span / 900.0), _noise)
	# дым из печных труб (хутор): у половины домов топят
	for b in blds:
		for md in (b as ULBlock).models:
			if String(md[0]) == "kh_chimney" and rng.randf() < 0.5:
				var sz: Vector3 = md[3]
				smoke(world, (md[1] as Vector3) + Vector3.UP * (sz.y + 0.1))


static var on := true              ## --as-nofire — без горящих бочек и дыма (сравнение)
