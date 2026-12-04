class_name BCBodyMeter
extends RefCounted
## Замер «заноса» тела: насколько видимое тело уходит от капсулы персонажа и куда клонится. Поза — итоговая
## (BCProbe, после стоп, рук и оружия), по кадрам отрисовки. Оси — от капсулы: «вперёд» — куда она смотрит,
## «влево» — поперёк. Знаки: влево и вперёд — плюс.
##   lat (таз, голова)  — уход вбок от оси капсулы, м
##   roll               — крен корпуса вбок (таз → голова), градусы
##   pitch              — наклон корпуса вперёд, градусы
##   legs               — куда смотрят бёдра относительно капсулы, градусы
##   move               — куда смотрят бёдра относительно хода (только на ходу), градусы
##   slide              — скольжение опорной стопы, м/с
## Пороги «плохо» — THR; таблица одной строкой — row().

const THR := {
	"head_lat": 0.12,       ## голова сбоку от оси капсулы дальше 12 см — тело «вываливается» из персонажа
	"hip_sway": 0.10,       ## таз гуляет вбок больше 10 см (размах за шаг)
	"roll": 8.0,            ## корпус завален вбок больше 8°
	"legs": 30.0,           ## бёдра развёрнуты от капсулы больше 30° (не в шаге боком)
	"move": 30.0,           ## на ходу бёдра смотрят мимо хода больше 30° (не в прицельном шаге)
	"slide": 0.30,          ## опорная стопа едет быстрее 0,3 м/с
}

var body: Node3D
var rig: BCCharacter
var skip := 0.35            ## первые доли секунды отрезка — переход, в «установившееся» не входят
var _t := 0.0
var _s := {}                ## имя → [сумма, число, наименьшее, наибольшее] (установившееся)
var _pk := {}               ## имя → наибольшее по модулю за весь отрезок (с переходом)
var _prev := {}
var _gy := 0.0
var series: Array = []      ## [t, hip_lat, head_lat, roll] — для графика
var _frame := -10           ## кадр прошлого замера: был перерыв (замер только в ударе или в погоне) — скольжение не считается


func _init(b: Node3D, r: BCCharacter) -> void:
	body = b
	rig = r
	for n in ["L_Thigh", "R_Thigh", "Spine02"]:
		if not rig.probe.bones.has(n):
			rig.probe.bones.append(n)
			rig.probe._idx.clear()


func reset() -> void:
	_t = 0.0
	_s.clear()
	_pk.clear()
	_prev.clear()
	series.clear()


func _add(n: String, v: float, steady: bool) -> void:
	_pk[n] = maxf(float(_pk.get(n, 0.0)), absf(v))
	if not steady:
		return
	if not _s.has(n):
		_s[n] = [0.0, 0, INF, -INF]
	var a: Array = _s[n]
	a[0] += v
	a[1] += 1
	a[2] = minf(a[2], v)
	a[3] = maxf(a[3], v)


