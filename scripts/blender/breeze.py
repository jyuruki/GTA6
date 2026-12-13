"""Breeze, a small battery-electric neighborhood shuttle for Bayline.

Metres. +X is the boarding side. The leading axle is at Z = -2.053.
The hinge positions and seat coordinates are exported with the meshes.
"""
from math import sin, cos, pi, tan, atan
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import Model, clear, export, xyz, TAU
from terminal_detail import slab, plate, rect, print_on, disc
from contact import bake


INK = dict(
    paint='#f3e7c9', brand='#127775', mint='#72cbbc', cream='#ffe8ae',
    fruit='#e58155', tangerine='#ce4c31', midnight='#0b3340', teal='#0f4957',
    white='#f3efdf', black='#0e1721', bumper='#2d3944', steel='#526874',
    metal='#97a6a7', silver='#c5d1d0', rubber='#18222c', rubber2='#23313b',
    tyre='#27323c', road='#14252f', windscreen='#284a58', windows='#244255',
    reflection='#496978', light='#fff4cc', amber='#ffab4f', red='#ee5439',
    led='#ffcb64', aqua='#74f6dc', turn='#44968c', screen='#143b4d',
    floor='#666760', tread='#525660', edge='#4e615d', birch='#ce9861',
    ash='#d1bf99', maple='#e6c58d', gold='#eaae57', bronze='#b47240',
    rail='#f6af4e', ceiling='#f5e6c9', fabric='#267774', weave='#35988c',
    vinyl='#bb5c41', poppy='#de8060', moss='#72977d', pad='#677780',
    safety='#b8dc60', leaf='#3b7752', outline='#31565e', mossdark='#496353')

W,H,L = 1.072,2.647,3.116
R = .349
AXLES = (-2.053,1.973)
DOOR=-.856
GAP=.595
POP=.209
FOOT=.326
PILOT=(-.552,-2.058,.189)
SEATS=[(-.654,-.914,0),(-.654,.057,0),(.654,.689,0),(-.654,1.031,0),
       (-.647,2.355,.149),(0,2.355,.149),(.647,2.355,.149)]


def side_plate(p,x,y,z,w,h,t,c,r=.025,n=1):
    plan=rect(z,y,w,h,r,n)
    p.loft([[(u,v,a) for a,v in plan] for u in (x-t*.5,x+t*.5)],c)


def side_ink(p,x,y,z,w,h,c,r=.025,n=1):
    p.face([(x,b,a) for a,b in rect(z,y,w,h,r,n)],c,(x,0,0))


def badge(p,fn,scale):
    """The rising sun and two crests on all three elevations."""
    def draw(data,col):
        p.face([fn(x*scale,y*scale) for x,y in data],col)
    draw([(.081+.109*cos(i*pi/12),.059+.109*sin(i*pi/12)) for i in range(13)],'fruit')
    for x,y,w,c in [(-.03,.017,.393,'cream'),(0,-.044,.355,'mint'),(.02,-.099,.274,'white')]:
        draw([(x+.5*w,y+.014),(x+.5*w+.027,y-.016),(x-.5*w,y-.016),
              (x-.5*w+.03,y+.014)],c)


def text_mesh(p,content,fn,w,h,color,segments=3):
    """Tessellate lettering in Blender, then mount it in local coordinates."""
    data=bpy.data.curves.new('Breeze lettering','FONT')
    data.body=content
    data.align_x='CENTER'
    data.align_y='CENTER'
    data.resolution_u=segments
    data.space_character=1.2
    src=bpy.data.objects.new('Breeze typesetting',data)
    bpy.context.scene.collection.objects.link(src)
    bpy.context.view_layer.update()
    deps=bpy.context.evaluated_depsgraph_get()
    obj=src.evaluated_get(deps)
    mesh=obj.to_mesh()
    vertices=[v.co.copy() for v in mesh.vertices]
    x0,y0=map(min,zip(*[(v.x,v.y) for v in vertices]))
    x1,y1=map(max,zip(*[(v.x,v.y) for v in vertices]))
    points=[fn(((v.x-x0)/(x1-x0)-.5)*w,((v.y-y0)/(y1-y0)-.5)*h) for v in vertices]
    mesh.calc_loop_triangles()
    for f in mesh.loop_triangles:
        p.face([points[k] for k in f.vertices],color)
    obj.to_mesh_clear()
    bpy.data.objects.remove(src,do_unlink=True)
    bpy.data.curves.remove(data)


def longitudinal(p,x0,x1,y,z,r,c,n=16,caps=True):
    p.pipe([(x0,y,z),(x1,y,z)],r,c,n,caps,(0,1,0))


