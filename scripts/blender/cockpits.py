"""Interchangeable road interiors, built in metres and instanced per shell.

The steering column is the origin of each wheel. Cluster and console
origins coincide with the calibrated needle plane. Only the driver's
view needs all the bezels, controls, markings and individual vent blades.
"""
from math import cos, sin, pi, copysign
from studio import TAU, Model


STYLES = {
    # Highlight, dashboard, grip, instrument markings, seat piping
    'Sport':   ('#e65b32', '#1c2330', '#21252c', '#edf7ef', '#9b4134'),
    'Tour':    ('#65c5c3', '#28303c', '#303741', '#b5fbf7', '#996745'),
    'Classic': ('#eec583', '#734730', '#914e2e', '#ffe3a4', '#d28952'),
    'Utility': ('#efaf48', '#333d45', '#272e36', '#fff0c6', '#8c785a')
}
NORMAL = (0, 0, 1)
# Leave room for the driver's arm when the wheel is high on the right.
DISPLAYS = {'Sport': (.155,.024), 'Classic': (.205,.049),
            'Tour': (.123,.017), 'Utility': (.058,.0)}


def style_for(model, style):
    if model.key in ('Duval', 'Lark', 'Cabana', 'Calusa'):
        return 'Classic'
    if style == 'sport' or model.key == 'Arrow':
        return 'Sport'
    if style in ('suv', 'van') and model.key != 'Reef':
        return 'Utility'
    return 'Tour'


def footwell(p, model, w, belt, front, sport, tall):
    """Close the space behind the pedals and the inboard wheel arches."""
    x = w * .747
    base = .233 if sport else .32 if tall else .282
    rear = .968
    top = belt - .129
    edge = front + (.429 if tall else .321)
    # Form the carpet from a continuous tray with a raked toe board.
    sections = [(edge-.084, top), (edge-.053, base+.195),
                (edge+.086, base), (rear, base)]
    for (z, y), (d, h) in zip(sections, sections[1:]):
        p.face([(-x,y,z), (x,y,z), (x,h,d), (-x,h,d)], 'black', (0,1,1))
    p.face([(-x,base,rear),(x,base,rear),(x,base-.086,rear),(-x,base-.086,rear)],
           'black', (0,0,1))
    for s in (-1, 1):
        # Hug the jamb. Keep the return behind the moving door panel.
        p.face([(s*x,y,z) for z,y in sections[:-1]]+[(s*x,base,edge+.312),
                (s*x,top,edge+.312)], 'black', (-s,0,0))
        p.face([(s*x,base,edge+.312),(s*x,base,rear),(s*x,base-.072,rear),
                (s*x,base-.072,edge+.312)], 'black', (-s,0,0))
    # An undertray is also visible in the outside view on ramps.
    p.box((0,base-.071,(rear+edge)/2), (2*x+.021,.036,rear-edge+.032), 'inlet')
    p.box((0,belt-.206,front+.29), (x*2+.024,.131,.17), 'seal')
    width = .47 if tall else .425
    z = (.065 if sport else -.08) + model.meta['reach']
    family = style_for(model, 'sport' if sport else 'van' if tall else 'sedan')
    display, lift = DISPLAYS[family]
    model.meta['cabin'] = family
    model.meta['mounts'] = [
        [family+'Wheel', -width, belt, round(z,4)],
        [family+'Cluster', -width, belt, round(front+.41,4)],
        [family+'Console', display, round(belt+lift,4), round(front+.41,4)]
    ]


def oval(x, y, z, w, h, n=24, power=1):
    def curve(f):
        return copysign(abs(f)**power, f)
    return [(x + w*curve(cos(i*TAU/n)), y + h*curve(sin(i*TAU/n)), z)
            for i in range(n)]


