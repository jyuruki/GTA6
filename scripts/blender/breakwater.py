"""Breakwater. A two-lane study of the playable swimming animation."""
import json
import os
from pathlib import Path
from math import pi, radians, sin, cos, sqrt, exp
from random import Random
import subprocess
import sys
import tempfile
import bpy
from mathutils import Vector

HERE=Path(__file__).resolve().parent
sys.path[:0]=[str(HERE),str(HERE/'picture')]
from actors import palettes
from studio import Model, ROOT, linear, xyz
from tailor import extra
from tailoring import arms
from swimwear import surf_top, dive_legs, reef_boot
from portrait import portrait
from portrait_paint import lips, paint_cast
from skeleton import skeleton
from textiles import finish_cast
import lot as L
from lot import box, rod, line, cyl, ball, material
from waterfront import palm
import shore_watch as club


def swimmer(record,atlas):
    name=record['name']
    look=record['look']
    slim=name=='Mara'
    m=Model(name,(0,0,0),{**palettes[name],**extra,**look['colors'],
                         **look['trousers'],**look['footwear']})
    portrait(m,slim,False,focus='close')
    # Keep the shared hands, their loops and the transition at the wrist.
    for s in (-1,1):
        arms(m,slim,False,s)
    for ob in list(m.objects):
        if ob['variants'] in ('tee','closed','jacket') or ob['joint'] in (12,13) or ob.name.startswith(('Timepiece','Forearm •')):
            m.objects.remove(ob)
            bpy.data.objects.remove(ob,do_unlink=True)
    surf_top(m,slim,False)
    dive_legs(m,slim,False)
    reef_boot(m,slim,False)
    finish_cast(name)
    paint_cast(m,atlas)
    for mat in bpy.data.materials:
        if not mat.name.startswith(name+' / '):continue
        k=mat.name.split(' / ')[1]
        p=mat.node_tree.nodes['Principled BSDF'].inputs
        if k in ('skin','shade','rose','hair','lock','shine','brow','beard','stubble'):
            p['Coat Weight'].default_value=.191
            p['Coat Roughness'].default_value=.338 if k in ('hair','lock','shine') else .282
        if k in ('pants','wash','seam','band','coat','panel','hem','tee','stripe','foxing','shoe','toe'):
            p['Coat Weight'].default_value=.388
            p['Coat Roughness'].default_value=.253
            p['Sheen Weight'].default_value=.027
    lips(m,record['expressions'])
    skeleton(m,record['frames'],continuous='Breakwater')
    rig=next(o for o in m.collection.objects if o.type=='ARMATURE')
    marker=L.empty('Wake • '+name)
    for i,(x,y,z,a) in enumerate(record['positions']):
        L.move(rig,i/L.FPS,xyz((x,y,z)),(0,0,-a))
        L.move(marker,i/L.FPS,(x,-z,0))
    L.linear_keys(rig)
    L.linear_keys(marker)
    return marker