def tire(m,s,front,distant=False,street=False):
    z=AXLES[0 if front else 1]
    slot=4+(0 if front else 2)+(1 if s==1 else 0)
    p=m.part(('Fore' if front else 'Aft')+(' • curb' if s>0 else ' • street'),
             0 if distant else slot)
    plan=[(.819,.29),(.845,R),(1.048,R),(1.081,.301)] if distant else [
        (.806,.229),(.816,.307),(.848,.34),(.869,R),(1.009,R),(1.046,.343),
        (1.072,.322),(1.081,.282),(1.076,.245),(1.059,.224)]
    def ring(u,r):
        return [(s*u,R+cos(k*TAU/n)*r,z+sin(k*TAU/n)*r) for k in range(n)]
    n=10 if distant else 14 if street else 24
    if street:plan=[(.811,.293),(.858,R),(1.042,R),(1.081,.306),(1.076,.207)]
    p.loft([ring(u,r) for u,r in plan],lambda j,i:'rubber' if j in (0,2,3,7,8) else 'tyre')
    if distant:
        p.face(ring(1.086,.224),'silver',(s,0,0))
        return p.build()
    if street:
        p.face(ring(1.085,.221),'metal',(s,0,0))
        p.face(ring(1.092,.151),'steel',(s,0,0))
        p.face(ring(1.098,.104),'brand',(s,0,0))
        return p.build()
    p.loft([ring(u,r) for u,r in [(1.063,.225),(1.079,.222),(1.085,.193),
             (1.075,.172),(1.056,.158),(1.054,.131),(1.079,.114)]],
           lambda i,j:('steel','silver','metal','steel','bumper','silver')[i])
    longitudinal(p,1.081*s,1.093*s,R,z,[.103,.093],'brand')
    longitudinal(p,1.094*s,1.098*s,R,z,.042,'silver',12)
    for j in range(8):
        a=TAU*j/8
        def at(u,v,x):return (s*x,R+u*cos(a)-v*sin(a),z+v*cos(a)+u*sin(a))
        p.face([at(.127,-.013,1.079),at(.172,-.038,1.081),at(.179,.012,1.081),
                at(.128,.028,1.079)],'midnight',(s,0,0))
        longitudinal(p,1.089*s,1.099*s,R+.073*cos(a),z+.073*sin(a),.012,'cream',6)
    obj=p.build()
    obj['axle']=list((s*.957,R,z))
    return obj

def arch(p,s,z,coarse):
    """Form a cut-out and a return lip around the tire envelope."""
    n=6 if coarse else 12
    def contour(x,r):
        return [(s*x,R+r*sin(pi*i/n),z-r*cos(pi*i/n)) for i in range(n+1)]
    cut=contour(W,.413)
    lip=contour(W+.009,.426)
    for a,b in zip(cut,cut[1:]):
        p.face([a,(a[0],.877,a[2]),(b[0],.877,b[2]),b],'brand',(s,0,0))
    if not coarse:
        wall=contour(.627,.404)
        outer=contour(W+.023,.462)
        mid=contour(W+.032,.441)
        a=contour(W+.014,.402)
        for i in range(n):
            for start,end,slot in ((wall,a,'rubber'),(a,lip,'road'),(lip,mid,'steel'),(mid,outer,'metal')):
                p.face([start[i],end[i],end[i+1],start[i+1]],slot)
        p.face(wall+[(s*.627,.199,z+.404),(s*.627,.199,z-.404)],'rubber')
        for i in [0,-1]:
            x,y,b=wall[i]
            u,v,c=a[i]
            p.face([wall[i],a[i],(u,.209,c),(x,.209,b)],'tyre')


def side_shell(p,s,distant,street):
    """A clear clerestory with a continuous folded sill and real wheel openings."""
    front,tail=-L+.29,L-.29
    xl=W*s
    xl2=(W-.076)*s
    jambs=(DOOR-GAP,DOOR+GAP)
    def panel(x,y,Y,start,end,c):
        if end<=start:return
        p.face([(x,y,start),(x,y,end),(x,Y,end),(x,Y,start)],c,(s,0,0))
    def span(a,b):
        panel(xl,.877,.944,a,b,'mint')
        panel(xl,.944,.987,a,b,'cream')
        panel(xl,.987,1.082,a,b,'paint')
        panel(xl,1.082,1.144,a,b,'midnight')
        panel(xl,1.144,2.295,a,b,'windows' if distant else 'windscreen')
        panel(xl,2.295,2.392,a,b,'midnight')
        if distant:return
        panel(xl2,.775,1.112,a,b,'ash')
        start=a
        for z in AXLES:
            if not a<z<b:continue
            panel(xl2,.305,.775,start,z-.42,'ash')
            start=z+.42
        panel(xl2,.305,.775,start,b,'ash')
        panel(xl2,1.112,1.146,a,b,'outline')
        panel(xl2,2.291,2.392,a,b,'teal')
        p.face([(xl,1.144,a),(xl,1.144,b),(xl2,1.144,b),(xl2,1.144,a)],'steel',(0,1,0))
        for u,t in ((a+.045,.08),(b-.045,.08)):
            side_plate(p,s*(W-.031),1.714,u,t,1.19,.094,'midnight',.017)
        # Interior rubber gasket. The visible glass is one surface.
        side_ink(p,s*(W+.006),2.268,(a+b)*.5,b-a-.062,.059,'rubber',.016)
        side_ink(p,s*(W+.006),1.17,(a+b)*.5,b-a-.062,.046,'rubber',.014)
    sections=[(front,jambs[0]),(jambs[1],tail)] if s>0 and not distant else [(front,tail)]
    for a,b in sections:
        span(a,b)
        start=a
        for z in AXLES:
            if not a<z<b:continue
            arch(p,s,z,distant or street)
            panel(xl,.213,.877,start,z-.413,'brand')
            start=z+.413
        panel(xl,.213,.877,start,b,'brand')
    for u in ([-1.445,.094,1.405] if s<0 else [.145,1.405]):
        if distant:
            side_ink(p,s*(W+.009),1.72,u,.093,1.179,'steel')
        else:
            side_plate(p,s*(W-.029),1.708,u,.112,1.273,.104,'midnight')
            side_ink(p,s*(W+.026),1.716,u,.063,1.183,'brand')
    if s>0 and not distant:
        for z,sign in zip(jambs,[-1,1]):
            p.face([(xl,.222,z),(xl,2.391,z),(xl2,2.391,z),(xl2,.222,z)],'rubber')
            side_plate(p,s*(W-.028),1.246,z+sign*.016,.037,2.067,.105,'midnight',.012)
    panel(xl,2.392,2.438,front,tail,'mint')
    panel(xl,2.438,2.531,front,tail,'paint')
    if not distant:
        panel(xl2,2.392,2.521,front,tail,'ceiling')
    if s>0 and distant:
        side_ink(p,W+.011,1.312,DOOR,1.179,2.132,'midnight')
        for q in [-1,1]:
            side_ink(p,W+.014,1.34,DOOR+q*.291,.509,1.854,'windows')

