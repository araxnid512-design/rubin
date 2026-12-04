class_name BCHandIK
extends SkeletonModifier3D
## Кисть к цели (BunkerCore): двухзвенный IK руки (плечо → предплечье → кисть) с плавным весом.
## Клип двери/пульта сделан «в воздух»; при взаимодействии player.gd задаёт точку (ручка двери, панель пульта,
## выключатель) и окно времени, где рука на ней. Вес растёт за t_in, держится, спадает за t_out (smoothstep);
## цель может двигаться (ручка открывающейся двери) — тогда она передаётся как узел. Если цель дальше длины руки,
## кисть тянется к ней по прямой насколько хватает (клип не ломается). Ладонь — на цели: запястье ставится
## на расстояние «запястье — середина ладони» от цели по направлению кисти из клипа.

var _side := ""
var _target := Vector3.ZERO
var _node: Node3D = null
var _node_off := Vector3.ZERO
var _t := 0.0
var _t_in := 0.25
var _t_hold := 0.5
var _t_out := 0.3
var _delay := 0.0
var weight := 0.0
var last_err := 0.0                     ## расстояние кисть — цель после IK, м (для проверки)
## Удар вкладывается телом: если цель дальше длины руки, корпус (поясница) доворачивается и подаётся к цели, пока
## плечо не окажется на длину руки, но не больше lean_max градусов. 0 — выключено (герой: дверь, пульт); у врагов
## включено — лапа на ударе достаёт до героя, даже когда плечо в клипе отведено назад.
var lean_max := 0.0
## враг: на цель ставятся концы пальцев (когти), а не середина ладони — когти касаются тела, а не входят в него
var tip := false
var lean_bone := "Waist"
var last_lean := 0.0                    ## доворот корпуса в последнем кадре, градусы (для проверки)
var _li := -2
## Укус (сторона "H"): рук нет — к цели подаётся голова. Корпус (поясница) и грудь наклоняются к цели, пока пасть
## (MOUTH перед костью головы) не окажется на ней; поясница берёт до 60 % от head_lean_max, грудь — остальное.
var head_lean_max := 0.0
## укус с рывком: если и наклона мало (туловище короче, чем до героя), всё видимое тело на время укуса подаётся к
## цели до head_lunge метров и возвращается (капсула врага и правила удара не меняются)
var head_lunge := 0.0
var last_lunge := 0.0                   ## рывок тела в последнем кадре, м (для проверки)
const MOUTH := 0.1
var _hi := [-2, -2, -2]
var _bones_side := ""
var _bi := [-1, -1, -1, -1, -1]


## тянуться рукой ("L"/"R") к точке world (или к узлу node со смещением в его системе)
func reach(side: String, world: Vector3, delay: float, t_in: float, hold: float, t_out: float, node: Node3D = null) -> void:
	_side = side
	_target = world
	_node = node
	_node_off = node.global_transform.affine_inverse() * world if node else Vector3.ZERO
	_delay = delay
	_t_in = maxf(t_in, 0.01)
	_t_hold = hold
	_t_out = maxf(t_out, 0.01)
	_t = 0.0


## цель уехала (герой отходит) — рука тянется к новой точке, отсчёт времени не сбрасывается
func retarget(world: Vector3) -> void:
	if _side != "" and _node == null:
		_target = world


func cancel() -> void:
	_side = ""
	weight = 0.0


