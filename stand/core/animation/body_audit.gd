class_name BCBodyAudit
extends RefCounted
## Проверка «заноса» тела (--as-test=bodyaudit): герой с пустыми руками, с автоматом и с пистолетом проходит
## отрезки — стойка, лёгкий бег, бег, разворот на 90° и 180°, остановка, бег по кругу; с оружием ещё прицел
## стоя, прицельный шаг вперёд, влево, вправо, назад, огонь стоя и с шагом вбок. Затем враги: мур в дозоре и в
## бою, пустыш, лоторейщик и Рубер — в погоне за героем, бегущим по кругу, и в ударе. Замеры — BCBodyMeter.
##   [--as-arm=none,ak74m,tt] [--as-who=hero,mur,monsters] [--as-kinds=infected,lottery,ruber]
##   [--as-out=папка] — таблица bodyaudit.tsv, графики хода таза и головы (bodyaudit_<…>.csv)
##   [--as-shots=1] — кадры камерой сзади (отрезки бег, разворот 90°, по кругу, прицел влево) в папку
##   --as-who=strikes — удары монстров (BCStrikeMeter): достаёт ли лапа (у укуса — голова) до тела героя в миг
##     урона; таблица strikes.tsv, кадры сбоку в миг первых трёх ударов (strike_<вид>_<N>.png);
##     [--as-sec=16] — сколько секунд бьёт каждый, [--as-clip=slash_r,bite] — только эти удары по очереди, [--as-walk=0.3] — герой уходит по кругу,
##     [--as-raw=1] — без поправок удара (BCHandIK: доворот корпуса, рывок, когти на цель) — для сравнения
##   --as-who=boss — боссы: главарь муров (занос тела — BCBodyMeter; удар ногой: герой на 1,2 / 1,8 / 2,4 м —
##     достаёт ли стопа), Элита и Мутировавшая Элита (занос тела четвероногого — BCQuadMeter, таблица quad.tsv;
##     укус и лапы — BCStrikeMeter по пасти и когтям). Удары боссов — strikes_boss.tsv.
##     [--as-bosses=mur_boss,elite,mut_elite] — только эти; [--as-kd=1.2,1.8,2.4] — где стоит герой при ударе ногой
## Итог — «[body] итог: замечаний N».

const HOME := Vector3(-30, 0.05, 40)


static func _args() -> Dictionary:
	var r := {"arm": ["", "ak74m", "tt"], "who": ["hero", "mur", "monsters", "strikes"], "kinds": ["infected", "lottery", "ruber"], "shots": false,
		"bosses": ["mur_boss", "elite", "mut_elite"]}
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--as-arm="):
			r.arm = []
			for s in a.substr(9).split(","):
				r.arm.append("" if s == "none" else s)
		elif a.begins_with("--as-who="):
			r.who = Array(a.substr(9).split(","))
		elif a.begins_with("--as-kinds="):
			r.kinds = Array(a.substr(11).split(","))
		elif a.begins_with("--as-bosses="):
			r.bosses = Array(a.substr(12).split(","))
		elif a == "--as-shots=1":
			r.shots = true
	return r


static func run(w: Node) -> void:
	var args := _args()
	w.hp_lock = true
	var outd: String = w.out
	DirAccess.make_dir_recursive_absolute(outd)
	var rows: Array = [BCBodyMeter.HEAD]
	var st := {"bad": 0, "shots": bool(args.shots), "cam": null}
	if bool(args.shots):
		var c := Camera3D.new()
		c.fov = 34.0
		w.add_child(c)
		st.cam = c
	if "reach" in args.who:
		# только разбор ударов в клипах монстров
		for k in args.kinds:
			var e: ULEnemy = w.spawn_enemy(String(k), HOME + Vector3(9, 0, 0))
			await w.get_tree().create_timer(0.3).timeout
			var cl := []
			for a in e.def.get("attacks", []):
				cl.append([String(a.clip), float(a.get("hit", 0.45))])
			clip_reach(e.rig, String(k), cl)
			w.clear_enemies()
	if "elreach" in args.who:
		# Элита и Мутировавшая Элита: где точка удара (пасть, когти) в миг метки — в осях тела (x — влево, z — вперёд)
		for k in ["elite", "mut_elite"]:
			var el := w.spawn_enemy(k, HOME + Vector3(9, 0, 0)) as ULElite
			await w.get_tree().create_timer(0.3).timeout
			for pr in [["bite", String(el.states.BiteAttack), "bite_hit"], ["claw_r", "elite_claw_r", "claw_r_hit"], ["claw_l", "elite_claw_l", "claw_l_hit"]]:
				var tt := el._event_time(String(pr[1]), String(pr[2]))
				var lp: Vector3 = el.global_transform.affine_inverse() * el.clip_point(String(pr[1]), tt, String(pr[0]))
				print("[elreach] %s %s: метка %.2f с, точка удара: вбок %+.2f, высота %.2f, вперёд %.2f; тело: %s" % [k, pr[0], tt, lp.x, lp.y, lp.z, str(el.c.body)])
			w.clear_enemies()
	if "stride" in args.who:
		# только скорости шага клипов: герой, мур, монстры
		clip_speeds(w.rig, "герой")
		for k in ["mur_ak"] + args.kinds:
			var e: ULEnemy = w.spawn_enemy(String(k), HOME + Vector3(9, 0, 0))
			await w.get_tree().create_timer(0.3).timeout
			clip_speeds(e.rig, String(k))
			w.clear_enemies()
	if "posture" in args.who:
		await _posture(w, args.arm)
	if "hero" in args.who:
		for id in args.arm:
			await _hero(w, String(id), rows, st)
	if "mur" in args.who:
		await _enemy(w, "mur_ak", rows, st)
	if "monsters" in args.who:
		for k in args.kinds:
			await _enemy(w, String(k), rows, st)
	if "boss" in args.who and "mur_boss" in args.bosses:
		await _enemy(w, "mur_boss", rows, st)
	var f := FileAccess.open(outd + "/bodyaudit.tsv", FileAccess.WRITE)
	if f != null:
		f.store_string("\n".join(rows) + "\n")
	if "strikes" in args.who:
		var sr: Array = [BCStrikeMeter.HEAD]
		for k in args.kinds:
			await _strike(w, String(k), sr, st)
		var f2 := FileAccess.open(outd + "/strikes.tsv", FileAccess.WRITE)
		if f2 != null:
			f2.store_string("\n".join(sr) + "\n")
	if "boss" in args.who:
		var qr: Array = [BCQuadMeter.HEAD]
		var br: Array = [BCStrikeMeter.HEAD]
		for k in args.bosses:
			if String(k) != "mur_boss":
				await _quad(w, String(k), qr, st)
		for k in args.bosses:
			if String(k) == "mur_boss":
				await _kick(w, br, st)
			else:
				await _strike(w, String(k), br, st)
		var f3 := FileAccess.open(outd + "/quad.tsv", FileAccess.WRITE)
		if f3 != null:
			f3.store_string("\n".join(qr) + "\n")
		var f4 := FileAccess.open(outd + "/strikes_boss.tsv", FileAccess.WRITE)
		if f4 != null:
			f4.store_string("\n".join(br) + "\n")
	print("[body] итог: замечаний %d" % int(st.bad))


