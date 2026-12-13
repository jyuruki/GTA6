"""Sugar Glass. Flexible portraits and a scene on the shop floor."""
import json
import os
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace
import bpy
HERE=Path(__file__).resolve().parent
sys.path[:0]=[str(HERE),str(HERE/'picture')]
from studio import Model, clear, export, ROOT
from portraits import perform,soundtrack
from complexion import paint
import lot as L
from actors import palettes
from contact import bake
from portrait import portrait


def sculpt():
    parts=[]
    actors={}
    for name,palette in palettes.items():
        m=Model(name,(0,0,0),palette)
        portrait(m,name=='Mara',False,focus='close',neck=True)
        actors[name]=m
        bake(m)
        parts.append(SimpleNamespace(key=name,palette=palette,objects=[
            o for o in m.objects if o['joint']==32]))
    export(parts,'studio-portraits.js')
    return actors


def build():
    if os.getenv('PORTRAITS_ONLY'):
        clear()
        sculpt()
        return
    L.FPS=24
    L.factory()
    sc=L.SC
    sc.name='Sugar Glass  •  Port Gellhorn'
    sc.render.threads_mode='FIXED'
    sc.render.threads=3
    sc.cycles.samples=18
    sc.cycles.max_bounces=4
    sc.render.use_motion_blur=True
    sc.render.motion_blur_shutter=.272
    sc.render.filepath='//frames/'
    L.lot('Gellhorn  •  Glazing shop')
    cast=sculpt()
    record=json.loads(subprocess.check_output(['node',str(HERE/'flex.mjs')],cwd=ROOT))
    sc.frame_end=record['total']
    assert record['fps']==sc.render.fps
    atlas=paint()
    for person in record['cast']:
        rig=perform(cast[person['name']],person,atlas,title='Sugar Glass',neck=True)
        rig.show_in_front=False
    from glassworks import shop,coverage
    shop(sc)
    coverage()
    soundtrack(sc,'Sugar Glass','Workshop mix')
    sc.frame_set(1)
    bpy.ops.object.select_all(action='DESELECT')
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.overlay.show_overlays=False
            view.shading.color_type='MATERIAL'
            view.region_3d.view_perspective='CAMERA'
            view.region_3d.view_camera_zoom=14
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-flex.blend'),compress=True)


if __name__=='__main__':
    build()
