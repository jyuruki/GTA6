"""Painted evening cyclorama, parallax skyline, sea and palm fronds."""
from lot import *
from random import Random

def backdrop(y,z,h):
    mat=bpy.data.materials.new('Vermilion dusk')
    mat.use_nodes=True
    mat.diffuse_color=linear('#ec9571')
    t=mat.node_tree
    t.nodes.clear()
    output=t.nodes.new('ShaderNodeOutputMaterial')
    gas=t.nodes.new('ShaderNodeEmission')
    gas.inputs[1].default_value=1.43
    gradient=t.nodes.new('ShaderNodeValToRGB')
    ramp=gradient.color_ramp
    ramp.interpolation='EASE'
    ramp.elements[0].color=linear('#da8772')
    ramp.elements[1].color=linear('#443965')
    for k,color in [(.20,'#ffe68f'),(.28,'#fc9f57'),(.395,'#de746e'),(.69,'#68548c')]:
        ramp.elements.new(k).color=linear(color)
    component=t.nodes.new('ShaderNodeSeparateXYZ')
    uv=t.nodes.new('ShaderNodeTexCoord')
    t.links.new(uv.outputs[0],component.inputs[0])
    t.links.new(component.outputs[2],gradient.inputs[0])
    t.links.new(gradient.outputs[0],gas.inputs[0])
    t.links.new(gas.outputs[0],output.inputs[0])
    o=box('Painted silk sky',(0,y,z+.30*h),(h*4,.01,h),mat)
    o.visible_shadow=False
    o.visible_diffuse=False
    return o

def skyline(y,x0,x1,scale,z=0):
    rng=Random(51)
    x=x0
    glass=material('#fdb863',glow=2.12)
    while x<x1:
        w=scale*rng.uniform(.62,1.64)
        x+=w*.54
        h=scale*rng.uniform(.75,2.61)
        trim=rng.choice(['#343755','#494562','#816171','#694856'])
        box('Old town',(x,y,z+h*.5-scale*.5),(w,w,h+scale),trim,.012)
        if rng.random()<.45:
            box('Terrace',(x,y,z+h+.087*scale),(w*.67,w*.64,.19*scale),trim,.018)
            rod('Aerial',(x,y,z+h+.1*scale),(x,y,z+h+.59*scale),.014*scale,trim)
        for k in range(4):
            for m in range(int(h/scale*4)):
                if rng.random()<.21:
                    box('Lit rooms',(x+(k-1.5)*.228*w,y-.503*w,z+.13*scale+m*.24*scale),(.126*w,.015*scale,.102*scale),glass)
        x+=w*.55

def palm(name,pos,scale=1,lean=0,seed=2):
    rng=Random(seed)
    stem=empty(name,pos=pos,rot=(0,R(lean),rng.random()*.76))
    stem.scale=(scale,)*3
    trunk='#593838'
    rod('Trunk',(0,0,-.6),(0,0,5.38),.145,trunk,stem,.5)
    for i in range(6):
        cyl('Leaf scar',(0,0,4.68+i*.113),.116+i*.008,.071,'#764135',parent=stem,n=10,taper=.67)
    for k in range(16):
        a=k*tau/16+.064*rng.random()
        length=1.55+rng.random()*.73
        high=rng.uniform(.8,1.81)
        low=rng.uniform(1.2,1.82)
        shade=rng.choice(['#244340','#2c4543','#305744','#423942'])
        def point(u,w):
            r=u*length
            z=5.35+high*u-low*u*u
            return (cos(a)*r-sin(a)*w,sin(a)*r+cos(a)*w,z-.32*abs(w))
        for j in range(8):
            u=j/8
            v=(j+1)/8
            for side in [-1,1]:
                w=side*.207
                poly('Feather',[
                    point(u,0),point(v,0),point(v+.063,w*sin(v*pi)),point(u+.061,w*sin(u*pi))
                ],shade,stem)
    return stem

