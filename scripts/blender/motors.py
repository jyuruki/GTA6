"""Original Bayline road bodies, cabins, aero options and wheel sets."""
from pathlib import Path
import os
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from math import sin,cos,pi,sqrt,exp
import bpy
from mathutils import Vector
from cockpits import cockpit_library, footwell, add_preview
from coachwork import OPEN, instruments, coachwork, fleet_models, fleet_instances, studio_floor
from studio import TAU,Model,section,blend,xyz,material,clear,export

# Class, nose height, belt, roof, front & back roof edges, rear glass foot,
# roof half width, shape of shoulder, lamp family, colour in the studio.
SPECS={
    'Scalo':('sport',.57,.875,1.38,-.48,.48,1.49,.71,.087,0,'#b52a42'),
    'Vento':('sport',.56,.838,1.34,-.57,.39,1.26,.68,.121,1,'#e6a321'),
    'Novanta':('sport',.63,.896,1.40,-.30,.54,1.59,.709,.065,2,'#c74738'),
    'Arrow':('coupe',.69,.901,1.41,-.39,.72,1.60,.749,.074,3,'#549998'),
    'Lark':('coupe',.78,.977,1.43,-.31,.64,1.43,.775,.056,4,'#477398'),
    'Palm':('sedan',.80,.967,1.55,-.55,.85,1.63,.745,.026,4,'#bcb5a7'),
    'Ocean':('sedan',.69,.943,1.51,-.54,.77,1.73,.70,.05,0,'#477178'),
    'Estate':('sedan',.736,.955,1.60,-.52,1.87,2.18,.762,.031,3,'#af6d43'),
    'Grove':('suv',.987,1.073,1.869,-.87,1.91,2.24,.846,.032,2,'#54685e'),
    'Reef':('suv',.898,1.04,1.80,-.77,1.38,1.99,.80,.048,0,'#755669'),
    'Truck':('suv',1.008,1.096,1.895,-.86,.66,.78,.86,.052,4,'#9c5648'),
    'Courier':('van',.89,1.075,2.06,-1.04,2.08,2.28,.914,.021,4,'#d5d2c1'),
    'Vista':('van',.82,1.063,2.00,-.95,2.01,2.255,.883,.025,3,'#9bb3ae'),
    'Fiore':('sport',.591,.866,1.337,-.385,.36,1.142,.703,.119,2,'#c94d36'),
    'Fronda':('sport',.54,.846,1.328,-.613,.37,1.195,.691,.137,1,'#c8d449'),
    'Duval':('coupe',.753,.943,1.402,-.325,.531,1.317,.792,.049,2,'#1e787f'),
    'Calusa':('sedan',.77,.967,1.548,-.43,1.68,2.105,.725,.072,2,'#ac8a52'),
    'Mesa':('suv',1.006,1.087,1.932,-.972,1.63,1.914,.884,.016,2,'#d59032'),
    'Cabana':('van',.944,1.111,2.083,-1.129,2.051,2.30,.897,.027,2,'#b1dcc1'),
    'Relay':('van',.953,1.088,2.091,-1.112,.208,.357,.893,.026,4,'#eee9db')
}
PALETTE=dict(paint='#99443b',shade='#76302c',light='#d75f52',carbon='#252c36',black='#151b23',
    seal='#202630',graphite='#363f47',grid='#434f56',inlet='#11181f',chrome='#b9c2c9',
    metal='#8498a9',alloy='#b9bdc3',hub='#363c45',caliper='#cf5637',rubber='#21242b',sidewall='#30353b',
    interior='#292c30',seat='#70574d',emboss='#996b52',stitch='#cc9c77',glass='#466477',tint='#304b5b',
    mirror='#779197',led='#fcefd5',red='#ed3441',wine='#781d2a',reverse='#e3d7bb',amber='#f3a334')
# Numeric tags are consumed by both rendering paths.
TAG=dict(paint=1,door=34,glass=38,movingGlass=39,tyre=23,rim=24,led=4,brake=19,indicator=31,wheel=21)


def stripe(part,a,b,width,color,axis,towards):
    lo=Vector(axis)*width*.5
    part.face([Vector(a)-lo,Vector(b)-lo,Vector(b)+lo,Vector(a)+lo],color,towards)


