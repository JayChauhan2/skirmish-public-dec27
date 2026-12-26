"""Run Blender in background with --factory-startup --python scripts/bake-landmark-shadows.py."""
from pathlib import Path
import bpy

models = Path(__file__).resolve().parents[1] / 'public' / 'models' / 'kingdom'
bpy.ops.wm.read_factory_settings(use_empty=True)
for name in ('cottage', 'watchtower'):
    bpy.ops.import_scene.gltf(filepath=str(models / (name + '.glb')))
    parts = [obj for obj in bpy.context.selected_objects if obj.type == 'MESH']
    obj = max(parts, key=lambda item: len(item.data.vertices))
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.name = name
    obj.data.materials.clear()
    # A shadow texel covers 10–13 cm on the battlefield. Weld smaller gaps.
    obj.data.remesh_voxel_size = .05
    bpy.ops.object.voxel_remesh()
    decimate = obj.modifiers.new('Silhouette', 'DECIMATE')
    decimate.ratio = 1200 / (2 * len(obj.data.polygons))
    bpy.ops.object.modifier_apply(modifier=decimate.name)
    obj.data.validate()
    obj.data.update()
    print(name, list(obj.dimensions), len(obj.data.polygons))
    assert 2 < obj.dimensions.x < 4 and 3 < obj.dimensions.z < 8
    bpy.ops.object.select_all(action='DESELECT')
for key in ('cottage', 'watchtower'):
    bpy.data.objects[key].select_set(True)
bpy.ops.export_scene.gltf(filepath=str(models / 'landmark-shadows.glb'), use_selection=True,
                          export_materials='NONE', export_texcoords=False, export_normals=False)
