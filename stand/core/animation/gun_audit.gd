class_name BCGunAudit
extends RefCounted
## Контроль позы стрелка измерениями (проверка --as-test=poseaudit и строка в «Редакторе стоек» стенда).
## По итоговой позе скелета (после хвата оружия — вызывать из сигнала skeleton_updated) меряется:
##   el_up_r / el_up_l   — высота локтя относительно плеча, см (+ выше плеча);
##   el_out_r / el_out_l — отвод локтя в сторону от бока (от плеча вдоль линии плеч наружу), см;
##   hand_out_r / _l     — на сколько кисть вышла за плечо в сторону, см;
##   wr_r / wr_l         — кисть: [сгиб (+ к ладони), отклонение (+ к большому пальцу)], град;
##   palm_r / palm_l     — ладонь до рукояти / цевья, см (−1 — рука не на оружии: перезарядка, одна рука);
##   lean, lean_side     — наклон корпуса (таз → середина плеч) вперёд и вбок относительно позы покоя, град;
##   twist               — скручивание: линия плеч относительно линии бёдер, град (+ правое плечо назад);
##   dev, dev_yaw, dev_pitch — ствол относительно направления на цель / хода: всего, вбок (+ вправо), вверх, град;
##   body, head          — на сколько оружие входит в туловище и в голову, см.
## Пороги «плохо» — LIM; flags() даёт список замечаний словами.

const LIM := {
	"el_up": 2.0,        # локоть выше плеча, см
	"el_out": 22.0,      # отвод локтя от бока, см
	"palm": 3.0,         # ладонь от точки хвата, см
	"lean_run": 20.0,    # наклон корпуса на ходу, град
	"twist": 35.0,       # скручивание таза относительно плеч, град
	"aim": 5.0,          # ствол от цели в прицеле, град
	"body": 4.0,         # оружие в туловище, см
	"head": 1.0,         # оружие в голову, см
	"hand_out": 10.0,    # кисть за плечо в сторону (шире ладони), см
}
const TORSO_W := 0.03    ## туловище шире линии плечевых суставов на столько, м (в каждую сторону)
const TORSO_D := 0.10    ## половина глубины грудной клетки, м
const HEAD_R := 0.095    ## голова — шар, м
const BUTT_SKIP := 0.10  ## столько от затыльника приклада не проверяется (упор в плечо), м
const HEAD_UP := 0.09    ## центр шара над костью головы, м