def coast_light(sc):
    # A pale horizon reflected in the sea. Keep the disc on its own
    # light so specular highlights are independent of the world map.
    world=sc.world
    world.name='Ocean Beach • trade winds'
    tree=world.node_tree
    bg=tree.nodes['Background']
    uv=tree.nodes.new('ShaderNodeNewGeometry')
    uv.location=(-1590,235)
    ray=tree.nodes.new('ShaderNodeVectorMath')
    ray.operation='MULTIPLY'
    ray.location=(-1220,135)
    ray.inputs[1].default_value=(-1,-1,-1)
    tree.links.new(uv.outputs['Incoming'],ray.inputs[0])
    split=tree.nodes.new('ShaderNodeSeparateXYZ')
    split.location=(-960,140)
    bar=tree.nodes.new('ShaderNodeValToRGB')
    bar.location=(-616,140)
    bar.color_ramp.elements[0].color=linear('#fff0cf')
    bar.color_ramp.elements[1].color=linear('#4777be')
    for v,c in ((.083,'#d3edf4'),(.281,'#79c9ef'),(.564,'#568ed1')):
        bar.color_ramp.elements.new(v).color=linear(c)
    tree.links.new(ray.outputs[0],split.inputs[0])
    tree.links.new(split.outputs['Z'],bar.inputs[0])
    cloud=tree.nodes.new('ShaderNodeTexNoise')
    cloud.location=(-810,-225)
    cloud.inputs['Scale'].default_value=5.78
    cloud.inputs['Detail'].default_value=4.95
    cloud.inputs['Roughness'].default_value=.54
    stretch=tree.nodes.new('ShaderNodeVectorMath')
    stretch.location=(-1060,-197)
    stretch.operation='MULTIPLY'
    stretch.inputs[1].default_value=(1,1,5.62)
    tree.links.new(ray.outputs[0],stretch.inputs[0])
    tree.links.new(stretch.outputs[0],cloud.inputs[0])
    density=tree.nodes.new('ShaderNodeMapRange')
    density.location=(-505,-182)
    for k,v in enumerate((.543,.693,0,.96),1):density.inputs[k].default_value=v
    tree.links.new(cloud.outputs['Fac'],density.inputs[0])
    sky=tree.nodes.new('ShaderNodeMixRGB')
    sky.location=(-244,60)
    sky.inputs[2].default_value=linear('#fffaf1')
    tree.links.new(density.outputs[0],sky.inputs[0])
    tree.links.new(bar.outputs[0],sky.inputs[1])
    tree.links.new(sky.outputs[0],bg.inputs[0])
    bg.inputs[1].default_value=1.22
    sun=bpy.data.lights.new('Dune light','SUN')
    sun.energy=3.17
    sun.angle=radians(4.1)
    sun.color=linear('#ffe4bd')[:3]
    L.place('Dune light',sun,(15,5,11),L.orient((8.4,4.1,7.6),(0,0,0)))
    fill=L.lamp('Sky to water',(11,-5,4.1),(11,0,0),588,7.8,'#b5e9ff')
    rim=L.lamp('Sun on wet hair',(8,.7,7.8),(12,0,0),1165,5,'#fff1c5')
    for source in (fill,rim):
        source.visible_glossy=False
        source.visible_transmission=False
        source.data.specular_factor=0


def sand():
    # Continue the shelf under the surface, then fall away into teal.
    coast=material('#e4c495',0,.85)
    tree=coast.node_tree
    bs=tree.nodes['Principled BSDF']
    coord=tree.nodes.new('ShaderNodeTexCoord')
    coord.location=(-1200,60)
    sep=tree.nodes.new('ShaderNodeSeparateXYZ')
    sep.location=(-978,60)
    tree.links.new(coord.outputs['Object'],sep.inputs[0])
    slope=tree.nodes.new('ShaderNodeMath')
    slope.operation='MULTIPLY'
    slope.inputs[1].default_value=-.418
    slope.location=(-780,60)
    tree.links.new(sep.outputs['Z'],slope.inputs[0])
    stop=tree.nodes.new('ShaderNodeValToRGB')
    stop.location=(-540,60)
    stop.color_ramp.elements[0].color=linear('#eed5a7')
    stop.color_ramp.elements[1].color=linear('#0f7981')
    for k,c in ((.072,'#e3ce93'),(.365,'#61cbb7'),(.726,'#3ea6a5')):
        stop.color_ramp.elements.new(k).color=linear(c)
    tree.links.new(slope.outputs[0],stop.inputs[0])
    tree.links.new(stop.outputs[0],bs.inputs['Base Color'])
    noise=tree.nodes.new('ShaderNodeTexNoise')
    noise.location=(-455,-240)
    noise.inputs['Scale'].default_value=19
    noise.inputs['Detail'].default_value=4
    tree.links.new(coord.outputs['Object'],noise.inputs[0])
    bump=tree.nodes.new('ShaderNodeBump')
    bump.location=(-210,-194)
    bump.inputs['Strength'].default_value=.35
    bump.inputs['Distance'].default_value=.042
    tree.links.new(noise.outputs['Fac'],bump.inputs['Height'])
    tree.links.new(bump.outputs['Normal'],bs.inputs['Normal'])
    bank=[(-158,1.63),(-29,1.46),(-18,1.06),(-7,.40),(0,0)]
    bank.extend((k*.4,-k*.4*(.056+.019*k*.4)) for k in range(1,21))
    bank.extend([(11,-2.56),(33,-3.23),(178,-3.62)])
    points=[(x,y,h) for x,h in bank for y in (-164,164)]
    faces=[(i,i+2,i+3,i+1) for i in range(0,len(points)-2,2)]
    mesh=bpy.data.meshes.new('Beneath the break')
    mesh.from_pydata(points,[],faces)
    mesh.materials.append(coast)
    L.place('Beneath the break',mesh)


