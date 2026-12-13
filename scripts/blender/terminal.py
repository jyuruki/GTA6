"""Export the terminal and the shared hotel luggage. Run with Blender 4.3."""
from pathlib import Path
import os
import sys
import bpy
from math import pi
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import clear,export,material,xyz
from contact import bake
from terminal_detail import gallery,spinner,carryall,pass_card


def stage(models):
    """A small working gate set. The shell can be relit independently of the
    export collection. Linked mesh data keeps every repeated fitting editable."""
    from actors import studio
    from terminal_detail import COLORS,Fixture,slab,plate,print_on,wing,disc
    sc=bpy.context.scene
    sc.name='Coast Air • Departures'
    sc.render.fps=24
    sc.frame_end=192
    sc.unit_settings.system='METRIC'
    lib={m.key:m for m in models}
    used=set()

    def install(key,x,y,z,turn=0,width=1,extended=False,paint=None):
        m=lib[key]
        root=bpy.data.objects.new(key+' / placement',None)
        m.collection.objects.link(root)
        root.empty_display_type='PLAIN_AXES'
        root.empty_display_size=.11
        root.location=xyz((x,y,z))
        root.rotation_euler.z=-turn
        root.scale.x=width
        for ob in m.objects:
            part=ob
            if key in used:
                part=ob.copy()
                part.animation_data_clear()
                m.collection.objects.link(part)
            part.parent=root
            part.location=(0,0,0)
            if paint:
                for slot in part.material_slots:
                    if slot.material.name.endswith(' / main'):
                        slot.link='OBJECT'
                        slot.material=material('Trip / '+paint,COLORS[paint])
            if key=='Spinner':
                if part['joint']==3 and extended:part.location.z=m.meta['extension']
                if part['joint']==4:
                    part.hide_viewport=part.hide_render=not extended
        used.add(key)
        return root

    shell=Fixture('Rotunda')
    p,q,t=shell.layers
    slab(p,0,-.071,0,23,.134,17,'stone')
    for col in range(-10,11):
        slab(q,col,-.002,0,.009,.004,11,'shade')
    for row in range(-5,6):
        slab(q,0,-.001,row,21,.004,.008,'shade')
    # A continuous wall of grooved oak wraps the customs hall.
    slab(p,0,2.7,-2.924,23,5.4,.15,'dark')
    for i in range(-78,79):
        slab(q,i*.141,1.772,-2.83,.121,3.54,.105,'wood' if i%4 else 'honey',.017)
    slab(p,0,.1,-2.727,22,.197,.136,'alloy')
    slab(p,0,3.55,-2.777,22,.085,.108,'lamp')
    slab(p,0,3.619,-2.795,22,.044,.105,'brass')
    plate(p,2.52,1.933,-2.709,3.70,3.174,.133,'main',.19,4)
    plate(p,2.52,1.933,-2.623,3.49,2.981,.074,'mint',.16,4)
    disc(q,2.82,2.23,-2.565,.811,'sun',48)
    for i in range(6):
        print_on(q,2.52,1.829-.228*i,-2.548+.006*i,3.258,.236,
                 ['bone','water','teal','main','dark','ink'][i])
    wing(t,1.58,2.62,-2.512,2.1)
    plate(p,-1.677,2.706,-2.643,4.58,1.295,.138,'ink',.088,3)
    print_on(q,-1.677,2.798,-2.563,4.329,.021,'brass')
    wing(t,-3.561,3.048,-2.524,.824)
    plate(p,-5.36,1.8,-2.734,2.699,3.6,.144,'teal',.044)
    # A softly lit customer path with a slim tri-colour floor inlay.
    for z,col in [(3.44,'main'),(3.56,'sun'),(3.68,'kiln')]:
        slab(p,0,.002,z,23,.002,.082,col)
    install('Threshold',-5.3,0,-2.622)
    install('Beacon',-7.32,0,-2.04)
    install('Island',-1.25,0,-.19)
    install('Reader',-.508,1.061,-.23,-.081)
    card=install('BoardingPass',-1.365,1.066,.033,-.191)
    card.rotation_euler.x=pi/2
    install('Weigh',.05,0,.827)
    install('Spinner',.02,.387,.814,.16)
    install('Kiosk',-3.813,0,.16,.19)
    install('FanPalm',.818,0,-1.958,-.57)
    install('FanPalm',5.356,0,-1.147,.15)
    install('SpineRail',2.677,0,1.34)
    for i in range(3):install('RibSeat',1.877+.8*i,0,1.34)
    for i in range(4):install('Elbow',1.477+.8*i,0,1.34)
    install('Holdall',2.638,.518,1.424,.13)
    install('Spinner',3.586,0,2.113,-.45,extended=True,paint='teal')
    install('Post',-2.96,0,1.992)
    install('Post',-1.116,0,1.992)
    slab(t,-2.04,.866,1.992,1.81,.11,.024,'main')
    print_on(t,-2.04,.867,2.005,1.807,.009,'brass')
    for x in [-2.17,2.17]:
        install('Fluted',x,3.512,-.544)
        for d in (-1.68,1.68):slab(q,x+d,4.05,-.544,.035,.566,.097,'alloy')

    def title(x,y,z,size,words,color='white',yaw=0):
        curve=bpy.data.curves.new(words,'FONT')
        curve.body=words
        curve.size=size
        curve.align_x='CENTER'
        curve.align_y='CENTER'
        curve.extrude=.002
        curve.resolution_u=6
        curve.materials.append(material('Ink / '+color,COLORS[color]))
        obj=bpy.data.objects.new(words,curve)
        shell.collection.objects.link(obj)
        obj.location=xyz((x,y,z))
        obj.rotation_euler=(pi/2,0,-yaw)
        return obj

    title(-1.931,3.051,-2.531,.348,'C O A S T   A I R')
    title(.042,3.038,-2.54,.427,'B8','sun')
    title(-3.191,2.488,-2.54,.31,'LC 482')
    title(-1.651,2.487,-2.54,.323,'Mile Zero')
    title(-.242,2.495,-2.54,.199,'BOARDING','mint')
    title(-5.39,3.088,-2.58,.184,'AIRCRAFT ENTRANCE')
    title(-3.838,1.547,.295,.091,'LC 482','white',.19)
    title(-3.838,1.404,.295,.069,'Check in','mint',.19)
    title(2.526,1.081,-2.491,.31,'M I L E   Z E R O')
    title(2.526,.772,-2.491,.123,'T H E    O U T E R    K E Y S','sun')
    shell.finish()

    camera,aim=studio()
    bpy.data.objects['Backdrop'].hide_render=True
    bpy.data.objects['Backdrop'].hide_viewport=True
    camera.name='B8 • Boarding lounge'
    camera.location=xyz((2.3,2.352,11.4))
    aim(camera,(-.395,1.476,-.325))
    camera.data.lens=37
    sc.render.resolution_x=1728
    sc.render.resolution_y=886
    sc.cycles.samples=32
    sc.cycles.use_denoising=True
    sc.world.node_tree.nodes['Background'].inputs[1].default_value=.92
    sc.view_settings.look='AgX - Medium High Contrast'
    for name,pos,target,watts,size,col in [
          ('Softbox • key',(-3.87,4.08,4.3),(-.9,.67,-.5),632,5.5,(1,.84,.684)),
          ('Window • fill',(5.12,4.67,2.8),(2,.39,1.26),611,4.25,(.81,.925,1)),
          ('Warm edge',(1.47,3.93,-1.92),(-.08,.611,.564),335,2.83,(1,.723,.476))]:
        light=bpy.data.objects[name]
        light.location=xyz(pos)
        aim(light,target)
        light.data.energy=watts
        light.data.size=size
        light.data.color=col
    for x in (-2.17,2.17):
        source=bpy.data.lights.new('Gate sconces','AREA')
        source.energy=126
        source.color=(1,.822,.649)
        source.shape='RECTANGLE'
        source.size=3.82
        source.size_y=.264
        lamp=bpy.data.objects.new('Sconce • cove light',source)
        shell.collection.objects.link(lamp)
        lamp.location=xyz((x,3.38,-.544))
    for mat in bpy.data.materials:
        slot=mat.name.split(' / ')[-1]
        if slot not in ('aqua','lamp','white','mint','brass','metal','alloy','rubber','glass'):continue
        bsdf=mat.node_tree.nodes.get('Principled BSDF')
        if slot in ('brass','metal','alloy'):
            bsdf.inputs['Metallic'].default_value=.705
            bsdf.inputs['Roughness'].default_value=.346
        elif slot in ('rubber','glass'):
            bsdf.inputs['Roughness'].default_value=.218 if slot=='glass' else .64
        else:
            bsdf.inputs['Emission Color'].default_value=mat.diffuse_color
            bsdf.inputs['Emission Strength'].default_value=3.64 if slot=='lamp' else .52
    # A short, editable push from the wide view to the boarding desk.
    for frame,pos,target,lens in [(1,(2.3,2.352,11.4),(-.395,1.54,-.325),37),
            (104,(.27,1.92,7.64),(-.951,1.55,-.491),42),
            (192,(-.525,1.623,4.954),(-1.202,1.704,-.501),36)]:
        camera.location=xyz(pos)
        aim(camera,target)
        camera.data.lens=lens
        camera.keyframe_insert('location',frame=frame)
        camera.keyframe_insert('rotation_euler',frame=frame)
        camera.data.keyframe_insert('lens',frame=frame)
    sc.timeline_markers.new('Gate B8',frame=1)
    sc.timeline_markers.new('Departure board',frame=104)
    sc.timeline_markers.new('Bag drop',frame=192)
    sc.frame_set(1)
    bpy.context.preferences.filepaths.save_version=0
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-terminal.blend'),compress=True)


def build():
    clear()
    luggage=[spinner(),carryall(),pass_card()]
    terminal=gallery()
    for m in luggage+terminal:
        bake(m)
    export(luggage,'studio-luggage.js',precision=1000)
    export(terminal,'studio-terminal.js',precision=1000)
    if not os.getenv('PARTS_ONLY'):
        stage(luggage+terminal)


if __name__=='__main__':
    build()