func _process_modification_with_delta(delta: float) -> void:
	if _side == "":
		return
	var s := get_skeleton()
	if s == null:
		return
	_t += delta
	var x := _t - _delay
	var w := 0.0
	if x <= 0.0:
		w = 0.0
	elif x < _t_in:
		w = x / _t_in
	elif x < _t_in + _t_hold:
		w = 1.0
	elif x < _t_in + _t_hold + _t_out:
		w = 1.0 - (x - _t_in - _t_hold) / _t_out
	else:
		_side = ""
		weight = 0.0
		return
	weight = w * w * (3.0 - 2.0 * w)
	if weight < 0.001:
		return
	if _side == "H":
		_bite(s)
		return
	if _bones_side != _side:
		_bones_side = _side
		# середина ладони — по основанию среднего пальца, а у скелетов без него (монстры Tripo) — указательного
		var mid := s.find_bone(_side + "_Mid1")
		if mid < 0:
			mid = s.find_bone(_side + "_Index1")
		_bi = [s.find_bone(_side + "_Upperarm"), s.find_bone(_side + "_Forearm"), s.find_bone(_side + "_Hand"), mid, s.find_bone(_side + "_Index3")]
	var a: int = _bi[0]
	var b: int = _bi[1]
	var c: int = _bi[2]
	var m: int = _bi[3]
	if a < 0 or b < 0 or c < 0:
		return
	var goal := _node.global_transform * _node_off if is_instance_valid(_node) else _target
	var sx := s.get_global_transform_interpolated() if s.is_physics_interpolated_and_enabled() else s.global_transform
	var inv := sx.affine_inverse()
	var tg := inv * goal
	# ладонь на цели: запястье — на длину «запястье → середина ладони» назад по направлению кисти
	var C := s.get_bone_global_pose(c)
	if tip and int(_bi[4]) >= 0:
		tg -= s.get_bone_global_pose(_bi[4]).origin - C.origin
	elif m >= 0:
		var palm := (s.get_bone_global_pose(m).origin - C.origin) * 0.6
		tg -= palm
	last_lean = 0.0
	if lean_max > 0.0:
		if _li == -2:
			_li = s.find_bone(lean_bone)
		var A := s.get_bone_global_pose(a).origin
		var B := s.get_bone_global_pose(b).origin
		var arm := (A.distance_to(B) + B.distance_to(C.origin)) * 0.97
		last_lean = _lean_to(s, _li, A, tg, arm, lean_max)
		# наклона мало (герой отходит) — всё тело рывком вслед, до head_lunge
		last_lunge = 0.0
		if head_lunge > 0.0:
			if _hi[2] == -2:
				_hi[2] = s.find_bone("Hip")
			A = s.get_bone_global_pose(a).origin
			var need := (A.distance_to(tg) - arm) * 1.1
			var dh := tg - A
			dh.y = 0.0
			if need > 0.0 and _hi[2] >= 0 and dh.length() > 0.001:
				var sc := maxf(sx.basis.get_scale().x, 0.001)
				var mv := dh.normalized() * minf(need, head_lunge / sc) * weight
				var HP := s.get_bone_global_pose(_hi[2])
				HP.origin += mv
				s.set_bone_global_pose(_hi[2], HP)
				last_lunge = mv.length() * sc
		C = s.get_bone_global_pose(c)
	var cur := C.origin
	var want := cur.lerp(tg, weight)
	_solve(s, a, b, c, want)
	last_err = (sx * s.get_bone_global_pose(c).origin).distance_to(sx * tg) * weight


## укус: голова к цели — наклон поясницы, затем груди
func _bite(s: Skeleton3D) -> void:
	last_lean = 0.0
	if head_lean_max <= 0.0:
		return
	if _hi[0] == -2:
		_hi = [s.find_bone("Head"), s.find_bone("Spine02"), s.find_bone("Hip")]
		if _li == -2:
			_li = s.find_bone(lean_bone)
	var h: int = _hi[0]
	if h < 0:
		return
	var sx := s.get_global_transform_interpolated() if s.is_physics_interpolated_and_enabled() else s.global_transform
	var tg := sx.affine_inverse() * (_node.global_transform * _node_off if is_instance_valid(_node) else _target)
	var sc := maxf(sx.basis.get_scale().x, 0.001)
	var r := MOUTH / sc
	last_lunge = 0.0
	if head_lunge > 0.0 and _hi[2] >= 0 and _li >= 0:
		# сколько не покрыть поворотом: до цели от поясницы дальше, чем от поясницы до головы
		var W := s.get_bone_global_pose(_li).origin
		var need := (W.distance_to(tg) - W.distance_to(s.get_bone_global_pose(h).origin) - r * 0.5) * 1.15
		var dh := tg - W
		dh.y = 0.0
		if need > 0.0 and dh.length() > 0.001:
			var mv := dh.normalized() * minf(need, head_lunge / sc) * weight
			var HP := s.get_bone_global_pose(_hi[2])
			HP.origin += mv
			s.set_bone_global_pose(_hi[2], HP)
			last_lunge = mv.length() * sc
	last_lean = _lean_to(s, _li, s.get_bone_global_pose(h).origin, tg, r, head_lean_max * 0.6)
	if _hi[1] >= 0:
		last_lean += _lean_to(s, _hi[1], s.get_bone_global_pose(h).origin, tg, r, head_lean_max * 0.4)
	last_err = (s.get_bone_global_pose(h).origin.distance_to(tg) - r) * sc


