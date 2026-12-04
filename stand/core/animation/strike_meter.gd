class_name BCStrikeMeter
extends RefCounted
## Удар врага по герою: где бьющая кисть (у укуса — голова, у топота — стопа) в момент урона относительно тела
## героя. Тело героя — отрезок от земли под ним до головы, его «толщина» — BODY_R. Зазор — расстояние от кисти
## до этого отрезка за вычетом толщины: 0 и меньше — касается, больше REACH_OK — машет мимо.
##   at    — зазор в кадр урона
##   best  — наименьший зазор в окне от 0,3 с до урона до 0,15 с после и когда он был (dt: минус — раньше урона)
## Поза — итоговая (BCProbe: после IK руки, которая доводит лапу до героя).
## Элита (свой скелет четвероногого) — пасть и когти передних лап (ULElite.strike_point: кончик челюсти, когти);
## главарь муров — стопа в ударе ногой (сигнал melee; попал ли — по тому же правилу, что в мире: дальность и дуга).

const BODY_R := 0.16          ## полтолщины туловища героя
const REACH_OK := 0.15        ## зазор до 15 см — достал
const DEEP := -0.12            ## кисть ушла в тело героя глубже 12 см — «проваливается»
const SYNC_OK := 0.12         ## кисть ближе всего к телу не дальше 0,12 с от мига урона — удар и урон совпадают
const WIN := [-0.3, 0.15]

var e: ULEnemy
var hero: Node3D
var hrig: BCCharacter
var t := 0.0
var hist: Array = []          ## [t, {кость: [зазор, высота над землёй]}]
var hits: Array = []          ## {t, atk, clip, bite, dist, dmg, hv}
var starts: Array = []        ## {t, atk} — начатые удары (замах)
var whiffs: Array = []        ## главарь: удар ногой, герой вне дальности или дуги (урона нет)
var _due_prev := -1.0
var _st_prev := ""
var kind_t := 0              ## 0 — монстр на BCCharacter, 1 — Элита (свой скелет), 2 — главарь муров (удар ногой)


func _init(en: ULEnemy, player: Node3D, hero_rig: BCCharacter) -> void:
	e = en
	hero = player
	hrig = hero_rig
	if e is ULElite:
		kind_t = 1
		e.hit_player.connect(_on_hit)
		return
	if e is ULMur:
		kind_t = 2
		(e as ULMur).melee.connect(_on_melee)
	else:
		e.hit_player.connect(_on_hit)
	for n in ["L_Index1", "L_Index3", "R_Index1", "R_Index3", "L_ToeBase", "R_ToeBase"]:
		if not e.rig.probe.bones.has(n):
			e.rig.probe.bones.append(n)
			e.rig.probe._idx.clear()


## главарь муров: удар ногой — попал ли, решается как в мире (world._mur_melee): дальность от места удара и дуга
func _on_melee(at: Vector3, dir: Vector3, reach: float, arc: float, _pct: float, _knock: float) -> void:
	var rel := hero.global_position - at
	var dy := absf(rel.y)
	rel.y = 0.0
	var rec := {"t": t, "atk": "kick", "clip": "kick", "bite": false, "dist": rel.length(), "dmg": 0.0, "hv": 0.0, "lean": 0.0, "eff": ["L_Foot", "R_Foot"]}
	if rel.length() > reach or dy > 1.5 or (rel.length() > 0.3 and rad_to_deg(dir.angle_to(rel.normalized())) > arc * 0.5):
		whiffs.append(rec)
		return
	hits.append(rec)


