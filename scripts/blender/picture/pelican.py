"""Pelican Pier in the last hour of daylight. Blender coordinates in metres."""
from math import pi, sin, cos, radians, exp
import bpy
from mathutils import Vector
import lot as L
from lot import box, cyl, rod, ring, line, lamp, material, lettering, camera, poly, move
from spare_keys import library, place_collection
from studio import linear

Z=pi/2
SUN=(-1.,.137,.081)
HEIGHT=.0233


def ramp(node,colours):
    bar=node.color_ramp
    # Adding a stop reallocates Blender's internal array. Finish the
    # original two endpoints before inserting and colouring new ones.
    for i,(t,c) in enumerate([colours[0],colours[-1],*colours[1:-1]]):
        el=bar.elements[i] if i<2 else bar.elements.new(t)
        el.position=t
        el.color=linear(c) if isinstance(c,str) else c
    assert [round(el.position,5) for el in bar.elements]==[t for t,c in colours]
    return node.outputs[0]


def twilight(sc):
    tree=sc.world.node_tree
    world=tree.nodes['Background']
    wire=tree.links.new
    def node(kind,x,y,label):
        v=tree.nodes.new('ShaderNode'+kind)
        v.location=(x,y)
        v.label=label
        return v
    def vector(src,name,x,y,op,v):
        fn=node('VectorMath',x,y,name)
        fn.operation=op
        wire(src,fn.inputs[0])
        fn.inputs[1].default_value=v
        return fn
    def mix(a,b,x,y,label,amount,mode='MIX'):
        m=node('MixRGB',x,y,label)
        m.blend_type=mode
        for i,t in enumerate((amount,a,b)):
            if isinstance(t,(int,float,tuple,list)):
                m.inputs[i].default_value=t
            else:
                wire(t,m.inputs[i])
        return m.outputs[0]
    def colour(src,x,y,label,points):
        r=node('ValToRGB',x,y,label)
        wire(src,r.inputs['Fac'])
        return ramp(r,points)
    # A single direction field is also visible in the sea and cabin glass.
    incoming=node('NewGeometry',-2830,338,'Direction')
    ray=vector(incoming.outputs['Incoming'],'To sky',-2610,338,'MULTIPLY',(-1,-1,-1)).outputs[0]
    z=node('SeparateXYZ',-2380,836,'Elevation')
    wire(ray,z.inputs[0])
    spread=vector(ray,'Angular falloff',-2380,82,'DISTANCE',Vector(SUN).normalized()).outputs['Value']
    wash=colour(z.outputs['Z'],-2160,836,'Afterglow',[
        (0.,'#ffb055'),(.049,'#f88c60'),(.147,'#e67476'),(.234,'#885e88'),
        (.359,'#415b8c'),(.726,'#2f6581'),(1.,'#295574')])
    halo=colour(spread,-1820,94,'Band of gold',[
        (0.,(18.,6.44,1.42,1)),(.054,(4.23,1.73,.37,1)),(.153,(1.68,.39,.119,1)),
        (.31,(.29,.041,.016,1)),(.57,(0.,0.,0.,1))])
    hot=colour(spread,-1260,-209,'Solar disc',[
        (.018,(29.,16.66,6.77,1)),(.0197,(.28,.099,.041,1)),(.042,(0.,0.,0.,1))])
    field=vector(ray,'Stretch along the wind',-2380,506,'MULTIPLY',(1,1,6.4))
    cloud=node('TexNoise',-2150,503,'Wind shear')
    cloud.inputs['Scale'].default_value=7.36
    cloud.inputs['Detail'].default_value=4.9
    cloud.inputs['Roughness'].default_value=.56
    cloud.inputs['Distortion'].default_value=.275
    wire(field.outputs[0],cloud.inputs[0])
    cover=colour(cloud.outputs['Fac'],-1810,508,'Cloud bank',[
        (.484,(0.,0.,0.,1)),(.548,(.114,.114,.114,1)),(.644,(1.,1.,1.,1))])
    crest=colour(cloud.outputs['Fac'],-1820,889,'Top light',[
        (.49,'#ffad55'),(.555,'#ffa478'),(.609,'#804c68'),(.677,'#413756')])
    sky=mix(wash,crest,-1490,689,'High cirrus',cover)
    glow=mix(sky,halo,-1234,579,'Orange haze',1,'ADD')
    disk=mix(glow,hot,-1000,437,'Setting sun',1,'ADD')
    path=node('LightPath',-1243,134,'Reflected sky')
    look=node('Math',-1004,86,'Camera and reflections')
    look.operation='MAXIMUM'
    wire(path.outputs['Is Camera Ray'],look.inputs[0])
    wire(path.outputs['Is Glossy Ray'],look.inputs[1])
    bright=node('VectorMath',-794,472,'Sunset exposure')
    bright.operation='SCALE'
    bright.inputs['Scale'].default_value=1.92
    wire(disk,bright.inputs[0])
    result=mix((.257,.34,.51,1),bright.outputs[0],-551,343,'Diffuse skylight',look.outputs[0])
    wire(result,world.inputs[0])
    world.inputs[1].default_value=1.
    sc.view_settings.exposure=-.246
    data=bpy.data.lights.new('Golden hour','SUN')
    data.angle=radians(3.)
    data.energy=5.12
    data.color=linear('#ffad60')[:3]
    sun=tuple(9*x for x in SUN)
    L.place(data.name,data,sun,L.orient(sun,(0,0,0)))
    lamp('Paper bounce',(3.1,.368,2.816),(-.157,-.71,1.583),73,2.17,'#ffcfaf')
    lamp('Ticket window',(2.71,-1.365,2.504),(.12,.87,1.63),54,1.82,'#ffdeb1')
    lamp('Skylight',(.217,1.38,4.266),(0,.48,1.625),68,2.44,'#b7dfff')
    lamp('Halo • sunset',(-2.756,-1.662,2.288),(0,0,1.589),202,1.767,'#ff904a')
    lamp('Halo • seawall',(-2.914,1.59,2.615),(0,.164,1.58),153,1.925,'#ffc06d')