## Удары в клипе: как далеко вперёд (от таза, по ходу модели) уходят плечи и кисти по долям клипа. Печать:
## [reach] кто клип: доля → плечо Л/П, кисть Л/П (м); «hit» удара из enemies.json — для сравнения.
static func clip_reach(rig: BCCharacter, tag: String, clips: Array) -> void:
	var sk := rig.skel
	var on := rig.tree.active if rig.tree != null else false
	if rig.tree != null:
		rig.tree.active = false
	var saved: Array = []
	for i in sk.get_bone_count():
		saved.append([sk.get_bone_pose_position(i), sk.get_bone_pose_rotation(i)])
	var sc := sk.global_transform.basis.get_scale().x
	var fw := (sk.get_bone_global_rest(sk.find_bone("L_ToeBase")).origin + sk.get_bone_global_rest(sk.find_bone("R_ToeBase")).origin - sk.get_bone_global_rest(sk.find_bone("L_Foot")).origin - sk.get_bone_global_rest(sk.find_bone("R_Foot")).origin)
	fw.y = 0.0
	fw = fw.normalized()
	var ids := {}
	for n in ["Hip", "L_Upperarm", "R_Upperarm", "L_Hand", "R_Hand", "L_Index3", "R_Index3", "Head", "L_ToeBase", "R_ToeBase"]:
		ids[n] = sk.find_bone(n)
	for c in clips:
		var an: Animation = rig.ap.get_animation("bc/" + String(c[0]))
		if an == null:
			print("[reach] %s %s: нет клипа" % [tag, c[0]])
			continue
		var tracks: Array = []
		for ti in an.get_track_count():
			var bi := sk.find_bone(String(an.track_get_path(ti)).get_slice(":", 1))
			if bi >= 0:
				tracks.append([ti, bi, an.track_get_type(ti)])
		var ln := []
		var k := 0.0
		while k <= 1.001:
			BCAnimSet._pose_at(an, sk, tracks, an.length * k)
			var hp := sk.get_bone_global_pose(ids.Hip).origin
			var v := []
			for n in ["L_Upperarm", "R_Upperarm", "L_Index3", "R_Index3", "Head", "L_ToeBase", "R_ToeBase"]:
				var p := sk.get_bone_global_pose(ids[n]).origin - hp
				v.append(p.dot(fw) * sc)
			var hh := sk.get_bone_global_pose(ids.Head).origin.y * sc
			ln.append("%.2f: плечи %+.2f/%+.2f кисти %+.2f/%+.2f голова %+.2f (h %.2f) носки %+.2f/%+.2f" % [k, v[0], v[1], v[2], v[3], v[4], hh, v[5], v[6]])
			k += 0.05
		print("[reach] %s %s (hit %.2f, %.2f с):\n  %s" % [tag, c[0], float(c[1]), an.length, "\n  ".join(ln)])
	for i in sk.get_bone_count():
		sk.set_bone_pose_position(i, saved[i][0])
		sk.set_bone_pose_rotation(i, saved[i][1])
	if rig.tree != null:
		rig.tree.active = on