def distant_shore():
    rng=Random(4655)
    for i in range(17):
        x=rng.uniform(-37,-24)
        y=-84+11*i
        h=rng.uniform(6,19)
        w=rng.uniform(3.85,5.38)
        c=rng.choice(['#eed9ba','#ffdfcc','#94cacc','#cda587','#e6caa7'])
        box('Marine Parade',(x,y,h*.5),(8,w*1.8,h),c,.14)
        for j in range(1,int(h/3)+1):
            box('Ribbon windows',(x+4.04,y,j*2.879-1.05),(.08,w*1.44,1.35),'#608c97',.016)
            h0=j*2.879-1.72
            box('Pool balcony',(x+4.81,y,h0),(1.8,w*1.57,.22),'#fff3df',.092)
            if j>1:
                box('Balustrade',(x+5.638,y,h0+.508),(.096,w*1.54,.836),'#88b5b5',.019)
                box('Handrail',(x+5.651,y,h0+.947),(.138,w*1.58,.07),'#fff4df',.026)
            for k in (-2,-1,0,1,2):
                box('Mullion',(x+4.134,y+k*w*.331,h0+.745),(.121,.083,1.608),'#f1d4be',.01)
        box('Pergola',(x,y,h+.42),(6,w*1.3,.84),c,.12)
        if abs(y+7)>4:
            palm('Fan palm',(-18+rng.random()*3,y,.74),rng.uniform(1.13,1.96),rng.uniform(-7,17),i+11)
        if abs(y)<14:
            palm('Fan palm',(-19.42,y-3.05,.905),rng.uniform(1.187,2.08),rng.uniform(-9,7),i+61)
        for k in (-1,1):
            rod('Beach walk post',(-18.75,y+2.75*k,1.015),(-18.75,y+2.75*k,2.287),.117,'#8b6042',n=8)
            box('Post cap',(-18.75,y+2.75*k,2.357),(.25,.256,.177),'#f9ead2',.03)
        box('Sea wall',(-19.371,y,1.204),(.988,11,.73),'#e2b488',.051)
        for h in (1.819,2.154):
            box('Rail',(-18.71,y,h),(.076,10.98,.088),'#fff2c6',.024)
        if abs(y)<30:continue
        for j in (-2.55,2.55):
            post=(-6.4+rng.random(),y+j,.33)
            x0,y0,z0=post
            cyl('Parasol post',(x0,y0,z0+1),.031,2.23,'#efe6d2',n=8)
            a=rng.choice(['#f08b74','#eab449','#cc6660','#318ea2'])
            cyl('Parasol shade',(x0,y0,z0+1.94),1.31,.49,a,n=12,taper=.066)
            cyl('Canvas edge',(x0,y0,z0+1.66),1.31,.106,'#fff7db',n=12)


