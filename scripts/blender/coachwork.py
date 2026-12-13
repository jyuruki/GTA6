"""Body-specific coachwork, service liveries and a shared studio for Bayline."""
from math import pi, sin, cos
import bpy
from mathutils import Vector
from studio import TAU, Model, section, xyz, material

OPEN={'Fiore','Duval'}


def coachwork(model,spec,panel,skirt,head,tail,low=False):
    style,nose,belt,roof,rake,last,back,_,_,family,_=spec
    key=model.key[:-2] if low else model.key
    big=style in ('van','suv')
    sport=style in ('sport','coupe')
    w=1.07 if big else 1.06 if sport else 1
    half=2.47 if big else 2.31 if sport else 2.365
    turn=model.part('Amber indicators',31)
    for s in [-1,1]:
        for end,y in [(-1,nose-.177),(1,belt-.245)]:
            x=.75 if end==-1 else .67
            z=end*(half+(.021 if low else .083))
            turn.face([(s*(x+u),y+v,z) for u,v in [(-.116,-.014),(.092,-.014),(.1,.014),(-.121,.014)]],
                      'amber',(0,0,end))
    turn.build()
    if key=='Fiore':
        # Two tapered fairings behind the seats, stropped to a vented deck.
        for s in [-1,1]:
            x=s*.433
            rings=[section(x,y,z,r,d,6 if low else 14,power=.77) for y,z,r,d in
                   [(belt+.018,1.284,.286,.677),(belt+.142,1.154,.265,.55),
                    (belt+.351,.927,.207,.293),(belt+.465,.761,.117,.093)]]
            if low:
                panel.loft([rings[0],rings[-1]],'paint')
            else:
                panel.loft(rings,'paint')
                skirt.pipe([(x-.186,belt+.08,.592),(x-.169,belt+.384,.592),
                            (x-.101,belt+.481,.611),(x+.094,belt+.481,.611),
                            (x+.175,belt+.379,.592),(x+.182,belt+.08,.592)],.034,'graphite',8)
                skirt.box((x,belt+.269,.562),(.272,.162,.048),'black')
                for i in range(4):
                    skirt.box((x,belt+.078,1.861+i*.067),(.524-i*.04,.032,.031),'inlet')
    if key=='Fronda':
        # Long swept shoulders above two triangular intakes.
        for s in [-1,1]:
            def side(poly,color):
                panel.face([(s*x,y,z) for x,y,z in poly],color,(s,.4,0))
            side([(.668,roof,.164),(.948,belt+.099,1.675),(.806,belt+.058,.914)],'paint')
            side([(.668,roof,.164),(.948,belt+.099,1.675),(.541,belt+.098,1.39)],'shade')
            if not low:
                for j in range(5):
                    skirt.box((s*.327,belt+.089,1.278+.084*j),(.44+j*.073,.027,.055),'inlet')
                skirt.pipe([(s*.935,.384,.286),(s*1.026,.656,.87),(s*1.045,.823,1.038)],.053,'carbon',6)
                side([(.993,.386,.392),(1.041,.741,.973),(1.062,.841,.747),(1.023,.768,.476)],'inlet')
                side([(1.043,.677,.868),(1.045,.703,.899),(1.059,.824,.627),(1.053,.833,.587)],'chrome')
                skirt.pipe([(s*.95,.268,-.873),(s*1.025,.24,-.063),(s*1.056,.344,.877)],.052,'graphite',7)
    if key=='Duval':
        # Folded canvas top, chromed waist and two leather backrests.
        skirt.loft([section(0,belt+.018,1.174,.882,.243,10,power=.48),
                    section(0,belt+.138,1.189,.841,.209,10,power=.48)],'seat')
        if not low:
            for s in [-1,1]:
                skirt.pipe([(s*.826,belt+.062,.315),(s*.859,belt+.122,1.131),
                            (s*.788,belt+.116,1.363)],.026,'chrome',8)
                skirt.pipe([(s*.73,belt+.157,1.05),(s*.71,belt+.157,1.359)],.035,'metal',7)
                skirt.pipe([(s*.797,.285,-.831),(s*.927,.277,.064),(s*.815,.281,.887)],.027,'chrome',8)
                skirt.box((s*.575,nose-.28,-half-.078),(.524,.046,.036),'chrome')
            for i in range(3):
                skirt.pipe([(-.75,belt+.143,1.101+.071*i),(0,belt+.164,1.101+.071*i),
                             (.75,belt+.143,1.101+.071*i)],.016,'emboss',7)
    if key=='Calusa':
        # A wood-inlaid estate with slim chrome rails and a two-piece tailgate.
        for s in [-1,1]:
            if low:
                panel.face([(s*.996,.626,-.75),(s*.981,.806,-.741),(s*.985,.806,.817),(s*1.003,.627,.817)],'seat',(s,0,0))
                continue
            door=model.part('Door inlay',34)
            for start,end,part in [(-.916,.312,door),(.334,.849,panel)]:
                def band(y,h,col):
                    points=[(s*x,y+u,z) for z in (start,end) for x,u in
                            [(.992 if z>.4 or z<-.55 else .975,0),(.994 if z>.4 or z<-.55 else .977,h)]]
                    part.face([points[k] for k in (0,1,3,2)],col,(s,0,0))
                band(.623,.015,'chrome')
                band(.638,.077,'#985935')
                band(.715,.102,'#ab6a43')
                band(.817,.011,'chrome')
            door.build()
            skirt.pipe([(s*.833,belt+.033,1.159),(s*.719,roof+.004,1.256)],.031,'chrome',7)
            skirt.pipe([(s*.639,1.113,2.057),(s*.446,1.113,2.057)],.024,'chrome',7)
        if not low:
            skirt.box((0,1.509,1.895),(1.54,.036,.138),'chrome')
    if key=='Mesa':
        # External spare with pressed steel centre and a hard rear carrier.
        n=10 if low else 20
        z=2.204
        skirt.pipe([(0,1.261,z),(0,1.261,z+.286)],.458,'rubber',n,axis=(0,1,0))
        skirt.pipe([(0,1.261,z+.287),(0,1.261,z+.318)],.279,'metal',n,axis=(0,1,0))
        if not low:
            skirt.box((0,1.274,2.012),(.188,.909,.446),'graphite')
            skirt.pipe([(0,1.261,z+.319),(0,1.261,z+.362)],.141,'graphite',14,axis=(0,1,0))
            for i in range(6):
                x=.214*cos(i*TAU/6)
                y=1.261+.214*sin(i*TAU/6)
                skirt.pipe([(x,y,z+.319),(x,y,z+.323)],.045,'black',9,axis=(0,1,0))
            for i in range(28):
                x=.452*cos(i*TAU/28)
                y=1.261+.452*sin(i*TAU/28)
                skirt.pipe([(x,y,z+.022),(x,y,z+.268)],.021,'sidewall',5,axis=(0,1,0))
            for s in [-1,1]:
                skirt.pipe([(s*.818,.389,-2.53),(s*.826,.538,-2.599),
                             (s*.601,.72,-2.599),(s*.45,.721,-2.592)],.047,'metal',8)
                skirt.pipe([(s*1.013,.34,-.916),(s*1.108,.303,-.71),
                             (s*1.108,.303,.701),(s*.978,.336,.879)],.051,'metal',8)
    if key=='Cabana':
        # Raised pop roof with a warm tent insert and a moulded cap.
        for a,b,color in [((.06,.775,1.293),(.365,.712,1.206),'#ca834d'),
                          ((.362,.768,1.246),(.459,.695,1.167),'#f8e9cc')]:
            panel.loft([section(0,roof+y,.551,x,z,8 if low else 16,power=.43) for y,x,z in (a,b)],color)
        if not low:
            for s in [-1,1]:
                for pos in (.725,1.743):
                    skirt.pipe([(s*.915,belt+.032,pos),(s*.895,roof,pos)],.029,'#f5e4c8',7)
                skirt.pipe([(s*.792,roof+.062,-.848),(s*.792,roof+.062,1.903)],.042,'#f5e4c8',7)
                skirt.face([(s*.781,roof+.126,-.17),(s*.746,roof+.324,-.132),
                             (s*.746,roof+.324,1.086),(s*.781,roof+.126,1.207)],'tint',(s,0,0))
                skirt.pipe([(s*.695,roof+.021,-1.111),(s*.678,roof+.073,-1.401)],.025,'seal',7)
            panel.box((0,roof+.1,-1.302),(1.681,.039,.386),'#f4e1b1')


