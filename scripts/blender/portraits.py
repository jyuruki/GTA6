"""Last Light. Rigged close portraits and the opening at Pelican Pier."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import bpy

HERE=Path(__file__).resolve().parent
sys.path[:0]=[str(HERE),str(HERE/'picture')]
from actors import palettes
from complexion import paint
from contact import bake
from portrait import portrait
from portrait_paint import lips, paint_cast
from skeleton import skeleton
from studio import Model, ROOT, game, xyz
from tailoring import dress
from textiles import finish_cast
import lot as L


def heads():
    actors={}
    rest={}
    for name,palette in palettes.items():
        m=Model(name,(0,0,0),palette)
        portrait(m,name=='Mara',False,focus='close')
        bake(m)
        actors[name]=m
        # Keep the bind points from the two films shot with this sculpt
        # for verify-motion. The flexible head is built by flex.py.
        points={tuple(round(c*10000) for c in game(v.co))
                for ob in m.objects if ob['joint']==32 for v in ob.data.vertices}
        rest[name]=sorted(q for q in points if q[1]<16160 and q[2]<-500)
    (HERE/'rigid-mouth.json').write_text(json.dumps(rest,separators=(',',':'))+'\n')
    return actors


def perform(model,record,atlas,*,title='Last Light',neck=False):
    dress(model,model.key=='Mara',False,neck=neck)
    for ob in list(model.objects):
        if ob['variants'] in ('tee','closed'):
            model.objects.remove(ob)
            bpy.data.objects.remove(ob,do_unlink=True)
    finish_cast(model.key)
    paint_cast(model,atlas)
    lips(model,record['expressions'])
    skeleton(model,record['frames'],continuous=title)
    rig=next(o for o in model.collection.objects if o.type=='ARMATURE')
    for i,(x,y,z,a) in enumerate(record['positions']):
        L.move(rig,i/L.FPS,xyz((x,y,z)),(0,0,-a))
    L.linear_keys(rig)
    return rig


def soundtrack(sc,title='Last Light',label='Pier mix'):
    source=title.lower().replace(' ','_')+'.py'
    with tempfile.TemporaryDirectory() as folder:
        subprocess.run([os.getenv('PYTHON','python3'),str(ROOT/'scripts/music'/source),folder],
                       cwd=ROOT,check=True)
        path=Path(folder)/(title+'.wav')
        editor=sc.sequence_editor_create()
        strip=editor.sequences.new_sound(title+' • '+label,str(path),1,1)
        strip.sound.pack()
        strip.sound.filepath='//'+path.name
        assert strip.frame_final_duration==sc.frame_end
    sc.sync_mode='AUDIO_SYNC'
    sc.render.use_sequencer=False


def build():
    record=json.loads(subprocess.check_output(['node',str(HERE/'last_light.mjs')],cwd=ROOT))
    L.FPS=record['fps']
    L.factory()
    stage=L.SC
    stage.name='Last Light  •  Pelican Pier'
    stage.frame_end=record['total']
    stage.render.threads_mode='FIXED'
    stage.render.threads=3
    stage.cycles.samples=16
    stage.cycles.max_bounces=4
    stage.render.use_motion_blur=True
    stage.render.motion_blur_shutter=.267
    stage.render.filepath='//frames/'
    L.lot('Pelican Pier  •  Public landing')
    actors=heads()
    atlas=paint()
    for person in record['cast']:
        perform(actors[person['name']],person,atlas)
    from pelican import landing, coverage
    landing(stage)
    coverage()
    soundtrack(stage)
    stage.frame_set(1)
    bpy.ops.object.select_all(action='DESELECT')
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type!='VIEW_3D':
            continue
        view=area.spaces.active
        view.overlay.show_overlays=False
        view.shading.color_type='MATERIAL'
        view.region_3d.view_perspective='CAMERA'
        view.region_3d.view_camera_zoom=14
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-portraits.blend'),compress=True)


if __name__=='__main__':
    build()