def relief(mat,scale,grain,depth,sea=False):
    tree=mat.node_tree
    node=tree.nodes.new
    wire=tree.links.new
    bs=tree.nodes['Principled BSDF']
    pos=node('ShaderNodeTexCoord')
    pos.location=(-1302,139)
    vec=node('ShaderNodeVectorMath')
    vec.operation='MULTIPLY'
    vec.location=(-1100,187)
    vec.inputs[1].default_value=grain
    wire(pos.outputs['Object'],vec.inputs[0])
    offset=node('ShaderNodeVectorMath')
    offset.operation='ADD'
    offset.location=(-904,186)
    wire(vec.outputs[0],offset.inputs[0])
    noise=node('ShaderNodeTexNoise')
    noise.location=(-682,216)
    noise.inputs['Scale'].default_value=scale
    noise.inputs['Detail'].default_value=3.62
    noise.inputs['Roughness'].default_value=.54
    noise.inputs['Distortion'].default_value=.258
    wire(offset.outputs[0],noise.inputs['Vector'])
    bump=node('ShaderNodeBump')
    bump.inputs['Strength'].default_value=.62
    bump.inputs['Distance'].default_value=depth
    bump.location=(-378,-16)
    wire(noise.outputs['Fac'],bump.inputs['Height'])
    wire(bump.outputs[0],bs.inputs['Normal'])
    if sea:
        bs.inputs['IOR'].default_value=1.334
        bs.inputs['Specular IOR Level'].default_value=.8
        for f,value in [(1,(0.,0.,0.)),(264,(1.49,.26,.59))]:
            offset.inputs[1].default_value=value
            offset.inputs[1].keyframe_insert('default_value',frame=f)
        L.linear_keys(tree)
    else:
        # Variation per plank without a world-space seam or unique maps.
        obj=node('ShaderNodeObjectInfo')
        obj.location=(-931,-243)
        wire(obj.outputs['Random'],offset.inputs[1])
        stain=node('ShaderNodeValToRGB')
        stain.location=(-458,317)
        tone=mat.diffuse_color
        rgb=lambda x:tuple(v*x for v in tone[:3])+(1,)
        ramp(stain,[(.30,rgb(.51)),(.56,rgb(1.04)),(.714,rgb(1.58))])
        wire(noise.outputs['Fac'],stain.inputs[0])
        wire(stain.outputs[0],bs.inputs['Base Color'])
    return mat