# Small enamel letterforms drawn as continuous strips, mounted on a single
# backing. Keep lettering off moving seams and below the top brake lights.
CAPS={
    'H':'101101111101101','A':'010101111101101','B':'110101110101110','C':'111100100100111',
    'D':'110101101101110','E':'111100110100111','I':'111010010010111',
    'L':'100100100100111','M':'101111101101101','N':'101111111101101',
    'O':'111101101101111','P':'111101111100100','R':'110101110101101',
    'S':'111100111001111','T':'111010010010010','W':'101101101111101',
    'X':'101101010101101','Y':'101101010010010'
}


def script(part,word,project,size,color):
    for k,char in enumerate(word):
        glyph=CAPS[char]
        start=(4*k-2*len(word)+.5)*size
        for row in range(5):
            col=0
            while col<3:
                if glyph[row*3+col]=='0':
                    col+=1
                    continue
                first=col
                while col<3 and glyph[row*3+col]=='1':
                    col+=1
                part.face([project(start+x*size,(2.5-y)*size)
                           for x,y in [(first,row),(col,row),(col,row+1),(first,row+1)]],color)


def service_car(model,taxi,low):
    y=(1.55 if taxi else 1.51)+.085
    body=model.part('Meter and enamel' if taxi else 'Beacon housing')
    doors=model.part('Door lettering',34 if not low else 1)
    if taxi:
        sign=model.part('For hire',4)
        body.box((0,y+.022,.089),(.791,.066,.347),'seal')
        sign.loft([section(0,y+h,.084,w,d,8 if low else 16,power=.41)
                   for w,h,d in [(.376,.053,.145),(.318,.241,.089)]],'#ffda70')
        if not low:
            for face in [-1,1]:
                script(body,'TAXI',lambda a,b:(a*face,y+.143+b,.084+face*(.133-b*.293)),.028,'black')
        sign.build()
    else:
        beacon(model,body,y,.087,low)
    for s in [-1,1]:
        def door(u,v,bias=0):
            return (s*(.977+.028*v+.032*u*u+bias),.70+v,-.278+u)
        def mark(points,col,bias=0):
            doors.face([door(u,v,bias) for u,v in points],col,(s,0,0))
        if low:
            mark([(-.588,-.347),(-.588,.156),(.588,.156),(.588,-.347)],'paint' if taxi else '#ebeadd',.018)
            mark([(-.583,-.061),(-.583,.058),(.581,.058),(.581,-.061)],'black' if taxi else '#264963',.024)
        elif taxi:
            for i in range(14):
                u=-.568+i*.079
                for j in range(2):
                    v=-.059+j*.071
                    mark([(u,v),(u+.079,v),(u+.079,v+.071),(u,v+.071)],'black' if (i+j)%2 else '#fff2d2')
        else:
            for a,b in [(-.627,-.264),(-.264,.183),(.183,.558)]:
                for v,t,col in [(-.206,-.185,'#c59646'),(-.185,-.121,'#203d56'),(-.121,-.104,'#d7af64')]:
                    mark([(a,v),(a,t),(b,t),(b,v)],col)
            # Double keyline, five-point local crest and the precinct wordmark.
            for size,col,h in [(1,'#223749',.006),(.858,'#e3b756',.013),(.63,'#213e58',.020)]:
                mark([(-.362+a*size,.005+b*size) for a,b in
                      [(-.136,.116),(0,.147),(.136,.116),(.103,-.039),(0,-.167),(-.099,-.039)]],col,h)
            script(doors,'POLICE',lambda a,b:door(.099-s*a,b+.006,.013),.024,'#19364b')
    body.build()
    doors.build()


