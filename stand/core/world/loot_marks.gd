class_name ULLootMarks
extends MultiMeshInstance3D
## Подсветка того, что можно взять (как в Last Day): над предметом на земле рядом с героем — небольшой блик-звёздочка,
## который время от времени вспыхивает (у каждого предмета — своё время), без колец на полу. Одна сетка-множество
## (один вызов отрисовки), положения обновляются несколько раз в секунду.

const MAX := 24
const SHADER := """shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, depth_test_disabled, cull_disabled, shadows_disabled, fog_disabled;
varying float ph;
void vertex() {
	// лицом к камере, размер на экране не зависит от угла
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0], INV_VIEW_MATRIX[1], INV_VIEW_MATRIX[2], MODEL_MATRIX[3]);
	ph = fract(MODEL_MATRIX[3].x * 0.37 + MODEL_MATRIX[3].z * 0.61);
}
void fragment() {
	vec2 c = (UV - 0.5) * 2.0;
	// четырёхлучевая звёздочка и мягкий центр
	float star = max(1.0 - smoothstep(0.0, 0.11, abs(c.x)) , 1.0 - smoothstep(0.0, 0.11, abs(c.y)));
	star *= 1.0 - smoothstep(0.2, 1.0, length(c));
	float core = 1.0 - smoothstep(0.0, 0.32, length(c));
	// вспышка раз в ~2,4 с, у каждого предмета со своим сдвигом; между вспышками — едва заметное мерцание
	float t = fract(TIME / 2.4 + ph);
	float flash = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.12, 0.38, t));
	float k = 0.12 + 0.88 * flash;
	ALBEDO = vec3(1.0, 0.95, 0.82) * (star * 0.9 + core * 0.6) * k;
}
"""


func _init() -> void:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	var q := QuadMesh.new()
	q.size = Vector2.ONE
	mm.mesh = q
	mm.instance_count = MAX
	mm.visible_instance_count = 0
	multimesh = mm
	var mat := ShaderMaterial.new()
	var sh := Shader.new()
	sh.code = SHADER
	mat.shader = sh
	mat.render_priority = 2
	material_override = mat
	cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	custom_aabb = AABB(Vector3(-500, -20, -500), Vector3(1000, 60, 1000))


## pts — [где (на земле), размер кольца, м]
func show_at(pts: Array) -> void:
	var n := mini(pts.size(), MAX)
	for i in n:
		var s := float(pts[i][1])
		var b := 0.2 + s * 0.1
		multimesh.set_instance_transform(i, Transform3D(Basis().scaled(Vector3(b, b, b)), (pts[i][0] as Vector3) + Vector3.UP * (0.15 + s * 0.25)))
	multimesh.visible_instance_count = n