def windscreen(p,front,distant,street):
    end=-1 if front else 1
    glass='windows' if distant else 'windscreen'
    def profile(x):
        # Curved corner returns on both ends. Pillars at the A-posts are
        # narrower than the end of the bumper.
        return [(x,.213,L-.124),(x,.537,L-.047),(x,.739,L),(x,1.033,L-.029),
                (x,1.093,L-.067),(x,1.128,L-.076),(x,2.283,L-.191),
                (x,2.389,L-.203),(x,2.461,L-.22),(x,2.531,L-.244)]
    def ring(i):
        r,y,l=profile(.789)[i]
        return [(-W,y,end*(L-.29)),(-1.028,y,end*(l+(L-.29-l)*.49)),
                (-.922,y,end*(l-.024)),(-r,y,end*l),
                (r,y,end*l),(.922,y,end*(l-.024)),(1.028,y,end*(l+(L-.29-l)*.49)),(W,y,end*(L-.29))]
    body=['brand','brand','brand','paint','midnight',glass,'midnight','mint','paint']
    for i,mat in enumerate(body):
        a,b=ring(i),ring(i+1)
        for k in range(len(a)-1):
            col=mat
            if i==5 and k!=3:col='midnight'
            if i==6 and k in [0,6]:col='brand'
            p.face([a[k],a[k+1],b[k+1],b[k]],col,(0,0,end))
    if distant:
        p.box((0,.312,end*3.055),(2,.235,.196),'bumper')
        if front:
            p.box((0,.846,-3.103),(1.919,.249,.114),'midnight')
            p.box((0,2.184,-2.977),(1.616,.335,.129),'midnight')
            p.box((0,2.188,-3.049),(1.052,.076,.03),'led')
        for s in [-1,1]:
            if front:p.box((.707*s,.865,-3.16),(.413,.089,.031),'light')
            else:p.box((.822*s,.781,3.105),(.152,.391,.071),'red')
        return
    plate(p,0,.31,end*3.051,2.03,.235,.197,'bumper',.09,2)
    plate(p,0,.418,end*3.098,1.947,.039,.087,'silver',.013)
    plate(p,0,.306,end*3.155,.456,.12,.017,'cream' if front else 'amber',.017)
    if front:
        plate(p,0,.846,-3.103,1.922,.249,.114,'midnight',.105,2)
        plate(p,0,.463,-3.089,.941,.216,.103,'road',.058,2)
        for s in [-1,1]:
            plate(p,.707*s,.865,-3.16,.413,.089,.031,'light',.039,2)
            plate(p,.894*s,.764,-3.152,.094,.041,.027,'amber',.014)
    else:
        plate(p,0,.841,3.102,1.22,.239,.062,'paint',.076,2)
        for s in [-1,1]:
            plate(p,.822*s,.758,3.082,.235,.532,.091,'midnight',.087,2)
            plate(p,.822*s,.847,3.134,.135,.263,.034,'red',.061,2)
            plate(p,.822*s,.614,3.13,.135,.081,.021,'amber',.019)
        plate(p,0,2.371,2.931,.591,.051,.044,'red',.024)
    if street:
        if front:
            plate(p,0,2.184,-2.977,1.616,.335,.129,'midnight',.065)
            text_mesh(p,'B R E E Z E',lambda u,v:(-u,v+2.179,-3.059),1.182,.151,'led',1)
            for s in [-1,1]:
                p.box((s*1.246,1.879,-2.76),(.181,.421,.119),'midnight')
                p.pipe([(s*.932,2.285,-2.892),(s*1.247,2.22,-2.849),
                        (s*1.242,2.022,-2.781)],.033,'midnight',4)
    else:
        for s in [-1,1]:
            p.pipe([(s*.949,1.039,2.904*end),(s*.907,2.309,2.802*end)],
                   [.041,.054],'steel',7)
            plate(p,s*.771,.295,end*3.153,.236,.071,.028,'tangerine' if not front else 'silver',.031)
        if front:
            badge(p,lambda x,y:(x,.837+y,-3.166),.817)
            for j in range(4):
                plate(p,0,.428+j*.043,-3.145,.866,.021,.021,'bumper',.009)
            for s in [-1,1]:
                x=s*.382
                p.pipe([(x+.262,1.051,-3.088),(x-.011,1.221,-3.07),
                        (x-.12,1.212,-3.08)],.015,'rubber',6)
                p.pipe([(x-.318,1.221,-3.077),(x+.335,1.195,-3.08)],.017,'black',6)
                p.pipe([(s*.958,2.289,-2.896),(s*1.231,2.253,-2.886),
                        (s*1.255,2.19,-2.826),(s*1.249,1.907,-2.779)],.03,'midnight',6)
                plate(p,s*1.256,1.863,-2.76,.183,.421,.119,'midnight',.072,3)
                print_on(p,s*1.256,1.896,-2.696,.146,.298,'reflection',.045,3)
                print_on(p,s*1.256,1.716,-2.695,.143,.057,'metal',.024,2)
                print_on(p,s*1.256,1.806,-2.824,.156,.028,'amber',.011)
        else:
            text_mesh(p,'B A Y L I N E',lambda x,y:(x,y+.846,3.14),1.053,.124,'brand',2)
        text_mesh(p,'BL  018',lambda x,y:(x*end,y+.306,end*3.167),.364,.071,'midnight',2)