def build_shell(model,spec):
    style,nose,belt,top,rake,last,back,roof,bulge,family,_=spec
    big=style in ('suv','van')
    sport=style in ('sport','coupe')
    half=2.47 if big else 2.31 if sport else 2.365
    w=1.07 if big else 1.06 if sport else 1.0
    front=-1.38 if big else -1.13
    hinge=-1.31 if big else -1.06
    wheel=.43 if big else .375
    cy=wheel+.022
    hubs=[-half*.59,half*.58]
    arch_r=wheel*1.13
    end=.32
    panel=model.part('Sculpted body',1)
    skirt=model.part('Vents, undertray and rocker')
    doors=model.part('Front doors and mirrors',34)
    glass=model.part('Glazing',38)
    door_pane=model.part('Door glass',39)
    head=model.part('Daylight ribbons',4)
    tail=model.part('Brake lamps',19)
    rear=belt+(.007 if big else .036)
    def shape(z):
        # Cambered waist and asymmetric front/rear overhang.
        d0=max(0,min(1,(-z+front)/(half+front)))
        d1=max(0,min(1,(z-back)/(half-back)))
        arch=exp(-((z-hubs[0])/.53)**2)+exp(-((z-hubs[1])/.62)**2)
        pinch=.041*exp(-((z-.03)/.75)**2) if sport else .018*exp(-((z+.09)/.65)**2)
        width=w*(.982-pinch+.04*arch-(.146 if sport else .086)*d0**4-.075*d1**3)
        y=belt+(nose-belt)*d0**1.35+(rear-belt)*min(1,max(0,z/back))
        return width,y,bulge*arch
    def arch(z):
        h=min(abs(z-q) for q in hubs)
        if h>arch_r+.04:
            return .26 if big else .207
        return cy+sqrt(max(0,arch_r*arch_r-h*h)) if h<=arch_r+.001 else cy-.06
    def edge(z):
        width,y,f=shape(z)
        low=arch(z)
        high=max(y+f-.044,low+.021)
        return [(width*.954,low,z),(width*.982,low*.6+high*.4,z),
                (width*.996,low*.18+high*.82,z),(width,high,z),
                (width*.958,high+.039,z),(width*.873,y+.026+f*.57,z)]
    def cross_section(z):
        width,y,f=shape(z)
        return [edge(z)[-1],(width*.731,y+.048+f*.8,z),(width*.63,y+.036+f*.5,z),
                (width*.54,y+.024+f*.19,z),(width*.369,y+.036,z),(0,y+.047,z)]
    zs={-half,-half+.083,-half+.204,-half+.32,front,hinge,-.82,-.32,0,end,.54,.76,back,half-.30,half-.11,half}
    for c in hubs:
        zs.update(c+arch_r*cos(i*pi/12) for i in range(13))
        zs.update([c-arch_r-.047,c+arch_r+.047])
    zs=sorted(set(round(z,5) for z in zs))
    def mirror(pt,s):
        return [pt[0]*s,pt[1],pt[2]]
    for side in [-1,1]:
        def pt(u):
            return mirror(u,side)
        for z0,z1 in zip(zs,zs[1:]):
            middle=(z0+z1)/2
            a,b=edge(z0),edge(z1)
            body=doors if hinge<middle<end else panel
            for k in range(len(a)-1):
                color=['shade','paint','paint','paint','paint'][k]
                body.face(list(map(pt,[a[k],a[k+1],b[k+1],b[k]])),color,(side,.25 if k>=3 else 0,0))
            if front<middle<back:
                # Return the upper edge to the sill under the glazing.
                def inner(z):
                    return (w*.85,belt+.033+(rear-belt)*max(0,z/back),z)
                body.face(list(map(pt,[a[-1],inner(z0),inner(z1),b[-1]])),'paint',(side*.35,1,0))
            else:
                left,right=cross_section(z0),cross_section(z1)
                for k in range(len(left)-1):
                    poly=list(map(pt,[left[k],left[k+1],right[k+1],right[k]]))
                    # Leave the pickup bed open above the liner.
                    if model.key=='Truck' and back<middle<half-.11 and k>=1:
                        continue
                    panel.face(poly,'paint',(0,1,0))
            if arch(z0)>.30 or arch(z1)>.30:
                u,v=pt(a[0]),pt(b[0])
                skirt.face([u,v,[side*w*.715,v[1]-.025,z1],[side*w*.715,u[1]-.025,z0]],'inlet',(side,-1,0))
            else:
                skirt.face([pt(a[0]),pt(b[0]),[side*w*.78,.17,z1],[side*w*.78,.17,z0]],'carbon',(side,-1,0))
        # Lip and recessed arch liner. A real hole in the wheel opening keeps
        # the tyre below the fender when the front wheels steer.
        for center in hubs:
            def arch_point(i,r,x):
                a=pi*i/16
                return [side*x,cy+sin(a)*r,center+cos(a)*r]
            for i in range(16):
                a,b=arch_point(i,arch_r*.997,w+(.028 if big else .020)),arch_point(i+1,arch_r*.997,w+(.028 if big else .020))
                c,d=arch_point(i+1,arch_r+.048,w*.995),arch_point(i,arch_r+.048,w*.995)
                panel.face([a,b,c,d],'graphite' if big else 'paint',(side,.2,0))
                skirt.face([a,b,arch_point(i+1,arch_r-.021,w*.91),arch_point(i,arch_r-.021,w*.91)],'black',(side,-.5,0))
        for z in (hinge,end):
            line=edge(z)
            for a,b in zip(line,line[1:]):
                stripe(skirt,[a[0]*side+side*.003,a[1]+.001,a[2]],[b[0]*side+side*.003,b[1]+.001,b[2]],
                       .009,'seal',(0,0,1),(side,0,0))
        skirt.box((side*(w-.022),.226 if not big else .281,0),(.067,.080,1.736),'carbon')
        door_y=belt-.112
        doors.box((side*(w*.976),door_y,.174),(.041,.037,.195),'graphite')
        doors.box((side*(w*.997),door_y+.004,.168),(.017,.014,.152),'metal')
        doors.box((side*(w-.19),.605,(end+hinge)/2),(.052,.415,end-hinge),'interior')
        doors.box((side*(w-.25),.685,.023),(.12,.068,.32),'seat')
        doors.pipe([(side*w*.849,belt+.045,front+.22),(side*w*1.003,belt+.112,front+.16)],.029,'carbon',7)
        x=side*w*1.065
        doors.oval((x,belt+.129,front+.18),(.127,.060,.085),'paint',12,5)
        doors.oval((x,belt+.128,front+.232),(.108,.047,.042),'mirror',10,4)
        if sport:
            for t in range(2):
                p0=[side*(shape(.57)[0]+.002),.632+t*.053,.57]
                p1=[side*(shape(.823)[0]+.004),.729+t*.043,.823]
                stripe(skirt,p0,p1,.032,'carbon',(0,1,0),(side,0,0))
    skirt.box((0,.213,.0),(w*1.44,.085,half*1.85),'black')
    for s in [-1,1]:
        z=s*half
        r=edge(z)
        for side in [-1,1]:
            # Curved bumper follows each longitudinal strake into the fascia.
            for a,b in zip(r,r[1:]):
                panel.face([mirror(a,side),mirror(b,side),(0,b[1],z),(0,a[1],z)],'paint',(0,0,s))
            p=cross_section(z)
            for a,b in zip(p,p[1:]):
                panel.face([mirror(a,side),mirror(b,side),(0,r[-1][1],z)],'paint',(0,0,s))
    cabin(model,panel,skirt,glass,door_pane,doors,front,rake,last,back,w,belt,top,roof,style,end)
    fascia(model,panel,skirt,head,tail,half,w,nose,rear,family,style)
    fascia_trim(model,panel,skirt,head,tail,half,w,nose,rear,family,style)
    coachwork(model,spec,panel,skirt,head,tail)
    for part in (panel,skirt,doors,glass,door_pane,head,tail):
        obj=part.build()
        if part in (panel,skirt,head,tail):
            roll_bumper(obj,half,w,nose,rear,sport)


