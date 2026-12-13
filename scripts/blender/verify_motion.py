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


def shot_coverage(scene, rigs, market, glass=False):
    """Check camera composition, support height and any hand inserts."""
    import numpy as np
    parts = [(name, ob, ob['joint']) for name, rig in rigs.items() for ob in rig.children
             if ob.type == 'MESH' and not ob.hide_render and ob.get('joint') in (32, 34, 35)]
    fruit = [ob for ob in scene.objects if ob.name.startswith('Key lime •')]
    assert len(fruit) == (6 if market else 0)
    surface = 0 if market else scene['plank_height']
    min_edge = 1
    clearance = 0
    sights = 0
    for frame in range(1, scene.frame_end+1):
        scene.frame_set(frame)
        deps = bpy.context.evaluated_depsgraph_get()
        cam = scene.camera
        shot = int(cam.name[:2])
        projection = cam.calc_matrix_camera(deps, x=1280, y=720) @ cam.matrix_world.inverted()
        soles = {}
        for name, src, joint in parts:
            if joint == 32:
                if glass:
                    inside = shot in ((1, 2, 4, 6, 7) if name == 'Mara' else (1, 5, 7))
                elif market:
                    inside = shot != 3 and (shot not in (4, 6) if name == 'Mara' else shot not in (2, 5))
                else:
                    inside = shot in (1, 4, 5) if name == 'Mara' else shot in (1, 2, 3, 5)
                if not inside:
                    continue
            ob = src.evaluated_get(deps)
            points = np.empty(3*len(ob.data.vertices), dtype='f')
            ob.data.vertices.foreach_get('co', points)
            pts = points.reshape((-1, 3)).T
            if joint != 32:
                vertical = np.array(ob.matrix_world)[2]
                floor = (vertical[:3] @ pts).min()+vertical[3]
                soles[name] = min(soles.get(name, 1), floor)
                if shot != 1:
                    continue
            mat = np.array(projection @ ob.matrix_world)
            screen = mat[:, :3] @ pts+mat[:, 3, None]
            u, v = screen[:2]/screen[3]
            edge = .5*(1-max(np.abs(u).max(), np.abs(v).max()))
            assert edge > (.031 if market else .055), (frame, name, joint, edge)
            min_edge = min(min_edge, edge)
        assert soles.keys() == rigs.keys()
        for name, low in soles.items():
            assert 0 <= low - surface < .001, (frame, name, low)
            clearance = max(clearance, low - surface)
        if glass and shot == 3:
            # The insert follows Mara's hand, leaving a clear view
            # of the sun and its lower reflected light at every frame.
            origin = cam.matrix_world.translation
            for y, z in [(-.136,1.384), (-.255,1.376), (.07,1.302), (-.044,1.023)]:
                target = Vector((-1.05, y, z))
                hit = scene.ray_cast(deps, origin, (target-origin).normalized())
                assert hit[4] and hit[4].name.startswith('Opalescent light'), (frame, hit[4])
                sights += 1
        if market and shot == 3:
            origin = cam.matrix_world.translation
            for item in fruit:
                target = item.matrix_world @ Vector((0, 0, .035))
                hit = scene.ray_cast(deps, origin, (target-origin).normalized(), distance=1.4)
                assert hit[4] == item, (frame, item.name)
                sights += 1
    assert sights == (28*6 if market else 36*4 if glass else 0)
    label = 'Market' if market else 'Workshop' if glass else 'Landing'
    print(f'{label} | {min_edge:.1%} frame margin, sole gap {clearance*1000:.3f} mm')
    if market:
        print('Market |', sights, 'fruit rays')


def throat(kind='flex'):
    from mathutils.bvhtree import BVHTree
    script = Path(__file__).with_name('verify-neck.mjs')
    count = 0
    with subprocess.Popen(['node', str(script), kind], stdout=subprocess.PIPE, text=True) as poses:
        for row in poses.stdout:
            data = json.loads(row)
            if isinstance(data, dict):
                name = data['name']
                triangles, moving = data['triangles'], data['moving']
                groups = [set(t) for t in triangles]
                assert sum(moving) > 600
                continue
            tree = BVHTree.FromPolygons(data, triangles, all_triangles=True)
            for i, j in tree.overlap(tree):
                if i < j and (moving[i] or moving[j]):
                    assert not groups[i].isdisjoint(groups[j]), (name, count, i, j)
            count += 1
        assert poses.wait() == 0
    actors = {'team': 15, 'company': 17, 'residents': 8, 'flex': 2}[kind]
    assert count == actors*(1+9*9*3+(240 if kind == 'flex' else 0))
    print('Neck and jaw |', count, 'poses without self-intersection')


def lane_tracking(scene):
    """The entire resin shell must stay in frame throughout shot four."""
    from bpy_extras.object_utils import world_to_camera_view
    import math
    ball = scene.objects['Lagoon • Delivery and return']
    radius = max(ball.dimensions)/2
    old = scene.frame_current
    shutter = scene.render.motion_blur_shutter*.5
    width, height = scene.render.resolution_x, scene.render.resolution_y
    camera = scene.objects['04 • Boards']
    lens = camera.data
    minimum = float('inf')
    border = 1.
    count = 0
    for index in range(98, 143):
        for t in (-shutter, 0, shutter):
            frame = index+t
            scene.frame_set(math.floor(frame), subframe=frame%1)
            point = ball.matrix_world.translation
            u, v, z = world_to_camera_view(scene, camera, point)
            assert z > 1 and abs(z-lens.dof.focus_distance) < .12, (frame, z)
            # Conservative screen-space bound including the near hemisphere.
            reach = radius*lens.lens/lens.sensor_width/(z-radius)
            gap = min(u, 1-u, v*height/width, (1-v)*height/width)-reach
            assert gap > .07, (index, u, v, gap)
            minimum = min(minimum, z)
            border = min(border, gap)
            count += 1
    scene.frame_set(old)
    print(f'Lane three | {count} shutter samples, {minimum:.3f} m minimum depth, {border:.1%} margin')