def watch_station():
    pieces=[club.frame(),club.hut(),club.number(2),club.flag(),club.start(),club.parasol(),
            club.recliner(),club.cooler(),club.gates(),club.turnaround()]
    place=club.layout(L,{m.key:m for m in pieces})
    club.assembly(place,L,-15.48,1.474,7.64,-.17)
    for side in (1,-1):
        place('StartSail',-1.746,.099,3.723*side,0 if side>0 else pi)
    for i,(x,z) in enumerate(((-6.476,-5.99),(-9.14,-12.24),(-5.43,-14.64),
             (-11.88,1.767),(-7.49,11.417),(-8.493,15.762),(-5.119,19.442),
             (-13.415,-19.566),(-6.064,24.856),(-7.544,-24.834))):
        h=-.057*x
        a=.171*sin(i*5.27)
        place('BeachShade',x,h,z,a)
        for s in (-1,1):
            place('BeachSling',x-.068,h,z+s*.817,.238*s+a)
        if i%3!=0:place('SodaChest',x+.611,h-.035,z,a)
    club.materials()
    return place


def ripple_surface(centers):
    mat=bpy.data.materials.new('Breakwater • sun through the shoal')
    mat.use_nodes=True
    mat.diffuse_color=linear('#32a9ad')
    tree=mat.node_tree
    tree.nodes.clear()
    wire=tree.links.new
    def add(kind,x,y,name):
        ob=tree.nodes.new('ShaderNode'+kind)
        ob.location=(x,y)
        ob.label=name
        return ob
    def assign(value,socket):
        if isinstance(value,(float,int,tuple,list)):socket.default_value=value
        else:wire(value,socket)
    def scalar(op,x,y,a,b,label):
        m=add('Math',x,y,label)
        m.operation=op
        assign(a,m.inputs[0])
        assign(b,m.inputs[1])
        return m.outputs[0]
    def vector(op,x,y,a,b,label):
        m=add('VectorMath',x,y,label)
        m.operation=op
        assign(a,m.inputs[0])
        assign(b,m.inputs[1])
        return m.outputs[0]
    def noise(x,y,coords,scale,detail):
        tex=add('TexNoise',x,y,'Wavelets')
        tex.inputs['Scale'].default_value=scale
        tex.inputs['Detail'].default_value=detail
        tex.inputs['Roughness'].default_value=.632
        wire(coords,tex.inputs[0])
        return tex.outputs['Fac']
    def levels(x,y,data,start,end,first,last,label):
        curve=add('MapRange',x,y,label)
        assign(data,curve.inputs[0])
        for k,v in enumerate((start,end,first,last),1):curve.inputs[k].default_value=v
        curve.clamp=True
        curve.interpolation_type='SMOOTHSTEP'
        return curve.outputs[0]
    # Two speeds keep the specular highlights from sliding in lockstep.
    phase=[]
    base=add('TexCoord',-2900,660,'Sea coordinates')
    for i,velocity in enumerate(((-.164,.067,0),(.248,.056,0))):
        drift=add('VectorMath',-2580,840-i*360,'Long swell' if not i else 'Onshore breeze')
        drift.operation='ADD'
        wire(base.outputs['Object'],drift.inputs[0])
        for frame in (1,L.SC.frame_end):
            drift.inputs[1].default_value=[v*(frame-1)/L.FPS for v in velocity]
            drift.inputs[1].keyframe_insert('default_value',frame=frame)
        phase.append(drift.outputs[0])
    a=noise(-2310,850,phase[0],1.87,3.6)
    b=noise(-2310,480,phase[1],8.1,1.4)
    high=scalar('MULTIPLY',-2010,570,b,.18,'Capillary ripples')
    height=scalar('ADD',-1750,709,a,high,'Two wave bands')
    bump=add('Bump',-915,650,'Short crest normals')
    bump.inputs['Strength'].default_value=.217
    bump.inputs['Distance'].default_value=.053
    wire(height,bump.inputs['Height'])
    glass=add('BsdfGlass',-684,664,'Sea surface')
    glass.inputs['Color'].default_value=linear('#c2f1f7')
    glass.inputs['IOR'].default_value=1.333
    glass.inputs['Roughness'].default_value=.037
    wire(bump.outputs[0],glass.inputs['Normal'])
    # The wake anchors follow each torso. The breaking foam stays in
    # the water's texture space as the limbs move across it.
    patches=[]
    for i,center in enumerate(centers):
        y=-152-i*397
        ref=add('TexCoord',-2860,y,'Wake • '+center.name)
        ref.object=center
        local=vector('ADD',-2610,y,ref.outputs['Object'],(.362,0,0),'Pull')
        area=vector('MULTIPLY',-2340,y,local,(.978,2.31,.7),'Sleeve reach')
        radius=add('VectorMath',-2100,y,'Distance')
        radius.operation='LENGTH'
        wire(area,radius.inputs[0])
        contour=levels(-1850,y,radius.outputs['Value'],.33,1.36,.99,0,'Thinning foam')
        patches.append(contour)
    width=scalar('MAXIMUM',-1580,-320,*patches,'Twin wakes')
    white=noise(-1750,242,phase[1],22,1.68)
    detail=scalar('MULTIPLY',-1360,-226,width,white,'Bubbles')
    edges=scalar('MULTIPLY',-1120,-25,detail,b,'Creases')
    amount=levels(-859,23,edges,.176,.459,0,.82,'Foam opacity')
    foam=add('BsdfDiffuse',-606,190,'Foam')
    foam.inputs['Color'].default_value=linear('#e6ffff')
    foam.inputs['Roughness'].default_value=.49
    wire(bump.outputs[0],foam.inputs['Normal'])
    water=add('MixShader',-322,484,'Lace')
    wire(amount,water.inputs[0])
    wire(glass.outputs[0],water.inputs[1])
    wire(foam.outputs[0],water.inputs[2])
    shadow=add('LightPath',-790,-250,'Transmitted sunlight')
    clear=add('BsdfTransparent',-346,71,'Underwater tint')
    clear.inputs['Color'].default_value=linear('#86d3df')
    last=add('MixShader',-42,592,'Sun pass')
    wire(shadow.outputs['Is Shadow Ray'],last.inputs[0])
    wire(water.outputs[0],last.inputs[1])
    wire(clear.outputs[0],last.inputs[2])
    output=add('OutputMaterial',196,585,'Water')
    wire(last.outputs[0],output.inputs[0])
    L.linear_keys(tree)
    return mat