def cabin(model,body,dark,glass,moving,door,front,rake,last,back,w,belt,top,roof,style,end):
    tall=style in ('suv','van')
    sport=style in ('sport','coupe')
    sill=w*.85
    convertible=model.key in OPEN
    solid=model.key in ('Relay','Courier')
    def rail(v,z,high):
        return (v*(roof if high else sill),(top+.066*(1-v*v) if high else belt+.027+.020*(1-v*v)),z)
    strips=[-1,-.86,-.61,-.31,0,.31,.61,.86,1]
    for u,v in zip(strips,strips[1:]):
        wind=[rail(u,front,False),rail(v,front,False),rail(v,rake,True),rail(u,rake,True)]
        glass.face(wind,'glass',(0,.5,-1))
        rear=[rail(u,back,False),rail(v,back,False),rail(v,last,True),rail(u,last,True)]
        if not convertible:
            (body if solid else glass).face(rear,'paint' if solid else 'tint',(0,.3,1))
        else:
            body.pipe([wind[3],wind[2]],.028,'chrome' if model.key=='Duval' else 'carbon',6,False)
            continue
        def roof_arc(t,z):
            x,y,d=rail(t,rake+(last-rake)*z,True)
            return (x,y+.024*sin(pi*z),d)
        for a,b in [(0,.17),(.17,.64),(.64,.90),(.90,1)]:
            body.face([roof_arc(u,a),roof_arc(v,a),roof_arc(v,b),roof_arc(u,b)],'paint',(0,1,0))
    for s in [-1,1]:
        a,b=rail(s,front,False),rail(s,rake,True)
        c,d=rail(s,last,True),rail(s,back,False)
        e,f=rail(s,end,False),rail(s,.14,True)
        if convertible:
            body.pipe([a,b],.035,'chrome' if model.key=='Duval' else 'paint',8)
            door.pipe([a,e],.019,'seal',8)
            body.pipe([e,d],.022,'seal',8)
            moving.face([a,b,blend(f,e,.69),e],'glass',(s,0,0))
            continue
        moving.face([a,b,f,e],'glass',(s,0,0))
        (body if solid else glass).face([e,f,c,d],'paint' if solid else 'tint',(s,0,0))
        if not solid and back>2.13:
            dark.pipe([rail(s,1.28,False),rail(s,1.31,True)],.034,'seal',6)
        for q,r,rad,mat,col in [(a,b,.039,body,'paint'),(b,c,.030,body,'paint'),
                              (d,c,.067 if tall else .057,body,'paint'),(e,f,.034,dark,'seal'),
                              (a,e,.022,door,'seal'),(e,d,.024,dark,'seal')]:
            mat.pipe([q,r],rad,col,8)
        if sport:
            body.face([d,c,(s*w*.953,belt+.062,back+.10),(s*w*.969,belt+.088,back-.32)],
                      'paint',(s,.32,0))
        if model.key=='Truck':
            dark.box((0 if s==1 else s*.775,.893,1.545),(1.58,.13,1.55) if s==1 else (.058,.345,1.47),'carbon')
    if convertible:
        dark.box((0,belt-.079,back-.14),(1.74,.263,.31),'interior')
        dark.box((0,belt+.045,back-.119),(1.73,.034,.257),'seat')
    if model.key=='Truck':
        dark.box((.775,.893,1.545),(.058,.345,1.47),'carbon')
        for i in range(-4,5):
            dark.box((i*.153,.975,1.548),(.046,.016,1.38),'graphite')
        dark.box((0,.804,.821),(1.58,.50,.083),'seal')
    dashboard=model.part('Cabin • sport seats and console',0,'inside')
    z=.065 if sport else -.08
    y=-.095 if sport else .25 if tall else .035
    x=.47 if tall else .425

    dashboard.box((0,belt-.121,front+.150),(w*1.56,.237,.390),'interior')
    dashboard.box((0,belt-.104,front+.367),(w*1.54,.033,.055),'metal')
    simple=model.part('Instruments seen from outside',0,'basic')
    dashboard.box((0,y+.497,.085),(.225,.205,1.35),'interior')
    for s in [-1,1]:
        for rows,col in [
            ([(.31,.0,.25,.269),(.437,-.015,.265,.29),(.469,-.011,.23,.267)],'seat'),
            ([(.40,.193,.247,.090),(.65,.227,.243,.075),(.89,.275,.218,.067),(.973,.293,.147,.053)],'seat'),
            ([(.943,.295,.103,.058),(1.02,.302,.14,.069),(1.107,.317,.129,.061),(1.14,.320,.093,.049)],'emboss')]:
            dashboard.loft([section(s*x,h+y,d+z,a,b,10,power=.645) for h,d,a,b in rows],col)
        for j in [-1,1]:
            dashboard.pipe([(s*x+j*.20,.473+y,.120+z),(s*x+j*.18,.786+y,.154+z),(s*x+j*.13,.94+y,.227+z)],
                           [.034,.036,.018],'emboss',7)
        if not sport and model.key not in ('Truck','Relay'):
            dashboard.box((s*x,y+.682,1.039),(.655,.47,.22),'seat')
            dashboard.box((s*x,y+.943,1.078),(.283,.175,.123),'emboss')
    steering=model.part('Steering wheel • tilt axis',21,'basic')
    # Two high-belt coupes have a telescopic column. Publish the same
    # socket used by the grip solver and both renderers in local metres.
    reach=-.432 if model.key in ('Duval','Lark') else -.469
    model.meta['reach']=reach
    footwell(dashboard,model,w,belt,front,sport,tall)
    _,display_x,display_y,_=model.meta['mounts'][2]
    simple.box((display_x,display_y-.048,front+.389),(.311,.187,.034),'black')
    simple.box((display_x,display_y-.041,front+.408),(.279,.159,.01),'seal')
    pivot=z+reach
    dashboard.pipe([(-x,belt-.076,front+.317),(-x,belt,pivot)],.039,'graphite',9)
    wheel=[(-x+.17*cos(i*TAU/24),belt+.158879*sin(i*TAU/24),pivot-.060477*sin(i*TAU/24)) for i in range(25)]
    steering.pipe(wheel,.019,'black',6,False,axis=(0,0,1))
    for i in [0,12,18]:
        steering.pipe([wheel[i],(-x,belt,pivot)],.022,'metal',5)
    steering.box((-x,belt,pivot),(.157,.096,.055),'black')
    steering.box((-x,belt,pivot+.034),(.067,.029,.008),'metal')
    steering.build()
    # Recessed dials. The pointers and speed readout use the Meter collection.
    dashboard.build()
    simple.box((-x,belt+.001,front+.328),(.427,.101,.145),'interior')
    for u in [-.087,.087]:
        hub=-x+u
        for rad,depth,slot in [(.078,.394,'metal'),(.070,.402,'black')]:
            simple.pipe([(hub,belt,front+depth-.005),(hub,belt,front+depth)],rad,slot,14,axis=(0,1,0))
        for j in range(7):
            a=-.59+j*.72
            stripe(simple,[hub+.054*cos(a),belt+.054*sin(a),front+.405],
                [hub+.065*cos(a),belt+.065*sin(a),front+.405],.006,'led',(-sin(a),cos(a),0),(0,0,1))
    simple.build()


