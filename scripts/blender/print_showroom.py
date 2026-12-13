"""Render the empty turntable and environment used by the car selector.

Run in Blender with the saved Bayline-showroom.blend open. No objects or
materials in the saved source are changed. Set BLENDER_OUT to write to a
different directory, or STUDIO_PROOF=1 for a quick, reduced-size proof.
"""
from hashlib import sha256
from pathlib import Path
import os
import subprocess
import tempfile
import bpy


def bake(scene, folder, proof=False):
    folder.mkdir(parents=True, exist_ok=True)
    scene.frame_set(1)
    scene.render.engine = 'CYCLES'
    scene.render.resolution_percentage = 15 if proof else 100
    scene.cycles.samples = 2 if proof else 24
    try:
        scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    except TypeError:
        # Some Linux packages ship Cycles without any CPU denoiser.
        print('OpenImageDenoise unavailable. Rendering without denoising.')
        scene.cycles.use_denoising = False
        if not proof:
            scene.cycles.samples = 96
    else:
        scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 3
    scene.render.use_persistent_data = True
    scene.render.image_settings.file_format = 'PNG'
    bpy.data.collections['06  /  Berlinetta'].hide_render = True
    with tempfile.TemporaryDirectory() as work:
        image = Path(work) / 'plate.png'
        webp = Path(work) / 'plate.webp'
        for key, camera, w, h in [('set', 'Catalogue', 1440, 860), ('sky', 'Reflection', 1024, 512)]:
            scene.camera = bpy.data.objects[camera]
            scene.render.resolution_x, scene.render.resolution_y = w, h
            # Complete the reflected room including the doorway behind the
            # camera. The lens for the empty set looks through that doorway.
            for item in scene.objects:
                if item.name.startswith(('Entry wall', 'Reflected pillar', 'Flag')):
                    item.visible_camera = key == 'sky'
            scene.render.filepath = str(image)
            bpy.ops.render.render(write_still=True)
            subprocess.run(['ffmpeg', '-y', '-nostdin', '-loglevel', 'error', '-i', str(image),
                            '-c:v', 'libwebp', '-compression_level', '6', '-quality', '94', str(webp)],
                           check=True)
            data = webp.read_bytes()
            token = sha256(data).hexdigest()[:12]
            dest = folder / (('proof-' if proof else '') + f'salon-{key}-{token}.webp')
            dest.write_bytes(data)
            print('Wrote', dest, len(data), 'bytes', flush=True)


if __name__ == '__main__':
    # Support the official bpy wheel as well as the Blender application.
    if not bpy.data.filepath:
        bpy.ops.wm.open_mainfile(filepath=str(Path(__file__).resolve().parents[2] /
                                              'art' / 'Bayline-showroom.blend'))
    bake(bpy.context.scene, Path(os.getenv('BLENDER_OUT', Path(bpy.data.filepath).parent)),
         os.getenv('STUDIO_PROOF') == '1')