def boardwalk():
    sea=relief(material('#18455a',.29,.173),1.13,(1.21,4.28,.243),.088,True)
    poly('The channel',[(-173,-174,-1.257),(173,-174,-1.257),(173,173,-1.257),(-173,173,-1.257)],sea)
    woods=[relief(material(s,.014,.416),2.3,(1.854,38.16,4.6),.00258) for s in
           ['#a06947','#885f4c','#946048','#7f5742','#935f45']]
    graphite=material('#495759',.537,.358)
    railing=material('#315857',.483,.325)
    brass=material('#cd9350',.803,.237)
    teak=material('#784536',.21,.38)
    wire=material('#859799',.64,.324)
    box('Stringers',(1.26,0,-.184),(6.51,57.22,.23),'#442f31')
    for i in range(-121,122):
        y=.233*i
        wood=woods[round(311.763*sin(i*.798))%5]
        box('Dock boards',(1.26,y,HEIGHT-.059),(6.523,.229,.118),wood,.0042)
        if abs(i)<27:
            for x in (-1.891,-.371,1.125,2.649):
                cyl('Coach bolt',(x,y+.039,HEIGHT),.011,.0056,graphite,n=8)
    for j in range(-9,10):
        y=(j+.5)*2.796
        cyl('Pile',(-1.81,y,-.86),.162,2.26,teak,.009,n=14)
        cyl('Greenheart cap',(-1.81,y,.283),.181,.086,graphite,.01,n=16)
        cyl('Post',(-1.81,y,.714),.066,.85,railing,.008,n=12,taper=.82)
        cyl('Collar',(-1.81,y,.984),.078,.046,brass,.004,n=12)
        if j==9:
            continue
        box('Balustrade',(-1.81,y+1.398,1.112),(.144,2.804,.093),railing,.017)
        box('Oiled cap',(-1.81,y+1.398,1.182),(.151,2.804,.048),teak,.013)
        for h in (.437,.625,.813):
            rod('Steel cable',(-1.81,y+.04,h),(-1.81,y+2.75,h),.009,wire,n=6)
            if abs(j)<=3:
                rod('Socket',(-1.81,y,h),(-1.81,y+.118,h),.017,brass,n=7)
    warm=material('#ffca81',.2,.325,5.8)
    for s in (-1,1):
        for j in range(4):
            y=s*(5.844+j*6.26)
            x=-1.516
            cyl('Box foot',(x,y,.346),.116,.67,railing,.013,n=16,taper=.716)
            cyl('Column',(x,y,1.886),.053,2.77,railing,.006,n=16,taper=.786)
            for height in (.151,.69,3.197):
                cyl('Turned brass',(x,y,height),.132 if height<.5 else .093,.076,brass,.012,n=18)
            cyl('Lantern',(x,y,3.398),.145,.368,warm,.017,n=16,taper=1.22)
            cyl('Visor',(x,y,3.68),.301,.204,railing,.013,n=24,taper=.228)
            cyl('Finial',(x,y,3.834),.039,.139,brass,n=12,taper=.07)
            for i in range(4):
                a=pi*.5*i+pi/4
                rod('Lamp cage',(x+.142*cos(a),y+.142*sin(a),3.236),
                    (x+.183*cos(a),y+.183*sin(a),3.593),.01,brass,n=6)
            if not j:
                lamp('Lantern glow',(x+.21,y,3.363),(x+.49,y,.03),58,1.03,'#ffbe71')
        # Alternating drops on a festoon between the last two lanterns.
        for j in range(3):
            def catenary(u):
                return (-1.516,s*(5.844+(u+j)*6.26),3.084-.584*4*u*(1-u))
            line('Festoon',[catenary(i/8) for i in range(9)],.011,graphite)
            for i in range(1,10):
                x,y,h=catenary(i/10)
                cyl('Socket',(x,y,h-.041),.026,.091,graphite,n=8)
                L.ball('Signal amber',(x,y,h-.123),(.043,.043,.064),warm,n=10)
    x,y,h=-1.599,-2.687,.834
    ring('Lifebuoy',(x,y,h),.31,.078,'#eb5d23',(0,Z,0))
    ring('Cord',(x,y,h),.424,.013,'#e6b877',(0,Z,0))
    for i in range(4):
        a=pi*i*.5+.536
        path=[(x,y+.31*cos(a+k*.049),h+.31*sin(a+k*.049)) for k in range(-4,5)]
        line('Tape',path,.081,'#fff6e2')
        line('Rope loop',[(x+u,y+v*cos(a),h+v*sin(a)) for u,v in
                          [(-.052,.374),(0,.423),(.051,.374)]],.018,'#e6b878')
    for s in (-1,1):
        x=.927 if s>0 else -.647
        y=8.729*s
        box('Pier marker',(x,y,1.804),(1.96,.104,.816),railing,.071)
        box('Gilt edge',(x,y,1.804),(2.017,.091,.867),brass,.042)
        cyl('Enamel pole',(x,y,.776),.064,1.61,railing,n=12)
        lettering('PELICAN',(x,y-.064*s,1.877),1.51,warm,'Sans-Bold',(Z,0,0 if s>0 else pi),sp=1.067)
        lettering('P I E R',(x,y-.067*s,1.615),.592,'#ffe9ac','Sans-Regular',(Z,0,0 if s>0 else pi))