def fascia(model,body,dark,head,tail,half,w,nose,rear,family,style):
    sporty=style in ('sport','coupe')
    def front(p,h=nose,d=.033):
        return (p[0],h+p[1],-half-d)
    def rear_pt(p,h=rear,d=.033):
        return (p[0],h+p[1],half+d)
    def template(part,arr,col,back=False,off=.03):
        for s in [-1,1]:
            points=[(s*x,y) for x,y in arr]
            part.face([(rear_pt if back else front)(p,d=off) for p in points],col,(0,0,1 if back else -1))
    bottom=.221 if sporty else .279
    for s in [-1,1]:
        dark.box((0,bottom+.016,s*(half-.017)),(w*1.70,.082,.197),'carbon')
    if sporty:
        # Swept daylight strip, inset intakes and contrasting lower splitter.
        template(dark,[(.12,-.15),(.32,-.15),(.44,-.255),(.039,-.24)],'inlet',off=.028)
        for i in range(3):
            template(dark,[(.08,-.17-.024*i),(.345,-.17-.024*i),(.35,-.18-.024*i),(.08,-.18-.024*i)],'grid',off=.035)
        template(dark,[(.45,-.186),(.827,-.139),(.749,-.264),(.549,-.26)],'black')
        template(body,[(.52,-.194),(.792,-.154),(.781,-.172),(.54,-.21)],'metal',off=.039)
    else:
        dark.box((0,nose-.173,-half-.018),(.963,.31,.048),'black')
        for j in range(5):
            dark.box((0,nose-.071-j*.052,-half-.049),(.922,.017,.016),'grid' if j else 'chrome')
        dark.box((0,nose-.166,-half-.067),(.088,.076,.024),'metal')
    # Individual lamp signatures are shared by front and back trim packages.
    for s in [-1,1]:
        if family==2:
            for x in [.610,.788]:
                dark.pipe([(s*x,nose-.077,-half-.024),(s*x,nose-.077,-half-.050)],.087,'seal',12)
                head.pipe([(s*x,nose-.077,-half-.051),(s*x,nose-.077,-half-.056)],.064,'led',12)
        if family==4:
            dark.box((s*.681,nose-.098,-half-.035),(.393,.188,.049),'carbon')
            head.box((s*.668,nose-.093,-half-.065),(.31,.081,.017),'led')
            dark.box((s*.856,nose-.099,-half-.063),(.046,.128,.019),'amber')
    if family in (0,1,3):
        template(dark,[(.375,-.056),(.84,-.003),(.859,-.095),(.494,-.139)],'seal')
        template(head,[(.415,-.064),(.817,-.025),(.810,-.052),(.454,-.092)],'led',off=.041)
        template(head,[(.654,-.065),(.761,-.058),(.746,-.095),(.628,-.103)],'led',off=.042)
        if family==1:
            template(head,[(.48,-.074),(.546,-.083),(.667,-.132),(.595,-.133)],'led',off=.045)
    dark.box((0,rear-.150,half+.006),(w*1.687,.252,.052),'seal')
    if family in (0,1):
        tail.box((0,rear-.097,half+.040),(1.65,.026,.014),'red')
        template(tail,[(.33,-.108),(.83,-.108),(.754,-.178),(.643,-.171)],'red',True,.053)
        template(dark,[(.47,-.135),(.743,-.135),(.691,-.153),(.61,-.151)],'wine',True,.056)
        template(tail,[(.73,-.089),(.806,-.076),(.87,-.039),(.835,-.036)],'red',True,.047)
    if family==2:
        for s in [-1,1]:
            for x in (.552,.757):
                tail.pipe([(s*x,rear-.132,half+.034),(s*x,rear-.132,half+.064)],.093,'red',14)
                dark.pipe([(s*x,rear-.132,half+.064),(s*x,rear-.132,half+.068)],.057,'wine',14)
    if family in (3,4):
        for s in [-1,1]:
            for k in range(3):
                x=.43+k*.147
                tail.box((s*x,rear-.147,half+.043),(.12,.153 if family==4 else .073,.023),'red')
            dark.box((s*.307,rear-.139,half+.047),(.101,.061,.023),'reverse')
    for s in [-1,1]:
        for k in range(1 if not sporty else 2):
            x=s*(.549+.153*k)
            dark.pipe([(x,bottom+.122,half-.043),(x,bottom+.122,half+.123)],(.071,.058),'metal',12)
            dark.pipe([(x,bottom+.122,half+.123),(x,bottom+.122,half+.126)],(.056,.045),'inlet',12)
        for k in range(3):
            dark.box((s*(.107+k*.151),bottom+.028,half+.023),(.019,.122,.182),'graphite')