## Доворот к цели: кость bi (поясница, грудь) поворачивается так, чтобы точка P (плечо, голова) подошла к цели
## на расстояние reach — наименьший нужный поворот, не больше max_deg, с весом удара. Возвращает угол, градусы.
func _lean_to(s: Skeleton3D, bi: int, P: Vector3, tg: Vector3, reach: float, max_deg: float) -> float:
	if bi < 0 or P.distance_to(tg) <= reach:
		return 0.0
	var K := s.get_bone_global_pose(bi)
	var v1 := P - K.origin
	var v2 := tg - K.origin
	if v1.length() < 0.01 or v2.length() < 0.01:
		return 0.0
	var full := Quaternion(v1.normalized(), v2.normalized())
	var ang := full.get_angle()
	if ang < 0.001:
		return 0.0
	var hi := minf(deg_to_rad(max_deg), ang) / ang
	var f := hi
	if (K.origin + Quaternion.IDENTITY.slerp(full, hi) * v1).distance_to(tg) <= reach:
		var lo := 0.0
		for i in 8:
			var mid := (lo + hi) * 0.5
			if (K.origin + Quaternion.IDENTITY.slerp(full, mid) * v1).distance_to(tg) > reach:
				lo = mid
			else:
				hi = mid
		f = hi
	var q := Quaternion.IDENTITY.slerp(full, f * weight)
	K.basis = Basis(q) * K.basis
	s.set_bone_global_pose(bi, K)
	return rad_to_deg(q.get_angle())


func _solve(s: Skeleton3D, a: int, b: int, c: int, target: Vector3) -> void:
	var A := s.get_bone_global_pose(a)
	var B := s.get_bone_global_pose(b)
	var C := s.get_bone_global_pose(c)
	var la := A.origin.distance_to(B.origin)
	var lb := B.origin.distance_to(C.origin)
	var at := target - A.origin
	var d := clampf(at.length(), absf(la - lb) + 0.001, la + lb - 0.001)
	var dir := at.normalized()
	var ac := C.origin - A.origin
	var elbow := B.origin - A.origin
	var pole := elbow - ac.normalized() * elbow.dot(ac.normalized())
	if pole.length() < 0.0001:
		pole = Vector3.DOWN
	pole = (pole - dir * pole.dot(dir)).normalized()
	var cos_a := clampf((la * la + d * d - lb * lb) / (2.0 * la * d), -1.0, 1.0)
	var new_b := A.origin + dir * (la * cos_a) + pole * (la * sqrt(1.0 - cos_a * cos_a))
	A.basis = Basis(Quaternion((B.origin - A.origin).normalized(), (new_b - A.origin).normalized())) * A.basis
	s.set_bone_global_pose(a, A)
	var B2 := s.get_bone_global_pose(b)
	var C2 := s.get_bone_global_pose(c)
	B2.basis = Basis(Quaternion((C2.origin - B2.origin).normalized(), (A.origin + dir * d - B2.origin).normalized())) * B2.basis
	s.set_bone_global_pose(b, B2)
	# кисть сохраняет ориентацию из клипа
	var C3 := s.get_bone_global_pose(c)
	C3.basis = C.basis
	s.set_bone_global_pose(c, C3)