## «Родная» скорость шага клипов передвижения: клип играется на месте прямо на скелете (без дерева и поправок),
## опорная стопа (носок не выше 2 см над самым низким за цикл) уходит назад — её скорость по земле (медиана)
## и есть скорость, при которой стопы не скользят. Сравнивается со скоростью, под которую игра подгоняет темп
## (описание клипа × длина шага персонажа). Печать: [stride] кто клип: описано … м/с, стопы … м/с (×отношение).
static func clip_speeds(rig: BCCharacter, tag: String) -> Dictionary:
	var res := {}
	var sk := rig.skel
	var on := rig.tree.active if rig.tree != null else false
	if rig.tree != null:
		rig.tree.active = false
	var saved: Array = []
	for i in sk.get_bone_count():
		saved.append([sk.get_bone_pose_position(i), sk.get_bone_pose_rotation(i)])
	var sc := sk.global_transform.basis.get_scale().x
	var toes := []
	for fn in ["L_ToeBase", "R_ToeBase"]:
		if sk.find_bone(fn) >= 0:
			toes.append(sk.find_bone(fn))
	for n in ["walk", "run", "r_walk", "r_run", "walk_back", "strafe_left", "strafe_right", "crouch_walk"]:
		if not rig.info.has(n) or toes.size() < 2:
			continue
		var an: Animation = rig.ap.get_animation("bc/" + n)
		if an == null or an.length <= 0.0:
			continue
		var tracks: Array = []
		for ti in an.get_track_count():
			var bi := sk.find_bone(String(an.track_get_path(ti)).get_slice(":", 1))
			if bi >= 0:
				tracks.append([ti, bi, an.track_get_type(ti)])
		var dt := 1.0 / 60.0
		var pts: Array = []
		var t := 0.0
		var lo := INF
		while t < an.length:
			BCAnimSet._pose_at(an, sk, tracks, t)
			var row := []
			for b in toes:
				var p: Vector3 = sk.get_bone_global_pose(b).origin * sc
				row.append(p)
				lo = minf(lo, p.y)
			pts.append(row)
			t += dt
		# опорная — нижняя из двух стоп, у земли (до 2 см над самым низким) и уходит назад против хода; волочащаяся
		# стопа в начале переноса тоже у земли, но идёт вперёд — она не считается
		var dirv: Vector3 = rig.info[n].get("dir", Vector3.ZERO) * sc
		dirv.y = 0.0
		dirv = dirv.normalized()
		var sp: PackedFloat32Array = []
		for i in range(1, pts.size()):
			var j := 0 if (pts[i][0] as Vector3).y <= (pts[i][1] as Vector3).y else 1
			var a: Vector3 = pts[i - 1][j]
			var b: Vector3 = pts[i][j]
			if a.y < lo + 0.02 and b.y < lo + 0.02:
				var v := Vector3(b.x - a.x, 0.0, b.z - a.z) / dt
				if dirv == Vector3.ZERO:
					sp.append(v.length())
				elif v.dot(dirv) < 0.0:
					sp.append(-v.dot(dirv))
		if sp.is_empty():
			continue
		sp.sort()
		var feet := sp[sp.size() / 2]
		var decl := float(rig.info[n].speed) * rig.speed_k
		res[n] = [decl, feet]
		print("[stride] %s %s: описано %.2f м/с, стопы %.2f м/с (×%.2f), длина %.2f с" % [tag, n, decl, feet, feet / maxf(decl, 0.01), an.length])
	for i in sk.get_bone_count():
		sk.set_bone_pose_position(i, saved[i][0])
		sk.set_bone_pose_rotation(i, saved[i][1])
	if rig.tree != null:
		rig.tree.active = on
	return res


static func _arm(w: Node, id: String) -> void:
	w.inv.from_dict({})
	if id != "":
		var d: Dictionary = ULItems.get_def(id)
		var slot := "primary" if String(d.kind) == "primary" else "pistol"
		w.inv.set(slot, ULItems.make(id))
		w.inv.get(slot).mag = int(d.get("mag", 1))
		w.inv.add(ULItems.make(String(d.ammo), int(d.get("mag", 1)) * 6))
		w.inv.hand = slot
	w._aim_t = 99.0
	w._apply_gear()
	if id != "":
		await w._wait_drawn()
	else:
		await w.get_tree().create_timer(0.6).timeout


## камера сзади-сверху от персонажа (видно, как тело уходит вбок)
static func _cam(st: Dictionary, b: Node3D) -> void:
	var c: Camera3D = st.cam
	var f := b.global_transform.basis.z
	f.y = 0.0
	f = f.normalized()
	c.look_at_from_position(b.global_position - f * 3.4 + Vector3.UP * 1.7, b.global_position + Vector3.UP * 0.95, Vector3.UP)
	c.current = true


## камера сбоку от пары «герой — враг»
static func _cam_side(st: Dictionary, a: Node3D, b: Node3D) -> void:
	var c: Camera3D = st.cam
	var mid := (a.global_position + b.global_position) * 0.5
	var ax := b.global_position - a.global_position
	ax.y = 0.0
	var side := ax.normalized().cross(Vector3.UP) if ax.length() > 0.05 else Vector3.FORWARD
	c.look_at_from_position(mid + side * 3.2 + Vector3.UP * 1.2, mid + Vector3.UP * 0.95, Vector3.UP)
	c.current = true


static func _shot(w: Node, st: Dictionary, name: String) -> void:
	if not bool(st.shots) or DisplayServer.get_name() == "headless":
		return
	await RenderingServer.frame_post_draw
	w.get_viewport().get_texture().get_image().save_png("%s/%s.png" % [w.out, name])


## один отрезок героя. pre — [секунды, направление] разгона перед замером (не меряется)
static func _phase(w: Node, m: BCBodyMeter, sec: float, dirv: Vector3, k: float, opt := {}) -> void:
	var aim: bool = opt.get("aim", false)
	var fire: bool = opt.get("fire", false)
	var turn: float = opt.get("turn", 0.0)
	var shots: Array = opt.get("shots", [])
	var st: Dictionary = opt.get("st", {})
	var pre: Array = opt.get("pre", [])
	w._auto_k = k
	if not pre.is_empty():
		var t0 := 0.0
		while t0 < float(pre[0]):
			w._auto = [w.player.global_position + (pre[1] as Vector3) * 30.0]
			if aim:
				w._aim_t = 0.0
			await w.get_tree().process_frame
			t0 += w.get_process_delta_time()
	m.reset()
	var t := 0.0
	var d := dirv
	var dt := 0.0
	var si := 0
	while t < sec:
		if turn != 0.0:
			d = d.rotated(Vector3.UP, deg_to_rad(turn) * dt)
		w._auto = [w.player.global_position + d * 30.0] if d != Vector3.ZERO else []
		if aim:
			w._aim_t = 0.0
		if fire and w._hand_item() != null:
			w._hud_touch[99] = "fire"
			w._hand_item().mag = maxi(int(w._hand_item().get("mag", 0)), 3)
		if st.get("cam") != null:
			_cam(st, w.player)
		await w.get_tree().process_frame
		dt = w.get_process_delta_time()
		t += dt
		m.sample(dt, aim and d != Vector3.ZERO)
		if si < shots.size() and t >= float(shots[si][0]):
			await _shot(w, st, String(shots[si][1]))
			si += 1
	w._hud_touch.erase(99)
	w._auto = []