def verify():
    kind = Path(bpy.data.filepath).stem.split('-')[-1]
    module = Path(__file__).with_name('verify-motion.mjs')
    scene = bpy.context.scene
    fitted = kind in ('residents', 'company', 'team')
    if fitted:
        paint = bpy.data.images['Bayline • ensemble swatches']
        assert paint.packed_file and tuple(paint.size) == (1024, 1024)
    turns = list(scene['wheel_turns']) if kind == 'drivers' else None
    frames = range(1, len(turns)+1) if turns else [1, *range(12, 45)]
    shoots = {
        'flex': (24, 240, [1, 29, 81, 117, 151, 201, 224]),
        'breakwater': (30, 360, [1, 64, 107, 170, 223, 281, 328]),
        'portraits': (24, 264, [1, 38, 85, 147, 214]),
        'basket': (24, 264, [1, 42, 64, 92, 134, 178, 221]),
        'lanes': (30, 270, [1, 31, 68, 98, 143, 182, 212, 246]),
        'hardcourt': (30, 270, [1, 57, 102, 140, 182, 211]),
        'keys': (24, 312, [1, 58, 142, 205]),
    }
    if kind == 'team':
        assert (scene.render.fps, scene.frame_end) == (24, 84)
        frames = range(1, 85)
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
    tests, attachments = [], []
    for name, rig in rigs.items():
        reference = actors[name]
        for key, samples in reference.get('props', {}).items():
            grip = scene.objects[key+' • Grip']
            assert grip.parent == rig and len(grip.children)
            attachments.append((grip, samples))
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
            cheek = kind in ('portraits', 'breakwater', 'flex') and ob['joint'] == 32
            if kind in ('portraits', 'breakwater', 'flex'):
                assert ob.data.uv_layers.get('Portrait • fitted') and ob.data.attributes.get('Tint')
                if ob['joint'] in (32, 38):
                    assert ob.data.shape_keys.key_blocks['Rounded vowel']
                    assert ob.data.shape_keys.key_blocks['Mouth corners']
            if fitted:
                assert ob.data.uv_layers.get('Portrait • fitted') and ob.data.attributes.get('Tint')
            face = cheek or ob['joint'] in (37, 38, 47, 48, 49)
            if not layer and not face:
                continue
            if layer:
                assert ob.modifiers['Game skeleton'].use_deform_preserve_volume, ob.name
            pairs = []
            for v in ob.data.vertices:
                w = layer.data[v.index].value if layer else 0
                if cheek and not w and (round(v.co.z,4) >= 1.616 or round(v.co.y,4) <= .05):
                    continue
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
    basis = [Vector(xyz(v)) for v in ((0,0,0),(1,0,0),(0,1,0),(0,0,1))]
    prop_peak = prop_count = 0
    for sample, frame in enumerate(frames):
        scene.frame_set(frame)
        deps = bpy.context.evaluated_depsgraph_get()
        if kind in ('breakwater', 'flex'):
            for name, rig in rigs.items():
                x,y,z,a = actors[name]['positions'][sample]
                gap = (rig.matrix_world.translation - Vector(xyz((x,y,z)))).length
                assert gap < .00001 and abs(rig.rotation_euler.z+a)<.000005, (name,frame,gap)
        for grip, paths in attachments:
            matrix = grip.evaluated_get(deps).matrix_world
            for actual, expected in zip(basis, paths[sample]):
                distance = (matrix @ actual - Vector(xyz(expected))).length
                assert distance < .00001, (frame, grip.name, distance)
                prop_peak = max(prop_peak, distance)
                prop_count += 1
        for ob, pairs, motion in tests:
            vertices = ob.evaluated_get(deps).data.vertices
            positions = motion[sample]
            for vertex, index in pairs:
                delta = (vertices[vertex].co-Vector(xyz(positions[index]))).length
                assert delta < .00015, (frame, ob.name, vertex, index, delta)
                peak = max(peak, delta)
                count += 1
    if fitted:
        throat(kind)
    if kind == 'flex':
        shot_coverage(scene, rigs, False, True)
        throat()
    if kind == 'portraits':
        shot_coverage(scene, rigs, False)
    if kind in ('portraits', 'breakwater', 'flex'):
        paint = bpy.data.images['Bayline • Portrait paint']
        assert paint.packed_file and tuple(paint.size) == (1024, 1024)
    if kind == 'lanes':
        lane_tracking(scene)
    if kind == 'basket':
        shot_coverage(scene, rigs, True)
        assert prop_count == 2*4*len(frames)
        print(f'{kind} | {prop_count:,} prop samples, peak distance {prop_peak*1000:.5f} mm')
    assert count > 0
    print(f'{kind} | {len(rigs)} rigs, {count:,} samples, peak distance {peak*1000:.5f} mm')


if __name__ == '__main__':
    verify()