def roof(p,distant):
    corners=1 if distant else 4
    rows=[(2.522,2.158,5.764,.17),(2.571,2.171,5.803,.194),
          (2.648,2.047,5.699,.227),(2.683,1.912,5.486,.276)]
    p.loft([[(x,y,z) for x,z in rect(0,0,w,d,r,corners)]
              for y,w,d,r in rows],lambda i,j:['metal','paint','white'][i])
    slab(p,0,2.719,.43,1.343,.155,3.92,'steel',.17,corners)
    slab(p,0,2.781,.43,1.391,.083,3.953,'paint',.18,corners)
    if distant:return
    for z in [-.735,.106,.945,1.784]:
        slab(p,0,2.833,z,1.119,.026,.719,'outline',.091,2)
        for k in range(10):
            x=(k-4.5)*.11
            slab(p,x,2.849,z,.082,.009,.596,'rubber2',.021)
    for s in [-1,1]:
        slab(p,s*.857,2.67,-.116,.056,.071,4.82,'silver',.024,2)
        for z in [-2.759,0,2.755]:
            side_plate(p,s*1.073,2.485,z,.141,.054,.036,'amber')
    p.pipe([(-.526,2.679,-1.84),(-.514,2.93,-1.72)],[.026,.013],'black',7)
    slab(p,.39,2.711,-1.91,.221,.093,.312,'white',.085,2)

def decals(p,street):
    for s in [-1,1]:
        if s>0:
            start,end=-.249,2.711
        else:
            start,end=-2.752,2.731
        # A double wave follows the belt line and sweeps up into the tail.
        x=s*(W+.011)
        def wave(q):
            return .853-.163*(1-q)**2+.054*sin(q*2*pi)
        for band,dy,width,col in [(0,0,.069,'fruit'),(1,.076,.032,'cream')]:
            def ink(q,top):
                return (x+band*.003*s,wave(q)+dy+width*top,start+q*(end-start))
            for k in range(24):
                p.face([ink(k/24,0),ink(k/24,1),ink((k+1)/24,1),ink((k+1)/24,0)],col,(s,0,0))
        def mount(z):
            return lambda u,v:(s*(W+.015),v+.519,z-u*s)
        where=.737 if s>0 else -.09
        badge(p,mount(where-.717*s),.989)
        text_mesh(p,'BREEZE',mount(where+.21*s),1.211,.174,'white',1 if street else 2)
        if street:continue
        side_plate(p,s*1.081,.553,2.675,.109,.051,.029,'amber')
        for z in (-2.686,2.664):
            side_ink(p,s*1.084,.987+.055,z,.194,.059,'steel',.016)
        for z in [-2.746,2.77]:
            side_plate(p,s*1.074,1.746,z,.094,1.166,.032,'teal',.019)
        # Inspection hatch and latches at the lower skirt.
        for z in ([-1.492,1.475,2.574] if s>0 else [-1.377,.011,1.389]):
            side_ink(p,s*1.075,.516,z,.012,.53,'outline',0)
        for z in ([.169,1.213] if s>0 else [-1.135,.109,1.164]):
            side_ink(p,s*1.077,.315,z,.148,.046,'teal',.018)
            side_ink(p,s*1.081,.314,z,.11,.023,'metal',.009)

    if street:return
    plate(p,0,2.184,-2.977,1.616,.335,.129,'midnight',.065,3)
    plate(p,0,2.178,-3.046,1.501,.255,.016,'black',.057,3)
    text_mesh(p,'B R E E Z E',lambda u,v:(-u,v+2.179,-3.059),1.182,.151,'led',2)
    for x in [-.789,-.31,0,.31,.789]:
        plate(p,x,2.484,-2.942,.111,.045,.047,'amber',.017,2)
    for z in ([-2.657,.694,2.637]):
        side_plate(p,-1.086,.555,z,.107,.046,.036,'amber',.012)

def boarding(m):
    # Two glazed leaves pop out past the gasket before sliding. Leave a
    # 10 mm air gap on the center line. A separate cassette lowers a tread.
    for side in (-1,1):
        p=m.part(('Leading' if side<0 else 'Trailing')+' • plug door',1 if side<0 else 2)
        v=DOOR+.295*side
        for z in (v-.257,v+.257):
            side_plate(p,1.06,1.338,z,.061,2.071,.103,'midnight',.017)
            side_ink(p,1.114,1.312,z,.022,1.976,'silver',.01)
        side_plate(p,1.064,.482,v,.486,.312,.083,'brand')
        side_plate(p,1.064,2.268,v,.484,.204,.084,'midnight')
        side_plate(p,1.061,1.37,v,.488,.069,.084,'brand')
        for y,h in [(.98,.737),(1.773,.798)]:
            side_ink(p,1.078,y,v,.487,h,'windscreen',.036,3)
        for i in range(4):
            side_ink(p,1.115,1.381,v-.148+i*.097,.06,.034,'cream',.013)
        side_ink(p,1.108,.525,v,.444,.053,'mint')
        side_ink(p,1.109,.391,v,.373,.036,'amber',.013)
        p.pipe([(1.017,.809,v-.183*side),(.946,.832,v-.183*side),
                (.943,1.529,v-.183*side),(1.019,1.558,v-.183*side)],.018,'rail',7)
        obj=p.build()
        obj['motion']='extend, slide'
        obj['travel']=.599*side
    p=m.part('Cassette • anti-slip tread',3)
    slab(p,.842,.178,DOOR,.475,.078,1.071,'rubber',.038,2)
    for x in (.684,.753,.822,.891,.96):
        slab(p,x,.222,DOOR,.047,.017,.932,'steel',.013,2)
    slab(p,1.035,.199,DOOR,.063,.054,1.016,'rail',.018,2)
    step=p.build()
    step['travel']=.517


