"""Trainside architecture. Run in Blender 4.3 from the project root."""
from pathlib import Path
import os,sys
HERE=Path(__file__).resolve().parent
sys.path[:0]=[str(HERE),str(HERE.parent)]
import bpy
from actors import studio
from studio import clear,export,xyz
from railway import (portal,platform,pier,transom,footbridge,headhouse,
                     street_core,station_name,terminus,totem,track_panel)


def link(model,offset,yaw=0):
    for obj in model.objects:
        clone=obj.copy()
        clone.location=xyz(offset)
        clone.rotation_euler.z=yaw
        model.collection.objects.link(clone)


def preview_track():
    """Only the editor needs the straight example span. In play the same
    cross section is swept around the surveyed alignment in transit-sites."""
    from railway import module
    from masonry import box
    from transit import vehicle
    m=module('Preview deck',(5.5,0,0),29,6.58,13.6)
    p=m.layer(2)
    p.loft([[(-14.5,h,-z),(14.5,h,-z),(14.5,h,z),(-14.5,h,z)]
            for h,z in [(12.72,3.16),(13.45,3.29)]],'concrete')
    for s in (-1,1):
        for t in (-1,1):
            box(p,0,13.525,s*1.72+t*.74,29,.15,.16,'steel')
    m.build()
    for train in (True,False):
        unit=vehicle(train)
        # Keep transform curves relative to a shared parent. Door and step
        # keyframes remain editable in exactly the same local coordinates.
        pivot=bpy.data.objects.new('Rail berth' if train else 'Curb lane',None)
        unit.collection.objects.link(pivot)
        pivot.location=xyz((0,13.60,-4.02) if train else (1,.028,-3.35))
        pivot.rotation_euler.z=1.570796327
        for part in unit.objects:
            part.parent=pivot


def build():
    clear()
    short=portal(False,(-17,0,1))
    ocean=portal(True,(-4.65,0,0))
    stop=platform((0,14.204,4.4))
    column=pier((18,0,0))
    cap=transom((18,12.023,0))
    landing=headhouse((0,9.41,-6.518))
    tower=street_core((0,.18,13.81))
    crossing=footbridge((0,9.423,2.686))
    signs=[station_name((16,3.92,7+i*1.81),key,text) for i,(key,text) in enumerate([
        ('airport','AIRPORT'),('downtown','DOWNTOWN'),('hearts','HEARTS ISLAND'),
        ('cuba','LITTLE CUBA'),('beach','OCEAN BEACH')])]
    sea=terminus((-8.965,12.373,0))
    runway=terminus((-22,12.373,0),True)
    street=[station_name((26,2.21,7+i*1.81),key,title) for i,(key,title) in enumerate([
        ('vice','VICE BEACH'),('washington','WASHINGTON BEACH'),('midbeach','ART DECO'),
        ('tisha','FLEA MARKET'),('rockridge','ROCKRIDGE'),('bayside','BAYSIDE'),
        ('northpoint','NORTH POINT')])]
    flags=[totem((2.49,.18,10.49),True),totem((19,0,16),False)]
    track=track_panel((-6.8,13.45,0))
    single=track_panel((23,13.45,0),True)
    models=[short,ocean,stop,column,cap,landing,tower,crossing,sea,runway,track,single,*signs,*street,*flags]
    for model in models:
        model.build()
        used={c for part in model.layers.values() for c in part.colors}
        model.palette={k:v for k,v in model.palette.items() if k in used}
    export(models,'studio-stations.js',precision=1000)
    link(ocean,(4.65,0,0))
    link(stop,(0,14.204,-4.4),3.14159265)
    link(landing,(0,9.41,6.518),3.14159265)
    for o in tower.objects+flags[0].objects:
        o.rotation_euler.z=3.14159265
    link(signs[-1],(0,3.933,12.093),3.14159265)
    for o in cap.objects+sea.objects:
        o.rotation_euler.z=-1.570796327
    for model in (single,short,runway,*signs[:-1],*street,flags[1]):
        model.collection.hide_render=True
        model.collection.hide_viewport=True
    for o in signs[-1].objects:
        o.hide_render=True
        o.hide_viewport=True
    for o in track.objects:
        o.rotation_euler.z=1.570796327
    for i in range(1,6):
        link(track,(-6.8+4.4*i,13.45,0),1.570796327)
    preview_track()
    bpy.context.scene.frame_end=71
    bpy.context.scene.frame_set(37)
    cam,point=studio()
    sc=bpy.context.scene
    sc.name='Bayline • Elevated stations'
    for o in sc.objects:
        if o.type=='LIGHT':
            o.location*=7
            o.data.size*=7
            o.data.energy*=43
            point(o,(0,8,0))
    bpy.data.objects['Backdrop'].scale=(3,3,3)
    cam.location=xyz((-34,24,-42))
    point(cam,(2,9.7,1.9))
    cam.data.type='ORTHO'
    cam.data.ortho_scale=43.4
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.shading.color_type='MATERIAL'
            v.shading.light='STUDIO'
            v.shading.show_cavity=True
            v.overlay.show_overlays=False
            v.region_3d.view_perspective='CAMERA'
            v.region_3d.view_camera_zoom=12
    sc.render.resolution_x=1680
    sc.render.resolution_y=1010
    bpy.context.preferences.filepaths.save_version=0
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-stations.blend'),compress=True)


if __name__=='__main__':
    build()
