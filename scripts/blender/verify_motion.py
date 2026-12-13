"""Read the *saved* armatures and check the facial controls and clothes against the game."""
import json
from pathlib import Path
import subprocess
import sys
import bpy
from mathutils.kdtree import KDTree
from mathutils import Vector
sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import xyz
from fabric import INFLUENCE, next_joint


def verify():
    kind = Path(bpy.data.filepath).stem.split('-')[-1]
    module = Path(__file__).with_name('verify-motion.mjs')
    scene = bpy.context.scene
    turns = list(scene['wheel_turns']) if kind == 'drivers' else None
    frames = range(1, len(turns)+1) if turns else [1, *range(12, 45)]
    shoots = {
        'lanes': (30, 270, [1, 31, 68, 98, 143, 182, 212, 246]),
        'hardcourt': (30, 270, [1, 57, 102, 140, 182, 211]),
        'keys': (24, 312, [1, 58, 142, 205]),
    }
    if kind in shoots:
        fps, count, cuts = shoots[kind]
        assert (scene.render.fps, scene.frame_end) == (fps, count)
        audio = scene.sequence_editor.sequences[0]
        assert audio.frame_final_duration == scene.frame_end
        # All stereo mixes have signed 16-bit samples and a PCM WAV header.
        expected = count*44100*4//fps + 44
        assert audio.sound.packed_file.size == expected, (audio.sound.packed_file.size, expected)
        print(kind, '| packed audio', audio.sound.packed_file.size, 'bytes')
        cameras = sorted((m.frame, m.camera) for m in scene.timeline_markers if m.camera)
        assert [at for at, _ in cameras] == cuts
        for at, camera in cameras:
            scene.frame_set(at)
            assert scene.camera == camera, (at, camera.name, scene.camera.name)
        frames = range(1, scene.frame_end+1)
    actors = json.loads(subprocess.check_output(
        ['node', str(module), kind], input=json.dumps(turns) if turns else None, text=True))
    rigs = {o.name.split(' • ')[0]: o for o in scene.objects if o.type == 'ARMATURE'}
    assert rigs.keys() == actors.keys(), (rigs.keys(), actors.keys())
    tests = []
    for name, rig in rigs.items():
        reference = actors[name]
        # The insides of both legs may touch exactly in the bind pose.
        # Use the bone pair to distinguish coincident points.
        trees = {v[3]: KDTree(len(reference['rest'])) for v in reference['rest']}
        for i, v in enumerate(reference['rest']):
            trees[v[3]].insert(xyz(v), i)
        for tree in trees.values():
            tree.balance()
        found = set()
        for ob in rig.children:
            if ob.hide_render or ob.type != 'MESH':
                continue
            layer = ob.data.attributes.get(INFLUENCE)
            face = ob['joint'] in (37, 38, 47, 48, 49)
            if not layer and not face:
                continue
            if layer:
                assert ob.modifiers['Game skeleton'].use_deform_preserve_volume, ob.name
            pairs = []
            for v in ob.data.vertices:
                w = layer.data[v.index].value if layer else 0
                if not w and not face:
                    continue
                child = next_joint(ob['joint']) if w > 0 else ob['joint']
                _, i, distance = trees[child].find(v.co)
                assert distance < .00015, (name, ob.name, v.index, distance)
                assert len(v.groups) == (2 if w else 1) and sum(g.weight for g in v.groups) == 1
                pairs.append((v.index, i))
                found.add(i)
            tests.append((ob, pairs, reference['motion']))
        assert len(found) == len(reference['rest']), (name, len(found), len(reference['rest']))
    peak = count = 0
    for sample, frame in enumerate(frames):
        scene.frame_set(frame)
        deps = bpy.context.evaluated_depsgraph_get()
        for ob, pairs, motion in tests:
            vertices = ob.evaluated_get(deps).data.vertices
            positions = motion[sample]
            for vertex, index in pairs:
                delta = (vertices[vertex].co-Vector(xyz(positions[index]))).length
                assert delta < .00015, (frame, ob.name, vertex, index, delta)
                peak = max(peak, delta)
                count += 1
    assert count > 0
    print(f'{kind} | {len(rigs)} rigs, {count:,} samples, peak distance {peak*1000:.5f} mm')


if __name__ == '__main__':
    verify()