def seat(p,u,z,extra,pilot=False,far=False):
    """Set the back rake, cushion and stanchion around the game hip datum."""
    deck=FOOT+extra
    col='poppy' if pilot else 'weave'
    frame='bumper' if pilot else 'teal'
    w=.528 if pilot else .544
    if far:
        p.box((u,deck+.432,z-.058),(w,.127,.457),col)
        p.box((u,deck+.732,z+.153),(w-.026,.676,.135),frame)
        return
    if extra<.05:
        slab(p,u,deck+.164,z,.254,.356,.226,'steel',.047,2)
    else:
        # The outer pedestals cantilever over the wheel tubs.
        side=0 if abs(u)<.28 else (1 if u>0 else -1)
        slab(p,u-side*.158,deck+.224,z,.234,.287,.282,'bumper',.041,2)
    slab(p,u,deck+.358,z-.058,w,.081,.493,frame,.093,2)
    p.loft([[(x,deck+y,v) for x,v in rect(u,z-.079,b,d,r,3)]
            for y,b,d,r in [(.386,w-.038,.433,.082),(.411,w,.491,.084),
                            (.475,w-.012,.477,.099),(.498,w-.058,.429,.091)]],
           lambda k,i:frame if k==0 else col)
    rings=[]
    for y,offset,b,d in [(.389,.112,w,.119),(.571,.135,w+.007,.127),
                          (.822,.182,w-.025,.115),(1.011,.228,w-.059,.096),
                          (1.056,.228,w-.141,.077)]:
        rings.append([(x,deck+y,v) for x,v in rect(u,z+offset,b,d,.054,2)])
    p.loft(rings,lambda k,i:col if i in (0,1,2,3,4) else frame)
    plate(p,u,deck+.893,z+.156,w*.817,.117,.097,'vinyl' if pilot else 'fabric',.052,3)
    for h in [.563,.627,.691]:
        plate(p,u,deck+h,z+.014+h*.089,.373,.024,.034,'vinyl' if pilot else 'fabric',.011)
    if not pilot:
        p.pipe([(u-.127,deck+1.021,z+.218),(u-.122,deck+1.14,z+.232),
                (u-.077,deck+1.154,z+.239),(u+.081,deck+1.154,z+.239),
                (u+.125,deck+1.14,z+.232),(u+.127,deck+1.02,z+.218)],.018,'rail',7)
    else:
        for s in (-1,1):
            p.pipe([(u+s*.086,deck+1.001,z+.218),(u+s*.086,deck+1.151,z+.22)],.017,'metal')
        plate(p,u,deck+1.17,z+.2,.34,.179,.142,'rubber2',.064,3)
    sign=-1 if u>0 else 1
    slab(p,u+sign*.267,deck+.524,z,.04,.135,.077,'bumper',.019,2)
    slab(p,u+sign*.267,deck+.593,z,.037,.019,.068,'red',.011,2)

def floor_pan(p):
    # A continuous extrusion with four cut-outs. Leave the wheel sweep
    # clear at full steering lock and omit all internal section faces.
    y=.236
    a=AXLES[0]
    b=AXLES[1]
    h=.42
    w,r=1.008,.606
    for start,end,x in [(-2.874,a-h,w),(a-h,a+h,r),(a+h,b-h,w),(b-h,b+h,r),(b+h,2.874,w)]:
        for j,dy in [(y,-1),(FOOT,1)]:
            p.face([(-x,j,start),(-x,j,end),(x,j,end),(x,j,start)],'floor',(0,dy,0))
        for sign in [-1,1]:
            u=x*sign
            p.face([(u,y,start),(u,y,end),(u,FOOT,end),(u,FOOT,start)],'bumper',(sign,0,0))
    for s in [-1,1]:
        z=s*2.874
        p.face([(-w,y,z),(-w,FOOT,z),(w,FOOT,z),(w,y,z)],'bumper',(0,0,s))
        for center in AXLES:
            for sign in [-1,1]:
                z=center+h*sign
                p.face([(s*r,y,z),(s*w,y,z),(s*w,FOOT,z),(s*r,FOOT,z)],'rubber',(0,0,-sign))


