"""Pressurised cabin for the Coast Air Tern. All dimensions in game metres.

The local origin of a row is on the floor grid below the window centre.
A seat and a 1 m lining bay are each stored once. Blender and the game
repeat those templates down the length of the aircraft.
"""
import math
from math import sin,cos,pi
import bpy
from mathutils import Vector
from studio import xyz, TAU
from contact import bake
from terminal_detail import Fixture,rect,plate,slab,disc,wing,print_on,tube

# The aisle is offset because there are two seats to starboard.
CENTER=-.297
SEATS=(-.814,.222,.828)
MATERIALS=dict(
    shell='#b7c8ca',edge='#dfe3da',seal='#253747',body='#f1ead9',glint='#f3f6eb',
    main='#176976',side='#145365',fabric='#266779',velvet='#1e5066',pad='#356f7d',
    leather='#357383',piping='#578a96',salt='#ede0c8',ochre='#c67a47',gold='#dbab68',
    track='#7c9098',trim='#6a8086',buckle='#b5c1ba',wood='#ae643d',grain='#be7550',
    carpet='#234353',line='#4c7281',guide='#78d4c6',lamp='#ffedbd',screen='#15323f',
    tint='#a5d0cb',night='#13293a',slate='#556c76',map='#e1cc9c',net='#163f55',
    ember='#d8724a',shade='#9dacaa',flat='#357986')


def chair():
    """One tapered shell. The soft bolster wraps a rigid seat pan."""
    m=Fixture('TernChair',**MATERIALS)
    p,q,t=m.layers
    # Rising back with a formed lumbar curve and rounded shoulders.
    levels=[(1.936,.174,.509,.131),(2.19,.197,.51,.133),
            (2.547,.237,.507,.115),(2.787,.262,.462,.098),(2.827,.266,.396,.071)]
    p.loft([[(u,y,v) for u,v in rect(0,z,w,d,.04)]
            for y,z,w,d in levels],
           lambda j,i:'edge' if i in (4,) else 'shell' if i in (3,5) else
           'leather' if i==0 else 'side')
    # Dished foam with a darker lower border and a raised edge.
    p.loft([[(u,y,v) for u,v in rect(0,-.062,w,d,r)]
            for y,w,d,r in [(1.889,.437,.397,.036),(1.952,.495,.489,.053),
                            (2.014,.473,.466,.064)]],
           lambda j,i:'fabric' if j else 'velvet')
    slab(p,0,1.87,-.03,.437,.047,.369,'seal')
    # The top is visible from both ends of the aisle.
    p.loft([[(x,h,z) for x,h in rect(0,2.769,w,d,r)]
            for z,w,d,r in [(.316,.358,.194,.034),(.288,.427,.23,.052),
                            (.143,.447,.227,.055),(.107,.41,.206,.042)]],
           lambda j,i:'main' if j==0 else 'pad' if j==1 else 'salt',True)
    # A drop-down tray follows the rake of the back. Its edge remains a
    # separate shell even in the simpler model at the far end of the aisle.
    def cover(cx,cy,w,h,z,r,n=1):
        return [(x,y,z+(y-2.45)*.099) for x,y in rect(cx,cy,w,h,r,n)]
    p.loft([cover(0,2.444,.387,.231,.332,.025),cover(0,2.444,.402,.249,.319,.03),
            cover(0,2.444,.402,.249,.28,.03)],
           lambda j,i:'body' if j==0 else 'trim')
    for s in (-1,1):
        x=s*.265
        slab(p,x,2.178,-.035,.051,.048,.429,'seal',.018)
        p.box((x,2.064,.109),(.032,.231,.075),'track')
        p.box((s*.143,1.747,.014),(.036,.269,.109),'slate')
        q.box((s*.143,1.634,.025),(.047,.041,.32),'seal')
        # Hinge and steel support under the padded armrest.
        slab(q,x,2.207,-.037,.048,.021,.412,'pad',.017)
        slab(q,x,2.151,-.018,.042,.011,.394,'buckle',.014)
        tube(q,[(s*.245,2.16,.108),(s*.288,2.16,.108)],.024,'trim',7,(0,1,0))
        tube(t,[(s*.285,2.16,.108),(s*.291,2.16,.108)],.012,'metal',8,(0,1,0))
        # Flexible head support and a seam on the inside edge.
        q.oval((s*.183,2.746,.104),(.042,.099,.038),'pad',8,4)
        tube(t,[(s*.15,2.666,.11),(s*.151,2.718,.077),(s*.151,2.783,.078),
                (s*.15,2.826,.108)],.003,'piping',4)
    wing(q,0,2.768,.319,.28)
    # Latch, retaining arms, folded route card and elastic pocket.
    plate(q,0,2.579,.331,.114,.037,.027,'shade',.013)
    plate(q,0,2.567,.351,.034,.059,.017,'seal',.008)
    print_on(t,0,2.569,.362,.021,.034,'buckle',.006)
    for s in (-1,1):
        x=s*.19
        tube(q,[(x,2.146,.274),(x,2.26,.296),(x,2.354,.319)],(.009,.008),'slate',5)
        disc(t,x,2.354,.331,.011,'metal',7)
        print_on(t,s*.129,2.316,.33,.046,.013,'slate',.004)
    # The documents stand proud of the pocket, tucked behind the trim.
    print_on(q,-.074,2.192,.296,.201,.174,'map',.008)
    print_on(q,.07,2.156,.300,.188,.212,'main',.008)
    print_on(q,-.071,2.239,.298,.181,.044,'ochre')
    wing(t,.069,2.217,.302,.218)
    for j in range(3):
        print_on(t,-.089,2.199-.012*j,.298,.137-j*.021,.004,'ink')
    q.loft([cover(0,2.055,.367,.205,.373,.019),cover(0,2.055,.357,.2,.316,.015)],
           lambda j,i:'net')
    plate(q,0,2.15,.324,.377,.024,.073,'side',.008)
    for h,w in [(2.142,.367),(2.163,.361)]:print_on(t,0,h,.362,w,.004,'piping')
    # A raised arched line on the upholstery and a button in each foot.
    for s in (-1,1):
        tube(t,[(s*.164,2.047,.096),(s*.183,2.151,.114),(s*.164,2.484,.146),
                (s*.134,2.588,.164)],.004,'piping',4)
        print_on(t,s*.23,2.242,.256,.012,.055,'gold',.005)
    return m.finish()


