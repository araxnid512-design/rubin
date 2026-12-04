class_name BCCharacter
extends Node3D
## Внешний вид персонажа BunkerCore: модель со скелетом, библиотека клипов (BCAnimSet), дерево анимаций
## (AnimationTree) и постановка стоп (BCFootIK).
##   передвижение — стойка ↔ движение плавным весом (без скачка позы), внутри движения — смешение walk / run
##                  по скорости (м/с) с выравниванием фаз шага: клипы приведены к общей шкале «1 с = 1 двойной шаг»
##                  (custom timeline), начинаются с постановки левой стопы, темп подбирается так, чтобы длина шага
##                  смешанной позы совпадала со скоростью тела (без скольжения стоп);
##   присед       — отдельное смешение crouch_idle / crouch_walk, плавно вместо стоя;
##   действие     — разовый клип поверх всего (дверь, терминал, удар, попадание …);
##   поза         — удерживаемая поза (сидит, лежит, боевая стойка, мёртв).

signal action_finished(name: String)

@export var model_path := "res://assets/models/hero.glb"
@export var anim_set := "res://assets/anim/hero"
var anim_cfg := BCAnimSet.CONFIG              ## описание клипов (у врагов — своё: data/anim_enemy.json)
@export var height := 1.8

var model: Node3D
var skel: Skeleton3D
var ap: AnimationPlayer
var tree: AnimationTree
var ik: BCFootIK
var info := {}          ## клип → {len, speed, loop, blend, rate, lock}
var scale_k := 1.0
var yaw_offset := 0.0           ## поворот модели, чтобы её «вперёд» совпало с +Z узла
var _action := ""
var _action_t := 0.0
var _pose := ""
var _speeds := {}
var _dir_sp := {}               ## родные скорости клипов шага по направлениям
var has_dir := false            ## есть все четыре клипа для шага в любую сторону
var dir_w := 0.0                ## вес шага «в сторону взгляда» (0 — обычное передвижение)
var dir_pos := Vector2.ZERO     ## куда идёт относительно взгляда: x — влево (+) / вправо (−), y — вперёд (+) / назад (−)
var _speed := 0.0
var _crouch := 0.0
var _crouch_t := 0.0
var _move_w := 0.0              ## вес «движение» против «стойка» (сглаженный)
var _slot := "a"                ## слот разового действия (два — для плавной смены действий)
var _pose_tw: Tween
var _pose_w := 0.0
var _pose_slot := 0               ## какая ячейка позы сейчас ведущая (pose_anim / pose_anim_b)
var _pose_x := 0.0
var _pose_x_tw: Tween
var _crouch_move_w := 0.0
var _loco_pts: Array = []       ## точки смешения передвижения: [клип, скорость м/с, время двойного шага, длина двойного шага]
var arms: BCArmClear
var limbs: BCLimbAlign
var lite := false               ## упрощённый персонаж (житель, враг): без разворота колен/локтей и рук вне тела
var strike_ik := false          ## у упрощённого персонажа всё же есть «кисть к цели» (враг: лапа на ударе — к герою)
var _active := true
var _near := true               ## житель/враг ближе 12 м к герою — стопы ставятся
var _near_t := 0.0
var _ik_act := false            ## текущее разовое действие разрешает IK стоп ("ik" в конфигурации)
var _ik_pose := true            ## текущая поза разрешает IK стоп
var hands: BCHandIK
var hold: BCWeaponHold          ## хват оружия: обе руки к оружию, пальцы на рукояти
var speed_k := 1.0              ## длина шага против описанной в наборе клипов: у рослого персонажа (главарь 2,25 м) шаг длиннее — без поправки стопы скользят; задать до setup
var alias := {}                 ## свои клипы вместо общих: {"run": "boss_pistol_run"} — задать до setup
var extra_build := ""           ## свои клипы по ключевым позам сверх набора: "infected" — заражённый (BCPoseBuilder.install_extra); задать до setup
var ground: BCGroundClamp       ## лежащее тело — на полу (клипы с пометкой "ground")
var probe: BCProbe              ## итоговая поза для проверок
var pose_report := []           ## замеры кисти в построенных ударах
var built_poses := true         ## стойки и удары — построенные (false — клипы Tripo как есть)
var simple := false             ## упрощённый персонаж (враг): без поправок рук и ног, только стопы
var fx_cfg := {}                ## настройки генератора мелких движений существа (BCCreatureFx): пальцы, дыхание, пасть
var fx: BCCreatureFx
var stand_clamp := false        ## всегда держать нижнюю стопу на полу (движения по описанию записаны с неточной высотой таза)
var _gw := 0.0
var ragdoll: BCRagdoll           ## тело на физике после гибели (BCRagdoll); готовится в prepare_ragdoll
## Клипы под оружие (набор Mesh2Motion, CC0; anim_clips.json → arm_sets): с длинным стволом в руках стойка, шаг и
## бег — свои клипы (ветка «arm» дерева), стойки прицела и покоя — тоже, перезарядка — клип поверх верхней части
## тела. Набор выбирается сам по оружию в руках (hold); у персонажа со своими клипами (alias — главарь) выключен.
var arm_sets := {}
var arm_kind := ""                 ## набор сейчас: "" — без оружия (или убрано, холодное), "rifle", "pistol"
var _arm_w := 0.0                  ## вес ветки передвижения с длинным стволом
var _arm_pts: Array = []           ## её точки смешения (как _loco_pts)
var _arm_loco := false             ## ветка построена
var _pose_req := ""                ## поза, которую просили (set_pose); в дерево идёт клип набора под оружие, если он есть
var _dir_run: AnimationNodeAnimation
var _dir_run_sp := 0.0
var _rl_on := false                ## идёт клип перезарядки
var _rl_t := 0.0
static var _lib_cache := {}     ## «модель|набор|построенные» → {lib, info, report}