def cabin(p,interior):
    # The aisle remains level right through the door. Wheel boxes stop
    # under the seats, with smaller radii on the inboard side.
    floor_pan(p)
    slab(p,0,2.536,-.029,2.018,.124,5.747,'ceiling',.162,2)
    for s in (-1,1):
        for z in AXLES:
            slab(p,s*.589,.507,z,.064,.486,.851,'metal',.017,2)
            slab(p,s*.782,.764,z,.455,.048,.863,'rubber2',.044,2)
        slab(p,s*.741,2.449,.03,.213,.061,4.855,'steel',.061,2)
        slab(p,s*.741,2.428,.03,.177,.044,4.801,'light',.05,2)
        if interior:
            for z in [-1.947,-1.053,-.167,.723,1.613,2.243]:
                slab(p,s*.742,2.416,z,.205,.033,.036,'silver',.009)
            slab(p,s*.441,2.349,-.313,.038,.041,4.282,'rail',.017,2)
            for z in [-2.257,-.114,1.751]:
                p.pipe([(s*.441,2.339,z),(s*.441,2.485,z)],.021,'metal',6)
            for z in [-.373,.725,1.613]:
                p.pipe([(s*.437,2.37,z),(s*.437,2.141,z-.016)],.021,'teal',6)
                p.pipe([(s*.437,2.144,z-.025),(s*.437,2.033,z-.089),
                        (s*.437,2.017,z+.069),(s*.437,2.144,z-.001)],.015,'rail',7)
    slab(p,0,.448,2.352,1.203,.253,.741,'tread',.084,2)
    slab(p,-.362,.422,-2.217,.483,.203,1.156,'tread',.064,2)
    slab(p,0,.161,.192,1.197,.119,5.69,'bumper',.176,2)
    seat(p,*PILOT,pilot=True,far=not interior)
    for data in SEATS:seat(p,*data,far=not interior)
    if not interior:
        p.box((-.32,1.033,-2.757),(1.31,.401,.306),'steel')
        return
    slab(p,.787,.319,DOOR,.409,.032,1.151,'tread',.081,2)
    slab(p,.952,.339,DOOR,.064,.019,1.079,'rail',.011)
    for s in (-1,1):
        slab(p,s*.28,.33,.064,.017,.005,3.788,'cream')
        for z in [-1.63,1.712]:
            p.pipe([(s*.322,.33,z),(s*.322,1.195,z+.054),(s*.355,1.638,z+.104),
                    (s*.445,1.722,z+.115),(s*.445,2.365,z+.115)],.024,'rail',8)
            for y in [.471,1.044]:
                slab(p,s*.322,y,z+.036,.081,.127,.077,'teal',.033,2)
        for z in [1.336,.124]:
            p.pipe([(s*.32,.368,z),(s*.32,1.369,z),(s*.382,1.451,z),
                    (s*.45,1.451,z)],.023,'rail',8)
    # Single wide back window with a shallow rear parcel bin.
    slab(p,0,1.021,2.839,1.897,.193,.235,'maple',.081,2)
    plate(p,0,1.022,2.732,1.846,.126,.027,'brand',.052,2)
    plate(p,0,2.278,2.776,.494,.142,.068,'teal',.032,2)
    text_mesh(p,'EXIT',lambda u,v:(-u,v+2.278,2.735),.32,.083,'white')

def driving(p):
    x,z,extra=PILOT
    plate(p,-.431,.806,-2.785,1.061,.881,.311,'steel',.079,3)
    slab(p,-.432,1.205,-2.832,1.164,.203,.29,'bumper',.153,3)
    slab(p,-.435,1.287,-2.844,1.178,.069,.29,'road',.135,3)
    plate(p,-.534,1.272,-2.737,.651,.211,.129,'rubber',.064,3)
    plate(p,-.526,1.278,-2.666,.597,.16,.024,'screen',.043,2)
    for a in (-.213,.213):
        for j in range(17):
            theta=(-.21+1.42*j/16)*pi
            u=-.526+a+cos(theta)*.057
            y=1.268+sin(theta)*.057
            disc(p,u,y,-2.651,.006,'aqua' if j<14 else 'fruit',6)
        p.pipe([(-.526+a,1.267,-2.648),(-.541+a,1.307,-2.648)],.006,'amber',5)
    text_mesh(p,'EV',lambda u,v:(x+u,v+1.269,-2.648),.067,.041,'aqua',2)
    for j in range(8):
        print_on(p,-.609+.022*j,1.32,-2.65,.016,.016,'mint' if j<7 else 'steel')
    for j in range(7):
        plate(p,-.227+j*.04,1.141,-2.627,.033,.051,.023,
              'brand' if j==0 else 'red' if j==5 else 'black',.011)
    # Remote fare validation and ramp request at the curbside rail.
    p.pipe([(.758,.321,-1.541),(.758,2.477,-1.541)],.023,'rail',8)
    side_plate(p,.847,1.368,-1.532,.271,.327,.116,'midnight',.052,3)
    side_ink(p,.907,1.412,-1.532,.212,.139,'aqua',.021,2)
    for j in range(3):
        side_ink(p,.909,1.447-j*.031,-1.552,.137,.011,'outline')
    side_ink(p,.907,1.272,-1.539,.178,.063,'mint',.026,3)
    slab(p,.394,.584,-2.13,.415,.489,.707,'maple',.119,3)
    slab(p,.572,.828,-2.13,.784,.051,.731,'teal',.117,3)
    for i in range(4):
        slab(p,.231+.109*i,.49,-2.147,.038,.32,.768,'steel',.019)
    p.pipe([(.237,.971,-2.46),(.237,.971,-1.79),(.946,.971,-1.79),
            (.946,.971,-2.46)],.026,'rail',8)
    for u in [.237,.946]:
        p.pipe([(u,.804,-1.791),(u,.977,-1.791)],.023,'rail',7)
    # Inward-facing arrival display above the rear-view mirror.
    plate(p,.024,2.324,-2.826,1.677,.198,.162,'midnight',.053,2)
    print_on(p,.024,2.324,-2.742,1.585,.159,'black',.041,2)
    # Internal rear-view mirror and the card for the day's run.
    plate(p,-.121,2.102,-2.747,.527,.173,.082,'rubber',.028,2)
    print_on(p,-.121,2.102,-2.699,.496,.139,'reflection',.024,2)
    p.pipe([(-.121,2.187,-2.776),(-.121,2.508,-2.715)],.023,'metal',7)
    side_plate(p,-.968,1.79,-1.527,.267,.411,.041,'steel')
    side_ink(p,-.941,1.79,-1.527,.218,.369,'white')
    for i in range(8):
        side_ink(p,-.937,1.911-.036*i,-1.527,.176,.013,'brand' if i%3==0 else 'outline')
    plate(p,-.619,1.459,-2.574,.528,.058,.012,'black')
    p.pipe([(x,.812,-2.656),(x,1.018,-2.44),(x,1.151,-2.364)],.053,'steel',9)