def beacon(model,body,y,z,low):
    body.box((0,y+.031,z),(1.32,.062,.28),'seal')
    for s in [-1,1]:
        wing=model.part('Left flash modules' if s<0 else 'Right flash modules',6 if s<0 else 7)
        x=.35*s
        color='#e93546' if s<0 else '#438bec'
        if low:
            wing.box((x,y+.107,z),(.606,.107,.276),color)
        else:
            for j in range(4):
                x=(.115+j*.151)*s
                wing.box((x,y+.10,z),(.139,.079,.262),color)
                body.box((x,y+.145,z),(.143,.012,.269),'metal')
            body.box((0,y+.095,z),(.063,.088,.261),'graphite')
        wing.build()


def coach_box(model,kind,low):
    body=model.part('Moulded coach back',1)
    details=model.part('Signwriting and door furniture')
    medic=kind=='ambulance'
    post=kind=='parcel'
    base,accent,gold,marking= {
        'ambulance':('#eff0e3','#b63f32','#efb649','MEDIC'),
        'parcel':('#c69865','#554135','#ffdfaa','BAYLINE'),
        'swat':('#33464d','#202b34','#a4bfbd','SWAT')
    }[kind]
    y=2.421 if medic else 2.336 if post else 2.144
    # Above the rear axle. The relieved bottom sits on the cab chassis.
    body.loft([section(0,h,1.391,w,d,8 if low else 16,power=.245) for h,w,d in
               [(1.007,1.014,1.037),(1.196,1.054,1.068),(y-.076,1.054,1.068),(y,.988,1.014)]],base)
    if not post:
        beacon(model,details,2.177,-.475,low)
    for s in [-1,1]:
        def line(a,b,z1,z2,col,bias=.004):
            x=(1.054+bias)*s
            details.face([(x,a,z1),(x,a,z2),(x,b,z2),(x,b,z1)],col,(s,0,0))
        line(1.238,1.376,.449,2.322,accent)
        if not low:
            line(1.39,1.435,.449,2.322,gold)
            line(1.159,1.21,.459,2.295,accent)
            for z in [.55,2.244]:
                details.box((1.047*s,(y+1.43)*.5,z),(.034,y-1.54,.031),'metal')
                if not post:
                    module=model.part('Corner marker',6 if s<0 else 7)
                    module.box((s*1.065,y-.162,z),(.037,.102,.241),'#f35c52' if s<0 else '#5da4ea')
                    module.build()
            if medic:
                # A blue star with open arms on both faces of the box.
                for i in range(3):
                    a=pi*i/3
                    x=1.069+i*.002
                    details.face([(s*x,1.858+u*cos(a)-v*sin(a),1.381+u*sin(a)+v*cos(a))
                                  for u,v in [(-.278,-.068),(.278,-.068),(.278,.068),(-.278,.068)]],'#337791',(s,0,0))
            else:
                script(details,marking,lambda a,b:(s*1.071,1.782+b,1.382-s*a),.045,accent if post else gold)
            details.box((s*.491,1.633,2.462),(.931,y-1.263,.024),accent)
            details.box((s*.491,1.637,2.482),(.886,y-1.307,.025),base)
            if not post:
                details.box((s*.491,1.798,2.503),(.741,.294,.021),'seal')
                details.box((s*.491,1.798,2.521),(.702,.253,.018),'tint')
            else:
                details.box((s*.491,1.758,2.506),(.862,.159,.017),accent)
            for h in [1.289,1.965]:
                details.box((s*.912,h,2.509),(.095,.043,.029),'metal')
            details.box((s*.169,1.484,2.523),(.175,.057,.041),'graphite')
            details.box((s*.169,1.487,2.545),(.168,.024,.017),'chrome')
    if not low:
        # Rear door backs do not run through the printed surface.
        details.box((0,y-.14,2.501),(.883,.171,.026),accent)
        script(details,marking,lambda a,b:(a,y-.14+b,2.521),.024,'#fcf4d4')
    body.build()
    details.build()