def bay():
    lot('03   •   The crossing')
    from coach import coach
    bus=coach()
    backdrop(67,0,107)
    sun=material('#ffcf69',glow=4.2)
    warm=material('#ff964e',glow=1.78)
    steel=material('#37575b',.16,.39)
    lampgold=material('#ffd064',glow=5)
    dark='#583642'
    rng=Random(23)
    for i in range(26):
        x=rng.uniform(-92,82)
        z=rng.uniform(1.8,13.96)
        w=rng.uniform(.89,6.32)
        ball('Copper clouds',(x,52,z),(w,1,w*.124),warm,n=16)
    orb=cyl('Setting sun',(-41,55,6.2),5.81,.19,sun,rot=(P/2,0,0),n=96)
    orb.visible_shadow=False
    skyline(31,-103,74,3.42,-1.92)
    for x in [-37,-26,-7,13,26]:
        palm('Silhouette',(x,21,-1.66),1.496,-8+17*rng.random(),x+50)
    water=material('#295569',.39,.29)
    box('The bay',(0,0,-2.594),(188,153,.48),water)
    for j in range(70):
        x=rng.uniform(-49,16)
        y=rng.uniform(-9,28)
        length=rng.uniform(.68,3.45)
        ball('Whitecaps',(x,y,-2.32),(length,.035,.01),rng.choice(['#bda082','#b04d46','#de996e']),n=10)
    # The near side of the long concrete viaduct is kept low for the tracking car.
    box('Causeway',(0,0,-.284),(143,6.722,.568),'#705560',.1)
    for x in range(-71,72,6):
        box('Column',(x,.32,-1.53),(.918,4.29,2.26),'#7f5758',.12)
        box('Pier cap',(x,.13,-.631),(2.027,6.343,.32),'#aa645f',.14)
    for y in [-3.173,3.173]:
        box('Road edge',(0,y,.108),(142,.368,.22),'#ad6f64',.058)
        box('Guardrail',(0,y,.559),(142,.138,.138),'#e29474',.031)
        for x in range(-71,72,2):
            box('Support',(x,y,.371),(.128,.163,.365),'#b04e40',.022)
    for x in range(-69,71,3):
        box('Line',(x,-1.787,.005),(1.546,.105,.008),'#e5a473')
    for x in range(-66,71,11):
        rod('Bridge lamp',(x,2.883,.187),(x,2.883,4.67),.082,steel,taper=.676)
        line('Arc',[(x,2.883,4.38),(x,2.713,4.725),(x,1.847,4.973),(x,1.583,4.93)],.062,steel)
        ball('Light cap',(x,1.48,4.853),(.233,.475,.155),steel)
        ball('Lamp',(x,1.48,4.762),(.208,.408,.112),lampgold)
        for side in [-1,1]:ball('Footlight',(x,3.172*side,.653),(.086,.086,.078),lampgold,n=10)
    # Two hands cupping the wind-up camera, caught in a passing window.
    reflected=empty('Reflection',bus,(.368,-1.239,1.811))
    mark=material('#303047',glow=.052)
    box('Hand-crank body',(0,0,0),(.211,.013,.148),mark,.005,parent=reflected)
    brass=material('#e6b474',.41,.35)
    ink=material('#24243c',glow=.025)
    for sign in [-1,1]:
        spool=empty('Hand wound',reflected,(sign*.059,-.007,.119))
        cyl('Film stock',(0,0,0),.061,.011,ink,rot=(P/2,0,0),parent=spool,n=32)
        ring('Take-up reel',(0,-.007,0),.054,.004,brass,(P/2,0,0),spool)
        for k in range(5):
            a=k*tau/5
            rod('Reel spoke',(0,-.007,0),(.054*cos(a),-.007,.054*sin(a)),.003,brass,spool,n=7)
        cyl('Axle',(0,-.009,0),.012,.012,brass,rot=(P/2,0,0),parent=spool,n=20)
        move(spool,24,rot=(0,sign*.436,0));move(spool,28,rot=(0,sign*.436+3*tau,0))
        linear_keys(spool)
    box('Viewfinder',(-.106,-.004,.026),(.05,.015,.041),mark,.006,parent=reflected)
    box('Viewfinder glass',(-.109,-.013,.026),(.031,.002,.025),'#e4995d',parent=reflected)
    for a in [-1,1]:
        for b in [-1,1]:
            cyl('Thumbscrew',(.087*a,-.01,.062*b),.004,.004,brass,rot=(P/2,0,0),parent=reflected,n=10)
    for r,y,c in [(.071,-.011,'#dab576'),(.058,-.014,'#213248'),(.033,-.018,'#587699')]:
        cyl('Lens',(0,y,0),r,.005,c,rot=(P/2,0,0),parent=reflected)
    ball('Lens glint',(.017,-.021,.016),(.009,.003,.009),lampgold,parent=reflected,n=10)
    for side,width in [(-1,1),(1,.72)]:
        x=side*.105
        skin='#b67059' if side<0 else '#ca8a62'
        loc=(x*1.54,.008,-.081)
        cuff='#c15f43' if side<0 else '#246466'
        handcol=material(skin,0,.682,.03)
        box('Sleeve',(x*1.968,.016,-.154),(.089*width,.022,.167),cuff,.008,rot=(0,-side*.537,0),parent=reflected)
        box('Cuff',(x*1.706,-.003,-.116),(.105*width,.026,.047),'#e9bf88',.008,rot=(0,-side*.537,0),parent=reflected)
        ball('Wrist',loc,(.036*width,.014,.059),handcol,rot=(0,-side*.537,0),parent=reflected,n=16)
        ball('Hand',(x*1.323,.003,-.02),(.049*width,.014,.067*width),handcol,rot=(0,-side*.273,0),parent=reflected,n=16)
        for j in range(4):
            z=-.052+j*.026*width
            w=[.78,.95,1,.96][j]
            ball('Finger',(x*1.096,-.012,z),(.044*width*w,.011,.015*width),handcol,rot=(0,.043*side*j,0),parent=reflected,n=16)
            ball('Nail',(x*1.073-side*.025*width*w,-.021,z+.002),(.012*width,.002,.008*width),'#e5a67c',parent=reflected,n=12)
    for time,loc,rot in [(24,(.481,-1.231,1.847),.05),(25.23,(.421,-1.231,1.852),-.024),
                         (26.75,(.382,-1.231,1.835),.031),(28,(.36,-1.231,1.852),-.02)]:
        move(reflected,time,loc,(0,rot,0))
    shine=bpy.data.materials.new('Window • reflected light')
    shine.use_nodes=True
    graph=shine.node_tree
    glow=graph.nodes.new('ShaderNodeEmission')
    glow.inputs[0].default_value=linear('#ffe0a0')
    glow.inputs[1].default_value=1.68
    transparent=graph.nodes.new('ShaderNodeBsdfTransparent')
    mix=graph.nodes.new('ShaderNodeMixShader')
    mix.inputs[0].default_value=.23
    graph.links.new(transparent.outputs[0],mix.inputs[1])
    graph.links.new(glow.outputs[0],mix.inputs[2])
    graph.links.new(mix.outputs[0],graph.nodes['Material Output'].inputs[0])
    for off in [-.066,0]:
        streak=box('Light on the glass',(0,0,0),(.015 if off else .028,.003,.47),shine,.001,rot=(0,.237,0),parent=bus)
        for t,x in [(24,.601),(24.8,.597),(26.65,.222),(28,.206)]:
            move(streak,t,(x+off,-1.288,1.84),scale=(1 if 24.4<t<26.9 else .001,1,1))
        streak.visible_shadow=False
    lamp('Afternoon',(0,-28,37),(0,0,0),28500,34,'#ffe1ba')
    lamp('Sunset',(-16,13,12),(-16,0,0),14200,10,'#ff9751')
    lamp('Street',(19,-4,9),(19,0,2),1124,7,'#dcb8d4')
    camera('Across the bay',14,[(14,(-17.4,-23,3.775),(-32.52,.19,1.484)),
        (19.53,(-1.58,-15.645,3.47),(-5.804,.075,1.659))],38,4)
    camera('Down the boulevard',19.5,[(19.5,(-.292,-10.342,1.47),(-6.95,0,1.4)),
        (23.92,(15.374,-8.856,1.96),(14.617,0,1.483))],39,4)
    cam=camera('Behind the glass',24,[(24,(15.839,-3.461,1.974),(15.576,-1.221,1.886)),
        (28,(35.415,-2.568,1.978),(35.394,-1.222,1.856))],52,4.2)
    linear_keys(cam)