static func _put(w: Node, rows: Array, st: Dictionary, m: BCBodyMeter, tag: String, side := false) -> void:
	var r := m.row(tag, side)
	rows.append(r)
	print("[body] " + r)
	if not m.faults(side).is_empty():
		st.bad = int(st.bad) + 1
	var f := FileAccess.open("%s/bodyaudit_%s.csv" % [w.out, tag.replace(" ", "_").replace("/", "_")], FileAccess.WRITE)
	if f != null:
		for s in m.series:
			f.store_line("%.3f,%.4f,%.4f,%.2f" % s)


static func _hero(w: Node, id: String, rows: Array, st: Dictionary) -> void:
	w.clear_enemies()
	var nm := id if id != "" else "руки"
	if id == "":
		clip_speeds(w.rig, "герой")
	var m := BCBodyMeter.new(w.player, w.rig)
	var X := Vector3(1, 0, 0)
	var Z := Vector3(0, 0, 1)
	var plan := [
		["стойка", 2.0, Vector3.ZERO, 0.0, {}],
		["лёгкий бег", 2.4, X, 0.15, {}],
		["бег", 2.4, X, 1.0, {"shots": [[0.6, "run_a"], [0.75, "run_b"], [0.9, "run_c"], [1.05, "run_d"]]}],
		["разворот 90", 1.4, Z, 1.0, {"pre": [1.0, X], "shots": [[0.05, "t90_a"], [0.15, "t90_b"], [0.3, "t90_c"], [0.5, "t90_d"]]}],
		["разворот 180", 1.4, -X, 1.0, {"pre": [1.0, X]}],
		["остановка", 1.2, Vector3.ZERO, 0.0, {"pre": [1.0, X]}],
		["по кругу", 3.0, X, 1.0, {"turn": 120.0, "shots": [[1.0, "circ_a"], [1.4, "circ_b"], [1.8, "circ_c"], [2.2, "circ_d"]]}],
	]
	if id != "":
		plan += [
			["прицел стоя", 1.6, Vector3.ZERO, 0.0, {"aim": true}],
			["прицел вперёд", 2.0, X, 1.0, {"aim": true}],
			["прицел влево", 2.0, -Z, 1.0, {"aim": true, "side": true, "shots": [[0.6, "sl_a"], [0.8, "sl_b"], [1.0, "sl_c"], [1.2, "sl_d"]]}],
			["прицел вправо", 2.0, Z, 1.0, {"aim": true, "side": true}],
			["прицел назад", 2.0, -X, 1.0, {"aim": true, "side": true}],
			["огонь стоя", 1.6, Vector3.ZERO, 0.0, {"aim": true, "fire": true}],
			["огонь вбок", 2.0, -Z, 1.0, {"aim": true, "fire": true, "side": true}],
		]
	for p in plan:
		w.player.global_position = HOME
		w.player.rotation.y = PI * 0.5
		w.player.velocity = Vector3.ZERO
		if p[0] == "стойка":
			await _arm(w, id)
		else:
			await w.get_tree().create_timer(0.5).timeout
		var opt: Dictionary = (p[4] as Dictionary).duplicate()
		opt["st"] = st
		var sh: Array = []
		for s in opt.get("shots", []):
			sh.append([s[0], "body_%s_%s" % [nm, s[1]]])
		opt["shots"] = sh
		await _phase(w, m, float(p[1]), p[2], float(p[3]), opt)
		_put(w, rows, st, m, "%s / %s" % [nm, p[0]], bool(opt.get("side", false)))


