class_name BCQuadMeter
extends RefCounted
## Замер «заноса» тела четвероногого (Элита и Мутировавшая Элита: свой скелет, без BCCharacter). Поза — кости
## скелета в кадре отрисовки. Оси — от капсулы: «вперёд» — куда она смотрит, «влево» — поперёк. Влево — плюс.
##   lat (таз, грудь, голова) — уход вбок от оси капсулы, м (среднее, размах, наибольшее)
##   roll                     — крен вбок: линия бёдер (таз) и линия лопаток (грудь), градусы
##   bend                     — излом корпуса: линия таз → грудь относительно капсулы, градусы
##   slide                    — скольжение опорной лапы (когти передних, пальцы задних), м/с
## Пороги — для тела 5 м в длину и 2,2 м в ширину (у человека — BCBodyMeter.THR).

const THR := {
	"lat": 0.25,          ## таз или грудь сбоку от оси капсулы дальше 25 см
	"sway": 0.30,         ## таз гуляет вбок больше 30 см за шаг
	"roll": 10.0,         ## корпус завален вбок больше 10°
	"bend": 25.0,         ## корпус изогнут от капсулы больше 25° (на прямом ходу и стоя)
	"slide": 0.30,        ## опорная лапа едет быстрее 0,3 м/с
}
const PAWS := ["L_Claws", "R_Claws", "L_Toes", "R_Toes"]

var body: Node3D
var skel: Skeleton3D
var skip := 0.35
var _t := 0.0
var _s := {}
var _prev := {}
var _low := {}
var _bi := {}
var _frame := -10              ## кадр прошлого замера: был перерыв (замер только в ударе) — скольжение не считается


func _init(b: Node3D, sk: Skeleton3D) -> void:
	body = b
	skel = sk
	for n in ["Pelvis", "Chest", "Head", "L_Thigh", "R_Thigh", "L_Scapula", "R_Scapula"] + PAWS:
		_bi[n] = sk.find_bone(n)


func reset() -> void:
	_t = 0.0
	_s.clear()
	_prev.clear()
	_low.clear()


func _p(n: String) -> Vector3:
	var bi: int = _bi.get(n, -1)
	if bi < 0:
		return Vector3.INF
	return skel.global_transform * skel.get_bone_global_pose(bi).origin


func _add(n: String, v: float) -> void:
	if _t < skip:
		return
	if not _s.has(n):
		_s[n] = [0.0, 0, INF, -INF]
	var a: Array = _s[n]
	a[0] += v
	a[1] += 1
	a[2] = minf(a[2], v)
	a[3] = maxf(a[3], v)


func sample(dt: float) -> void:
	_t += dt
	var fr := Engine.get_process_frames()
	if fr != _frame + 1:
		_prev.clear()
	_frame = fr
	var o := body.global_position
	var f := body.global_transform.basis.z
	f.y = 0.0
	f = f.normalized()
	var left := Vector3(f.z, 0.0, -f.x)
	var pe := _p("Pelvis")
	var ch := _p("Chest")
	var hd := _p("Head")
	if pe == Vector3.INF or ch == Vector3.INF:
		return
	_add("pelvis_lat", (pe - o).dot(left))
	_add("chest_lat", (ch - o).dot(left))
	if hd != Vector3.INF:
		_add("head_lat", (hd - o).dot(left))
	var ax := ch - pe
	ax.y = 0.0
	if ax.length() > 0.05:
		_add("bend", rad_to_deg(f.signed_angle_to(ax.normalized(), Vector3.UP)))
	for pr in [["roll_pelvis", "L_Thigh", "R_Thigh"], ["roll_chest", "L_Scapula", "R_Scapula"]]:
		var l := _p(String(pr[1]))
		var r := _p(String(pr[2]))
		if l != Vector3.INF and r != Vector3.INF:
			var w := l - r
			var hz := Vector2(w.x, w.z).length()
			if hz > 0.05:
				_add(String(pr[0]), rad_to_deg(atan2(w.y, hz)))
	var mv := Vector3.ZERO
	if body is CharacterBody3D:
		mv = (body as CharacterBody3D).velocity
	mv.y = 0.0
	if mv.length() > 0.4:
		_add("speed", mv.length())
	# опорная лапа: не выше 3 см над своим самым низким положением два кадра подряд — должна стоять на месте
	for n in PAWS:
		var p := _p(n)
		if p == Vector3.INF:
			continue
		var ry := p.y - o.y
		if not _low.has(n) or ry < float(_low[n]):
			_low[n] = ry
		if _prev.has(n) and dt > 0.0:
			var pv: Array = _prev[n]
			if ry < float(_low[n]) + 0.03 and float(pv[1]) < float(_low[n]) + 0.03:
				var dv: Vector3 = p - (pv[0] as Vector3)
				dv.y = 0.0
				_add("slide", dv.length() / dt)
				_add("slide_" + n, dv.length() / dt)
				if OS.get_environment("UL_BODY_DBG") == "1" and dv.length() > 0.5:
					print("[quaddbg] t=%.2f %s скачок %.2f м, тело %s, состояние %s, клип %s" % [_t, n, dv.length(), str(o), String(body.get("state")), String(body.get("cur_state"))])
		_prev[n] = [p, ry]