## один кадр; moving_dir — куда идёт (по земле), aim_move — прицельный шаг (боком и назад бёдра по ходу не меряются)
func sample(dt: float, aim_move := false) -> void:
	_t += dt
	var fr := Engine.get_process_frames()
	if fr != _frame + 1:
		_prev.clear()
	_frame = fr
	var pp: Dictionary = rig.probe.pos
	if not pp.has("Hip") or not pp.has("Head") or not pp.has("L_Thigh"):
		return
	var sx := rig.skel.global_transform
	var o := body.global_position
	var f := body.global_transform.basis.z
	f.y = 0.0
	f = f.normalized()
	var left := Vector3(f.z, 0.0, -f.x)
	var hip: Vector3 = sx * (pp.Hip as Vector3)
	var head: Vector3 = sx * (pp.Head as Vector3)
	var lt: Vector3 = sx * (pp.L_Thigh as Vector3)
	var rt: Vector3 = sx * (pp.R_Thigh as Vector3)
	var steady := _t >= skip
	var hl := (hip - o).dot(left)
	var hd := (head - o).dot(left)
	_add("hip_lat", hl, steady)
	_add("hip_fwd", (hip - o).dot(f), steady)
	_add("head_lat", hd, steady)
	_add("head_fwd", (head - o).dot(f), steady)
	var up := head - hip
	var roll := rad_to_deg(atan2(up.dot(left), up.y))
	_add("roll", roll, steady)
	_add("pitch", rad_to_deg(atan2(up.dot(f), up.y)), steady)
	var lv := lt - rt
	lv.y = 0.0
	var bf := lv.cross(Vector3.UP).normalized()
	_add("legs", rad_to_deg(f.signed_angle_to(bf, Vector3.UP)), steady)
	var mv := Vector3.ZERO
	if body is CharacterBody3D:
		mv = (body as CharacterBody3D).velocity
	mv.y = 0.0
	if mv.length() > 0.4:
		_add("speed", mv.length(), steady)
		if not aim_move:
			_add("move", rad_to_deg(mv.normalized().signed_angle_to(bf, Vector3.UP)), steady)
	series.append([_t, hl, hd, roll])
	# опорная стопа: носок не выше 3 см над самым низким положением два кадра подряд — должен стоять на месте
	# считается только нижняя из двух стоп: волочащаяся стопа в начале переноса тоже у земли, но это не опора
	var lowf := "L_ToeBase"
	if pp.has("L_ToeBase") and pp.has("R_ToeBase") and (pp.R_ToeBase as Vector3).y < (pp.L_ToeBase as Vector3).y:
		lowf = "R_ToeBase"
	for fn in ["L_ToeBase", "R_ToeBase"]:
		if not pp.has(fn):
			continue
		var fp: Vector3 = sx * (pp[fn] as Vector3)
		var ry: float = fp.y - o.y
		if not _prev.has("low") or ry < float(_prev.low):
			_prev["low"] = ry
		if fn == lowf and _prev.has(fn) and dt > 0.0:
			var py: float = (_prev[fn] as Vector3).y - _gy
			if ry < float(_prev.low) + 0.02 and py < float(_prev.low) + 0.02:
				var dv: Vector3 = fp - (_prev[fn] as Vector3)
				dv.y = 0.0
				_add("slide", dv.length() / dt, steady)
				if mv.length() > 0.4:
					_add("slide_fwd", dv.dot(mv.normalized()) / dt, steady)      # + стопа едет вперёд (клип «отстаёт» от тела)
		_prev[fn] = fp
	_gy = o.y


func mean(n: String) -> float:
	var a: Array = _s.get(n, [0.0, 0, 0.0, 0.0])
	return float(a[0]) / maxf(float(a[1]), 1.0)


func span(n: String) -> float:
	var a: Array = _s.get(n, [0.0, 0, 0.0, 0.0])
	return 0.0 if int(a[1]) == 0 else float(a[3]) - float(a[2])


func absmax(n: String) -> float:
	var a: Array = _s.get(n, [0.0, 0, 0.0, 0.0])
	return 0.0 if int(a[1]) == 0 else maxf(absf(float(a[2])), absf(float(a[3])))


func peak(n: String) -> float:
	return float(_pk.get(n, 0.0))


## замечания по порогам; side_ok — шаг боком/назад (бёдра от капсулы не меряются)
func faults(side_ok := false) -> Array:
	var r := []
	if absmax("head_lat") > THR.head_lat:
		r.append("голова сбоку %.0f см" % (absmax("head_lat") * 100.0))
	if span("hip_lat") > THR.hip_sway:
		r.append("таз гуляет %.0f см" % (span("hip_lat") * 100.0))
	if absmax("roll") > THR.roll:
		r.append("крен %.0f°" % absmax("roll"))
	if not side_ok and _s.has("speed") and absmax("legs") > THR.legs:      # стоя ноги могут стоять вполоборота (стойка стрелка)
		r.append("бёдра от капсулы %.0f°" % absmax("legs"))
	if _s.has("move") and absmax("move") > THR.move:
		r.append("бёдра мимо хода %.0f°" % absmax("move"))
	if mean("slide") > THR.slide:
		r.append("стопа едет %.2f м/с" % mean("slide"))
	return r


func row(tag: String, side_ok := false) -> String:
	var fl := faults(side_ok)
	return "%s\t%.2f\t%+.0f\t%.0f\t%+.0f\t%.0f\t%.0f\t%+.1f\t%.1f\t%+.0f\t%.0f\t%.0f\t%.2f\t%+.2f\t%s" % [
		tag, mean("speed"), mean("hip_lat") * 100.0, span("hip_lat") * 100.0, mean("head_lat") * 100.0,
		absmax("head_lat") * 100.0, peak("head_lat") * 100.0, mean("roll"), absmax("roll"), mean("pitch"),
		absmax("legs"), absmax("move"), mean("slide"), mean("slide_fwd"), "годно" if fl.is_empty() else "; ".join(fl)]


const HEAD := "отрезок\tскорость м/с\tтаз вбок ср. см\tтаз размах см\tголова вбок ср. см\tголова вбок max см\tголова max с переходом см\tкрен ср.°\tкрен max°\tнаклон вперёд ср.°\tбёдра от капсулы max°\tбёдра от хода max°\tстопа едет м/с\tстопа вдоль хода м/с\tитог"