func setup(path := "", set_dir := "") -> void:
	if path != "":
		model_path = path
	if set_dir != "":
		anim_set = set_dir
	for c in get_children():
		c.queue_free()
	var sc: PackedScene = load(model_path)
	model = sc.instantiate()
	add_child(model)
	skel = model.find_children("*", "Skeleton3D", true, false)[0] if model.find_children("*", "Skeleton3D", true, false).size() > 0 else null
	if skel == null:
		push_error("BCCharacter: в модели нет скелета " + model_path)
		return
	# рост — по габариту сетки
	var aabb := _mesh_aabb(model)
	scale_k = height / maxf(aabb.size.y, 0.01)
	model.scale = Vector3.ONE * scale_k
	model.position.y = -aabb.position.y * scale_k
	for mi in model.find_children("*", "MeshInstance3D", true, false):
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	# собственный AnimationPlayer (у модели свой может быть — отключаем)
	for old in model.find_children("*", "AnimationPlayer", true, false):
		old.active = false
	ap = AnimationPlayer.new()
	ap.name = "BCAnim"
	model.add_child(ap)
	ap.root_node = ap.get_path_to(model)
	# библиотека клипов — одна на модель: второй такой же персонаж (ещё один заражённый) берёт готовую
	var key := "%s|%s|%s|%s|%s" % [model_path, anim_set, built_poses, anim_cfg, extra_build]
	var cached: bool = _lib_cache.has(key)
	var built: Dictionary = _lib_cache[key] if cached else BCAnimSet.build(skel, model, BCAnimSet.load_config(anim_cfg), scale_k, anim_set)
	info = built.info
	ap.add_animation_library("bc", built.lib)
	arm_sets = {}
	if alias.is_empty() and not built.has("arm_sets"):
		built["arm_sets"] = BCAnimSet.load_config(anim_cfg).get("arm_sets", {})
	if alias.is_empty() and OS.get_environment("UL_ARM_CLIPS") != "0":      # UL_ARM_CLIPS=0 — как было (для снимков «до»)
		arm_sets = built.arm_sets
	arm_kind = ""
	_arm_w = 0.0
	_rl_on = false
	# «вперёд» модели — по направлению шага в клипе ходьбы: поворачиваем модель так, чтобы шаг шёл по +Z узла
	var fwd: Vector3 = info.walk.dir if info.has("walk") and info.walk.dir != Vector3.ZERO else Vector3.BACK
	yaw_offset = atan2(fwd.x, fwd.z)
	model.rotation.y = -yaw_offset
	# хват оружия создаётся раньше: его расчёт рук нужен построителю поз
	hold = BCWeaponHold.new()
	hold.name = "WeaponHold"
	skel.add_child(hold)
	hold.setup(1.0 / scale_k, Basis(Vector3.UP, yaw_offset) * Vector3.BACK)
	if cached:
		pose_report = built.get("report", [])
	elif built_poses:
		# стойки и удары по анатомическим правилам — вместо клипов Tripo (те остаются как «имя_tripo»)
		var pb := BCPoseBuilder.new(self)
		pb.install(built.lib, info)
		pose_report = pb.report
		built["report"] = pose_report
	if not cached and extra_build != "":
		# клипы этого вида по ключевым позам (стойка, бег, удары) — в ту же библиотеку, общую на всех таких же
		BCPoseBuilder.new(self).install_extra(built.lib, info, extra_build)
	_lib_cache[key] = built
	_build_tree()
	# порядок модификаторов: стопы (IK, фиксация) → разворот колен/локтей → руки вне тела → кисть к цели.
	# Житель и враг (родитель — BCNpc) — упрощённо: только стопы, и те — рядом с героем (ближе 12 м)
	lite = simple
	limbs = null
	arms = null
	hands = null
	ground = BCGroundClamp.new()
	ground.name = "GroundClamp"
	skel.add_child(ground)
	ground.floor_y = -model.position.y / scale_k
	ground.measure_rest.call_deferred()
	ik = BCFootIK.new()
	ik.name = "FootIK"
	skel.add_child(ik)
	if not lite:
		limbs = BCLimbAlign.new()
		limbs.name = "LimbAlign"
		skel.add_child(limbs)
		# руки не уходят в туловище и бёдра (объёмная куртка); кисть — к ручке / пульту при взаимодействии
		arms = BCArmClear.new()
		arms.name = "ArmClear"
		skel.add_child(arms)
		arms.setup_model(model_path, model)     # разбор сетки — один раз на модель (кеш по пути)
		hands = BCHandIK.new()
		hands.name = "HandIK"
		skel.add_child(hands)
	elif strike_ik:
		# враг: из поправок — только «кисть к цели», чтобы лапа на ударе доставала до героя; не хватает руки —
		# корпус подаётся в удар (до 35°)
		hands = BCHandIK.new()
		hands.name = "HandIK"
		hands.lean_max = 35.0
		hands.tip = true                       # когти — на тело героя, а не в него
		hands.head_lean_max = 55.0             # укус: корпус и грудь подаются к герою,
		hands.head_lunge = 0.3                 # а если туловища не хватает — всё тело рывком до 30 см
		skel.add_child(hands)
	fx = null
	if not fx_cfg.is_empty():
		fx = BCCreatureFx.new()
		fx.name = "CreatureFx"
		skel.add_child(fx)
		fx.claw = float(fx_cfg.get("claw", 0.5))
		fx.twitch = float(fx_cfg.get("twitch", 0.12))
		fx.breath = float(fx_cfg.get("breath", 0.015))
		if fx_cfg.has("mouth"):
			fx.mouth_setup(model, model_path, Basis(Vector3.UP, yaw_offset) * Vector3.BACK, fx_cfg.mouth)
	skel.move_child(hold, -1)                 # хват — после остальных поправок
	probe = BCProbe.new()
	probe.name = "Probe"
	skel.add_child(probe)
	_ik_act = false
	_ik_pose = true
	set_active(_active)