def wheel(m):
    p=m.part('Pilot • wheel spokes',8)
    x,z,extra=PILOT
    y=FOOT+extra+.636
    z-=.305
    center=(x,y,z)
    def pt(u,v,d=0):
        return (x+u,y+v*.142/.267+d*.225/.267,z-v*.225/.267+d*.142/.267)
    path=[pt(.267*cos(i*TAU/32),.267*sin(i*TAU/32)) for i in range(33)]
    p.pipe(path,.023,'rubber',8,False,axis=(0,0,1))
    for a in (.13,pi-.13,-.5*pi):
        p.pipe([pt(r*cos(a),r*sin(a),d) for r,d in [(.033,-.027),(.11,-.016),(.252,0)]],
               [(.053,.031),(.034,.027),(.028,.019)],'steel',7,True,(0,0,1))
    plate(p,x,y,z-.016,.183,.132,.066,'bumper',.044,2)
    badge(p,lambda u,v:(x+u,y+v,z+.02),.268)
    ob=p.build()
    ob['axle']=list(center)
    return center

def vehicle(distant=False,street=False):
    name='BreezeDistant' if distant else 'BreezeStreet' if street else 'Breeze'
    m=Model(name,(0,0,0),dict(INK))
    m.meta=dict(floor=FOOT,door=DOOR,travel=.599,step=.517,halfWidth=W,halfLength=3.178,
                pilot=PILOT,seats=SEATS,axles=AXLES,track=.957,radius=R,
                display=(.024,2.324,-2.733),pop=POP)
    p=m.part('Enamel shell • far' if distant else 'Enamel shell • slotted sides')
    for side in (-1,1):side_shell(p,side,distant,street)
    windscreen(p,True,distant,street)
    windscreen(p,False,distant,street)
    roof(p,distant or street)
    if distant:floor_pan(p)
    p.build()
    for s in (-1,1):
        for f in [True,False]:tire(m,s,f,distant,street)
    if not distant:
        p=m.part('Belt line • numbering and crest')
        decals(p,street)
        p.build()
        boarding(m)
        p=m.part('Cabin • street' if street else 'Cabin • seat frames and straps')
        cabin(p,not street)
        p.build()
        if street:return m
        p=m.part('Cab • fare terminal and instruments')
        driving(p)
        p.build()
        m.meta.update(column=wheel(m))
    return m


def check_clearance(m):
    """Sweep the running gear and plugged doors against the actual shell."""
    from mathutils import Matrix
    from mathutils.bvhtree import BVHTree
    def solid(group,move):
        vv=[]
        ff=[]
        info=[]
        for ob in m.objects:
            if ob['joint']!=group:continue
            n=len(vv)
            mesh=ob.data
            mesh.calc_loop_triangles()
            vv.extend(move@v.co for v in mesh.vertices)
            for face in mesh.loop_triangles:
                ff.append([n+i for i in face.vertices])
                info.append((ob.name,face.polygon_index,ob.material_slots[face.material_index].name))
        return BVHTree.FromPolygons(vv,ff,all_triangles=True),info
    errors=set()
    def compare(a,b):
        for u,v in a[0].overlap(b[0]):
            errors.add((a[1][u][0],a[1][u][2].split(' / ')[-1],b[1][v][0],b[1][v][2].split(' / ')[-1]))
    fixed=solid(0,Matrix.Identity(4))
    closed=[solid(i,Matrix.Identity(4)) for i in (1,2,3)]
    straight=[solid(i,Matrix.Identity(4)) for i in (4,5,6,7)]
    for group in (4,5,6,7):
        origin=Vector(xyz(((1 if group%2 else -1)*.957,R,AXLES[0 if group<6 else 1])))
        for index in range(-12,13):
            for phase in [0,.143]:
                steer=Matrix.Rotation(.644*index/12,4,'Z')
                roll=Matrix.Rotation(phase,4,'X')
                motion=Matrix.Translation(origin)@steer@roll@Matrix.Translation(-origin)
                wheel=solid(group,motion)
                compare(wheel,fixed)
                for panel in closed:compare(wheel,panel)
    for k in range(31):
        def ease(f):
            f=min(1,max(0,f))
            return f*f*(3-2*f)
        width=POP*ease(k/6)
        slide=.599*ease((k-6)/24)
        step=.517*ease((k-3)/18.9)
        panels=[solid(i,Matrix.Translation(xyz((dx,0,dz)))) for i,dx,dz in
                [(1,width,-slide),(2,width,slide),(3,step,0)]]
        for i,panel in enumerate(panels):
            compare(panel,fixed)
            for q in straight:compare(panel,q)
            for q in panels[:i]:compare(panel,q)
    if errors:raise ValueError((m.key,sorted(errors)))
    print(m.key,'• running gear and doors clear')