def fleet_models(palette,library):
    items=[]
    for name in ['taxi','patrol','ambulance','parcel','swat']:
        for low in [False,True]:
            model=Model(name+('Lo' if low else ''),(0,0,0),palette,library)
            if name in ('taxi','patrol'):
                service_car(model,name=='taxi',low)
            else:
                coach_box(model,name,low)
            items.append(model)
    return items


def fleet_instances(options):
    # Named instances are excluded from the packed library. Each is editable
    # without moving a door or wheel on its source body.
    row=bpy.data.collections.new('Service row')
    bpy.context.scene.collection.children.link(row)
    for i,(key,base,finish) in enumerate([
            ('taxi','Palm','#f7b338'),('patrol','Ocean','#25374a'),
            ('swat','Relay','#35464d'),('ambulance','Relay','#eee9db'),
            ('parcel','Relay','#bd966d')]):
        layer=bpy.data.collections.new('Display • '+key)
        row.children.link(layer)
        model=options[base]
        pos=Vector(xyz(((i-2)*3.61,0,2.5*6.27)))
        for obj in list(model.collection.objects)+options[key].objects:
            show=obj.copy()
            layer.objects.link(show)
            show.location=pos+(obj.location-Vector(xyz(model.offset)) if obj.name in model.collection.objects else Vector())
            show['display_only']=True
            for slot in show.material_slots:
                surface=slot.material.name.rsplit(' / ',1)[-1]
                if surface in ('paint','shade'):
                    slot.link='OBJECT'
                    cream=key=='patrol' and obj.get('joint')==34
                    slot.material=material('Service enamel / '+('cream' if cream else key),
                                           '#ebeadd' if cream else finish)


