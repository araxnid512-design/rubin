class_name ULLootMarks
extends MultiMeshInstance3D
## Подсветка того, что можно взять: под каждым предметом на земле рядом с героем — мягкое золотистое кольцо,
## которое «дышит». Одна сетка-множество (один вызов отрисовки), положения обновляются несколько раз в секунду.

const MAX := 24
const SHADER := """shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, shadows_disabled;
void fragment() {
	float r = length(UV - 0.5) * 2.0;
	// 02.12: тише и тоньше (яркое золотое кольцо выглядело аркадно) — видно, но не светится, как в мультфильме
	float ring = smoothstep(0.66, 0.8, r) * (1.0 - smoothstep(0.84, 0.98, r));
	float core = (1.0 - smoothstep(0.0, 0.75, r)) * 0.1;
	float pulse = 0.75 + 0.25 * sin(TIME * 2.2);
	ALBEDO = vec3(0.92, 0.84, 0.62) * (ring * 0.42 + core) * pulse;
}
"""


func _init() -> void:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	var q := QuadMesh.new()
	q.size = Vector2.ONE
	q.orientation = PlaneMesh.FACE_Y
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
		multimesh.set_instance_transform(i, Transform3D(Basis().scaled(Vector3(s, 1.0, s)), (pts[i][0] as Vector3) + Vector3.UP * 0.06))
	multimesh.visible_instance_count = n