def coast():
    # Cut a low saddle in the ridge behind the last sunlight.
    for i,(x,col) in enumerate([(-145,'#9d6879'),(-117,'#65485f'),(-99,'#4c3a56')]):
        points=[]
        for j in range(-115,116):
            y=1.507*j
            rough=1.36*sin(j*.281+i*3.497)+.6*cos(j*1.4+i)+.24*sin(j*6.1)
            h=(18-5.1*i)*exp(-((y+14+24*i)/21)**2)+(10-2.55*i)*exp(-((y-59-14*i)/22.)**2)
            points.append((x,y,max(.32,2.05+h+rough)))
        poly('Blue distance',[(x,-174,-1.54),*points,(x,174,-1.54)],material(col,0,.97,.43))
    for s in (-1,1):
        box('Stone wall',(0,38*s,-.756),(191,17,1.748),'#655564')
        box('Seawall',(0,29.73*s,.263),(191,.39,.282),'#d59871')
        for j in range(-9,5):
            x=5.65*j
            rod('Apron lamp',(x,29.7*s,.343),(x,29.7*s,3.019),.069,'#424051')
            L.ball('Wall light',(x,29.7*s,3.104),(.163,.163,.192),material('#ffd391',0,.41,4.37),n=10)
    city=library('boulevard',['Mariner','Meridian','Breakwater','Crescent','Alameda'])
    trees=library('botany',['palm','sabal'])
    for i,(x,y,scale) in enumerate([(-77,-21,.72),(-74,-31,1.166),(-78,-49,1.03),(-78,50,1.157),
                                      (-76,38,.633),(-72,63,1.626),(-82,79,1.16)]):
        place_collection(city[list(city)[i%5]],(x,y,-1.359),Z,(.84,.84,scale))
    for s in (-1,1):
        for j in range(-5,4):
            x=-7.4+j*11.84
            key=list(city)[(s*3+j)%5]
            place_collection(city[key],(x,45.25*s,.088),0 if s<0 else pi,
                             (.776,.786,.61+.202*cos(j*2.27+s)))
        for j in range(-13,5):
            x=4.844*j+1.65*sin(j*2.836+s)
            place_collection(trees['sabal' if j%3==0 else 'palm'],
                             (x,s*(30.72+.674*cos(7.481*j)),.128),4.643*j+s,.934+.185*sin(j*3.21-s))
        for j in range(3):
            x=2.827 if j!=1 else -.814
            y=s*(9.84+j*6.715+2.648*cos(s+j))
            cyl('Stone drum',(x,y,.277),.596,.526,'#c08a65',.018,n=16)
            cyl('Coping',(x,y,.553),.671,.099,'#ecd99b',.009,n=16)
            place_collection(trees['palm'],(x,y,.586),1.127*j+1.6*s,.862-.173*cos(5.48*j+s))
    for mat in bpy.data.materials:
        if mat.name.split(' / ')[0] not in city or not mat.use_nodes:
            continue
        bs=mat.node_tree.nodes['Principled BSDF'].inputs
        bs['Emission Color'].default_value=linear('#c1928c')
        bs['Emission Strength'].default_value=.047
        if 'window' in mat.name or 'glass' in mat.name:
            bs['Roughness'].default_value=.118
            bs['Metallic'].default_value=.65