func _mesh_aabb(n: Node) -> AABB:
	var out := AABB()
	var first := true
	for mi in n.find_children("*", "MeshInstance3D", true, false):
		var a: AABB = mi.get_aabb()
		var xf: Transform3D = n.global_transform.affine_inverse() * mi.global_transform if mi.is_inside_tree() else mi.transform
		a = xf * a
		out = a if first else out.merge(a)
		first = false
	return out


func has_clip(n: String) -> bool:
	# "off": клип есть в библиотеке (лаборатория его проверяет), но игра его сама не запускает
	return info.has(n) and not info[n].get("off", false)


func clip_len(n: String) -> float:
	return info[n].len / maxf(info[n].rate, 0.01) if info.has(n) else 0.0


func _anim(n: String) -> AnimationNodeAnimation:
	var a := AnimationNodeAnimation.new()
	var an: String = String(alias.get(n, n)) if info.has(String(alias.get(n, n))) else n
	a.animation = "bc/" + (an if info.has(an) else "idle")
	# цикл шага → общая шкала: 1 с шкалы = 1 двойной шаг (фаза уже выровнена в BCAnimSet)
	if info.has(an) and float(info[an].strides) > 0.0:
		a.use_custom_timeline = true
		a.timeline_length = float(info[an].strides)
		a.stretch_time_scale = true
		a.loop_mode = Animation.LOOP_LINEAR
	return a