## враг: стоит или в дозоре; погоня за героем, бегущим по кругу; удар (герой стоит рядом)
static func _enemy(w: Node, kind: String, rows: Array, st: Dictionary) -> void:
	w.clear_enemies()
	await _arm(w, "")
	w.player.global_position = HOME
	w.player.velocity = Vector3.ZERO
	var e: ULEnemy = w.spawn_enemy(kind, HOME + Vector3(9, 0, 0))
	if e == null:
		print("[body] нет врага ", kind)
		return
	e.hp = 100000.0
	e.set_meta("hp", 100000.0)
	clip_speeds(e.rig, kind)
	var m := BCBodyMeter.new(e, e.rig)
	var ma := BCBodyMeter.new(e, e.rig)
	var mc := BCBodyMeter.new(e, e.rig)
	var nm := kind
	if e is ULMur:
		(e as ULMur).patrol = PackedVector3Array([HOME + Vector3(9, 0, 0), HOME + Vector3(9, 0, 9), HOME + Vector3(16, 0, 9), HOME + Vector3(16, 0, 0)])
		w.player.global_position = HOME + Vector3(-40, 0, 0)
	# 1) сам по себе (стоит, бродит, дозор) — 4 с, герой далеко
	else:
		w.player.global_position = HOME + Vector3(-40, 0, 0)
	m.reset()
	var t := 0.0
	while t < 4.0:
		if st.get("cam") != null:
			_cam(st, e)
		await w.get_tree().process_frame
		var dt: float = w.get_process_delta_time()
		t += dt
		m.sample(dt)
		if is_equal_approx(snappedf(t, 0.5), 2.0) and t < 2.05:
			await _shot(w, st, "body_%s_idle" % nm)
	_put(w, rows, st, m, "%s / сам по себе" % nm)
	# 2) погоня: герой бежит по кругу радиусом ~4 м, враг заметил
	w.player.global_position = e.global_position + Vector3(-7, 0, 0)
	w.player.global_position.y = HOME.y
	e._notice(w.player.global_position)
	m.reset()
	ma.reset()
	mc.reset()
	var d := Vector3(0, 0, 1)
	t = 0.0
	var dt2 := 0.0
	var ch := 0.0
	var at := 0.0
	var shots := 0
	w._auto_k = 0.6
	while t < 9.0:
		d = d.rotated(Vector3.UP, deg_to_rad(60.0) * dt2)
		w._auto = [w.player.global_position + d * 30.0]
		if st.get("cam") != null:
			_cam(st, e)
		await w.get_tree().process_frame
		dt2 = w.get_process_delta_time()
		t += dt2
		var s := String(e.state)
		if OS.get_environment("UL_BODY_DBG") == "1" and int(t * 2.0) != int((t - dt2) * 2.0):
			var tr: AnimationTree = e.rig.tree
			print("[bodydbg] %s t=%.1f %s v=%.2f loco=%s ts=%s move=%s speeds=%s" % [kind, t, s, Vector3(e.velocity.x, 0, e.velocity.z).length(), str(tr.get("parameters/loco/blend_position")), str(tr.get("parameters/loco_ts/scale")), str(tr.get("parameters/move/blend_amount")), str(e.rig._speeds)])
		if OS.get_environment("UL_BODY_DBG") == "1" and e.rig.probe.pos.has("L_ToeBase"):
			var sxx: Transform3D = e.rig.skel.global_transform
			var lp: Vector3 = sxx * (e.rig.probe.pos.L_ToeBase as Vector3)
			var rp: Vector3 = sxx * (e.rig.probe.pos.R_ToeBase as Vector3)
			print("[toe] %.3f %s %.3f %.3f %.3f %.3f %.3f %.3f %.3f %.3f %.3f" % [t, s, e.velocity.x, e.velocity.z, lp.x, lp.y, lp.z, rp.x, rp.y, rp.z, e.global_position.y])
		if s == "chase" or s == "run" or (e is ULMur and s != "attack"):
			mc.sample(dt2, e is ULMur)
			ch += dt2
			if shots < 4 and ch > 1.0 + shots * 0.3:
				await _shot(w, st, "body_%s_chase_%d" % [nm, shots])
				shots += 1
		elif s == "attack":
			ma.sample(dt2)
			at += dt2
	w._auto = []
	_put(w, rows, st, mc, "%s / %s (%.1f с)" % [nm, "бой" if e is ULMur else "погоня", ch])
	# 3) удар: герой стоит, враг подходит и бьёт
	w.player.velocity = Vector3.ZERO
	t = 0.0
	while t < 6.0:
		if st.get("cam") != null:
			_cam(st, e)
		await w.get_tree().process_frame
		var dt3: float = w.get_process_delta_time()
		t += dt3
		if String(e.state) == "attack":
			ma.sample(dt3)
			at += dt3
	if at > 0.0:
		_put(w, rows, st, ma, "%s / удар (%.1f с)" % [nm, at])
	w.clear_enemies()
	w.hp = w.HP_MAX


## удары: герой стоит, монстр подбегает и бьёт (16 с); в миг каждого урона — где бьющая кисть относительно тела героя
static func _strike(w: Node, kind: String, rows: Array, st: Dictionary) -> void:
	w.clear_enemies()
	await _arm(w, "")
	w.player.global_position = HOME
	w.player.rotation.y = PI * 0.5
	w.player.velocity = Vector3.ZERO
	var el := kind in ["elite", "mut_elite"]
	var e: ULEnemy = w.spawn_enemy(kind, HOME + Vector3(10 if el else 4, 0, 0))
	if e == null:
		print("[strike] нет врага ", kind)
		return
	e.hp = 100000.0
	e.set_meta("hp", 100000.0)
	_boss_calm(e)
	e._notice(w.player.global_position)
	var sm := BCStrikeMeter.new(e, w.player, w.rig)
	var n := 0
	var sec := 16.0
	var clips := [""]
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--as-sec="):
			sec = float(a.substr(9))
		elif a.begins_with("--as-clip="):
			clips = Array(a.substr(10).split(","))     # только эти удары, по очереди (разбор клипов)
		elif a == "--as-raw=1" and e.rig != null and e.rig.hands != null:
			# «как было»: без доворота корпуса, рывка и когтей на цель — для снимков до/после
			e.rig.hands.lean_max = 0.0
			e.rig.hands.head_lean_max = 0.0
			e.rig.hands.head_lunge = 0.0
			e.rig.hands.tip = false
	var walk := 0.0
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--as-walk="):
			walk = float(a.substr(10))                   # герой не стоит, а уходит по кругу с этой долей скорости
	var d := Vector3(0, 0, 1)
	for cl in clips:
		if clips.size() > 1 and e.rig != null and not e.def.get("attacks", []).any(func(x: Dictionary) -> bool: return String(x.clip) == String(cl)):
			continue
		e.force_clip = String(cl)
		var t := 0.0
		while t < sec:
			if walk > 0.0:
				w._auto_k = walk
				d = d.rotated(Vector3.UP, deg_to_rad(40.0) * w.get_process_delta_time())
				w._auto = [w.player.global_position + d * 30.0]
			if st.get("cam") != null:
				_cam_side(st, w.player, e)
			await w.get_tree().process_frame
			var dt: float = w.get_process_delta_time()
			t += dt
			sm.sample(dt)
			if OS.get_environment("UL_BODY_DBG") == "1" and int(t) != int(t - dt):
				print("[strikedbg] %s t=%.0f %s до героя %.2f" % [kind, t, e.state, e.global_position.distance_to(w.player.global_position)])
			if sm.hits.size() > n:
				n = sm.hits.size()
				if n <= 3 or clips.size() > 1:
					await _shot(w, st, "strike_%s_%d" % [kind, n])
	w._auto = []
	for h in sm.hits:
		if not sm.judge(h).ok:
			st.bad = int(st.bad) + 1
	for r in sm.rows(kind):
		rows.append(r)
		print("[strike] " + r)
	var ms := sm.missed()
	if e is ULElite:
		print("[strike] %s: промахов по правилу Элиты %d (%s)" % [kind, (e as ULElite).misses, (e as ULElite).last_miss])
		for s0 in sm.starts:
			print("[strike] %s: удар «%s» начат после подхода %.2f с, точка удара не доставала бы %.0f см" % [kind, s0.atk, float(s0.get("close", 0.0)), float(s0.get("gap0", 0.0)) * 100.0])
	print("[strike] %s: начато ударов %d, с уроном %d, без урона %d" % [kind, sm.starts.size(), sm.hits.size(), ms.size()])
	for s in ms:
		print("[strike] %s: удар «%s» без урона (t=%.1f)" % [kind, s.atk, float(s.t)])
	w.clear_enemies()
	w.hp = w.HP_MAX