def passage():
    craft=library('ferry',['Osprey14'])['Osprey14']
    packet=place_collection(craft,(-30,0,-.637))
    for obj in packet.children:
        if obj.get('joint') in (1,2):
            obj.animation_data_clear()
            obj.location=(0,0,0)
    for j in range(23):
        t=j*.5
        move(packet,t,(-27.67+.046*sin(1.48*t),-7.91+t*1.615,-.637+.073*sin(2.36*t)),
             (.0189*sin(t*2.147),.0216*cos(t*1.943),.014*cos(t*1.276)))
    for s in (-1,1):
        for j in range(3):
            line('Wash',[(s*(1.43+.368*j+.109*k+.172*sin(k*1.22+j)),
                          -6.683-.572*k-.501*j,.048*sin(k*.616)-.607)
                         for k in range(10)],.053,'#c8d7cc',packet)
    # Nameplate on the starboard bulkhead between the glass and stripe.
    lettering('B A Y L I N E',(1.986,1.876,.981),1.711,'#153f4c','Sans-Bold',(Z,0,Z),packet,sp=1.187)


def landing(stage):
    stage['plank_height']=HEIGHT
    twilight(stage)
    boardwalk()
    coast()
    passage()


def coverage():
    def shot(frame,title,lens,stop,marks):
        return camera(title,(frame-1)/L.FPS,[
            ((k-1)/L.FPS,pos,aim,focus) for k,pos,aim,focus in marks],lens,stop)
    e=(.044,.721,1.632)
    m=(-.124,-.734,1.632)
    shot(1,'01 • Last ferry',34,4.,[
        (1,(4.86,-1.613,1.149),(-.24,.306,.976),(.02,.02,1.51)),
        (38,(3.996,-.813,1.338),(-.24,.034,1.014),(.02,.02,1.46))])
    shot(38,'02 • The photograph',50,3.4,[
        (38,(.217,-1.875,1.534),(-.104,.717,1.367),e),
        (85,(.334,-1.676,1.449),(-.119,.716,1.39),e)])
    shot(85,'03 • The towers',63,3.9,[
        (85,(.267,-.768,1.593),(-.029,.724,1.592),e),
        (147,(.148,-.636,1.629),(-.042,.748,1.609),e)])
    shot(147,'04 • Same mountain',59,4.2,[
        (147,(.421,.915,1.57),(-.176,-.713,1.58),m),
        (180,(.361,.831,1.606),(-.152,-.709,1.611),m),
        (214,(.306,.786,1.642),(-.197,-.711,1.598),m)])
    shot(214,'05 • Last light',34,4.4,[
        (214,(2.516,-.184,1.425),(-.039,.011,1.418),(.01,0,1.522)),
        (264,(2.971,.289,1.639),(-.463,-.031,1.315),(.02,0,1.52))])