func _build_tree() -> void:
	tree = AnimationTree.new()
	tree.name = "Tree"
	model.add_child(tree)
	tree.anim_player = tree.get_path_to(ap)
	tree.root_node = tree.get_path_to(model)
	var bt := AnimationNodeBlendTree.new()
	# передвижение стоя: точки — по родным скоростям клипов (только по возрастанию скорости)
	var loco := AnimationNodeBlendSpace1D.new()
	loco.min_space = 0.0
	loco.max_space = 8.0
	loco.sync = true
	_speeds = {"idle": 0.0}
	_loco_pts = _loco_points(loco, {}, _speeds)
	if _loco_pts.is_empty():
		loco.add_blend_point(_anim("idle"), 0.0)
	bt.add_node("loco", loco, Vector2(0, 0))
	var loco_ts := AnimationNodeTimeScale.new()
	bt.add_node("loco_ts", loco_ts, Vector2(200, 0))
	bt.connect_node("loco_ts", 0, "loco")
	# стойка ↔ движение: отдельный вес, сглаженный во времени (раньше точка смешения прыгала 0 → шаг за кадр)
	bt.add_node("idle_anim", _anim("idle"), Vector2(0, -150))
	var mv := AnimationNodeBlend2.new()
	bt.add_node("move", mv, Vector2(300, -50))
	bt.connect_node("move", 0, "idle_anim")
	bt.connect_node("move", 1, "loco_ts")
	# то же с длинным стволом в руках (клипы набора под оружие): своя стойка, шаг и бег; вес ветки — _arm_w
	var stand_node := "move"
	var rs: Dictionary = arm_sets.get("rifle", {})
	_arm_loco = false
	if rs.has("walk") and rs.has("run") and info.has(String(rs.walk)) and info.has(String(rs.run)) and info.has(String(rs.get("idle", ""))):
		var loco_a := AnimationNodeBlendSpace1D.new()
		loco_a.min_space = 0.0
		loco_a.max_space = 8.0
		loco_a.sync = true
		_arm_pts = _loco_points(loco_a, rs, {})
		bt.add_node("loco_a", loco_a, Vector2(0, -400))
		bt.add_node("loco_a_ts", AnimationNodeTimeScale.new(), Vector2(200, -400))
		bt.connect_node("loco_a_ts", 0, "loco_a")
		bt.add_node("idle_a", _anim(String(rs.idle)), Vector2(0, -550))
		bt.add_node("move_a", AnimationNodeBlend2.new(), Vector2(300, -450))
		bt.connect_node("move_a", 0, "idle_a")
		bt.connect_node("move_a", 1, "loco_a_ts")
		bt.add_node("arm_blend", AnimationNodeBlend2.new(), Vector2(350, -250))
		bt.connect_node("arm_blend", 0, "move")
		bt.connect_node("arm_blend", 1, "move_a")
		stand_node = "arm_blend"
		_arm_loco = true
	# присед
	var cr := AnimationNodeBlendSpace1D.new()
	cr.min_space = 0.0
	cr.max_space = 3.0
	cr.sync = true
	var csp := 1.0
	if info.has("crouch_walk"):
		csp = (info.crouch_walk.speed if info.crouch_walk.speed > 0.1 else 1.0) * speed_k
		cr.add_blend_point(_anim("crouch_walk"), csp)
	else:
		cr.add_blend_point(_anim("crouch_idle" if info.has("crouch_idle") else "idle"), 0.0)
	_speeds["crouch_walk"] = csp
	bt.add_node("crouch", cr, Vector2(0, 200))
	var cr_ts := AnimationNodeTimeScale.new()
	bt.add_node("crouch_ts", cr_ts, Vector2(200, 200))
	bt.connect_node("crouch_ts", 0, "crouch")
	bt.add_node("crouch_idle_anim", _anim("crouch_idle" if info.has("crouch_idle") else "idle"), Vector2(0, 350))
	var cmv := AnimationNodeBlend2.new()
	bt.add_node("crouch_move", cmv, Vector2(300, 250))
	bt.connect_node("crouch_move", 0, "crouch_idle_anim")
	bt.connect_node("crouch_move", 1, "crouch_ts")
	var cb := AnimationNodeBlend2.new()
	bt.add_node("crouch_blend", cb, Vector2(400, 100))
	bt.connect_node("crouch_blend", 0, stand_node)
	bt.connect_node("crouch_blend", 1, "crouch_move")
	# шаг в любую сторону относительно взгляда (прицельное движение): вперёд — бег, назад — шаг назад, вбок —
	# шаг боком; промежуточные направления — смесь соседних. Темп шага подстраивается под скорость.
	var ds := AnimationNodeBlendSpace2D.new()
	ds.min_space = Vector2(-1, -1)
	ds.max_space = Vector2(1, 1)
	ds.sync = true
	_dir_sp = {}
	for pt in [["run", Vector2(0, 1)], ["walk_back", Vector2(0, -1)], ["strafe_left", Vector2(1, 0)], ["strafe_right", Vector2(-1, 0)]]:
		if info.has(pt[0]):
			var da := AnimationNodeAnimation.new()
			da.animation = "bc/" + String(pt[0])
			ds.add_blend_point(da, pt[1])
			_dir_sp[pt[0]] = (float(info[pt[0]].speed) if float(info[pt[0]].speed) > 0.1 else 1.6) * speed_k
			if String(pt[0]) == "run":
				_dir_run = da
				_dir_run_sp = _dir_sp["run"]
	has_dir = _dir_sp.size() == 4
	if not has_dir:
		ds.add_blend_point(_anim("idle"), Vector2.ZERO)
	bt.add_node("dir_space", ds, Vector2(300, 400))
	var dts := AnimationNodeTimeScale.new()
	bt.add_node("dir_ts", dts, Vector2(400, 400))
	bt.connect_node("dir_ts", 0, "dir_space")
	var db := AnimationNodeBlend2.new()
	bt.add_node("dir_blend", db, Vector2(500, 200))
	bt.connect_node("dir_blend", 0, "crouch_blend")
	bt.connect_node("dir_blend", 1, "dir_ts")
	# удерживаемая поза
	var pose := AnimationNodeAnimation.new()
	pose.animation = "bc/idle"
	bt.add_node("pose_anim", pose, Vector2(400, 300))
	# вторая ячейка позы: смена одной удерживаемой позы на другую (стойка с оружием → прицел → покой) идёт
	# плавным переходом между ячейками, а не скачком
	var pose2 := AnimationNodeAnimation.new()
	pose2.animation = "bc/idle"
	bt.add_node("pose_anim_b", pose2, Vector2(400, 420))
	var px := AnimationNodeBlend2.new()
	bt.add_node("pose_x", px, Vector2(500, 340))
	bt.connect_node("pose_x", 0, "pose_anim")
	bt.connect_node("pose_x", 1, "pose_anim_b")
	var pb := AnimationNodeBlend2.new()
	bt.add_node("pose_blend", pb, Vector2(600, 150))
	bt.connect_node("pose_blend", 0, "dir_blend")
	bt.connect_node("pose_blend", 1, "pose_x")
	# разовое действие — два слота поверх позы: новое действие во время старого запускается в свободном слоте,
	# старое плавно уходит (иначе повторный запуск OneShot обрывал клип и начинал новый с кадра 0 — рывок)
	var below := "pose_blend"
	if not arm_sets.is_empty():
		# Перезарядка — клип набора под оружие поверх верхней части тела (от поясницы вверх): ноги в это время
		# идут, бегут или сидят за укрытием как шли. Темп — под длительность перезарядки этого оружия (см. _arm_tick)
		var ra := AnimationNodeAnimation.new()
		ra.animation = "bc/idle"
		bt.add_node("rl_anim", ra, Vector2(600, 0))
		bt.add_node("rl_ts", AnimationNodeTimeScale.new(), Vector2(700, 0))
		bt.connect_node("rl_ts", 0, "rl_anim")
		var ro := AnimationNodeOneShot.new()
		ro.fadein_time = 0.2
		ro.fadeout_time = 0.25
		ro.fadein_curve = _ease_curve()
		ro.fadeout_curve = _ease_curve()
		ro.filter_enabled = true
		var sp := String(model.get_path_to(skel))
		var waist := skel.find_bone("Waist")
		for b in skel.get_bone_count():
			var x := b
			while x >= 0 and x != waist:
				x = skel.get_bone_parent(x)
			if x == waist and waist >= 0:
				ro.set_filter_path(NodePath("%s:%s" % [sp, skel.get_bone_name(b)]), true)
		bt.add_node("rl_shot", ro, Vector2(800, 100))
		bt.connect_node("rl_shot", 0, below)
		bt.connect_node("rl_shot", 1, "rl_ts")
		below = "rl_shot"
	for sl in ["a", "b"]:
		var act := AnimationNodeAnimation.new()
		act.animation = "bc/idle"
		bt.add_node("act_anim_" + sl, act, Vector2(600, 350 if sl == "a" else 500))
		var act_ts := AnimationNodeTimeScale.new()
		bt.add_node("act_ts_" + sl, act_ts, Vector2(750, 350 if sl == "a" else 500))
		bt.connect_node("act_ts_" + sl, 0, "act_anim_" + sl)
		var os := AnimationNodeOneShot.new()
		os.fadein_time = 0.18
		os.fadeout_time = 0.22
		os.fadein_curve = _ease_curve()
		os.fadeout_curve = _ease_curve()
		bt.add_node("action_" + sl, os, Vector2(900, 150 if sl == "a" else 300))
		bt.connect_node("action_" + sl, 0, below)
		bt.connect_node("action_" + sl, 1, "act_ts_" + sl)
		below = "action_" + sl
	bt.connect_node("output", 0, below)
	tree.tree_root = bt
	tree.active = true


