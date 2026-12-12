"""Build, save and optionally render the short from the original assets."""
import os,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import lot
import bpy
from titles import titles
from booth import booth
from waterfront import bay
from supper_club import club

def build():
    lot.factory()
    keep=os.getenv('SET','all')
    if keep in ('all','titles'):titles()
    if keep in ('all','booth'):booth()
    if keep in ('all','bay'):bay()
    if keep in ('all','club'):club()
    sc=lot.SC
    lot.TIMES.sort(key=lambda r:r[0])
    sc.frame_set(1)
    sc.camera=lot.TIMES[0][2]
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.overlay.show_overlays=False
            v.region_3d.view_perspective='CAMERA'
            v.shading.color_type='MATERIAL'
            v.clip_end=3000
    if 'BLENDER_OUT' in os.environ:
        bpy.ops.wm.save_as_mainfile(filepath=str(Path(os.environ['BLENDER_OUT'])/'Bayline-first-print.blend'),compress=True)
    if 'FRAMES' in os.environ:
        frames=[]
        for cut in os.environ['FRAMES'].split(','):
            if '-' in cut:
                a,b=cut.split('-')
                frames+=list(range(int(a),int(b)+1))
            else:frames.append(int(cut))
        lot.sampleframes(os.environ.get('FILM_OUT','/tmp/film/pilot'),frames)

if __name__=='__main__':build()