def lining():
    """An arched rib, two luggage lockers, light coves and the window bays."""
    m=Fixture('TernBay',**MATERIALS)
    p,q,t=m.layers
    def run(u,v,c,a=-.5,b=.5,layer=p):
        layer.face([(u[0],u[1],a),(u[0],u[1],b),(v[0],v[1],b),(v[0],v[1],a)],c)
    # Carpet to the skirting. The bright stripes line up with the actual
    # aisle rather than the longitudinal axis of the fuselage.
    run((-1.086,1.612),(1.086,1.612),'carpet')
    for s in (-1,1):
        x=CENTER+s*.226
        run((x-.011,1.615),(x+.011,1.615),'line')
        run((x-.006,1.617),(x+.006,1.617),'gold',-.46,-.37,q)
        for u in [-.058,.064]:
            run((x+u-.005,1.615),(x+u+.005,1.615),'line',-.31,.28,t)
        side=[(1.085,1.611),(1.11,1.725),(1.132,1.9),(1.203,2.15),
              (1.231,2.24),(1.235,2.294),(1.248,2.33)]
        for i,col in enumerate(['trim','shade','shell','edge','body','salt']):
            a,b=side[i:i+2]
            run((s*a[0],a[1]),(s*b[0],b[1]),col)
        # A hollow reveal wrapped around the opening in the fuselage.
        # All lips are inset at least four millimetres from the white liner.
        def ring(x,w,h,r):
            return [(s*x,y,z) for z,y in rect(0,2.725,w,h,r,3)]
        rings=[ring(1.236,.597,.711,.149),ring(1.211,.567,.674,.142),
               ring(1.207,.505,.612,.132),ring(1.219,.48,.585,.115),
               ring(1.238,.455,.561,.107),ring(1.271,.46,.555,.098)]
        for a,b,col in zip(rings,rings[1:],['shade','body','glint','trim','seal']):
            q.loft([a,b],col,False)
        # Shade rail, pull tab and sill, clear of the eye ray.
        slab(q,s*1.212,2.989,0,.04,.03,.247,'edge',.012)
        slab(t,s*1.188,2.987,0,.026,.021,.073,'buckle',.008)
        slab(q,s*1.21,2.393,0,.057,.027,.356,'body',.013)
        run((s*1.222,2.344),(s*1.222,2.361),'shade',-.5,.5,q)
        # The arched liner and curved bins enclose an open light well.
        # Centre-line ceiling at 3.69 leaves 2.08 metres of headroom.
        top=[(0,3.697),(.26,3.68),(.502,3.632),(.68,3.582),(.81,3.51),
             (.94,3.399),(1.077,3.224),(1.248,3.12)]
        for i in range(len(top)-1):
            a,b=top[i:i+2]
            run((s*a[0],a[1]),(s*b[0],b[1]),'body' if i<4 else 'shade')
        run((s*.266,3.67),(s*.481,3.625),'lamp')
        run((s*.006,3.691),(s*.078,3.683),'edge',-.475,.48,q)
        # Locker fronts are separated by visible dark gaskets. The shared
        # inner surface closes the gaps without a pair of touching end caps.
        shape=[(.547,3.539),(.53,3.468),(.546,3.383),(.599,3.304),(.67,3.233),
               (.747,3.194),(.935,3.188),(1.19,3.134),(1.225,3.14)]
        for i,col in enumerate(['trim','body','body','body','edge','shell','edge','shade']):
            a,b=shape[i:i+2]
            run((s*a[0],a[1]),(s*b[0],b[1]),col,-.496,.496)
        run((s*.676,3.569),(s*.547,3.539),'screen',-.496,.496)
        run((s*.659,3.562),(s*.551,3.539),'lamp',-.476,.475,q)
        for z in (-.496,.496):
            q.face([(s*x,y,z) for x,y in shape+[(1.169,3.328),(.761,3.515)]],'trim')
        # Each bin latch sits just above the service panel.
        slab(q,s*.567,3.326,0,.041,.044,.235,'slate',.014)
        slab(q,s*.552,3.325,0,.026,.024,.183,'buckle',.009)
        slab(q,s*.735,3.177,0,.079,.019,.956,'track',.008)
        slab(q,s*.738,3.165,0,.058,.006,.912,'lamp',.002)
        # Three directional reading lamps and air nozzles per metre.
        for dz in ([0] if s<0 else [-.18,.18]):
            x=s*.93
            slab(q,x,3.147,dz,.195,.038,.319,'shell',.04,2)
            slab(t,x,3.127,dz,.176,.012,.291,'shade',.03)
            for offset,r,c in [(-.076,.04,'slate'),(.062,.049,'metal')]:
                z=dz+offset
                tube(q,[(x,3.119,z),(x,3.134,z)],r,c,8)
                tube(q,[(x,3.112,z),(x,3.12,z)],r*.69,'lamp' if offset>0 else 'seal',8)
                if offset<0:
                    tube(t,[(x,3.106,z),(x,3.118,z)],r*.45,'track',6)
    # Curve the overhead panels up into the headliner. Leave the sill and
    # the joint with the exterior window belt exactly on the original edge.
    for layer in m.layers:
        layer.verts=[(x,y,h+.071*min(1,max(0,(1.248-abs(x))/.147)) if h>=3.096 else h)
                     for x,y,h in layer.verts]
    return m.finish()