## точки смешения передвижения в loco: ходьба, бег (names — свои клипы вместо общих: набор под оружие);
## возвращает [клип, скорость м/с, время двойного шага, длина двойного шага, есть разметка шага]
func _loco_points(loco: AnimationNodeBlendSpace1D, names: Dictionary, speeds: Dictionary) -> Array:
	var pts := []
	var last := 0.0
	for k in ["walk", "run", "sprint"]:
		var nk := String(names.get(k, k))
		if not info.has(nk) or (not names.is_empty() and not names.has(k)):
			continue
		# свой клип вместо общего — со своей скоростью и разметкой шага
		var ak: String = String(alias.get(nk, nk)) if info.has(String(alias.get(nk, nk))) else nk
		var sp: float = (info[ak].speed if info[ak].speed > 0.1 else {"walk": 1.3, "run": 3.6, "sprint": 5.6}[k]) * speed_k
		# точки только по возрастанию скорости: клип, который медленнее предыдущего, не годится как «быстрее»
		if sp <= last + 0.3:
			continue
		last = sp
		speeds[k] = sp
		loco.add_blend_point(_anim(nk), sp)
		var strides: float = info[ak].strides
		var T: float = info[ak].len / strides if strides > 0.0 else info[ak].len
		pts.append([k, sp, T, sp * T, strides > 0.0])
	return pts


## скорость тела (м/с) и присед (0..1); клипы подстраиваются под скорость
func set_motion(speed: float, crouch: float, delta: float) -> void:
	_speed = speed
	_crouch = move_toward(_crouch, crouch, delta / 0.45)
	if tree == null:
		return
	# стойка ↔ движение: вес за ~0.13 с (быстрее отклик на джойстик; в жанре — 0.1–0.25 с)
	var moving := speed > 0.12
	_move_w = move_toward(_move_w, 1.0 if moving else 0.0, delta / 0.13)
	var w := _move_w * _move_w * (3.0 - 2.0 * _move_w)
	tree.set("parameters/move/blend_amount", w)
	var bt := _loco_solve(maxf(speed, 0.05))
	tree.set("parameters/loco/blend_position", bt[0])
	tree.set("parameters/loco_ts/scale", bt[1])
	if _arm_loco:
		tree.set("parameters/move_a/blend_amount", w)
		if _arm_w > 0.0:
			var ba := _loco_solve(maxf(speed, 0.05), _arm_pts)
			tree.set("parameters/loco_a/blend_position", ba[0])
			tree.set("parameters/loco_a_ts/scale", ba[1])
	if ik:
		ik.body_speed = speed
	var csp: float = _speeds.get("crouch_walk", 1.0)
	var cts := clampf(speed / csp, 0.3, 1.8) if speed > 0.1 else 1.0
	_crouch_move_w = move_toward(_crouch_move_w, 1.0 if moving else 0.0, delta / 0.2)
	tree.set("parameters/crouch/blend_position", csp)
	tree.set("parameters/crouch_ts/scale", cts)
	tree.set("parameters/crouch_move/blend_amount", _crouch_move_w * _crouch_move_w * (3.0 - 2.0 * _crouch_move_w))
	tree.set("parameters/crouch_blend/blend_amount", _crouch * _crouch * (3.0 - 2.0 * _crouch))
	if hold != null:
		hold.upright = _crouch * _crouch * (3.0 - 2.0 * _crouch)


## Шаг в сторону local относительно взгляда (x: + влево, y: + вперёд) со скоростью speed, м/с. Пустой вектор —
## вернуться к обычному передвижению. Направление меняется плавно (без рывка при смене стороны), темп клипа —
## по скорости: ноги не скользят.
func set_dir_move(local: Vector2, speed: float, delta: float) -> void:
	if tree == null or not has_dir:
		return
	var on := local.length() > 0.1 and speed > 0.15
	dir_w = move_toward(dir_w, 1.0 if on else 0.0, delta / 0.13)
	if on:
		var t := local.normalized()
		if dir_pos.length() < 0.01:
			dir_pos = t
		else:
			# поворот направления по дуге (через центр идти нельзя — там нет клипа)
			var a := lerp_angle(dir_pos.angle(), t.angle(), 1.0 - exp(-delta * 9.0))
			dir_pos = Vector2.from_angle(a)
		var ax := absf(dir_pos.x)
		var ay := absf(dir_pos.y)
		var s_side: float = _dir_sp["strafe_left" if dir_pos.x > 0.0 else "strafe_right"]
		var s_fb: float = _dir_sp["run" if dir_pos.y > 0.0 else "walk_back"]
		var sp := (ax * s_side + ay * s_fb) / maxf(ax + ay, 0.001)
		tree.set("parameters/dir_ts/scale", clampf(speed / sp, 0.45, 1.7))
		tree.set("parameters/dir_space/blend_position", dir_pos)
	elif dir_w <= 0.0:
		dir_pos = Vector2.ZERO
	tree.set("parameters/dir_blend/blend_amount", dir_w * dir_w * (3.0 - 2.0 * dir_w))