## Мутировавшая Элита: бой сразу (арена не нужна), особые приёмы (топот, рывок, хвост, призыв) не мешают замеру
## укуса, лап и заноса тела
static func _boss_calm(e: ULEnemy) -> void:
	if e is ULMutElite:
		var me := e as ULMutElite
		me.fight = true
		for k in me._cd:
			me._cd[k] = 1e9


## Элита и Мутировавшая Элита: занос тела четвероногого — сама по себе (стоит, бродит), в погоне за героем,
## бегущим по кругу (галоп, развороты), и в ударе
static func _quad(w: Node, kind: String, rows: Array, st: Dictionary) -> void:
	w.clear_enemies()
	await _arm(w, "")
	w.player.velocity = Vector3.ZERO
	w.player.global_position = HOME + Vector3(-40, 0, 0)
	var e := w.spawn_enemy(kind, HOME + Vector3(10, 0, 0)) as ULElite
	if e == null:
		print("[quad] нет врага ", kind)
		return
	e.hp = 100000.0
	e.set_meta("hp", 100000.0)
	var m := BCQuadMeter.new(e, e.skel)
	var mw := BCQuadMeter.new(e, e.skel)
	var t := 0.0
	var wt := 0.0
	while t < 8.0:
		if st.get("cam") != null:
			_cam_far(st, e)
		await w.get_tree().process_frame
		var dt: float = w.get_process_delta_time()
		t += dt
		if String(e.state) == "wander" and e._sp > 0.3:
			mw.sample(dt)
			wt += dt
		else:
			m.sample(dt)
		if t >= 2.0 and t - dt < 2.0:
			await _shot(w, st, "quad_%s_idle" % kind)
	_putq(rows, st, m, "%s / стоит" % kind)
	if wt > 1.0:
		_putq(rows, st, mw, "%s / шаг (%.1f с)" % [kind, wt], true)
	# погоня: герой бежит по кругу
	_boss_calm(e)
	w.player.global_position = e.global_position + Vector3(-12, 0, 0)
	w.player.global_position.y = HOME.y
	e._notice(w.player.global_position)
	var mc := BCQuadMeter.new(e, e.skel)
	var ma := BCQuadMeter.new(e, e.skel)
	var d := Vector3(0, 0, 1)
	t = 0.0
	var dt2 := 0.0
	var ch := 0.0
	var at := 0.0
	var shots := 0
	w._auto_k = 0.6
	while t < 10.0:
		d = d.rotated(Vector3.UP, deg_to_rad(40.0) * dt2)
		w._auto = [w.player.global_position + d * 30.0]
		if st.get("cam") != null:
			_cam_far(st, e)
		await w.get_tree().process_frame
		dt2 = w.get_process_delta_time()
		t += dt2
		var s := String(e.state)
		if s == "chase" and e._sp > 3.4:
			mc.sample(dt2)
			ch += dt2
			if shots < 2 and ch > 1.0 + shots * 0.8:
				await _shot(w, st, "quad_%s_run_%d" % [kind, shots])
				shots += 1
		elif s == "attack":
			ma.sample(dt2)
			at += dt2
	w._auto = []
	if ch > 0.5:
		_putq(rows, st, mc, "%s / галоп (%.1f с)" % [kind, ch], true)
	# удар: герой стоит
	w.player.velocity = Vector3.ZERO
	t = 0.0
	while t < 8.0:
		if st.get("cam") != null:
			_cam_far(st, e)
		await w.get_tree().process_frame
		var dt3: float = w.get_process_delta_time()
		t += dt3
		if String(e.state) == "attack":
			ma.sample(dt3)
			at += dt3
	if at > 0.0:
		_putq(rows, st, ma, "%s / удар (%.1f с)" % [kind, at])
	print("[quad] %s: самый быстрый поворот корпуса %.0f°/с, состояние %s" % [kind, e.turn_max, e.state])
	w.clear_enemies()
	w.hp = w.HP_MAX


static func _putq(rows: Array, st: Dictionary, m: BCQuadMeter, tag: String, turning := false) -> void:
	var r := m.row(tag, turning)
	rows.append(r)
	print("[quad] " + r)
	print("[quad]   лапы: " + m.paws())
	if not m.faults(turning).is_empty():
		st.bad = int(st.bad) + 1


static func _cam_far(st: Dictionary, b: Node3D) -> void:
	var c: Camera3D = st.cam
	var f := b.global_transform.basis.z
	f.y = 0.0
	f = f.normalized()
	var side := Vector3(f.z, 0.0, -f.x)
	c.look_at_from_position(b.global_position + side * 8.0 - f * 2.0 + Vector3.UP * 3.5, b.global_position + Vector3.UP * 1.3, Vector3.UP)
	c.current = true