def sea_mesh(material):
    xx=[-161,-42,-4]+[i/7 for i in range(-7,198)]+[33,45,80,168]
    yy=[-169,-51,-12]+[j/8 for j in range(-52,53)]+[12,51,169]
    h=len(yy)
    positions=[(x,y,0) for x in xx for y in yy]
    faces=[(a,a+h,a+h+1,a+1) for a in range(len(positions)-h) if (a+1)%h]
    mesh=bpy.data.meshes.new('Shallows')
    mesh.from_pydata(positions,[],faces)
    mesh.materials.append(material)
    for p in mesh.polygons:p.use_smooth=True
    obj=L.place('Ocean Beach • swimming zone',mesh)
    obj.shape_key_add(name='Still water')
    for i,(u,v,amplitude,speed) in enumerate(((2.51,.684,.011,2.38),(-1.66,3.55,.008,2.97),
                                              (6.06,1.55,.006,3.71),(-1.27,-.68,.004,1.47))):
        for j in range(2):
            angle=pi/2*j
            wave=obj.shape_key_add(name='Swell %s • %s'%(i+1,'north' if j else 'south'))
            wave.slider_min=-1
            for k,(x,y,z) in enumerate(positions):
                wave.data[k].co.z=amplitude*cos(x*u+y*v-angle)
            for frame in range(1,L.SC.frame_end+7,6):
                wave.value=cos((frame-1)*speed/L.FPS-angle)
                wave.keyframe_insert('value',frame=frame)


