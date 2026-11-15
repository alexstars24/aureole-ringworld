# Blender (run by tools/bake/rocketbox.ts): Rocketbox FBX -> GLB with its skin, a few face shape keys, and materials without images
import bpy, sys
args = sys.argv[sys.argv.index('--')+1:]
src, out, keep = args[0], args[1], args[2].split(',')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=src)
for o in bpy.data.objects:
    if o.type == 'MESH':
        o.name = 'Body'
        if o.data.shape_keys:
            for kb in list(o.data.shape_keys.key_blocks):
                if kb.name != 'Basis' and kb.name not in keep: o.shape_key_remove(kb)
for m in bpy.data.materials:
    if m.node_tree:
        for n in list(m.node_tree.nodes):
            if n.type == 'TEX_IMAGE': m.node_tree.nodes.remove(n)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_skins=True, export_morph=True, export_morph_normal=False,
    export_animations=False, export_yup=True, export_apply=False, export_materials='EXPORT', export_image_format='NONE')
