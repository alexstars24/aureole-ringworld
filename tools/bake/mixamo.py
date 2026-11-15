# Blender (run by tools/bake/mixamo.ts): Mixamo clips (FBX, without skin, one per file, all on the
# same Mixamo skeleton) -> one GLB with the skeleton and every clip as a named animation.
# Usage: blender -b --python tools/bake/mixamo.py -- <dir of Name.fbx> <out.glb>
import bpy, sys, os
src, out = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
files = sorted(f for f in os.listdir(src) if f.lower().endswith('.fbx'))
arm = None
for f in files:
    name = os.path.splitext(f)[0]
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=os.path.join(src, f), automatic_bone_orientation=False)
    new = [o for o in bpy.data.objects if o not in before]
    a = next(o for o in new if o.type == 'ARMATURE')
    act = a.animation_data.action
    act.name = name
    act.use_fake_user = True
    if arm is None:
        arm = a; arm.name = 'Armature'
    else:
        for o in new: bpy.data.objects.remove(o, do_unlink=True)
    print('clip', name, round(act.frame_range[1] - act.frame_range[0]), 'frames')
# every clip as its own NLA track, so the exporter writes each as a separate animation
arm.animation_data.action = None
for act in [a for a in bpy.data.actions if a.use_fake_user]:
    tr = arm.animation_data.nla_tracks.new(); tr.name = act.name
    tr.strips.new(act.name, int(act.frame_range[0]), act)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=True, export_animation_mode='NLA_TRACKS',
    export_skins=False, export_morph=False, export_yup=True, export_apply=False, export_force_sampling=True, export_frame_step=1)