## точка смешения и темп передвижения для скорости v. Между соседними клипами (скорость v_i, двойной шаг
## длиной L_i за время T_i) вес a подбирается так, чтобы смешанный шаг ((1−a)L_i + aL_j) за смешанное время
## ((1−a)T_i + aT_j) дал ровно v; темп — 1/T (шкала клипов — «1 с = 1 двойной шаг»).
## Медленнее нижнего клипа — тот же клип медленнее, быстрее верхнего — быстрее.
func _loco_solve(v: float, pts: Array = _loco_pts) -> Array:
	if pts.is_empty():
		return [0.0, 1.0]
	var p0: Array = pts[0]
	var pn: Array = pts[-1]
	if v <= float(p0[1]):
		return [p0[1], (v / float(p0[1])) * (1.0 / float(p0[2]) if p0[4] else 1.0)]
	if v >= float(pn[1]):
		return [pn[1], (v / float(pn[1])) * (1.0 / float(pn[2]) if pn[4] else 1.0)]
	for i in range(pts.size() - 1):
		var A: Array = pts[i]
		var B: Array = pts[i + 1]
		if v > float(B[1]):
			continue
		if not (A[4] and B[4]):
			# без разметки шага — по-старому: линейно по скорости, клип в родном темпе
			return [v, 1.0]
		var Ta: float = A[2]
		var Tb: float = B[2]
		var La: float = A[3]
		var Lb: float = B[3]
		var den := (Lb - La) - v * (Tb - Ta)
		var a := clampf((v * Ta - La) / den, 0.0, 1.0) if absf(den) > 1e-4 else (v - float(A[1])) / (float(B[1]) - float(A[1]))
		var T := lerpf(Ta, Tb, a)
		return [lerpf(A[1], B[1], a), 1.0 / T]
	return [v, 1.0]


## удерживаемая поза (sit_idle, lie_idle, combat_idle, dead …); "" — снять.
## delay — через сколько секунд начать смену (например, после того как разовый клип полностью вошёл):
## иначе поза уходит раньше, чем клип её закрывает, и на мгновение видна стойка (рывок).
func set_pose(n: String, delay := 0.0) -> void:
	_pose_req = n
	# с оружием в руках стойка — клип набора под это оружие (стойка с автоматом, прицел), если он есть
	var mp := String(arm_sets.get(arm_kind, {}).get("poses", {}).get(n, n)) if arm_kind != "" else n
	if mp != n and info.has(mp):
		n = mp
	_pose = n
	_ik_pose = n == "" or (info.has(n) and bool(info[n].get("ik", false)))
	if tree == null:
		return
	if n != "" and info.has(n):
		var cur_node := "pose_anim_b" if _pose_slot == 1 else "pose_anim"
		var pa: AnimationNodeAnimation = tree.tree_root.get_node(cur_node)
		if _pose_w > 0.05 and String(pa.animation) != "bc/" + n:
			# поза уже держится — новая встаёт в свободную ячейку и плавно сменяет прежнюю
			_pose_slot = 1 - _pose_slot
			pa = tree.tree_root.get_node("pose_anim_b" if _pose_slot == 1 else "pose_anim")
			pa.animation = "bc/" + n
			if _pose_x_tw and _pose_x_tw.is_valid():
				_pose_x_tw.kill()
			_pose_x_tw = create_tween()
			_pose_x_tw.tween_method(func(v):
				_pose_x = v
				tree.set("parameters/pose_x/blend_amount", v * v * (3.0 - 2.0 * v)), _pose_x, float(_pose_slot), 0.28)
		else:
			pa.animation = "bc/" + n
	if _pose_tw and _pose_tw.is_valid():
		_pose_tw.kill()
	_pose_tw = create_tween()
	if delay > 0.0:
		_pose_tw.tween_interval(delay)
	_pose_tw.tween_method(func(v):
		_pose_w = v
		tree.set("parameters/pose_blend/blend_amount", v * v * (3.0 - 2.0 * v)), _pose_w, 1.0 if n != "" else 0.0, 0.3)


## разовый клип; возвращает длительность (0 — клипа нет)
func play(n: String, rate := 1.0) -> float:
	if alias.has(n) and info.has(String(alias[n])):
		n = String(alias[n])
	if tree == null or not info.has(n):
		return 0.0
	var other := _slot
	if _action != "":
		_slot = "b" if _slot == "a" else "a"
		# прежнее действие уходит за время смешивания нового
		var o: AnimationNodeOneShot = tree.tree_root.get_node("action_" + other)
		o.fadeout_time = info[n].blend
		tree.set("parameters/action_%s/request" % other, AnimationNodeOneShot.ONE_SHOT_REQUEST_FADE_OUT)
	var aa: AnimationNodeAnimation = tree.tree_root.get_node("act_anim_" + _slot)
	aa.animation = "bc/" + n
	var os: AnimationNodeOneShot = tree.tree_root.get_node("action_" + _slot)
	os.fadein_time = info[n].blend
	os.fadeout_time = info[n].blend
	var r: float = info[n].rate * rate
	_play_r = info[n].rate
	tree.set("parameters/act_ts_%s/scale" % _slot, r)
	tree.set("parameters/action_%s/request" % _slot, AnimationNodeOneShot.ONE_SHOT_REQUEST_FIRE)
	_action = n
	_ik_act = bool(info[n].get("ik", false))
	_action_t = info[n].len / r
	if not _active and (ragdoll == null or not ragdoll.running):
		set_process(true)                     # за кадром: время действия идёт и без движений
	return _action_t


var _play_r := 1.0                ## собственная скорость идущего разового клипа (из набора)


## Сменить скорость идущего разового клипа на ходу (к собственной скорости клипа): замах медленнее, удар — резче,
## отход — как есть. Оставшееся время клипа пересчитывается.
func action_rate(rate: float) -> void:
	if tree == null or _action == "":
		return
	var path := "parameters/act_ts_%s/scale" % _slot
	var old: float = maxf(float(tree.get(path)), 0.001)
	var nw := maxf(_play_r * rate, 0.001)
	_action_t *= old / nw
	tree.set(path, nw)


func stop_action() -> void:
	if tree:
		for sl in ["a", "b"]:
			tree.set("parameters/action_%s/request" % sl, AnimationNodeOneShot.ONE_SHOT_REQUEST_FADE_OUT)
	_action = ""


static func _ease_curve() -> Curve:
	var c := Curve.new()
	c.add_point(Vector2(0, 0), 0, 0)
	c.add_point(Vector2(1, 1), 0, 0)
	return c


func busy() -> bool:
	return _action != ""