def roll_bumper(obj,half,w,nose,rear,sporty):
    """Cut the front and rear cap into strips and form a continuous shoulder.

    Apply the same deformation to every lamp, grille and seam on the panel.
    Bisect in Blender before the bend to keep wide appliques on the surface.
    """
    import bmesh
    bm=bmesh.new()
    bm.from_mesh(obj.data)
    for plane in (-.83,-.71,-.49,0,.49,.71,.83):
        poly=[f for f in bm.faces if all(abs(v.co.y)>half-.43 for v in f.verts)
              and min(v.co.x for v in f.verts)<plane-.00001 and max(v.co.x for v in f.verts)>plane+.00001]
        if not poly:
            continue
        edges={edge for f in poly for edge in f.edges}
        bmesh.ops.bisect_plane(bm,geom=poly+list(edges),plane_co=(plane,0,0),plane_no=(1,0,0),dist=.000001)
    for v in bm.verts:
        x,z,h=v.co
        t=min(1,max(0,(abs(z)-(half-.42))/.42))
        if not t:
            continue
        sign=1 if z>0 else -1
        arc=(.188 if sporty else .147)*(abs(x)/w)**3.2
        crown=nose if z>0 else rear
        fall=min(1,max(0,(h-(crown-.111))/.17))
        chin=min(1,max(0,(.41-h)/.24))
        v.co.y+=sign*t*(.059-arc-.067*fall*fall-.061*chin*chin)
        v.co.x*=1-t*(.027*chin+.022*fall)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def fascia_trim(model,body,dark,head,tail,half,w,nose,rear,family,style):
    # Recessed lower valance, deck trim and road lights.
    tall=style in ('suv','van')
    sport=style in ('sport','coupe')
    def cap(y,z,d,wide,h,col,part=dark):
        part.box((0,y,z),(wide,h,d),col)
    def panel(s,shape,color,depth=.061,side=1,part=dark):
        part.face([(s*x,y,side*(half+depth)) for x,y in shape],color,(0,0,side))
    y=.432 if tall else .374
    cap(y,half+.021,.071,1.803,.196,'graphite')
    cap(y+.105,half+.015,.057,1.780,.032,'shade',body)
    cap(y+.084,half+.067,.023,1.675,.018,'metal')
    cap(y-.024,half+.047,.035,1.640,.087,'carbon')
    cap(rear-.018,half+.008,.025,1.728,.026,'shade',body)
    cap(rear-.242,half+.038,.014,.582,.044,'seal')
    # Real plate border, pins and six raised registration marks.
    cap(rear-.205,half+.048,.030,.453,.157,'graphite')
    cap(rear-.203,half+.067,.013,.427,.135,'reverse')
    cap(rear-.151,half+.074,.008,.417,.019,'glass')
    symbols={'B':(0,1,2,3,4,5,6),'A':(0,1,2,4,5,6),'Y':(1,2,3,5,6),
        '1':(2,5),'2':(0,2,3,4,6),'3':(0,2,3,5,6),'4':(1,2,3,5),'5':(0,1,3,5,6),
        '6':(0,1,3,4,5,6),'7':(0,2,5),'8':(0,1,2,3,4,5,6),'9':(0,1,2,3,5,6),'0':(0,1,2,4,5,6)}
    text='BAY'+str(102+53*list(SPECS).index(model.key))[-3:]
    for i,ch in enumerate(text):
        x=(i-2.5)*.057+(-.011 if i<3 else .011)
        v=rear-.214
        for k in symbols[ch]:
            a,b,c,d=[(0,.037,.035,.009),(-.016,.017,.009,.032),(.016,.017,.009,.032),(0,0,.035,.009),
                     (-.016,-.017,.009,.032),(.016,-.017,.009,.032),(0,-.037,.035,.009)][k]
            panel(1,[(x+a-c/2,v+b-d/2),(x+a+c/2,v+b-d/2),(x+a+c/2,v+b+d/2),(x+a-c/2,v+b+d/2)],'graphite',.079)
    for s in [-1,1]:
        # Black surrounds and edge reflectors are inset into each shoulder.
        panel(s,[(.47,y+.070),(.86,y+.061),(.823,y-.091),(.431,y-.093)],'black',.075)
        panel(s,[(.553,y+.062),(.818,y+.051),(.784,y+.021),(.569,y+.028)],'wine',.079)
        panel(s,[(.611,y+.051),(.796,y+.046),(.78,y+.033),(.565,y+.036)],'red',.083)
        if sport:
            # Air channels over the front haunches and deck louvres.
            for j in range(3):
                z=1.708+j*.113
                body.box((s*.39,rear+.071,z),(.566-.029*j,.028,.060),'carbon')
        else:
            h=.471 if tall else .369
            panel(s,[(.513,h+.106),(.841,h+.114),(.802,h-.039),(.564,h-.042)],'seal',.055,-1)
            panel(s,[(.555,h+.044),(.805,h+.061),(.755,h+.027),(.571,h+.011)],'reverse',.063,-1,head)
    if not sport:
        h=.4 if tall else .315
        cap(h,-half-.021,.088,1.81,.117,'graphite')
        cap(h+.033,-half-.079,.019,1.712,.029,'metal')
        cap(h-.016,-half-.064,.021,.858,.079,'inlet')
        if tall:
            cap(h+.101,-half-.038,.045,1.07,.075,'grid')
            cap(rear-.351,half+.031,.041,1.56,.031,'metal')
    if model.key=='Vento':
        # A contrasting centre spine distinguishes the track model at a glance.
        cap(.504,-half-.021,.027,.132,.054,'seal')
    if model.key in ('Grove','Truck','Lark'):
        cap(nose-.180,-half-.075,.021,.852,.052,'metal')
        cap(nose-.180,-half-.091,.023,.218,.075,'graphite')