## разбор по лапам: средняя скорость опорной лапы и сколько кадров она стояла
func paws() -> String:
	var r := []
	for n in PAWS:
		var a: Array = _s.get("slide_" + n, [0.0, 0, 0.0, 0.0])
		r.append("%s %.2f м/с (%d кадр., max %.1f)" % [n, mean("slide_" + n), int(a[1]), float(a[3]) if int(a[1]) > 0 else 0.0])
	return ", ".join(r)


func mean(n: String) -> float:
	var a: Array = _s.get(n, [0.0, 0, 0.0, 0.0])
	return float(a[0]) / maxf(float(a[1]), 1.0)


func span(n: String) -> float:
	var a: Array = _s.get(n, [0.0, 0, 0.0, 0.0])
	return 0.0 if int(a[1]) == 0 else float(a[3]) - float(a[2])


func absmax(n: String) -> float:
	var a: Array = _s.get(n, [0.0, 0, 0.0, 0.0])
	return 0.0 if int(a[1]) == 0 else maxf(absf(float(a[2])), absf(float(a[3])))


## замечания; turning — шёл по дуге (излом корпуса на повороте — не ошибка)
func faults(turning := false) -> Array:
	var r := []
	for n in ["pelvis_lat", "chest_lat"]:
		if absmax(n) > THR.lat:
			r.append("%s сбоку %.0f см" % ["таз" if n == "pelvis_lat" else "грудь", absmax(n) * 100.0])
	if span("pelvis_lat") > THR.sway:
		r.append("таз гуляет %.0f см" % (span("pelvis_lat") * 100.0))
	for n in ["roll_pelvis", "roll_chest"]:
		if absmax(n) > THR.roll:
			r.append("крен %s %.0f°" % ["таза" if n == "roll_pelvis" else "груди", absmax(n)])
	if not turning and absmax("bend") > THR.bend:
		r.append("корпус изогнут %.0f°" % absmax("bend"))
	if mean("slide") > THR.slide:
		r.append("лапа едет %.2f м/с" % mean("slide"))
	return r


func row(tag: String, turning := false) -> String:
	var fl := faults(turning)
	return "%s\t%.2f\t%+.0f\t%.0f\t%.0f\t%+.0f\t%.0f\t%.0f\t%.1f\t%.1f\t%.0f\t%.2f\t%s" % [
		tag, mean("speed"), mean("pelvis_lat") * 100.0, span("pelvis_lat") * 100.0, absmax("pelvis_lat") * 100.0,
		mean("chest_lat") * 100.0, absmax("chest_lat") * 100.0, absmax("head_lat") * 100.0, absmax("roll_pelvis"),
		absmax("roll_chest"), absmax("bend"), mean("slide"), "годно" if fl.is_empty() else "; ".join(fl)]


const HEAD := "отрезок\tскорость м/с\tтаз вбок ср. см\tтаз размах см\tтаз вбок max см\tгрудь вбок ср. см\tгрудь вбок max см\tголова вбок max см\tкрен таза max°\tкрен груди max°\tизлом корпуса max°\tлапа едет м/с\tитог"