func _process(delta: float) -> void:
	if ragdoll != null:
		if ragdoll.running:
			ragdoll.tick(delta)
			if ragdoll.done:
				set_process(false)            # легло: поза записана в скелет, считать больше нечего
			return
		ragdoll.remember(delta)
	if not _active:
		# движения стоят (персонаж за кадром): только время разового действия — и клип снят, чтобы при
		# возвращении на экран не доигрывался старый
		if _action != "":
			_action_t -= delta
			if _action_t <= 0.0:
				var n0 := _action
				stop_action()
				action_finished.emit(n0)
		if _action == "":
			set_process(false)
		return
	if not _detail:
		_half_step(delta)
	if not arm_sets.is_empty() and hold != null:
		_arm_tick(delta)
	if _action != "":
		_action_t -= delta
		if _action_t <= 0.0:
			var n := _action
			_action = ""
			action_finished.emit(n)
	# поправки для клипов Tripo (разворот локтей и колен, руки вне тела) построенным позам не нужны:
	# там суставы уже стоят по анатомии, а поправка только портит (кисть в ударе «свисала»)
	var cur_clip := _action if _action != "" else (_pose if _pose != "" else ("idle" if _move_w < 0.5 else "walk"))
	var built_now: bool = info.has(cur_clip) and bool(info[cur_clip].get("built", false))
	for m in [limbs, arms]:
		if m and m.active == built_now:
			m.active = not built_now
	if ground:
		var g := (_action != "" and bool(info[_action].get("ground", false))) or (_pose != "" and info.has(_pose) and bool(info[_pose].get("ground", false)))
		if stand_clamp:
			# стоя и на ходу нижняя стопа — на полу (как в исходной позе), лёжа — тело на полу
			_gw = move_toward(_gw, 1.0 if g else 0.0, delta * 6.0)
			ground.weight = 1.0
			ground.legs_only = _gw <= 0.0
			ground.body_r = lerpf(ground.rest_r, 0.045, _gw)
			ground.smooth = lerpf(6.0, 0.0, _gw)
		else:
			ground.weight = move_toward(ground.weight, 1.0 if g else 0.0, delta * 6.0)
	if ik:
		if lite:
			# житель/враг: стопы — только рядом с героем (проверка 4 раза в секунду)
			_near_t -= delta
			if _near_t <= 0.0:
				_near_t = 0.25
				_near = true
				ik.active = _near and _detail
		# стопы ставим (и фиксируем опорную), когда стоит, идёт, сидит на корточках или играет клип «на ногах»
		# (старт, остановка, разворот, эмоции стоя — в конфигурации "ik": true); в остальных действиях и позах — нет
		var on := (_action == "" or _ik_act) and _ik_pose
		ik.influence = move_toward(ik.influence, 1.0 if on else 0.0, delta * 5.0)


## Набор клипов под оружие в руках: выбор набора, вес ветки передвижения с длинным стволом, клип перезарядки
## и признак для хвата «тело сейчас играет клип набора» (тогда оружие идёт за правой кистью из клипа)
func _arm_tick(delta: float) -> void:
	var kd := ""
	if hold.wid != "" and hold.drawn > 0.5 and bool(hold.w.get("clips", true)):
		kd = String(hold.w.get("arm_set", hold.w.get("mode", "")))      # arm_set — свой набор (РПГ: «tube» — только ноги и корпус)
		if not arm_sets.has(kd):
			kd = ""
	if kd != arm_kind:
		arm_kind = kd
		var st: Dictionary = arm_sets.get(kd, {})
		if _dir_run != null:
			# прицельный ход вперёд — бег с этим оружием
			var rn := String(st.get("run", "run"))
			if not info.has(rn):
				rn = "run"
			_dir_run.animation = "bc/" + rn
			_dir_sp["run"] = (float(info[rn].speed) * speed_k) if rn != "run" else _dir_run_sp
		if _pose_req != "":
			set_pose(_pose_req)
	var st2: Dictionary = arm_sets.get(arm_kind, {})
	var loco_on: bool = _arm_loco and st2.has("idle")
	if _arm_loco and String(st2.get("loco", "")) == "move":
		# пистолет: ноги и корпус «с оружием» (прямой корпус, как бег с автоматом) — только на ходу; стоя с
		# пистолетом в опущенной руке — обычная стойка
		loco_on = _move_w > 0.3 or (_pose_w > 0.5 and _pose != "")
	if _arm_loco:
		_arm_w = move_toward(_arm_w, 1.0 if loco_on else 0.0, delta / 0.25)
		tree.set("parameters/arm_blend/blend_amount", _arm_w * _arm_w * (3.0 - 2.0 * _arm_w))
	# перезарядка: клип набора поверх верхней части тела, темп — под длительность перезарядки оружия
	var rl: bool = hold._reload_t >= 0.0
	var rc := String(st2.get("reload", ""))
	if rl and not _rl_on and rc != "" and info.has(rc):
		var ra: AnimationNodeAnimation = tree.tree_root.get_node("rl_anim")
		ra.animation = "bc/" + rc
		var dur := maxf(hold._reload_len() / maxf(hold.reload_rate, 0.01), 0.2)
		tree.set("parameters/rl_ts/scale", float(info[rc].len) / dur)
		tree.set("parameters/rl_shot/request", AnimationNodeOneShot.ONE_SHOT_REQUEST_FIRE)
		_rl_t = dur
	elif not rl and _rl_on and _rl_t > 0.3:
		tree.set("parameters/rl_shot/request", AnimationNodeOneShot.ONE_SHOT_REQUEST_FADE_OUT)      # перезарядка прервана
	_rl_on = rl
	_rl_t = maxf(0.0, _rl_t - delta)
	hold.clip_rl = rl and _rl_t > 0.0 and _action == ""
	# тело играет клип набора: стоит или идёт в рост, без разового действия, поза — из набора или никакой
	var body := 0.0
	if arm_kind != "" and _action == "":
		var pose_set: bool = _pose != "" and _pose != _pose_req
		if _pose_w > 0.5:
			body = 1.0 if pose_set else 0.0
		else:
			body = (_arm_w if loco_on else 0.0) * (1.0 - _crouch) * (1.0 - dir_w)
	hold.clip_k = body
	hold.clip_hold = st2.get("hold", [])