def build_wheel(model):
    # Right wheel in tire radii. Mirror for the left side at assembly.
    tire=model.part('Tyre • bead and rim seat',23)
    rim=model.part('Wheel • '+model.key,24)
    spokes={'Five':5,'Petal':6,'Turbine':11,'Split':7}[model.key]
    count=24
    def at(rad,t,x):
        return (x,cos(t)*rad,sin(t)*rad)
    for i in range(count):
        a,b=i*TAU/count,(i+1)*TAU/count
        for part,spans,col in [
          (tire,[(-.40,.906),(-.29,1),(.24,1),(.34,.943),(.36,.761)],'sidewall'),
          (rim,[(.36,.761),(.38,.729),(.385,.652),(.33,.652)],'alloy')]:
            for j,((x,r),(u,w)) in enumerate(zip(spans,spans[1:])):
                part.face([at(r,a,x),at(r,b,x),at(w,b,u),at(w,a,u)],'rubber' if part==tire and j<3 else col,
                          (1 if j>1 or part==rim else -.4,cos(a),sin(a)))
        tire.face([(0,0,0),at(.91,a,.16),at(.91,b,.16)],'hub',(1,0,0))
        tire.face([(-.38,0,0),at(.91,a,-.4),at(.91,b,-.4)],'rubber',(-1,0,0))
    for i in range(spokes):
        t=i*TAU/spokes
        def point(rad,tweak,x):
            return at(rad,t+tweak,x)
        if model.key=='Five':
            shape=[(.115,-.36,.444),(.18,.33,.414),(.67,.152,.381),(.67,-.132,.382)]
        elif model.key=='Turbine':
            shape=[(.125,-.19,.426),(.17,.18,.409),(.696,.344,.38),(.68,.17,.38)]
        else:
            shape=[(.126,-.26,.42),(.18,.225,.427),(.68,.173,.38),(.67,.035,.38)]
            if model.key=='Split':
                rim.face([point(*p) for p in [(.26,.014,.413),(.57,-.014,.39),(.68,-.10,.382),(.68,-.21,.38)]],'alloy',(1,0,0))
            else:
                shape[2]=(.69,.31,.37)
                shape[3]=(.68,-.19,.38)
        rim.face([point(*p) for p in shape],'alloy',(1,0,0))
        rim.face([point(*shape[0]),point(*shape[-1]),point(.65,shape[-1][1]-.033,.287),point(.141,-.302,.34)],'metal',(1,0,0))
    rim.pipe([(.26,0,0),(.408,0,0),(.45,0,0)],[.211,.203,.157],'metal',12,axis=(0,1,0))
    rim.pipe([(.449,0,0),(.455,0,0)],.116,'hub',10,axis=(0,1,0))
    tire.build()
    rim.build()