## Главарь муров, удар ногой: герой стоит перед ним на 1,2 / 1,8 / 2,4 м (дальше 2,4 удар не начинается),
## по два удара на каждое место. Пока удар не начат, герой держится на этом расстоянии (главарь держит дистанцию
## и может отходить). Замер — где стопа относительно тела героя в миг урона (BCStrikeMeter, сигнал melee).
static func _kick(w: Node, rows: Array, st: Dictionary) -> void:
	w.clear_enemies()
	await _arm(w, "")
	w.player.velocity = Vector3.ZERO
	w.player.global_position = HOME
	var e := w.spawn_enemy("mur_boss", HOME + Vector3(3, 0, 0)) as ULMur
	if e == null:
		print("[strike] нет главаря")
		return
	e.hp = 100000.0
	e.set_meta("hp", 100000.0)
	e._notice(w.player.global_position)
	var sm := BCStrikeMeter.new(e, w.player, w.rig)
	var dists := [1.2, 1.8, 2.4]
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--as-kd="):
			dists = Array(a.substr(8).split(",")).map(func(x: String) -> float: return float(x))
	# освоиться: заметил, развернулся
	var t := 0.0
	while t < 1.5:
		await w.get_tree().process_frame
		t += w.get_process_delta_time()
	var n := 0
	for dd in dists:
		for rep in 2:
			var f := Vector3(sin(e.rotation.y), 0, cos(e.rotation.y))
			w.player.global_position = Vector3(e.global_position.x, HOME.y, e.global_position.z) + f * float(dd)
			w.player.velocity = Vector3.ZERO
			e._kick_cd = 0.0
			var n0: int = sm.hits.size() + sm.whiffs.size()
			t = 0.0
			var after := -1.0
			while t < 5.0:
				var ph := String(e.phase)
				# пока главарь не начал подходить на удар (или бить) — герой на месте dd (главарь держит дистанцию)
				if after < 0.0 and not ph.begins_with("sp_kick") and e._kick_go <= 0.0:
					var to: Vector3 = w.player.global_position - e.global_position
					to.y = 0.0
					if absf(to.length() - float(dd)) > 0.05 and to.length() > 0.05:
						w.player.global_position = Vector3(e.global_position.x, HOME.y, e.global_position.z) + to.normalized() * float(dd)
				if st.get("cam") != null:
					_cam_side(st, w.player, e)
				await w.get_tree().process_frame
				var dt: float = w.get_process_delta_time()
				t += dt
				sm.sample(dt)
				if after < 0.0 and sm.hits.size() + sm.whiffs.size() > n0:
					after = t
					n += 1
					await _shot(w, st, "kick_%d_%.1f" % [n, float(dd)])
				if after >= 0.0 and t - after > 0.3:
					break
	for h in sm.hits:
		if not sm.judge(h).ok:
			st.bad = int(st.bad) + 1
	for h in sm.whiffs:
		st.bad = int(st.bad) + 1
		print("[strike] главарь: удар ногой мимо по правилу мира (герой в %.2f м)" % float(h.dist))
	for r in sm.rows("mur_boss"):
		rows.append(r)
		print("[strike] " + r)
	print("[strike] mur_boss: начато ударов ногой %d, с уроном %d, мимо %d" % [sm.starts.size(), sm.hits.size(), sm.whiffs.size()])
	w.clear_enemies()
	w.hp = w.HP_MAX