def plate(p, center, dims, color, power=.31, bevel=.003, n=16):
    """A softly bevelled extrusion facing the driver. Z is the front face."""
    x,y,z = center
    w,h,d = dims
    rings = [oval(x, y, z-d, w*.5, h*.5, n, power),
             oval(x, y, z-bevel, w*.5, h*.5, n, power),
             oval(x, y, z, w*.5-bevel, h*.5-bevel, n, power)]
    p.loft(rings, color, False)
    p.face(rings[-1], color, NORMAL)


def band(p, x, y, z, radius, width, start, end, n, color):
    arc = [(cos(start+(end-start)*i/n),sin(start+(end-start)*i/n)) for i in range(n+1)]
    for (a,b),(c,d) in zip(arc,arc[1:]):
        r=radius-width
        p.face([(x+r*a,y+r*b,z), (x+radius*a,y+radius*b,z),
                (x+radius*c,y+radius*d,z), (x+r*c,y+r*d,z)], color, NORMAL)


def prism(part, pts, back, front, color):
    rings = [[(u,v,depth) for u,v in pts] for depth in (back,front)]
    part.loft(rings,color,False)
    part.face(rings[0],color,(0,0,-1))
    part.face(rings[1],color,NORMAL)


def wheel(model, family):
    sport=family=='Sport'
    classic=family=='Classic'
    heavy=family=='Utility'
    p=model.part(family+' • wheel, horn and switchgear',21,'driver')
    rings=[]
    # The neutral line is a 340 mm circle. A small thumb swell and
    # a flat bottom on the sport rim leave the hand targets unchanged.
    steps=56
    for j in range(steps):
        phase=TAU*j/steps
        c,s=cos(phase),sin(phase)
        radius=.01875 if classic else .0193 if heavy else .0189
        swell=max(0, 1-abs(s-.44)*6.1)
        rings.append([((.17+radius*cos(i*TAU/10)-.0026*swell)*c,
                       max(-.157 if sport else -.18,.17*s)+(radius*cos(i*TAU/10)-.0026*swell)*s,
                       (.0188 if classic else .0192)*sin(i*TAU/10)) for i in range(10)])
    def leather(j,i):
        if sport and j in (13,14):
            return 'accent'
        if not classic and ((j+6)%28<13):
            return 'black' if i in (4,5) else 'grip'
        return 'grip' if classic else 'seal'
    p.loft(rings+[rings[0]], leather, False)
    # A slim inlaid stripe follows the inner rim, with breaks at both grips.
    for start,end in [(.185,pi-.185),(pi+.185,1.39*pi),(1.61*pi,TAU-.185)]:
        band(p,0,0,.014 if classic else .0153,.159,.0022,start,end,20 if start<1 else 9,
             'chrome' if classic else 'thread')
    for s in (-1,1):
        if classic:
            prism(p,[(s*u,v) for u,v in [(.028,.013),(.156,.027),(.165,.009),(.033,-.02)]],
                  -.014,.009,'alloy')
            for j in range(4):
                p.face(oval(s*(.067+j*.022),-.001+j*.005,.0097,.005,.005,9),'seal',NORMAL)
        else:
            shape=[(.038,.037),(.148,.027),(.166,.007),(.143,-.021),(.062,-.038)]
            prism(p,[(s*u,v) for u,v in shape],-.018,.012,'graphite')
            prism(p,[(s*u,v) for u,v in [(.05,-.026),(.141,-.014),(.147,-.022),(.052,-.042)]],
                  -.005,.015,'metal')
            plate(p,(s*.098,.002,.017),(.072,.042,.014),'black',.48,.003,12)
            for j in range(3):
                x=s*(.081+j*.016)
                p.box((x,.002,.019),(.012,.021,.004),'grid')
                p.face(oval(x,.006,.0215,.0035,.0016,6),'mark',NORMAL)
            if sport:
                plate(p,(s*.131,.045,-.041),(.034,.088,.013),'alloy',.55,.003,12)
                p.box((s*.131,.069,-.032),(.014,.002,.002),'black')
                if s>0:
                    p.box((s*.131,.069,-.031),(.002,.012,.002),'black')
    if classic:
        prism(p,[(-.01,-.161),(.01,-.161),(.023,-.035),(-.023,-.035)],-.011,.012,'metal')
    else:
        for s in (-1,1):
            prism(p,[(s*u,v) for u,v in [(.009,-.151),(.028,-.162),(.052,-.046),(.017,-.031)]],
                  -.015,.014,'graphite')
            prism(p,[(s*u,v) for u,v in [(.004,-.137),(.016,-.14),(.032,-.06),(.019,-.055)]],
                  .008,.016,'metal' if not sport else 'accent')
    power=1 if classic else .47 if heavy else .76
    width=.116 if classic else .158
    plate(p,(0,-.006,.031),(width+.009,.122,.069),'metal' if classic else 'black',power,.007,24)
    plate(p,(0,-.005,.039),(width,.113,.024),'ink' if classic else 'grip',power,.006,24)
    p.face(oval(0,0,.040,.031,.029,20),'seal',NORMAL)
    band(p,0,0,.041,.030,.002,0,TAU,24,'accent' if sport else 'metal')
    # A small wave motif shared by the four wheel families.
    for j in range(2):
        line=[(-.019,.002),(-.007,.012),(.006,.003),(.019,.011)]
        for (x,y),(u,v) in zip(line,line[1:]):
            h=j*.010
            p.face([(x,y-h,.042),(u,v-h,.042),(u,v-h-.005,.042),(x,y-h-.005,.042)],
                   'mark' if not classic else 'chrome',NORMAL)
    # Transform the complete wheel once. Its origin remains the steering socket.
    p.verts=[(x,-(.934583*(-d)-.355745*y),.934583*y+.355745*(-d)) for x,d,y in p.verts]
    p.build()