def breaking_spray(cast):
    # Key a true ballistic parabola, with linear lateral speed. Share
    # one mesh for all drops. Below the surface the droplet shrinks away.
    tint=material('#d4fdff',.058,.134,.14)
    bs=tint.node_tree.nodes['Principled BSDF'].inputs
    bs['Transmission Weight'].default_value=.58
    bs['IOR'].default_value=1.333
    bs['Coat Weight'].default_value=.68
    source=ball('Spray',(0,0,-13),(.83,.83,1.27),tint,n=8)
    source.hide_render=True
    for record in cast:
        for i,(start,x,z,u,v,w,r) in enumerate(record['drops']):
            if r<.0036:continue
            t0=start-1/L.FPS
            first=t0*L.FPS+1
            life=2*v/9.81
            dt=life*L.FPS
            drop=L.place(record['name']+' • spray %03d'%(i+1),source.data)
            drop.visible_shadow=False
            drop.visible_diffuse=False
            r*=.61
            def scale(frame,k):
                drop.scale=(r*k,)*3
                drop.keyframe_insert('scale',frame=frame)
            scale(first,0)
            scale(first+dt*.124,1)
            scale(first+dt*.75,.819)
            scale(first+dt,0)
            for t in [0,life]:
                drop.location=(x+t*u,-z-t*w,.004)
                drop.keyframe_insert('location',frame=first+t*L.FPS)
            L.linear_keys(drop)
            vertical=drop.animation_data.action.fcurves.find('location',index=2)
            a,b=vertical.keyframe_points
            a.interpolation='BEZIER'
            for p in (a,b):p.handle_left_type=p.handle_right_type='FREE'
            a.handle_right=(first+dt/3,.004+life*v/3)
            b.handle_left=(first+dt*2/3,.004+life*v/3)


def ropes(place):
    dark=material('#c9402b',0,.416)
    white=material('#ffe8bc',0,.391)
    for s in (-1,1):
        y=3.22*s
        group=L.empty('Boundary • tide',pos=(0,y,0))
        line('Plaited rope',[(.84,0,0),(13.8,0,.004),(27,0,0)],.0098,'#e6d09d',group)
        for i in range(55):
            x=1.36+.46*i
            colour=dark if i%6<3 else white
            cyl('Cork',(x,0,0),.057,.214,colour,.01,(0,pi/2,0),group,16)
        for frame in range(1,L.SC.frame_end+11,10):
            t=(frame-1)/L.FPS
            L.move(group,t,(0,y+.029*sin(1.68*t),.012*sin(t*3.7+s)))
        for x in (7.56,16.24,25.8):
            p=place('TurnBuoy' if x>25 else 'SprintBuoy',x,0,0,0,group)
            for frame in range(1,L.SC.frame_end+9,8):
                t=(frame-1)/L.FPS
                L.move(p,t,(x,0,.027*sin(t*1.7+x)),(.116*sin(t*2.8+x),.143*sin(t*1.86+s),0))