static func measure(sk: Skeleton3D, h: BCWeaponHold, ref := Vector3.ZERO) -> Dictionary:
	var k := h.k
	var up := h.upv
	var fw := h.fwd if ref == Vector3.ZERO else ref.normalized()
	var g := func(n: String) -> Vector3: return sk.get_bone_global_pose(sk.find_bone(n)).origin
	var r0 := func(n: String) -> Vector3: return sk.get_bone_global_rest(sk.find_bone(n)).origin
	var SR: Vector3 = g.call("R_Upperarm")
	var SL: Vector3 = g.call("L_Upperarm")
	var mid := (SR + SL) * 0.5
	var hip: Vector3 = g.call("Hip")
	var side := SR - SL
	side = (side - up * side.dot(up)).normalized()             # линия плеч, вправо
	var front := up.cross(side).normalized()
	if front.dot(h.fwd) < 0.0:
		front = -front
	var m := {}
	for sd: String in ["R", "L"]:
		var s := sd.to_lower()
		var sh: Vector3 = SR if sd == "R" else SL
		var el: Vector3 = g.call(sd + "_Forearm")
		var wr: Vector3 = g.call(sd + "_Hand")
		var o := side if sd == "R" else -side
		m["el_up_" + s] = (el - sh).dot(up) / k * 100.0
		m["el_out_" + s] = (el - sh).dot(o) / k * 100.0
		m["hand_out_" + s] = (wr - sh).dot(o) / k * 100.0
		m["wr_" + s] = [float(h.joints[sd][0]), float(h.joints[sd][1])]
	# корпус: таз → середина плеч против позы покоя
	var sp := mid - hip
	var sp0: Vector3 = ((r0.call("R_Upperarm") as Vector3) + (r0.call("L_Upperarm") as Vector3)) * 0.5 - (r0.call("Hip") as Vector3)
	var rg := h.fwd.cross(up).normalized()
	m["lean"] = rad_to_deg(atan2(sp.dot(h.fwd), sp.dot(up)) - atan2(sp0.dot(h.fwd), sp0.dot(up)))
	m["lean_side"] = rad_to_deg(atan2(sp.dot(rg), sp.dot(up)) - atan2(sp0.dot(rg), sp0.dot(up)))
	var hl: Vector3 = (g.call("R_Thigh") as Vector3) - (g.call("L_Thigh") as Vector3)
	var hl0: Vector3 = (r0.call("R_Thigh") as Vector3) - (r0.call("L_Thigh") as Vector3)
	var sl0: Vector3 = (r0.call("R_Upperarm") as Vector3) - (r0.call("L_Upperarm") as Vector3)
	var yw := func(v: Vector3) -> float: return atan2(v.dot(h.fwd), v.dot(rg))
	m["twist"] = -rad_to_deg(angle_difference(yw.call(hl) - yw.call(hl0), yw.call(SR - SL) - yw.call(sl0)))
	m["pull"] = (h._lpull + h._lslide) / k * 100.0 if h.wid != "" else 0.0     # левая рука не достаёт: ладонь съехала по цевью + оружие подтянуто, см
	m["palm_r"] = -1.0
	m["palm_l"] = -1.0
	m["dev"] = 0.0
	m["dev_yaw"] = 0.0
	m["dev_pitch"] = 0.0
	m["body"] = 0.0
	m["head"] = 0.0
	if h.wid == "" or h.node == null or h.drawn < 1.0:
		return m
	var W := h.node.transform
	var w: Dictionary = h.w
	var pt := func(a: Array) -> Vector3: return W * Vector3(a[0], a[1], a[2])
	var wf := (-W.basis.z).normalized()
	var wu := W.basis.y.normalized()
	var wr2 := W.basis.x.normalized()
	# ладони
	var palm := func(sd: String) -> Vector3: return sk.get_bone_global_pose(int(h._hf[sd].hand)) * (h._hf[sd].palm_l as Vector3)
	var G: Vector3 = pt.call(w.grip)
	var gh := float(w.get("grip_half", 0.014))
	m["palm_r"] = maxf(0.0, ((palm.call("R") as Vector3).distance_to(G) / k - gh - 0.012)) * 100.0
	if h.two_hands and h._reload_t < 0.0 and h._pump() <= 0.0 and String(w.get("mode", "")) != "melee":
		var pl: Vector3 = palm.call("L")
		if String(w.mode) == "rifle" and w.has("fore"):
			var a: Vector3 = pt.call(w.get("fore_min", w.fore))
			var b: Vector3 = pt.call(w.fore)
			var ab := b - a
			var t := clampf((pl - a).dot(ab) / maxf(ab.length_squared(), 0.000001), 0.0, 1.0)
			m["palm_l"] = maxf(0.0, pl.distance_to(a + ab * t) / k - float(w.get("fore_half", 0.02)) - 0.012) * 100.0
		else:
			var c := G - wr2 * ((gh + 0.036) * k) + wf * (0.012 * k) - wu * (0.014 * k)
			m["palm_l"] = maxf(0.0, pl.distance_to(c) / k - 0.012) * 100.0
	# ствол
	var rr := fw.cross(up).normalized()
	m["dev"] = rad_to_deg(wf.angle_to(fw))
	m["dev_yaw"] = rad_to_deg(atan2(wf.dot(rr), wf.dot(fw)))
	m["dev_pitch"] = rad_to_deg(asin(clampf(wf.dot(up), -1.0, 1.0)))
	# оружие сквозь туловище и голову: точки по оси оружия (приклад — дульный срез)
	if String(w.get("mode", "")) != "melee" and w.has("muzzle"):
		var mz: Vector3 = pt.call(w.muzzle)
		var bt: Vector3 = pt.call(w.butt) if w.has("butt") else mz - wf * (wf.dot(mz - G))
		if w.has("butt"):
			bt = bt.move_toward(mz, BUTT_SKIP * k)      # затыльник приклада упирается в плечо — он не «сквозь тело»
		var hw := SR.distance_to(SL) * 0.5 + TORSO_W * k
		var hd := TORSO_D * k
		var hc: Vector3 = sk.get_bone_global_pose(sk.find_bone("Head")).origin + up * (HEAD_UP * k)
		var ax := mid - hip
		for i in 17:
			var p := bt.lerp(mz, float(i) / 16.0)
			var t2 := (p - hip).dot(ax) / ax.length_squared()
			if t2 > 0.0 and t2 < 1.0:
				var r := p - (hip + ax * t2)
				var q := Vector2(r.dot(side) / hw, r.dot(front) / hd).length()
				if q < 1.0:
					m["body"] = maxf(float(m.body), (1.0 - q) * hd / k * 100.0)
			m["head"] = maxf(float(m.head), (HEAD_R * k - p.distance_to(hc)) / k * 100.0)
	return m


