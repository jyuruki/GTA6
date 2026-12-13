"""Stage the tenth frame with the same joints, turns and switches as the game."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import bpy
from mathutils import Vector
from studio import Model, xyz, linear
from hardcourt import dress_players, linear_keys
from recreation import ball, pin

BASE=Path(__file__).resolve().parent


def place(ob,pose):
    ob.location=xyz(pose[:3])
    ob.rotation_euler=pose[3:]


def key(ob,frame):
    ob.keyframe_insert('location',frame=frame)
    ob.keyframe_insert('rotation_euler',frame=frame)


def toggle(ob,on,frame):
    ob.hide_render=ob.hide_viewport=not on
    for prop in ('hide_render','hide_viewport'):
        ob.keyframe_insert(prop,frame=frame)


def turn(ob,show,prop,slot=None):
    old=None
    for i,f in enumerate(show['frames'],1):
        pose=f[prop] if slot is None else f[prop].get(str(slot))
        visible=pose is not None
        if old!=visible:
            toggle(ob,visible,i)
            # Bookend the hidden part of the return, so shutter samples
            # never interpolate from the pit back through the entire room.
            if old:key(ob,i)
        if visible:
            place(ob,pose)
            if old is False:key(ob,i-1)
            key(ob,i)
        old=visible
    linear_keys(ob)


def finish_balls(ob,colors):
    # Share geometry on the return but leave finishes independently editable.
    for entry in ob.material_slots:
        current=entry.material
        role=current.name.split(' / ')[-1]
        if role not in colors:continue
        entry.link='OBJECT'
        entry.material=marble(colors)


def equipment(show):
    pins=pin()
    resin=ball()
    source=pins.objects[0]
    hero=resin.objects[0]
    for layer in source.data.materials:
        node=layer.node_tree.nodes['Principled BSDF']
        node.inputs['Roughness'].default_value=.215
        node.inputs['Coat Weight'].default_value=.29
        node.inputs['Coat Roughness'].default_value=.132
    for i,record in enumerate(show['parked']):
        spare=not record.get('pin')
        ob=(hero if spare else source).copy()
        (resin if spare else pins).collection.objects.link(ob)
        ob.name=('House ball' if spare else 'Waiting pin')+' %02d'%i
        if spare:finish_balls(ob,show['covers'][record['dye']])
        place(ob,record['pose'])
    for i in range(1,11):
        ob=source if i==10 else source.copy()
        if i!=10:pins.collection.objects.link(ob)
        ob.name='Lane 3 • Pin %02d'%i
        turn(ob,show,'pins',str(i))
    hero.name='Lagoon • Delivery and return'
    finish_balls(hero,show['covers'][show['ballDye']])
    turn(hero,show,'ball')


def machinery(show,part,obs):
    # All three detail layers share an origin and timing.
    for ob in obs:
        ob.name=part['model']+' • Centre %d'%ob['joint']
        for i,frame in enumerate(show['frames'],1):
            shift=frame['machine'] and frame['machine'][part['move']]
            dy,dz=(shift['y'],shift['z']) if shift else (0,0)
            ob.location=xyz((part['x'],part['y']+dy,part['z']+dz))
            ob.keyframe_insert('location',frame=i)
        linear_keys(ob)


def scoreboard(show,part,palette):
    model=part['model']
    row=max(-1,min(1,part['row']))
    tag=model+str(row)
    deck=Model(model+' • '+str(part['row']+3),[0,0,0],palette)
    for lamp in show['lampLayout'][model]:
        plate=deck.part('Lamp %02d • %04d'%(lamp['digit'],lamp['bit']))
        plate.face(lamp['pts'],lamp['color'],(0,0,1))
        ob=plate.build()
        ob.location=xyz((part['x'],part['y'],part['z']))
        ob.rotation_euler[2]=-part['a']
        mat=ob.data.materials[0]
        node=mat.node_tree.nodes['Principled BSDF']
        node.inputs['Emission Color'].default_value=mat.diffuse_color
        node.inputs['Emission Strength'].default_value=2.7
        old=None
        for i,frame in enumerate(show['frames'],1):
            visible=bool(frame['screen'][tag][lamp['digit']]&lamp['bit'])
            if old!=visible:toggle(ob,visible,i)
            old=visible


def sound(stage,show):
    source=BASE.parent/'music/league.py'
    events=dict(sounds=show['sounds'],duration=len(show['frames'])/show['fps'])
    with tempfile.TemporaryDirectory() as directory:
        path=Path(directory)/'League Night.wav'
        subprocess.run([os.getenv('PYTHON','python3'),str(source),str(path)],
                       input=json.dumps(events),check=True,text=True)
        editor=stage.sequence_editor_create()
        take=editor.sequences.new_sound('League Night • Print master',str(path),1,1)
        take.sound.pack()
        take.sound.filepath='//'+path.name
        assert take.sound.packed_file.size==1587644
        assert take.frame_final_duration==stage.frame_end
    stage.sync_mode='AUDIO_SYNC'
    stage.render.use_sequencer=False

def tracking(camera):
    # Remove the automatic ease on the axis parallel to the boards.
    # At 30 fps the ball travels almost 29 cm between frames. The
    # ease used to put the lens inside the ball near frame 129.
    for curve in camera.animation_data.action.fcurves:
        if curve.data_path=='location' and curve.array_index==1:
            for mark in curve.keyframe_points:
                mark.interpolation='LINEAR'
    # Keep the resin in focus through the move, then shift to the rack
    # on the cut to the pin deck. Leave the sideways arc and tilt eased.
    for frame,focus in ((98,1.54),(118,1.39),(142,1.19)):
        camera.data.dof.focus_distance=focus
        camera.data.dof.keyframe_insert('focus_distance',frame=frame)


def cameras(stage):
    collection=bpy.data.collections.new('League night • Eight shots')
    stage.collection.children.link(collection)
    def lens(name,mm,stops,marks):
        data=bpy.data.cameras.new(name)
        data.lens=mm
        data.clip_start=.014
        data.dof.use_dof=True
        data.dof.aperture_fstop=stops
        data.dof.aperture_blades=7
        cam=bpy.data.objects.new(name,data)
        collection.objects.link(cam)
        prev=None
        for i,p,q in marks:
            cam.location=xyz(p)
            view=Vector(xyz(q))-cam.location
            quaternion=view.to_track_quat('-Z','Y')
            cam.rotation_euler=quaternion.to_euler('XYZ',prev) if prev else quaternion.to_euler()
            prev=cam.rotation_euler.copy()
            key(cam,i)
            data.dof.focus_distance=view.length
            data.dof.keyframe_insert('focus_distance',frame=i)
        stage.timeline_markers.new(name,frame=marks[0][0]).camera=cam
        return cam
    stage.camera=lens('01 • Bonus ball',26,6.1,[
      (1,(.684,1.483,15.749),(-.114,1.367,10.945)),
      (30,(.287,1.584,14.604),(-.227,1.422,10.918))])
    lens('02 • Pocket',41,4.3,[
      (31,(.38,1.625,10.47),(-.42,1.533,11.919)),
      (55,(.175,1.648,10.637),(-.435,1.614,11.888)),
      (67,(.214,1.512,10.065),(-.43,1.581,11.388))])
    lens('03 • Backswing',31,4.6,[
      (68,(1.137,1.19,11.761),(-.178,1.146,11.34)),
      (78,(1.124,1.001,11.531),(-.046,1.039,11.101)),
      (85,(1.024,.66,10.642),(-.084,.843,10.379)),
      (92,(.859,.445,9.733),(-.146,.367,9.37)),
      (97,(.931,.415,8.829),(-.134,.343,8.262))])
    tracking(lens('04 • Boards',28,7.4,[
      (98,(.431,.534,9.009),(-.079,.398,6.682)),
      (118,(.244,.413,3.169),(-.073,.51,.64)),
      (142,(-.231,.335,-3.83),(-.061,.523,-6.389))]))
    lens('05 • Ten down',38,6.3,[
      (143,(-.561,.419,-7.131),(.049,.411,-9.354)),
      (154,(-.473,.378,-7.247),(.077,.386,-9.415)),
      (181,(-.375,.479,-7.354),(.099,.34,-9.438))])
    lens('06 • The call',38,5.4,[
      (182,(-2.291,2.619,8.876),(-3.24,3.344,5.29)),
      (211,(-2.487,2.736,8.474),(-3.249,3.412,5.345))])
    lens('07 • Five clear',37,4.1,[
      (212,(-1.53,1.388,8.207),(-.339,1.511,9.819)),
      (230,(-1.023,1.48,8.199),(-.396,1.525,9.88)),
      (245,(-.943,1.508,8.177),(-.374,1.554,9.834))])
    lens('08 • Home',39,3.5,[
      (246,(.782,.734,12.273),(1.707,.564,11.652)),
      (270,(.928,.639,12.118),(1.707,.571,11.625))])
    for i,name in [(55,'Approach'),(93,'Release'),(156,'Head pin'),
                   (205,'Strike'),(225,'Sweep'),(252,'Return'),(268,'Final')]:
        stage.timeline_markers.new(name,frame=i)


def animate(stage,copies,palette):
    show=json.loads(subprocess.check_output(['node',str(BASE/'league.mjs')],text=True))
    stage.frame_start=1
    stage.frame_end=len(show['frames'])
    stage.render.fps=show['fps']
    stage.render.use_motion_blur=True
    stage.render.motion_blur_shutter=.338
    for part,objects in copies:
        if part.get('move') and part['row']==0:machinery(show,part,objects)
        if part['model'] in show['lampLayout']:scoreboard(show,part,palette)
    equipment(show)
    dress_players(show)
    cameras(stage)
    boulevard(stage)
    sound(stage,show)
    stage.frame_set(1)
    stage['fixture']='Ocean Beach • Palm Lanes'
    stage['final_score']='Ellis 190   /   Sam 185'
    stage['reference']='scripts/blender/league.mjs'

def marble(colors):
    """Polished resin. Match lane-finish.js in the drilled ball's own space."""
    from studio import material
    name='League • '+colors['swirl']
    old=bpy.data.materials.get(name)
    if old:return old
    mat=material(name,colors['veil'])
    tree=mat.node_tree
    nodes=tree.nodes
    def node(kind,column):
        ob=nodes.new('ShaderNode'+kind)
        ob.location=(-3090+216*column,rows[column])
        rows[column]-=232
        return ob
    rows=[0]*18
    def plug(sock,v):
        if isinstance(v,str):sock.default_value=linear(v)
        elif isinstance(v,(float,int)):sock.default_value=v
        else:tree.links.new(v,sock)
    def op(col,mode,a,b=0):
        n=node('Math',col)
        n.operation=mode
        plug(n.inputs[0],a)
        plug(n.inputs[1],b)
        return n.outputs[0]
    def step(col,v,a,b):
        r=node('MapRange',col)
        r.interpolation_type='SMOOTHSTEP'
        plug(r.inputs[0],v)
        plug(r.inputs[1],a)
        plug(r.inputs[2],b)
        return r.outputs[0]
    def blend(col,k,first,second):
        r=node('MixRGB',col)
        for sock,v in zip(r.inputs,[k,first,second]):plug(sock,v)
        return r.outputs[0]
    coords=node('TexCoord',0)
    components=node('SeparateXYZ',1)
    plug(components.inputs[0],coords.outputs['Object'])
    x,z,y=components.outputs
    mul=lambda c,u,v:op(c,'MULTIPLY',u,v)
    plus=lambda c,u,v:op(c,'ADD',u,v)
    sine=lambda c,u:op(c,'SINE',u)
    # Blender Z is game Y and Blender Y points down the lane.
    r=.108
    a=sine(6,plus(5,mul(2,z,-4.12/r),sine(4,mul(2,y,4/r))))
    u=plus(8,plus(5,mul(2,x,6.31/r),mul(2,y,1.84/r)),mul(7,a,1.38))
    shift=mul(5,sine(4,plus(3,mul(2,y,2.43/r),mul(2,x,-1.9/r))),1.42)
    v=sine(10,plus(9,u,shift))
    wave=mul(5,sine(4,plus(3,mul(2,y,3.91/r),mul(2,z,-1.14/r))),1.29)
    w=sine(11,plus(10,mul(9,u,2.03),wave))
    base=blend(12,step(11,v,-1,-.57),colors['jet'],colors['ball'])
    base=blend(13,step(11,v,-.36,.37),base,colors['veil'])
    base=blend(14,step(11,v,.34,.93),base,colors['swirl'])
    pearl=step(14,plus(13,v,mul(12,w,.33)),.64,.986)
    value=blend(16,mul(15,pearl,.8),base,colors['pearl'])
    bsdf=nodes['Principled BSDF']
    bsdf.location=(720,0)
    nodes['Material Output'].location=(1050,0)
    plug(bsdf.inputs['Base Color'],value)
    plug(bsdf.inputs['Roughness'],.164)
    plug(bsdf.inputs['Metallic'],.096)
    plug(bsdf.inputs['Coat Weight'],.57)
    plug(bsdf.inputs['Coat Roughness'],.087)
    return mat