def bulkhead():
    m=Fixture('TernBulkhead',**MATERIALS)
    p,q,t=m.layers
    # Local positive Z faces the passengers. The last row uses a mirrored
    # placement so that the service door stays in line with the aisle.
    edge=[(0,3.83),(.49,3.78),(.88,3.633),(1.167,3.42),(1.251,3.09),
          (1.278,2.36),(1.04,1.52)]
    p.face([(x,h,0) for x,h in edge]+[(-x,h,0) for x,h in edge[:0:-1]],'body',(0,0,1))
    p.face([(-1.087,1.612,0),(-1.087,1.612,.21),(1.087,1.612,.21),(1.087,1.612,0)],'carpet')
    for s in (-1,1):
        for i,(a,b) in enumerate(zip(edge,edge[1:])):
            p.face([(s*x,h,z) for (x,h),z in ((a,0),(a,.21),(b,.21),(b,0))],'shell' if i>3 else 'body')
    plate(p,CENTER,2.58,.020,.72,1.996,.04,'trim',.102,2)
    plate(p,CENTER,2.571,.055,.651,1.962,.038,'wood',.086,2)
    plate(q,CENTER,2.892,.078,.228,.315,.022,'gold',.108,3)
    plate(q,CENTER,2.892,.092,.192,.265,.015,'screen',.09,3)
    plate(q,CENTER+.213,2.498,.092,.059,.165,.028,'seal',.018)
    tube(t,[(CENTER+.229,2.527,.108),(CENTER+.215,2.53,.137),(CENTER+.113,2.53,.137)],
         .011,'metal',6,(0,0,1))
    plate(p,.607,2.977,.02,.932,.482,.075,'main',.047,2)
    wing(p,.611,2.954,.063,1.31)
    for x in [.359,.843]:
        plate(q,x,2.189,.035,.459,1.022,.043,'shade',.03)
        for i in range(3):
            y=1.856+i*.325
            plate(q,x,y,.058,.416,.284,.029,'body',.015)
            print_on(t,x,y+.078,.075,.122,.042,'trim',.013)
            print_on(t,x,y+.076,.078,.095,.018,'buckle')
    for i in range(6):plate(q,-.917+.067*(i-2.5),2.58,.033,.048,1.64,.049,'grain' if i%2 else 'wood')
    # Uninterrupted vertical reveals flank the flight deck door.
    for s in [-1,1]:
        plate(q,CENTER+s*.37,2.55,.033,.026,1.79,.034,'main')
    return m.finish()