def cluster(model, family):
    """Paired recessed speed and fuel instruments with a shared brow."""
    classic=family=='Classic'
    sport=family=='Sport'
    p=model.part('Instruments • upper surround and bezel',0,'driver')
    lit=model.part('Instruments • etched scales',4,'driver')
    # The pointer rotates at Z=0. Leave a gap on both sides of this plane.
    plate(p,(0,-.031,-.025),(.412,.187,.148),'dash',.38,.009,20)
    for side in (-1,1):
        x=side*.087
        for z,r,mat in [(-.016,.083,'metal' if classic else 'black'),
                        (-.011,.078,'alloy'),(-.007,.074,'ink')]:
            plate(p,(x,0,z),(r*2,r*2,.011),mat,1,.0027,28)
        band(lit,x,0,-.0059,.068,.002,.5*pi-2.16,.5*pi+2.16,32,'thread')
        for j in range(29):
            t=j/28
            a=.5*pi+2.16-t*4.32
            danger=(side==1 and t<.16) or (side==-1 and t>.83)
            width=.004 if j%4==0 else .0017
            r=.050 if j%4==0 else .058
            def tick(radius,w):
                return (x+radius*cos(a)+w*sin(a),radius*sin(a)-w*cos(a),-.0045)
            lit.face([tick(.066,-width/2),tick(.066,width/2),tick(r,width/2),tick(r,-width/2)],
                     'red' if danger else 'mark' if j%4==0 else 'metal',NORMAL)
        if side<0:
            # Graduated speed arc with a red band above 115 mph.
            band(lit,x,0,-.004,.071,.004,-.59,.19,9,'red')
        else:
            band(lit,x,0,-.004,.071,.004,3.04,3.73,8,'red')
            # E and F at either end of the fuel gauge.
            for s in (-1,1):
                for u,v,w,h in [(0,0,.0026,.014),(.004,.0058,.01,.0024),
                              (.004,0,.009,.0024)]+([(.004,-.0058,.01,.0024)] if s<0 else []):
                    cx,cy=x+s*.050+u-.005,-.051+v
                    lit.face([(cx+i*w,cy+j*h,-.003) for i,j in [(-.5,-.5),(.5,-.5),
                             (.5,.5),(-.5,.5)]],'mark',NORMAL)
        # Recess the faces behind a hood. The lower return stays open
        # so that a driver looking down can read all the markings.
        for j in range(18):
            a=pi*j/18
            b=pi*(j+1)/18
            def shell(t,z,r):
                return (x+cos(t)*r,sin(t)*r,z+.029*sin(t))
            for r,s,z,t,col in [(.079,.083,-.088,.014,'black'),(.083,.09,.014,.014,'metal' if classic else 'dash'),
                              (.09,.095,.014,-.046,'dash')]:
                p.face([shell(a,z,r),shell(b,z,r),shell(b,t,s),shell(a,t,s)],col)
    for j in range(3):
        p.box((-.004+j*.004,-.067,-.015),(.002,.014,.004),'accent' if sport else 'metal')
    p.build()
    lit.build()