def trim(model):
    piece=model.part('Trim • '+model.key,1)
    key=model.key
    if key in ('wing','fin','lip'):
        height=dict(wing=.244,fin=.135,lip=.057)[key]
        span=dict(wing=.986,fin=.873,lip=.848)[key]
        color='carbon' if key=='wing' else 'paint'
        for s in [-1,1]:
            if key!='lip':
                piece.pipe([(s*.593,-.017,.04),(s*.591,height,-.01)],(.036,.078),'carbon',6)
            if key=='wing':
                piece.box((s*span,height,.017),(.025,.159,.316),color)
            a=[(0,height,.132),(s*span,height+.032,.102),(s*span,height+.009,-.127),(0,height-.004,-.118)]
            piece.face(a,color,(0,1,0))
            piece.face([a[0],a[1],(s*span,height+.003,.099),(0,height-.036,.13)],'shade',(0,0,1))
            piece.face([a[2],a[3],(0,height-.034,-.11),(s*span,height-.018,-.12)],color,(0,0,-1))
    if key in ('rails','basket'):
        for s in [-1,1]:
            piece.pipe([(s*.598,.007,-.70),(s*.598,.123,-.568),(s*.598,.128,.633),(s*.598,.012,.82)],
                       (.04,.034),'metal',7)
        if key=='basket':
            for z in [-.456,0,.451]:
                piece.box((0,.135,z),(1.304,.047,.043),'black')
            piece.loft([section(0,y,0,x,z,16,power=.43) for y,x,z in [(.15,.467,.66),(.228,.551,.743),(.366,.498,.639),(.404,.389,.515)]],
                       'graphite')
            piece.loft([section(0,y,0,x,z,16,power=.43) for y,x,z in [(.239,.55,.741),(.258,.545,.736)]],'chrome',False)
    if key=='rack':
        for s in [-1,1]:
            piece.pipe([(s*.691,0,.714),(s*.696,.499,.225),(s*.59,.627,0),(0,.627,0)],.053,'carbon',8)
            piece.pipe([(s*.74,0,0),(s*.695,.515,.214)],.051,'metal',7)
    if key=='bed':
        piece.box((0,.017,.666),(1.56,.043,1.271),'carbon')
        for j in range(8):
            piece.box((0,.047,.109+.152*j),(1.57,.012,.016),'graphite')
    piece.build()


def assemble(shell,wheel,trim_model,spec,modules):
    style,_,belt,top,rake,last,_,_,_,_,_=spec
    tall=style in ('suv','van')
    sport=style in ('sport','coupe')
    half=2.47 if tall else 2.31 if sport else 2.365
    r=.43 if tall else .375
    w=1.07 if tall else 1.06 if sport else 1
    def instance(obj,origin,scale):
        view=obj.copy()
        shell.collection.objects.link(view)
        view.location=xyz(tuple(a+b for a,b in zip(shell.offset,origin)))
        view.scale=scale
        view['display_only']=True
    for obj in shell.objects:
        if obj['variants']=='basic':
            obj.hide_render=obj.hide_viewport=True
    for name,x,y,z in shell.meta['mounts']:
        for obj in modules[name].objects:
            instance(obj,(x,y,z),(1,1,1))
    for s in [-1,1]:
        for z in [-half*.59,half*.58]:
            for obj in wheel.objects:
                instance(obj,(s*(w-.076),r+.022,z),(r*s,r,r))
    if trim_model:
        name=trim_model.key
        origin=(0,top+.037,(rake+last)*.5) if name in ('basket','rails') else (0,belt+.028,.859) if name in ('rack','bed') else (0,belt+.063,half-.17)
        for obj in trim_model.objects:
            instance(obj,origin,(1,1,1))