def templates():
    models=[chair(),lining(),bulkhead()]
    for m in models:
        m.meta.update(aisle=CENTER,seats=list(SEATS))
        bake(m)
    return models


def dress(models):
    """Shared chair, bay and galley meshes placed at the game's exact pitch."""
    sc=bpy.context.scene
    folder=bpy.data.collections.new('Passenger saloon  •  10 rows')
    sc.collection.children.link(folder)
    def install(m,dest,label,x,z,flip=False):
        for i,source in enumerate(m.objects):
            ob=source.copy()
            dest.objects.link(ob)
            ob.name=label+' • '+('Form','Detail','Fittings')[i]
            ob.location=xyz((x,0,z))
            if flip:
                ob.scale.y=-1
    chair,liner,wall=models
    for m in models:
        m.collection.hide_viewport=True
        m.collection.hide_render=True
        for ob in m.objects:
            for mat in ob.data.materials:
                name=mat.name.split(' / ')[-1]
                bsdf=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
                if name=='lamp':
                    bsdf.inputs['Emission Color'].default_value=(1,.777,.502,1)
                    bsdf.inputs['Emission Strength'].default_value=2.8
                elif name in ('pad','leather','piping','fabric'):
                    bsdf.inputs['Sheen Weight'].default_value=.23
                    bsdf.inputs['Roughness'].default_value=.42 if name!='fabric' else .78
                elif name in ('buckle','metal','gold','trim','track'):
                    bsdf.inputs['Metallic'].default_value=.64
                    bsdf.inputs['Roughness'].default_value=.26
    for i in range(10):
        group=bpy.data.collections.new('Row %02d'%(i+1))
        folder.children.link(group)
        install(liner,group,'Locker %02d'%(i+1),0,-5+i)
        for x,letter in zip(SEATS,'ABC'):
            install(chair,group,'%02d%s'%(i+1,letter),x,-5+i)
    install(wall,folder,'Forward galley',0,-5.71)
    install(wall,folder,'Aft galley',0,4.71,True)
    env=bpy.data.collections.new('Flight photography')
    sc.collection.children.link(env)
    def aim(ob,src,target):
        ob.location=xyz(src)
        ob.rotation_euler=(Vector(xyz(target))-Vector(ob.location)).to_track_quat('-Z','Y').to_euler()
    def camera(name,src,target,lens):
        c=bpy.data.cameras.new(name)
        c.lens=lens
        c.clip_start=.019
        ob=bpy.data.objects.new(name,c)
        env.objects.link(ob)
        aim(ob,src,target)
        return ob
    sc.camera=camera('Aisle at row 9',(CENTER,3.007,3.372),(CENTER,2.66,-1.25),18.5)
    camera('Sea view',(-.64,2.73,-4),(-1.32,2.69,-4.04),27)
    camera('Coast Air upholstery',(-.286,2.952,1.902),(.15,2.43,1.21),25)
    camera('Tern 30 • over the straits',(-16.52,9.72,-19.15),(0,2.67,.42),38)
    def lamp(name,src,target,w,d,power,color):
        light=bpy.data.lights.new(name,'AREA')
        light.shape='RECTANGLE'
        light.energy=power
        light.size=w
        light.size_y=d
        light.color=color
        ob=bpy.data.objects.new(name,light)
        env.objects.link(ob)
        aim(ob,src,target)
    for s in (-1,1):
        for i in range(5):
            z=2*i-4.53
            lamp('Cove',(s*.37,3.675,z),(0,2,z),.185,1.88,17,(1,.823,.635))
            lamp('Downlight',(s*.744,3.215,z),(s*.735,2.38,z),.05,1.82,6,(1,.91,.778))
        for i in range(10):
            z=i-5
            lamp('Skylight',(s*1.275,2.717,z),(0,2.38,z),.43,.484,
                 14 if s<0 else 6,(.735,.894,1))
    world=bpy.data.worlds.new('Coastal haze')
    sc.world=world;world.use_nodes=True
    world.node_tree.nodes['Background'].inputs[0].default_value=(.34,.68,.967,1)
    world.node_tree.nodes['Background'].inputs[1].default_value=.89
    sc.render.engine='CYCLES'
    sc.cycles.samples=32
    sc.cycles.use_denoising=True
    sc.render.resolution_x=1600
    sc.render.resolution_y=900
    sc.render.resolution_percentage=100
    sc.render.fps=24
    sc.frame_end=240