def coverage(cast):
    a,b=cast
    def path(start,end,view):
        out=[]
        for k in range(start,end+1):
            x,y,z,_=a['positions'][k-1]
            u,v,w,_=b['positions'][k-1]
            t=(k-start)/(end-start)
            pos,aim=view(x,u,t,k)
            out.append(((k-1)/L.FPS,pos,aim))
        return out
    def cut(n,name,start,end,view,mm,dof):
        c=L.camera('%02d • %s'%(n,name),(start-1)/L.FPS,path(start,end,view),mm,dof)
        L.linear_keys(c)
        L.linear_keys(c.data)
    def inshore(x,u,t,k):
        focal=.893-.493*t
        return ((x+4.527,1.92-1.79*t,1.475-.62*t),(x,0,focal))
    cut(1,'Two lanes',1,63,inshore,35,5.7)
    cut(2,'Lift',64,106,lambda x,u,t,k:(
        (x+1.37-1.31*t,4.583,.997-.42*t),(x+.18,1.16,.448-.43*t)),45,4.2)
    cut(3,'Catch',107,169,lambda x,u,t,k:(
        (x+.879+.43*t,3.49,.482-.22*t),(x+.227,1.16,.058)),46,3.6)
    cut(4,'Float',170,222,lambda x,u,t,k:(
        (u+1.958,-2.41+.771*t,.383),(u,-1.16,.166)),57,4.7)
    cut(5,'Kick',223,280,lambda x,u,t,k:(
        (x-.59+.154*t,.154+.22*t,6.926),((x+u)*.5,0,-.07)),39,7.1)
    cut(6,'Outside lane',281,327,lambda x,u,t,k:(
        (u+1.72-2.35*t,-3.058,.709-.344*t),(u+.105,-1.16,.044)),34,4.1)
    cut(7,'Out past the break',328,360,lambda x,u,t,k:(
        (x+3.94+1.9*t,.716,1.16+.91*t),((x+u)*.5,0,.063)),33,6.2)


def sound(sc,cast):
    with tempfile.TemporaryDirectory() as folder:
        file=Path(folder)/'Breakwater.wav'
        mix=[]
        for sign,person in zip((-1,1),cast):
            for t,kind,index,gain,pan,pitch in person['events']:
                mix.append([t,kind,index,gain*.88,pan*.43+sign*.414,pitch])
        subprocess.run(['node',str(ROOT/'scripts/music/breakwater.mjs'),str(file)],
                       input=json.dumps(dict(duration=sc.frame_end/L.FPS,events=mix)),text=True,check=True)
        editor=sc.sequence_editor_create()
        strip=editor.sequences.new_sound('Breakwater • shore mix',str(file),1,1)
        strip.sound.pack()
        strip.sound.filepath='//Breakwater.wav'
        assert strip.frame_final_duration==sc.frame_end
    sc.sync_mode='AUDIO_SYNC'
    sc.render.use_sequencer=False


def build():
    take=json.loads(subprocess.check_output(['node',str(HERE/'breakwater.mjs')],cwd=ROOT))
    L.FPS=take['fps']
    L.factory()
    sc=L.SC
    sc.name='Breakwater  •  Ocean Beach'
    sc.frame_end=take['total']
    sc.render.threads_mode='FIXED'
    sc.render.threads=3
    sc.cycles.samples=24
    sc.cycles.max_bounces=6
    sc.cycles.transmission_bounces=4
    sc.render.use_motion_blur=True
    sc.render.motion_blur_shutter=.246
    sc.render.filepath='//frames/'
    L.lot('Breakwater  •  Early swim')
    casts=take['cast']
    atlas=bpy.data.images.load(str(next((ROOT/'art').glob('portraits-*.webp'))))
    atlas.name='Bayline • Portrait paint'
    atlas.colorspace_settings.name='Non-Color'
    atlas.pack()
    atlas.filepath='//'+Path(atlas.filepath).name
    centers=[swimmer(person,atlas) for person in casts]
    coast_light(sc)
    sand()
    distant_shore()
    sea_mesh(ripple_surface(centers))
    ropes(watch_station())
    breaking_spray(casts)
    coverage(casts)
    sound(sc,casts)
    sc.frame_set(1)
    bpy.ops.object.select_all(action='DESELECT')
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type!='VIEW_3D':continue
        view=area.spaces.active
        view.overlay.show_overlays=False
        view.shading.color_type='MATERIAL'
        view.region_3d.view_perspective='CAMERA'
        view.region_3d.view_camera_zoom=14
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-breakwater.blend'),compress=True)


if __name__=='__main__':build()