def grille(p,x,y,w,h,z):
    plate(p,(x,y,z),(w,h,.028),'metal',.4,.004,12)
    plate(p,(x,y,z+.002),(w-.009,h-.009,.018),'inlet',.4,.002,12)
    for j in (-1,0,1):
        p.box((x,y+j*h*.193,z+.004),(w-.026,.004,.005),'grid')
    p.box((x+.017,y,z+.008),(.027,.01,.006),'chrome')


def console(model,family):
    p=model.part('Centre stack • trim and grilles',0,'driver')
    lit=model.part('Centre stack • ambient inlay',4,'driver')
    classic=family=='Classic'
    sport=family=='Sport'
    # The live speed panel has its own bezel. Mount the digits on the
    # glass, clear of the needle plane and all edges of the trim.
    plate(p,(0,-.065,-.01),(.362,.264,.113),'dash',.37,.009,20)
    plate(p,(0,-.041,-.005),(.321,.183,.015),'metal' if classic else 'black',.32,.004,16)
    plate(p,(0,-.041,.002),(.302,.163,.014),'ink',.31,.004,16)
    # Route a shallow crease into the passenger side for vents and trim.
    display,lift=DISPLAYS[family]
    span=.768-display-.174
    for x,w in [(-.712-display,.127),(.174+span*.5,span)]:
        plate(p,(x,-.09-lift,-.007),(w,.108,.091),'dash' if classic else 'seal',.23,.006,12)
        if x>0:
            grille(p,x+.19*w,-.083-lift,.455*w,.073,-.001)
            grille(p,x-.32*w,-.083-lift,.24*w,.073,-.001)
            for j in (-1,0,1):
                p.box((x-.12*w+.011*j,-.079-lift,-.002),(.006,.034,.011),'chrome' if classic else 'metal')
        else:
            grille(p,x,-.087-lift,.115,.078,-.001)
        p.box((x,-.151-lift,-.011),(w,.022,.031),'grip')
        lit.box((x,-.149-lift,.005),(w-.009,.004,.002),'accent')
    for j in range(4):
        x=-.054+j*.036
        plate(p,(x,-.16,.004),(.031,.023,.011),'grid',.41,.002,8)
        p.box((x,-.16,.005),(.012,.003,.002),'mark')
    for s in (-1,1):
        for r,z,mat in [(.023,.003,'alloy'),(.018,.01,'black')]:
            plate(p,(s*.118,-.162,z),(2*r,2*r,.016),mat,1,.003,14)
        p.box((s*.118,-.151,.011),(.003,.008,.002),'mark')
    # Thin bezel accents framing real-time readouts.
    lit.box((0,-.107,.0032),(.23,.003,.001),'accent')
    for side in (-1,1):
        p.box((side*.17,-.218,-.033),(.018,.103,.045),'dash' if sport else 'metal')
    p.build()
    lit.build()