def animation(m):
    from mathutils import Matrix, Quaternion
    scene=bpy.context.scene
    scene.render.fps=30
    scene.frame_start=1
    scene.frame_end=240
    guide=bpy.data.objects.new('Breeze • vehicle root',None)
    m.collection.objects.link(guide)
    guide.empty_display_size=.323
    distance=[(1,0),(129,0),(156,.47),(201,3.583),(240,8.14)]
    for frame,d in distance:
        guide.location=(0,d,0)
        guide.keyframe_insert(data_path='location',frame=frame)
    # Integrate the centre path from the distance curve. Both inside
    # wheels cover less ground through a bend. The camera stays on the curb.
    steer=[(1,0),(117,0),(146,.182),(190,0),(212,-.06),(240,0)]
    distance_curve=guide.animation_data.action.fcurves[1]
    samples=[distance_curve.evaluate(frame) for frame in range(1,241)]
    centre=Vector((0,0,0))
    samples_by_wheel={j:[] for j in range(4,8)}
    base=-AXLES[0]
    yaw=prev=0
    def tangent(a):return Vector((sin(a),cos(a),0))
    for frame,d in enumerate(samples,1):
        a,b=next((a,b) for a,b in zip(steer,steer[1:]) if a[0]<=frame<=b[0])
        f=(frame-a[0])/(b[0]-a[0])
        turn=a[1]+(b[1]-a[1])*f*f*(3-2*f)
        curve=tan(turn)/base
        stride=d-prev
        centre+=tangent(yaw+.5*curve*stride)*stride
        yaw+=curve*stride
        prev=d
        guide.location=centre
        guide.rotation_euler.z=-yaw
        guide.keyframe_insert(data_path='location',frame=frame)
        guide.keyframe_insert(data_path='rotation_euler',frame=frame)
        for j in range(4,8):
            factor=1-(1 if j%2 else -1)*.957*curve
            toe=atan(-AXLES[0 if j<=5 else 1]*curve/factor)
            samples_by_wheel[j].append((toe,stride*factor/cos(toe)))
    for ob in m.objects:
        ob.parent=guide
        group=ob['joint']
        if group in (1,2):
            for frame,f,g in [(1,0,0),(7,1,0),(30,1,1),(96,1,1),(119,1,0),(125,0,0)]:
                ob.location=xyz((f*POP,0,ob['travel']*g))
                ob.keyframe_insert(data_path='location',frame=frame)
        elif group==3:
            for frame,k in [(4,0),(22,1),(104,1),(122,0)]:
                ob.location=xyz((ob['travel']*k,0,0))
                ob.keyframe_insert(data_path='location',frame=frame)
        elif 4<=group<=8:
            center=Vector(xyz(ob['axle']))
            ob.data.transform(Matrix.Translation(-center))
            ob.location=center
            ob.rotation_mode='QUATERNION'
            if group==8:
                shaft=Vector(xyz((0,.225,.142))).normalized()
                for frame,t in steer:
                    ob.rotation_quaternion=Quaternion(shaft,-4.6*t)
                    ob.keyframe_insert(data_path='rotation_quaternion',frame=frame)
            else:
                # Sample the travelled distance, avoiding the shortest-path
                # ambiguity of quaternion curves across a full revolution.
                spin=0
                for frame,(toe,stride) in enumerate(samples_by_wheel[group],1):
                    spin-=stride/R
                    ob.rotation_quaternion=Quaternion((0,0,1),-toe)@Quaternion((1,0,0),spin)
                    ob.keyframe_insert(data_path='rotation_quaternion',frame=frame)
    for label,f in [('Stop',1),('Tread extended',22),('Boarding',31),('Doors close',96),
                    ('Roll',129),('Departure',201)]:
        scene.timeline_markers.new(label,frame=f)
    scene.frame_set(49)


def framing():
    from mathutils import Vector
    scene=bpy.context.scene
    camera=bpy.data.cameras.new('Breeze • portico')
    ob=bpy.data.objects.new('Breeze • portico',camera)
    scene.collection.objects.link(ob)
    ob.location=xyz((9.301,4.116,-8.29))
    eye=Vector(xyz((0,1.231,0)))
    ob.rotation_euler=(eye-ob.location).to_track_quat('-Z','Y').to_euler()
    camera.lens=57
    scene.camera=ob
    for name,pos,power,span in [('Shade',(2,8,-5),870,6),('Sky',(-5,5,2),540,5),
                               ('Glint',(3,4,6),430,4)]:
        light=bpy.data.lights.new(name,'AREA')
        light.energy=power
        light.shape='DISK'
        light.size=span
        lamp=bpy.data.objects.new(name,light)
        scene.collection.objects.link(lamp)
        lamp.location=xyz(pos)
        lamp.rotation_euler=(eye-lamp.location).to_track_quat('-Z','Y').to_euler()
    scene.world=bpy.data.worlds.new('Morning marine layer')
    scene.world.color=(.24,.31,.37)
    for area in bpy.context.screen.areas:
        if area.type!='VIEW_3D':continue
        v=area.spaces.active
        v.overlay.show_overlays=False
        v.shading.type='SOLID'
        v.shading.color_type='MATERIAL'
        v.shading.light='STUDIO'
        v.shading.show_cavity=True
        v.shading.cavity_type='BOTH'
        v.region_3d.view_location=eye
        v.region_3d.view_camera_zoom=25
        v.region_3d.view_distance=9.57
        v.region_3d.view_rotation=ob.rotation_euler.to_quaternion()
        v.lens=51
        v.clip_start=.026
        v.clip_end=241


def build():
    clear()
    near=vehicle()
    middle=vehicle(street=True)
    far=vehicle(distant=True)
    bpy.context.view_layer.update()
    if not os.getenv('QUICK'):
        check_clearance(near)
        check_clearance(middle)
        bake(near)
        bake(middle)
    export([near,middle,far],'studio-breeze.js')
    for model in (middle,far):
        model.collection.hide_render=True
        model.collection.hide_viewport=True
    animation(near)
    framing()
    target=Path(os.environ['BLENDER_OUT'])/'Bayline-breeze.blend'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)


if __name__=='__main__':
    build()