def boulevard(stage):
    """Only the film needs these background buildings and fronds."""
    from terminal_detail import Fixture, slab, plate
    from hardcourt import palmetto
    tree=stage.world.node_tree
    bg=tree.nodes['Background']
    bg.inputs[1].default_value=.377
    stripe=tree.nodes.new('ShaderNodeValToRGB')
    stripe.color_ramp.interpolation='EASE'
    stops=stripe.color_ramp.elements
    stops[0].color=linear('#ffaf81')
    stops[1].color=linear('#34315d')
    for v,colour in [(.137,'#fb8885'),(.284,'#af6c98'),(.464,'#645484')]:
        stops.new(v).color=linear(colour)
    vec=tree.nodes.new('ShaderNodeTexCoord')
    channels=tree.nodes.new('ShaderNodeSeparateXYZ')
    tree.links.new(vec.outputs['Generated'],channels.inputs[0])
    tree.links.new(channels.outputs[2],stripe.inputs[0])
    tree.links.new(stripe.outputs[0],bg.inputs[0])
    city=Fixture('Across the street',road='#55505e',mark='#fff0ac',sidewalk='#e4c5a7',
                 mint='#55989a',terrace='#be8078',sand='#ddaf8d',base='#52425a',
                 balcony='#f7ddbf',lobby='#486779',steel='#544b68',pane='#293957',
                 light='#ffd69a',hotel='#f48183',pool='#59dbd5',teal='#225773',garden='#467565')
    p,q,t=city.layers
    p.box((0,-.091,23.002),(129,.151,12),'road')
    p.box((0,-.143,13.153),(66,.269,8.287),'sidewalk')
    p.box((0,-.736,53),(150,1.502,49),'garden')
    q.box((0,.064,30.54),(146,.071,4.094),'sidewalk')
    for i in range(-15,16):
        q.box((4.46*i,.003,22.157),(2.117,.009,.122),'mark')
    for j,x in enumerate((-44,-29,-14,-1,12,27,42)):
        d=36.4+j%2*2.692
        shade=['mint','terrace','sand'][j%3]
        slab(p,x,1.427,d,12.01,2.719,7.203,'lobby',.597,3)
        for k in range(9):
            q.box((x+(k-4)*1.346,1.353,d-3.645),(.074,2.61,.106),'balcony')
        for k in range([5,6,3,2,4,3,6][j]):
            y=2.822+k*2.75
            slab(p,x,y+1.376,d,11.712,2.749,7.107,shade,1.377,6)
            slab(q,x,y+1.41,d,11.82,1.46,7.211,'pane',1.438,6)
            slab(q,x,y+.085,d,12.46,.197,8.074,'balcony',1.402,6)
            for i in range(7):
                if (k*37+i*41+j)%4<2:
                    q.box((x+1.286*(i-3),y+1.38,d-3.611),(1.036,1.117,.027),'light')
                t.box((x+1.286*(i-3),y+.593,d-3.942),(.056,1.04,.044),'steel')
            q.box((x,y+1.069,d-3.972),(9.013,.067,.079),'balcony')
        for k in range(3):
            slab(q,x,2.819-.116*k,d,12.45-.061*k,.047,8.137,'pool' if j%2 else 'hotel',1.41,5)
    for j in range(-4,5):
        x=5.892*j
        q.box((x,2.086,28.992),(.121,4.31,.121),'steel')
        q.oval((x,4.361,28.992),(.364,.419,.364),'light',13,8)
    for ob in city.finish().objects:
        for mat in ob.data.materials:
            slot=mat.name.split(' / ')[-1]
            if slot not in ('hotel','pool','light'):continue
            shader=mat.node_tree.nodes['Principled BSDF']
            shader.inputs['Emission Color'].default_value=mat.diffuse_color
            shader.inputs['Emission Strength'].default_value=3.19 if slot=='light' else 5.471
    palms=palmetto()
    for obj in palms.objects:
        for i,(x,z,scale) in enumerate([(-3.577,18.637,.693),(3.617,18.469,.716),
                                       (-12.782,27.15,1.112),(-7.918,27.918,.81),
                                       (-2.566,29.433,.941),(8.032,30.62,.85),
                                       (14.627,27.617,1.04)]):
            ob=obj if not i else obj.copy()
            if i:palms.collection.objects.link(ob)
            ob.location=xyz((x,0,z))
            ob.scale=(scale,)*3
            ob.rotation_euler[2]=1.169*i
    key=bpy.data.lights.new('Evening over Ocean Beach','AREA')
    key.energy=5122
    key.size=14.3
    key.color=linear('#ffb486')[:3]
    ob=bpy.data.objects.new('Glow from the promenade',key)
    city.collection.objects.link(ob)
    ob.location=xyz((4.554,8.117,21.199))
    ob.rotation_euler=(Vector(xyz((-.197,2.737,34.611)))-ob.location).to_track_quat('-Z','Y').to_euler()