func _on_hit(dmg: float, _from: Vector3) -> void:
	var d := e.global_position - hero.global_position
	d.y = 0.0
	var hv := Vector3.ZERO
	if hero is CharacterBody3D:
		hv = (hero as CharacterBody3D).velocity
	hv.y = 0.0
	if kind_t == 1:
		# Элита: каким ударом — по последней метке движения (комбо — два удара разными лапами в одном взмахе)
		var el := e as ULElite
		var ev := String(el.events.back()[1]) if not el.events.is_empty() else "bite_hit"
		var eff: Array = {"bite_hit": ["Jaw"], "claw_r_hit": ["R_Claws"], "claw_l_hit": ["L_Claws"]}.get(ev, ["Jaw"])
		hits.append({"t": t, "atk": ev.trim_suffix("_hit"), "clip": el._cur_clip, "bite": ev == "bite_hit", "dist": d.length(), "dmg": dmg, "hv": hv.length(), "lean": 0.0, "eff": eff})
		return
	hits.append({"t": t, "atk": String(e.last_attack), "clip": String(e.rig._action), "bite": bool(e._fx_bite), "dist": d.length(), "dmg": dmg, "hv": hv.length(), "lean": e.rig.hands.last_lean if e.rig.hands != null else 0.0})
	if OS.get_environment("UL_BODY_DBG") == "1" and e.rig.hands != null:
		# разбор: недотянул ли IK руки (цель дальше длины руки) и где плечо
		var sk := e.rig.skel
		var sx := sk.global_transform
		var a := hero.global_position
		var ef := e.global_transform.basis.z
		ef.y = 0.0
		ef = ef.normalized()
		var el := Vector3(ef.z, 0.0, -ef.x)
		var dbg := "[strikedbg] %s ik w=%.2f рывок %.2f err=%.2f, взгляд мимо героя %.0f°" % [e.last_attack, e.rig.hands.weight, e.rig.hands.last_lunge, e.rig.hands.last_err, rad_to_deg(ef.signed_angle_to(Vector3(d.x, 0, d.z) * -1.0, Vector3.UP))]
		for sd in ["L", "R"]:
			var ua := sk.find_bone(sd + "_Upperarm")
			var fa := sk.find_bone(sd + "_Forearm")
			var hd := sk.find_bone(sd + "_Hand")
			if ua < 0:
				continue
			var pu := sx * sk.get_bone_global_pose(ua).origin
			var la := sk.get_bone_global_pose(ua).origin.distance_to(sk.get_bone_global_pose(fa).origin) + sk.get_bone_global_pose(fa).origin.distance_to(sk.get_bone_global_pose(hd).origin)
			var q := Geometry3D.get_closest_point_to_segment(pu, a, a + Vector3.UP * 1.8)
			var rel := pu - e.global_position
			dbg += " | %s плечо до тела %.2f, рука %.2f, плечо вперёд %+.2f влево %+.2f h=%.2f" % [sd, pu.distance_to(q) - BODY_R, la * sx.basis.get_scale().x, rel.dot(ef), rel.dot(el), pu.y - a.y]
		print(dbg)


func sample(dt: float) -> void:
	t += dt
	var a := hero.global_position
	var b := a + Vector3.UP * 1.7
	if hrig.probe.pos.has("Head"):
		b = hrig.skel.global_transform * (hrig.probe.pos.Head as Vector3)
	var g := {}
	if kind_t == 1:
		var el := e as ULElite
		if String(el.state) == "attack" and _st_prev != "attack":
			# подходила на удар (с) и сколько не доставало бы, ударь она с места (если бить как есть — после CLOSE_MAX)
			starts.append({"t": t, "atk": String(el.last_attack), "close": el._close_t, "gap0": el._strike_gap(String(el.last_attack), a)})
		_st_prev = String(el.state)
		for pr in [["Jaw", "bite"], ["R_Claws", "claw_r"], ["L_Claws", "claw_l"]]:
			var p := el.strike_point(String(pr[1]))
			var q := Geometry3D.get_closest_point_to_segment(p, a, b)
			g[pr[0]] = [p.distance_to(q) - BODY_R, p.y - a.y]
		hist.append([t, g])
		return
	if kind_t == 2:
		var ph := String((e as ULMur).phase)
		if ph == "sp_kick" and _st_prev != "sp_kick":
			starts.append({"t": t, "atk": "kick"})
		_st_prev = ph
	elif e._hit_due >= 0.0 and _due_prev < 0.0:
		starts.append({"t": t, "atk": String(e.last_attack)})
	_due_prev = e._hit_due
	var pp: Dictionary = e.rig.probe.pos
	var sx := e.rig.skel.global_transform
	# кисть — ближайшая к телу из трёх точек: запястье, костяшки, концы пальцев (кулак бьёт костяшками, лапа — когтями)
	for n in ["L_Hand", "R_Hand", "Head", "L_Foot", "R_Foot"]:
		var pts := [n]
		if n.ends_with("_Hand"):
			pts = [n, n.left(2) + "Index1", n.left(2) + "Index3"]
		elif n.ends_with("_Foot"):
			pts = [n, n.left(2) + "ToeBase"]                     # стопа бьёт и пяткой, и носком
		for m in pts:
			if not pp.has(m):
				continue
			var p: Vector3 = sx * (pp[m] as Vector3)
			var q := Geometry3D.get_closest_point_to_segment(p, a, b)
			var gp := p.distance_to(q) - BODY_R
			if not g.has(n) or gp < float(g[n][0]):
				g[n] = [gp, p.y - a.y]
	hist.append([t, g])