def build_lod(model,spec):
    style,nose,belt,top,rake,last,back,roof,bulge,family,_=spec
    big=style in ('suv','van')
    sport=style in ('sport','coupe')
    half=2.47 if big else 2.31 if sport else 2.365
    w=1.07 if big else 1.06 if sport else 1
    front=-1.38 if big else -1.13
    p=model.part('Road silhouette',1)
    glass=model.part('Smoked panes',2)
    rear=model.part('Tail ribbon',19)
    head=model.part('Daylight',4)
    tyre=model.part('Rolling tyre',23)
    rim=model.part('Hub',24)
    base=.25
    rows=[]
    for k,z,h in [(.837,-half,nose),(.972,-half+.32,nose*.62+belt*.38),(1,-half*.6,belt+bulge*.5),
                  (.94,0,belt),(1,half*.6,belt+bulge*.7),(.975,half-.36,belt+.036),(.908,half,belt+.011)]:
        width=k*w
        rows.append([(-width*.93,base,z),(-width,h-.079,z),(-width*.824,h+.027,z),
                     (width*.824,h+.027,z),(width,h-.079,z),(width*.93,base,z)])
    for a,b in zip(rows,rows[1:]):
        for k in range(5):
            p.face([a[k],b[k],b[k+1],a[k+1]],'paint' if k in (1,2,3) else 'shade',((k-2)*.5,1 if k in (1,2,3) else 0,0))
    for s in [-1,1]:
        p.face(rows[0 if s<0 else -1],'paint',(0,0,s))
        a=(s*w*.848,belt+.012,front)
        b=(s*roof,top+.035,rake)
        c=(s*roof,top+.035,last)
        d=(s*w*.848,belt+.012,back)
        convertible=model.key[:-2] in OPEN
        solid=model.key[:-2] in ('Relay','Courier')
        if not convertible:
            (p if solid else glass).face([a,b,c,d],'paint' if solid else 'tint',(s,0,0))
        def other(pt):
            return (-pt[0],pt[1],pt[2])
        if s==1:
            glass.face([a,b,other(b),other(a)],'glass',(0,0,-1))
            if not convertible:
                (p if solid else glass).face([c,d,other(d),other(c)],'paint' if solid else 'tint',(0,0,1))
                p.face([b,c,other(c),other(b)],'paint',(0,1,0))
            else:
                p.face([a,d,other(d),other(a)],'interior',(0,1,0))
                p.box((0,belt+.147,.35),(1.33,.237,.146),'seat')
        for q,r in ([(a,b)] if convertible else [(a,b),(d,c)]):
            stripe(p,q,r,.067,'paint',(0,0,1),(s,.6,0))
        y=belt-.152
        rear.face([(s*.36,y,half+.017),(s*.824,y,half+.017),(s*.824,y+.076,half+.017),(s*.36,y+.076,half+.017)],'red',(0,0,1))
        y=nose-.116
        head.face([(s*.48,y,-half-.017),(s*.777,y,-half-.017),(s*.777,y+.067,-half-.017),(s*.48,y+.067,-half-.017)],'led',(0,0,-1))
        radius=.43 if big else .375
        for z in [-half*.59,half*.58]:
            tyre.pipe([(s*(w-.20),radius+.022,z),(s*(w+.064),radius+.022,z)],radius,'rubber',10,axis=(0,1,0))
            rim.face([(s*(w+.07),radius+.022+.665*radius*sin(i*TAU/10),z+.665*radius*cos(i*TAU/10)) for i in range(10)],'metal',(s,0,0))
    coachwork(model,spec,p,p,head,rear,True)
    for part in [p,glass,rear,head,tyre,rim]:
        part.build()


def build():
    clear()
    models=[]
    library=bpy.data.collections.new('Wheels and accessories')
    bpy.context.scene.collection.children.link(library)
    for key in ['Five','Petal','Turbine','Split']:
        model=Model(key,(0,0,0),PALETTE,library)
        build_wheel(model)
        models.append(model)
    for key in ['wing','fin','lip','rails','basket','bed','rack']:
        model=Model(key,(0,0,0),PALETTE,library)
        trim(model)
        models.append(model)
    options={m.key:m for m in models}
    for i,(key,spec) in enumerate(SPECS.items()):
        tone='#'+''.join(f'{int(int(spec[-1][j:j+2],16)*.8):02x}' for j in (1,3,5))
        model=Model(key,((i%5-2)*3.61,0,(i//5-1.5)*6.27),dict(PALETTE,paint=spec[-1],shade=tone))
        _,_,belt,top,rake,last,_,_,_,_,_=spec
        model.meta={'belt':belt,'front':-1.38 if spec[0] in ('van','suv') else -1.13,'roof':top,'mid':round(.5*(rake+last),3)}
        build_shell(model,spec)
        models.append(model)
    for key,spec in SPECS.items():
        model=Model(key+'Lo',(0,0,0),dict(PALETTE,paint=spec[-1]),library)
        build_lod(model,spec)
        models.append(model)
    models+=cockpit_library(PALETTE,library)
    models.append(instruments(PALETTE,library))
    models+=fleet_models(PALETTE,library)
    export(models,'studio-motors.js')
    options={m.key:m for m in models}
    for i,(key,spec) in enumerate(SPECS.items()):
        wheel=['Turbine','Split','Petal','Five'][i%4]
        addon=['fin','wing','lip',None,'fin',None,'lip','rails','basket','rails','rack',None,'basket',None,'fin',None,'rails','basket',None,None][i]
        assemble(options[key],options[wheel],options.get(addon),spec,options)
    fleet_instances(options)
    library.hide_render=library.hide_viewport=True
    studio_floor()
    for key in ('Fiore','Duval','Ocean','Mesa'):
        add_preview(options[key],options['Meter'],SPECS[key][0])
    scene=bpy.context.scene
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type!='VIEW_3D':
            continue
        v=area.spaces.active
        v.shading.color_type='MATERIAL'
        v.shading.light='STUDIO'
        v.shading.show_cavity=True
        v.overlay.show_overlays=False
        v.region_3d.view_location=xyz((0,.62,2.4))
        v.region_3d.view_distance=33
        v.region_3d.view_rotation=Vector(xyz((-.46,-.83,.89))).to_track_quat('-Z','Y')
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-motors.blend'),compress=True)


if __name__=='__main__':
    build()