## стойка героя сбоку (--as-who=posture [--as-arm=none,tt,ak74m] [--as-hero=hero2]): наклон корпуса вперёд (+) и
## назад (−) — линия таз → голова, её низ (таз → середина спины) и верх (середина спины → голова); где голова, таз и
## колени над серединой стоп (щиколоток), см вперёд. Стоя ровно человек держит голову и таз над стопами (линия отвеса
## от уха через плечо и таз проходит чуть впереди щиколотки), корпус — почти вертикально. Снимки posture_<…>.png сбоку
static func _posture(w: Node, arms: Array) -> void:
	var rig: BCCharacter = w.rig
	var fk := rig.skel.get_node_or_null("FootIK")
	if fk != null and "debug" in fk:
		fk.debug = true
	for n in ["Hip", "Head", "Spine02", "L_Foot", "R_Foot", "L_Calf", "R_Calf", "L_Thigh", "R_Thigh"]:
		if not rig.probe.bones.has(n):
			rig.probe.bones.append(n)
	rig.probe._idx.clear()
	var cam := Camera3D.new()
	cam.projection = Camera3D.PROJECTION_ORTHOGONAL
	cam.size = 2.3
	w.add_child(cam)
	var hero := ULHeroes.current()
	if "--as-raw=1" in OS.get_cmdline_user_args():
		# поза самого клипа: без поправок (стопы на землю, руки к оружию, выравнивание конечностей, отшатывание)
		for ch in rig.skel.get_children():
			if ch is SkeletonModifier3D and not (ch is BCProbe):
				(ch as SkeletonModifier3D).active = false
				print("[posture] выключено: %s" % ch.name)
		hero += "_raw"
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--as-off="):
			# выключить только эти поправки (поиск, какая из них меняет стойку)
			for nmo in a.substr(9).split(","):
				var ch := rig.skel.get_node_or_null(nmo)
				if ch is SkeletonModifier3D:
					(ch as SkeletonModifier3D).active = false
			hero += "_off_" + a.substr(9).replace(",", "_")
	for id in arms:
		var nm := String(id) if String(id) != "" else "руки"
		w.clear_enemies()
		w.player.global_position = HOME
		w.player.rotation.y = PI * 0.5
		w.player.velocity = Vector3.ZERO
		await _arm(w, String(id))
		# --as-stance=aim — стойка прицела (как при стрельбе: левая нога вперёд, корпус к оружию)
		var aim := "--as-stance=aim" in OS.get_cmdline_user_args() and String(id) != ""
		if aim:
			nm += "_aim"
		var t0 := 0.0
		while t0 < 1.5:
			if aim:
				w.aiming = true
				rig.hold.set_stance("aim")
			await w.get_tree().process_frame
			t0 += w.get_process_delta_time()
		var sum := {}
		var n := 0
		var t := 0.0
		while t < 2.0:
			if aim:
				w.aiming = true
				rig.hold.set_stance("aim")
			await w.get_tree().process_frame
			t += w.get_process_delta_time()
			var pp: Dictionary = rig.probe.pos
			if not pp.has("Hip") or not pp.has("L_Foot") or not pp.has("L_Calf"):
				continue
			var sx := rig.skel.global_transform
			var f: Vector3 = w.player.global_transform.basis.z
			f.y = 0.0
			f = f.normalized()
			var hip: Vector3 = sx * (pp.Hip as Vector3)
			var mid: Vector3 = sx * (pp.Spine02 as Vector3)
			var head: Vector3 = sx * (pp.Head as Vector3)
			var feet: Vector3 = (sx * (pp.L_Foot as Vector3) + sx * (pp.R_Foot as Vector3)) * 0.5
			var knee: Vector3 = (sx * (pp.L_Calf as Vector3) + sx * (pp.R_Calf as Vector3)) * 0.5
			var v := {
				"trunk": rad_to_deg(atan2((head - hip).dot(f), (head - hip).y)),
				"low": rad_to_deg(atan2((mid - hip).dot(f), (mid - hip).y)),
				"up": rad_to_deg(atan2((head - mid).dot(f), (head - mid).y)),
				"head": (head - feet).dot(f) * 100.0,
				"hip": (hip - feet).dot(f) * 100.0,
				"knee": (knee - feet).dot(f) * 100.0,
				"hip_h": (hip.y - feet.y) * 100.0,
				"lf": (sx * (pp.L_Foot as Vector3) - feet).dot(f) * 100.0,
			}
			if pp.has("L_Thigh"):
				for sd in ["L", "R"]:
					var th: Vector3 = sx * (pp[sd + "_Thigh"] as Vector3)
					var ca: Vector3 = sx * (pp[sd + "_Calf"] as Vector3)
					var ft: Vector3 = sx * (pp[sd + "_Foot"] as Vector3)
					v["k" + sd] = rad_to_deg((ca - th).angle_to(ft - ca))
			for k in v:
				sum[k] = float(sum.get(k, 0.0)) + float(v[k])
			n += 1
		for k in sum:
			sum[k] = float(sum[k]) / maxf(float(n), 1.0)
		print("[posture] %s / %s (%s): корпус %+.1f° (низ %+.1f°, верх %+.1f°); над стопами: голова %+.0f см, таз %+.0f см, колени %+.0f см; кадров %d" % [
			hero, nm, String(rig.cur_state) if "cur_state" in rig else "", float(sum.get("trunk", 0.0)), float(sum.get("low", 0.0)), float(sum.get("up", 0.0)),
			float(sum.get("head", 0.0)), float(sum.get("hip", 0.0)), float(sum.get("knee", 0.0)), n])
		print("[posture-state] %s / %s: поза клипа «%s», стойка оружия «%s», выбрано героем «%s»" % [hero, nm, String(rig._pose),
			rig.hold.stance_now() if rig.hold != null and rig.hold.wid != "" else "—", String(w._pose_now)])
		var fik := rig.skel.get_node_or_null("FootIK")
		print("[posture-legs] %s / %s: таз над стопами %.0f см; сгиб колена Л %.0f°, П %.0f°; левая стопа %+.0f см от середины (вперёд +); таз опущен поправкой стоп %s" % [
			hero, nm, float(sum.get("hip_h", 0.0)), float(sum.get("kL", 0.0)), float(sum.get("kR", 0.0)), float(sum.get("lf", 0.0)),
			("%.1f см" % (float(fik._pelvis) * 100.0)) if fik != null and "_pelvis" in fik else "—"])
		if fik != null and "_off" in fik:
			var ld: Dictionary = fik.last_debug
			print("[posture-fik] %s / %s: стопы подняты на %.1f / %.1f см, проскальзывание %.1f / %.1f см, сдвиг к фиксации %s" % [hero, nm,
				float(fik._off[0]) * 100.0, float(fik._off[1]) * 100.0, float(fik._skim[0]) * 100.0, float(fik._skim[1]) * 100.0,
				str((ld.get("lock_d", []) as Array).map(func(x): return snappedf((x as Vector3).length() * 100.0, 0.1)))])
		var o: Vector3 = w.player.global_position
		var fw: Vector3 = w.player.global_transform.basis.z
		fw.y = 0.0
		fw = fw.normalized()
		var right := Vector3(-fw.z, 0.0, fw.x)
		cam.look_at_from_position(o + right * 5.0 + Vector3.UP * 0.95, o + Vector3.UP * 0.95, Vector3.UP)
		cam.current = true
		await w.get_tree().process_frame
		# точки костей на снимке (x, y в пикселях) — для линий скелета и отвеса от щиколотки
		var pts := []
		var sx2 := rig.skel.global_transform
		for b in ["Head", "Spine02", "Hip", "L_Calf", "R_Calf", "L_Foot", "R_Foot"]:
			if rig.probe.pos.has(b):
				var sp := cam.unproject_position(sx2 * (rig.probe.pos[b] as Vector3))
				pts.append("%s=%.0f,%.0f" % [b, sp.x, sp.y])
		print("[posture-px] %s_%s %s" % [hero, nm, " ".join(pts)])
		await w._snap("posture_%s_%s" % [hero, nm])
		cam.current = false
		await w.get_tree().create_timer(0.3).timeout
		await w._snap("posture_game_%s_%s" % [hero, nm])
		if aim:
			w.aiming = false
			rig.hold.set_stance("ready")
	cam.queue_free()