## чем бьёт: укус — голова, топот — стопы, остальное — кисти
static func effectors(h: Dictionary) -> Array:
	if h.has("eff"):
		return h.eff
	if bool(h.bite):
		return ["Head"]
	if String(h.clip).contains("stomp"):
		return ["L_Foot", "R_Foot"]
	return ["L_Hand", "R_Hand"]


func _gap(row: Array, names: Array) -> Array:
	var best := [INF, 0.0, ""]
	for n in names:
		var g: Dictionary = row[1]
		if g.has(n) and float(g[n][0]) < float(best[0]):
			best = [float(g[n][0]), float(g[n][1]), String(n)]
	return best


## разбор одного удара: [зазор в миг урона, высота, наименьший зазор, когда (dt), чем]
func judge(h: Dictionary) -> Dictionary:
	var names := effectors(h)
	var at := [INF, 0.0, ""]
	var best := [INF, 0.0, ""]
	var bdt := 0.0
	for row in hist:
		var dt := float(row[0]) - float(h.t)
		if at[0] == INF and dt >= -0.001:
			at = _gap(row, names)
		if dt < float(WIN[0]) or dt > float(WIN[1]):
			continue
		var g := _gap(row, names)
		if float(g[0]) < float(best[0]):
			best = g
			bdt = dt
	var why := []
	if float(at[0]) < DEEP:
		why.append("%s уходит в тело на %.0f см" % [_ru(String(at[2])), -float(at[0]) * 100.0])
	if float(at[0]) > REACH_OK:
		why.append("в миг урона %s в %.0f см от тела" % [_ru(String(at[2])), float(at[0]) * 100.0])
	if float(at[0]) > REACH_OK and float(best[0]) <= REACH_OK and absf(bdt) > SYNC_OK:
		why.append("ближе всего %s %s урона на %.2f с" % [_ru(String(best[2])), "раньше" if bdt < 0.0 else "позже", absf(bdt)])
	elif float(best[0]) > REACH_OK:
		why.append("не дотягивается: ближе %.0f см не подходит" % (float(best[0]) * 100.0))
	return {"at": float(at[0]), "h": float(at[1]), "best": float(best[0]), "dt": bdt, "by": String(at[2]), "ok": why.is_empty(), "why": why}


static func _ru(n: String) -> String:
	return {"L_Hand": "левая кисть", "R_Hand": "правая кисть", "Head": "голова", "L_Foot": "левая стопа", "R_Foot": "правая стопа",
		"Jaw": "пасть", "R_Claws": "когти правой лапы", "L_Claws": "когти левой лапы"}.get(n, n)


## удары, которые начались, но урона не было (герой стоял рядом — так быть не должно)
func missed() -> Array:
	var r := []
	for s in starts:
		var got := false
		for h in hits + whiffs:
			if float(h.t) >= float(s.t) and float(h.t) - float(s.t) < 2.5:
				got = true
				break
		if not got and float(s.t) < t - 2.5:
			r.append(s)
	return r


const HEAD := "кто\tудар\tдо героя м\tзазор в миг урона см\tвысота кисти м\tзазор наименьший см\tкогда с\tчем\tкорпус в удар °\tитог"


func rows(kind: String) -> Array:
	var r := []
	for h in hits:
		var j := judge(h)
		r.append("%s\t%s\t%.2f\t%.0f\t%.2f\t%.0f\t%+.2f\t%s\t%.0f\t%s" % [kind, h.atk, float(h.dist), j.at * 100.0, j.h, j.best * 100.0, j.dt, _ru(j.by), float(h.get("lean", 0.0)), "достаёт" if j.ok else "; ".join(j.why)])
	return r