def finish_panels(mesh):
    # Preserve the folds between independent materials and strong
    # geometric creases. Within a panel, use Blender's split normals
    # to keep broad highlights continuous across the rolled shoulder.
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    mesh.set_sharp_from_angle(angle=.97)
    slots = {}
    loops = mesh.loops
    for face in mesh.polygons:
        key = face.material_index
        for i in face.loop_indices:
            edge = loops[i].edge_index
            if slots.setdefault(edge, key) != key:
                mesh.edges[edge].use_edge_sharp = True
    mesh.update()


def studio_floor():
    from actors import studio
    camera,orient=studio()
    scene=bpy.context.scene
    scene.render.resolution_x=1800
    scene.render.resolution_y=1800
    scene.render.resolution_percentage=100
    scene.cycles.samples=24
    camera.data.type='ORTHO'
    camera.data.ortho_scale=39.3
    camera.location=xyz((-8,36,-17.6))
    camera.rotation_euler=(Vector(xyz((0,.7,3.14)))-camera.location).to_track_quat('-Z','Y').to_euler()
    for lamp in [obj for obj in scene.objects if obj.type=='LIGHT']:
        lamp.location*=6.4
        lamp.data.energy*=45
        lamp.data.size*=5.5
    polished=set()
    for obj in scene.objects:
        if obj.type!='MESH':
            continue
        if obj.name=='Backdrop':
            obj.scale=(4,4,1)
        elif obj.get('library') and obj.data not in polished:
            finish_panels(obj.data)
            polished.add(obj.data)
    for mat in bpy.data.materials:
        if ' / ' not in mat.name or not mat.use_nodes:
            continue
        p=mat.node_tree.nodes.get('Principled BSDF')
        if not p:
            continue
        slot=mat.name.rsplit(' / ',1)[-1]
        if slot in ('glass','tint'):
            p.inputs['Alpha'].default_value=.52 if slot=='glass' else .7
            p.inputs['Roughness'].default_value=.18
        if slot in ('paint','shade','alloy','metal','chrome') or 'Service enamel' in mat.name:
            p.inputs['Metallic'].default_value=.39
            p.inputs['Roughness'].default_value=.27
            p.inputs['Coat Weight'].default_value=.41
    scene.view_settings.look='AgX - Medium High Contrast'


def instruments(palette,library):
    # One calibrated pointer, one seven-segment digit and two labels.
    # The browser sets their positions on the dash of the current car.
    cyan='#bbf7f3'
    module=Model('Meter',(0,0,0),palette,library)
    arm=module.part('Gauge pointer',4,'sweep')
    arm.face([(-.004,-.013,0),(.004,-.013,0),(.001,.058,0),(-.001,.058,0)],'#fd7b5a',(0,0,1))
    arm.face([(.009*cos(TAU*j/10),.009*sin(TAU*j/10),.002) for j in range(10)],'metal',(0,0,1))
    arm.build()
    for i,(x,y,w,h) in enumerate([(0,.037,.034,.008),(.018,.018,.008,.031),(.018,-.018,.008,.031),
                                  (0,-.037,.034,.008),(-.018,-.018,.008,.031),(-.018,.018,.008,.031),(0,0,.034,.008)]):
        part=module.part('Segment '+str(i+1),4,'s'+str(i))
        part.face([(x+a*w,y+b*h,0) for a,b in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]],cyan,(0,0,1))
        part.build()
    units=module.part('MPH marking',4,'mph')
    script(units,'MPH',lambda a,b:(a,b,0),.0055,'#ffc56c')
    units.build()
    return module