## пауза / продолжение: дерево анимаций и все модификаторы скелета (житель, которого не видно, и т. п.)
func set_active(on: bool) -> void:
	if ragdoll != null and (ragdoll.running or ragdoll.done):
		return                                # тело на физике или уже легло — клипы и поправки больше не трогают позу
	_active = on
	if tree:
		tree.active = on
	if ik:
		ik.active = on and _detail and (not lite or _near)
	for m in [limbs, arms, hands, hold, ground, fx]:
		if m:
			m.active = on and (_detail or not (m == hands or m == fx))
	# без движений (за кадром) разовое действие всё равно досчитывается: поведение ждёт его конца (busy)
	set_process(on or _action != "")


var _detail := true

## Подробность: false — без постановки стоп (IK) и мелких движений (пальцы, дыхание, укус головой). Так персонаж
## считается в 8–18 м от героя: движения тела те же, а мелочей на таком расстоянии не видно.
func set_detail(on: bool) -> void:
	if on == _detail or (ragdoll != null and (ragdoll.running or ragdoll.done)):
		return
	_detail = on
	# издали — и движения через кадр (30 раз в секунду вместо 60): анимация и поправки скелета считаются вдвое реже
	var manual := not on
	if tree:
		tree.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL if manual else AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_IDLE
	if skel:
		skel.modifier_callback_mode_process = Skeleton3D.MODIFIER_CALLBACK_MODE_PROCESS_MANUAL if manual else Skeleton3D.MODIFIER_CALLBACK_MODE_PROCESS_IDLE
	_half_acc = 0.0
	if not _active:
		return
	if ik:
		ik.active = on and (not lite or _near)
	for m in [hands, fx]:
		if m:
			m.active = on


var _half_acc := 0.0
var _half_flip := false


func _half_step(delta: float) -> void:
	_half_acc += delta
	_half_flip = not _half_flip
	if not _half_flip:
		return
	if tree and tree.active:
		tree.advance(_half_acc)
	if skel:
		skel.advance(_half_acc)
	_half_acc = 0.0


## Гибель на физике: prepare_ragdoll — в миг гибели (пока идёт клип падения, запоминается скорость частей тела),
## go_ragdoll — перейти на физику (push — толчок, м/с; hit — точка удара). false — скелет не подходит: клип как есть.
func prepare_ragdoll() -> bool:
	if skel == null or not BCRagdoll.fits(skel):
		return false
	if ragdoll == null:
		ragdoll = BCRagdoll.new()
		ragdoll.name = "Ragdoll"
		ragdoll.height = height
		ragdoll.active = false
		skel.add_child(ragdoll)
		set_process(true)
	return true


func go_ragdoll(push: Vector3, hit := Vector3.INF) -> bool:
	if not prepare_ragdoll():
		return false
	# полные движения: скелет считается каждый кадр (вдали — через кадр по ручному вызову, а тело падает сейчас)
	set_detail(true)
	if not _active:
		set_active(true)
	if not ragdoll.start(push, hit):
		return false
	for m in [limbs, arms, hands, hold, ground, fx, ik]:
		if m:
			m.active = false
	if tree:
		tree.active = false
	_action = ""
	set_process(true)
	_drop_weapon(push)
	return true


## оружие выпадает из рук и падает рядом (а не висит в воздухе у мёртвой кисти)
func _drop_weapon(push: Vector3) -> void:
	if hold == null or hold.node == null or not is_instance_valid(hold.node):
		return
	var wn := hold.node
	var g := wn.global_transform
	var box := AABB()
	var first := true
	var bt := Transform3D(g.basis.orthonormalized(), g.origin)
	for mi in wn.find_children("*", "MeshInstance3D", true, false):
		var m := mi as MeshInstance3D
		if m.mesh == null:
			continue
		var bb: AABB = (bt.affine_inverse() * m.global_transform) * m.mesh.get_aabb()
		box = bb if first else box.merge(bb)
		first = false
	if first or box.size.length() < 0.05:
		return
	var holder: Node = self
	while holder != null and not (holder is CharacterBody3D):
		holder = holder.get_parent()
	if holder == null:
		return
	var body := RigidBody3D.new()
	body.name = "DroppedWeapon"
	body.top_level = true
	body.collision_layer = BCRagdoll.LAYER
	body.collision_mask = BCRagdoll.MASK
	body.mass = 3.5
	body.continuous_cd = true
	body.angular_damp = 1.5
	var cs := CollisionShape3D.new()
	var sh := BoxShape3D.new()
	sh.size = box.size.max(Vector3.ONE * 0.04)
	cs.shape = sh
	cs.position = box.get_center()
	body.add_child(cs)
	holder.add_child(body)
	body.global_transform = bt
	wn.reparent(body, true)
	hold.node = null
	body.linear_velocity = push * 0.6 + Vector3.UP * 0.8
	body.angular_velocity = Vector3(randf_range(-3, 3), randf_range(-2, 2), randf_range(-3, 3))


## кость для крепления (оружие в руку, фонарь …)
func attach(bone: String, node: Node3D) -> BoneAttachment3D:
	if skel == null:
		return null
	var ba := BoneAttachment3D.new()
	ba.bone_name = bone
	skel.add_child(ba)
	ba.add_child(node)
	return ba
