"""Build, export and stage the set of local architectural prototypes."""
from pathlib import Path
import os
import sys

HERE=Path(__file__).resolve().parent
sys.path[:0]=[str(HERE),str(HERE.parent)]

import bpy
from actors import studio
from studio import clear, export, xyz
from skyline import tower, walkup
from homesteads import lodge, cottage, court
from works import hangar, depot


def build():
    clear()
    lineup=[tower((-35,0,-31)),tower((-17,0,-31),True),
            walkup((1,0,-31),'Crescent'),walkup((19,0,-31),'Breakwater'),
            walkup((37,0,-31),'Alameda'),walkup((-36,0,-10),'Houseboat'),
            lodge((-18,0,-10)),depot((0,0,-10),True),depot((18,0,-10),False),
            hangar((36,0,-10),True),hangar((-36,0,11),False),
            cottage((-18,0,11),True),cottage((0,0,11),False,True),
            court((18,0,11)),cottage((36,0,11))]
    for m in lineup:
        m.build()
        used={col for layer in m.layers.values() for col in layer.colors}
        m.palette={k:v for k,v in m.palette.items() if k in used}
    export(lineup,'studio-boulevard.js',precision=1000)
    for m in lineup:
        m.show_links()

    cam,orient=studio()
    scene=bpy.context.scene
    scene.name='The architecture of Bayline'
    for lamp in [o for o in scene.objects if o.type=='LIGHT']:
        lamp.location*=28
        lamp.data.size*=26
        lamp.data.energy*=540
        orient(lamp,(0,6,-10))
    cam.location=xyz((51,48,89))
    orient(cam,(0,11,-11))
    cam.data.type='ORTHO'
    cam.data.ortho_scale=116
    cam.data.clip_end=1000
    bpy.data.objects['Backdrop'].scale=(6,6,6)
    scene.render.resolution_x=1640
    scene.render.resolution_y=1050
    scene.render.threads_mode='FIXED'
    scene.render.threads=int(os.getenv('THREADS','2'))
    scene.cycles.samples=8
    bpy.context.preferences.filepaths.save_version=0
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-boulevard.blend'),compress=True)
    if os.getenv('RENDER'):
        scene.cycles.use_denoising=True
        scene.render.filepath=os.environ['RENDER']
        bpy.ops.render.render(write_still=True)


if __name__=='__main__':
    build()
