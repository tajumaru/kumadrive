"""From the repository root: blender -b -t 1 --python tools/rig_norukuma.py (Blender 4.2)."""
import math
import pathlib
import subprocess
import tempfile

import bpy
from mathutils.bvhtree import BVHTree

# Preserve the exact surfaces, including the cream face and individual tufts.
source = subprocess.check_output(['git', 'show', '577c931:models/norukuma.glb'])
bpy.ops.wm.read_factory_settings(use_empty=True)
with tempfile.TemporaryDirectory() as directory:
    path = pathlib.Path(directory) / 'original.glb'
    path.write_bytes(source)
    bpy.ops.import_scene.gltf(filepath=str(path))
mesh = bpy.context.object
scene = bpy.context.scene
scene.render.fps = 30
bones = {'Body': (0, 0, .22)}
for side, sign in [('L', 1), ('R', -1)]:
    bones['Arm.' + side] = (.18 * sign, 0, .315)
    bones['Foot.' + side] = (.099 * sign, 0, .135)

rig = bpy.data.objects.new('Norukuma', bpy.data.armatures.new('Rig'))
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
for name, head in bones.items():
    bone = rig.data.edit_bones.new(name)
    bone.head = head
    bone.tail = (head[0], 0, head[2] + .09)
    if name != 'Body':
        bone.parent = rig.data.edit_bones['Body']
bpy.ops.object.mode_set(mode='OBJECT')
mesh.parent = rig
mesh.modifiers.new('Rig', 'ARMATURE').object = rig
groups = {name: mesh.vertex_groups.new(name=name) for name in bones}

# Bind each connected shell rigidly. Keep nearby fur on the same limb.
links = [set() for v in mesh.data.vertices]
for a, b in (edge.vertices for edge in mesh.data.edges):
    links[a].add(b)
    links[b].add(a)
remaining = set(range(len(links)))
tufts = []
owners = {}
while remaining:
    shell = [remaining.pop()]
    for v in shell:
        for other in links[v] & remaining:
            remaining.remove(other)
            shell.append(other)
    points = [mesh.data.vertices[i].co for i in shell]
    x, y, z = (sum(axis)/len(axis) for axis in zip(*points))
    if len(shell) == 3:
        tufts.append((shell, (x, y, z)))
        continue
    side = 'L' if x > 0 else 'R'
    name = 'Body'
    if z < .12 and abs(x) > .04 and abs(y) < .14:
        name = 'Foot.' + side
    elif .1 < z < .34 and abs(x) > .185:
        name = 'Arm.' + side
    groups[name].add(shell, 1, 'REPLACE')
    owners.update(dict.fromkeys(shell, name))

faces = [list(face.vertices) for face in mesh.data.polygons if face.vertices[0] in owners]
tree = BVHTree.FromPolygons([v.co for v in mesh.data.vertices], faces)
for shell, center in tufts:
    _, _, face, _ = tree.find_nearest(center)
    groups[owners[faces[face][0]]].add(shell, 1, 'REPLACE')

del tree
rig.animation_data_create()
for clip, frames in [('Idle', 90), ('Walk', 24)]:
    action = bpy.data.actions.new(clip)
    rig.animation_data.action = action
    for step in range(17):
        phase = step * math.pi / 8
        swing = math.sin(phase) if clip == 'Walk' else 0
        bounce = .018 * swing**2 if clip == 'Walk' else .005 * math.sin(phase)
        for name, bone in rig.pose.bones.items():
            sign = 1 if name.endswith('L') else -1
            angle = .48 if name.startswith('Foot') else -.38
            bone.rotation_mode = 'XYZ'
            bone.rotation_euler = (0, 0, .035 * swing) if name == 'Body' else (sign * angle * swing, 0, 0)
            lift = bounce if name == 'Body' else 0
            if name.startswith('Foot'):
                lift = .034 * max(0, sign * math.cos(phase))
            bone.location = (0, lift, 0)
            for key in ['location', 'rotation_euler']:
                bone.keyframe_insert(key, frame=step * frames / 16)
    action.use_fake_user = True
    track = rig.animation_data.nla_tracks.new()
    track.name = clip
    track.strips.new(clip, 0, action)
    track.mute = True
    rig.animation_data.action = None
bpy.ops.export_scene.gltf(filepath=str(pathlib.Path('models/norukuma.glb').resolve()),
                          export_format='GLB', export_animation_mode='ACTIONS',
                          export_force_sampling=True, export_frame_range=False)