def cockpit_library(palette,library):
    result=[]
    for family,colors in STYLES.items():
        accent,dash,grip,mark,thread=colors
        local=dict(palette,accent=accent,dash=dash,grip=grip,mark=mark,thread=thread,
                   ink='#10181e' if family!='Classic' else '#241d18')
        for name,build in [('Wheel',wheel),('Cluster',cluster),('Console',console)]:
            module=Model(family+name,(0,0,0),local,library)
            build(module,family)
            result.append(module)
    return result


def add_preview(shell, meter, style):
    """Calibrate one instrument set per style against the in-game display."""
    import bpy
    from mathutils import Vector
    from studio import xyz
    scene=bpy.context.scene
    scene.render.fps=24
    scene.frame_start=1
    scene.frame_end=97
    tall=style in ('suv','van')
    sport=style in ('sport','coupe')
    x=-.47 if tall else -.425
    y=-.095 if sport else .25 if tall else .035
    z=.065 if sport else -.08
    dash=shell.meta['front']+.41
    belt=shell.meta['belt']
    _,display_x,display_y,_=shell.meta['mounts'][2]
    def at(u,v,d):
        return Vector(xyz(tuple(a+b for a,b in zip(shell.offset,(u,v,d)))))
    def copy(source,location):
        obj=source.copy()
        obj.location=location
        obj['display_only']=True
        shell.collection.objects.link(obj)
        return obj
    wheel=next(obj for obj in shell.collection.objects if obj.get('library')==shell.meta['cabin']+'Wheel')
    wheel.rotation_mode='AXIS_ANGLE'
    for frame,angle in [(1,0),(25,-.75),(49,0),(73,.75),(97,0)]:
        wheel.rotation_axis_angle=(angle,0,-.934583,.355745)
        wheel.keyframe_insert(data_path='rotation_axis_angle',index=0,frame=frame,group='Turn')
    mph=[round(46.5*(1-cos(TAU*k/96))) for k in range(97)]
    strips=[0x3f,0x06,0x5b,0x4f,0x66,0x6d,0x7d,0x07,0x7f,0x6f]
    for part in meter.objects:
        mode=part['variants']
        if mode=='sweep':
            speed=copy(part,at(x-.087,belt,dash))
            fuel=copy(part,at(x+.087,belt,dash))
            fuel.rotation_euler.y=(.62-.5)*4.32
            for frame,value in enumerate(mph,1):
                speed.rotation_euler.y=(value/140-.5)*4.32
                speed.keyframe_insert(data_path='rotation_euler',index=1,frame=frame,group='Speed')
        elif mode=='mph':
            copy(part,at(display_x+.100,display_y-.055,dash+.006))
        else:
            flag=1<<int(mode[1:])
            for n in range(2):
                bit=copy(part,at(display_x+.026-n*.053,display_y-.038,dash+.006))
                prev=None
                for frame,speed in enumerate(mph,1):
                    off=(n and speed<10) or not (strips[(speed//(10**n))%10]&flag)
                    if off!=prev:
                        bit.hide_render=bit.hide_viewport=off
                        for key in ('hide_render','hide_viewport'):
                            bit.keyframe_insert(data_path=key,frame=frame,group='Speed')
                    prev=off
    name='Driver · '+shell.meta['cabin']+' · '+shell.key
    eye=bpy.data.objects.new(name,bpy.data.cameras.new(name))
    shell.collection.objects.link(eye)
    eye.data.clip_start=.06
    eye.data.lens=22
    eye.data.display_size=.055
    eye.location=at(x,y+1.254,z+.022)
    eye.rotation_euler=(at(x+.073,belt+.083,dash)-eye.location).to_track_quat('-Z','Y').to_euler()
    # Small pools of colour come from the instruments, not the studio lamps.
    node=bpy.data.lights.new(name+' • instrument light','POINT')
    node.energy=1.35
    node.color=(.52,.83,1.)
    node.shadow_soft_size=.136
    lamp=bpy.data.objects.new(node.name,node)
    lamp.location=at(x+.114,belt+.091,dash+.117)
    shell.collection.objects.link(lamp)
    scene.frame_set(1)