## худшее из двух замеров (для отрезка движения): у «чем больше, тем хуже» — большее, у знаковых — большее по модулю
static func worst(a: Dictionary, b: Dictionary) -> Dictionary:
	if a.is_empty():
		return b.duplicate(true)
	var o := a.duplicate(true)
	for key in b:
		if key in ["wr_r", "wr_l"]:
			for i in 2:
				if absf(float(b[key][i])) > absf(float(o[key][i])):
					o[key][i] = b[key][i]
		elif key in ["lean", "lean_side", "twist", "dev_yaw", "dev_pitch"]:
			if absf(float(b[key])) > absf(float(o[key])):
				o[key] = b[key]
		else:
			o[key] = maxf(float(o[key]), float(b[key]))
	return o


## замечания к позе; state: rest, walk, run, aim, fire, reload, back, strafe ("" — стойка в редакторе)
static func flags(m: Dictionary, state: String, one_hand := false) -> Array:
	var out := []
	for sd: String in ["r", "l"]:
		var nm := "правый" if sd == "r" else "левый"
		if float(m["el_up_" + sd]) > float(LIM.el_up):
			out.append("%s локоть выше плеча на %.0f см" % [nm, float(m["el_up_" + sd])])
		if float(m["el_out_" + sd]) > float(LIM.el_out):
			out.append("%s локоть отведён на %.0f см" % [nm, float(m["el_out_" + sd])])
		if float(m["palm_" + sd]) > float(LIM.palm):
			out.append("%s ладонь в %.1f см от %s" % ["правая" if sd == "r" else "левая", float(m["palm_" + sd]), "рукояти" if sd == "r" else "цевья"])
		# кисть за плечом — только вне прицела: в прицеле корпус стоит боком к цели и руки вытянуты к ней
		if not state in ["aim", "fire", "back", "strafe"] and float(m["hand_out_" + sd]) > float(LIM.hand_out) and not ((one_hand or state == "reload") and sd == "l"):   # при перезарядке левая рука занята магазином / гранатой
			out.append("%s кисть за плечом на %.0f см" % ["правая" if sd == "r" else "левая", float(m["hand_out_" + sd])])
	if state in ["walk", "run"] and absf(float(m.lean)) > float(LIM.lean_run):
		out.append("корпус наклонён на %.0f°" % float(m.lean))
	if absf(float(m.twist)) > float(LIM.twist):
		out.append("таз скручен на %.0f°" % float(m.twist))
	if state == "aim" and float(m.dev) > float(LIM.aim):
		out.append("ствол мимо цели на %.0f°" % float(m.dev))
	if state in ["fire", "back", "strafe"] and absf(float(m.dev_yaw)) > float(LIM.aim):
		out.append("ствол в сторону от цели на %.0f°" % float(m.dev_yaw))
	if float(m.body) > float(LIM.body):
		out.append("оружие в туловище на %.0f см" % float(m.body))
	if float(m.head) > float(LIM.head):
		out.append("оружие в голову на %.0f см" % float(m.head))
	return out


## строка таблицы
static func row(m: Dictionary) -> String:
	var pl := func(v: float) -> String: return "  — " if v < 0.0 else "%4.1f" % v
	return "локти выс. %+4.0f/%+4.0f отвод %3.0f/%3.0f см | кисть П %+3.0f/%+3.0f Л %+3.0f/%+3.0f° | ладони %s/%s см | корпус %+3.0f° | таз-плечи %+3.0f° | ствол %4.1f° (вбок %+5.1f, вверх %+5.1f) | в тело %2.0f, в голову %2.0f см | недотяг %2.0f см" % [
		float(m.el_up_r), float(m.el_up_l), float(m.el_out_r), float(m.el_out_l),
		float(m.wr_r[0]), float(m.wr_r[1]), float(m.wr_l[0]), float(m.wr_l[1]),
		pl.call(float(m.palm_r)), pl.call(float(m.palm_l)), float(m.lean), float(m.twist),
		float(m.dev), float(m.dev_yaw), float(m.dev_pitch), maxf(0.0, float(m.body)), maxf(0.0, float(m.head)), float(m.get("pull", 0.0))]
