"""Bayline natural history collection. Model in metres, nose to +Z."""
from math import sin,cos,pi
from mathutils import Vector
from studio import Model,TAU,blend,section
import bmesh

CATS={'floridaPanther','bobcat'}
DEER='whiteTailedDeer'
REPTILES={'americanAlligator','americanCrocodile','greenAnole','broadHeadedSkink'}
SHELLS={'gopherTortoise','easternBoxTurtle','floridaSoftshell','loggerheadTurtle'}


def tone(col,amount):
    return '#'+''.join('%02x'%max(0,min(255,round(int(col[i:i+2],16)*amount))) for i in (1,3,5))


def ring_z(x,y,z,w,h,n):
    return [(x+cos(k*TAU/n)*w,y-sin(k*TAU/n)*h,z) for k in range(n)]


def volume(part,p,r,col,n,h):
    x,y,z=p
    w,v,d=r
    rings=[]
    for j in range(h+1):
        a=j*pi/h
        rings.append(ring_z(x,y,z-d*cos(a),w*sin(a),v*sin(a),n))
    part.loft(rings,col,False)


def interpolate(rows):
    # Interpolating spline so the silhouette still goes through the supplied
    # shoulder, knee or fluke. Do not shrink the wrist when the wing flexes.
    result=[]
    for i in range(len(rows)-1):
        a,b,c,d=rows[max(0,i-1)],rows[i],rows[i+1],rows[min(i+2,len(rows)-1)]
        result.append(b)
        result.append([tuple((-p+9*q+9*r-s)/16 for p,q,r,s in zip(*cols)) for cols in zip(a,b,c,d)])
    return result+[rows[-1]]


def sculpt_rings(part,item,high):
    rows,col=item['rows'],item['color']
    if high:
        # Swim cross-sections and upper legs support separate longitudinal
        # and transverse smoothing. Preserve both attachment rings.
        smoothed=[]
        for row in interpolate(rows):
            loop=[[p] for p in row[-1:]+row+row[:2]]
            smoothed.append([r[0] for r in interpolate(loop)[2:-3]])
        rows=smoothed
    if isinstance(col,list):
        shade=lambda j,i:col[(i//(2 if high else 1))%len(col)]
    else:
        shade=col
    part.loft(rows,shade,item['caps'])


def form(part,item,quality):
    p=item['p']
    r=item['radius']
    color=item['color']
    if quality==0:
        volume(part,p,r,color,4,2)
    elif quality==1:
        n=item['n']
        volume(part,p,r,color,n,4 if n<=6 else 5)
    else:
        n=12 if item['n']>=7 else 9
        volume(part,p,r,color,n,8 if n==12 else 6)


def tube(part,p,kind,level):
    a,b=Vector(p['a']),Vector(p['b'])
    start,end=p['radius']
    col=p['color']
    if level==0:
        part.pipe([a,b],[start,end],col,3,False)
        return
    if level==1:
        part.pipe([a,b],[start,end],col,p['n'],False)
        return
    # Tendons, ankle and pad. The extra ring prevents a sharp corner where
    # a walking leg flexes with respect to the shoulder.
    size=(b-a).length
    direction=(b-a).normalized()
    if kind=='shin':
        bend=Vector((0,0,.035*size))
        path=[a,blend(a,b,.18),Vector(blend(a,b,.59))+bend,blend(a,b,.90),b]
        part.pipe(path,[start*.85,start,start*.65,end*.88,end],col,8)
        volume(part,b,(end,end*1.25,end),col,7,4)
    elif kind=='paw':
        part.pipe([a,blend(a,b,.67),b],[start,start*.8,end*.85],col,8)
        pad=(b.x,b.y+.33*end,b.z+end*.12)
        part.oval(pad,(end*1.14,end*.75,end*1.33),col,9,4)
        for s in [-1,1]:
            part.oval((pad[0]+s*end*.48,pad[1],pad[2]+end*.82),
                      (end*.58,end*.64,end*.848),tone(col,.8),7,4)
    elif kind in ('tailBase','tailLink','coil','stock','fishTail'):
        part.pipe([a-direction*start*.32,blend(a,b,.42),b+direction*end*.31],
                  [start,start*.64+end*.43,end],col,9)
    else:
        n=10 if start>.04 else 7
        part.pipe([a-direction*start*.20,blend(a,b,.31),b+direction*end*.20],
                  [start*.96,(start*.74+end*.29),end],col,n)


def eye_pair(part,p,high,ident):
    x,y,z=p['p']
    r=p['radius']
    for s in [-1,1]:
        # Orient the pupils along a gentle forward cant.
        v=Vector((s*x,y,z))
        u=Vector((s*.64,0,-.77))
        d=Vector((s*.77,0,.64))
        if not high:
            part.face([v+u*r,v+Vector((0,r,0)),v-u*r,v-Vector((0,r,0))],p['color'],d)
            continue
        def arc(offset,radius,col,h=1):
            centre=v+d*(offset*r)
            part.face([centre+u*(radius*r*cos(k*TAU/12))+Vector((0,h*radius*r*sin(k*TAU/12),0))
                       for k in range(12)],col,d)
        arc(.47,1.46,'#504533',.92)
        arc(.53,1.03,'#d9a746' if ident in REPTILES else '#925930')
        arc(.60,.75,'#161e20')
        highlight=v+d*(.68*r)+u*(r*.19)+Vector((0,r*.34,0))
        part.face([highlight+(u*cos(t*TAU/6)+Vector((0,sin(t*TAU/6),0)))*(.237*r)
                   for t in range(6)],'#fff4dd',d)


def laminate(part,p,kind,level):
    pts,col=p['pts'],p['color']
    n=len(pts)
    if not level==2 or kind not in ('shoulder','wrist','fan','ear','flutter','rayWing','rayTip','flipperStroke','fluke','tailFin'):
        part.face(pts,col)
        return
    pts=list(map(Vector,pts))
    centre=sum(pts,Vector())/n
    normal=sum(((pt-centre).cross(pts[(k+1)%n]-centre) for k,pt in enumerate(pts)),Vector()).normalized()
    if not normal.length:
        part.face(pts,col)
        return
    if normal.y<0:normal.negate()
    radius=sum((p-centre).length for p in pts)/n
    mid=centre+normal*(radius*(.042 if kind=='flutter' else .095))
    # Two cambered faces meet at the leading edge. The central shafts
    # of primary feathers pick up a narrow highlight on the downstroke.
    back=centre-normal*(radius*.047)
    for k,a in enumerate(pts):
        b=pts[(k+1)%n]
        part.face([a,b,mid],tone(col,1.045 if k%2 else 1),normal)
        part.face([a,b,back],tone(col,.898),-normal)
    if kind in ('shoulder','wrist','fan','flutter') and n>=4:
        end=pts[n//2]
        mid+=normal*radius*.021
        tip=Vector(blend(end,mid,.13))
        cross=normal.cross(tip-mid).normalized()*radius*.031
        part.face([mid-cross,mid+cross,tip],tone(col,1.28),normal)


def trunk(part,p,ident):
    # Separate profiles for the croup, flank, lower ribs, brisket and withers.
    x,y,z=p['p']
    w,h,d=p['radius']
    col=p['color']
    slender=ident in CATS or ident in {'grayFox','coyote'}
    heavy=ident in {'wildBoar','floridaBlackBear'}
    deer=ident==DEER
    ring=[]
    for pos,radius,top,bottom in [
        (-.967,.254,.262,.263),(-.89,.607,.718,.645),(-.66,.921,.96,.842),
        (-.46,1,1.07,.82),(-.23,.87 if slender else .96,1,.59 if slender else .96),
        (0,.91 if slender else 1.02,.989,.912 if slender else 1.03),
        (.29,1.023,1.072,1.10),(.51,.965,1.294 if heavy else 1.164,1.13),
        (.72,.849,1.286 if heavy else 1.102,1.08),(.87,.59,.841,.777),(.962,.27,.468,.386)]:
        up=h*top
        down=h*bottom
        ring.append([(x+cos(i*TAU/16)*radius*w*(.94+.09*max(0,-sin(i*TAU/16))),
                      y-sin(i*TAU/16)*(down if i<8 else up),
                      z+pos*d) for i in range(16)])
    belly='#d6bea2' if deer else tone(col,1.11 if heavy else 1.24)
    def coat(k,i):
        if 2<i<5 and k<8:
            return belly
        if 2<=i<6 and k<8:
            return tone(col,1.07)
        if 9<i<14:
            return tone(col,.845 if ident in {'grayFox','coyote'} else .937)
        return col
    part.loft(ring,coat)
    for side in [-1,1]:
        if deer:
            part.oval((side*w*.512,y+h*.422,z-d*.763),(w*.263,h*.413,d*.169),'#d6c1a8',9,5)
        if ident=='bobcat':
            # Broken rosettes follow the three-dimensional coat.
            for k in (1,3,5,6,7,8):
                row=ring[k]
                for j in (0,1,15):
                    centre=Vector(row[j]).lerp(Vector(row[(j+1)%16]),.33+.22*sin(k+.87*j))
                    centre.x*=side
                    part.oval(centre,(.008,.014+.006*cos(j+k),.024+.006*sin(k)),'#5d4434',6,3)


def mammal_head(part,item,ident):
    x,y,z=item['p']
    w,h,d=item['radius']
    coat=item['color']
    bear=ident=='floridaBlackBear'
    deer=ident==DEER
    cat=ident in CATS
    dog=ident in {'coyote','grayFox'}
    rat=ident in {'raccoon','virginiaOpossum','nineBandedArmadillo'}
    # Carry the frontal plane into the nose rather than intersecting a sphere
    # with a second sphere. Flatten the cheeks above the jaw hinge.
    rows=[]
    for f,wide,top,base in [
        (-.932,.34,.34,.30),(-.74,.709,.782,.72),(-.43,.92,.941,.93),
        (-.11,1.034,1.003,1),(.16,.995,.98,.94),(.4,.907,.878,.818),
        (.615,.82,.725,.71),(.76,.704 if cat else .616,.548 if cat else .354,.623),
        (.93,.48,.298 if cat else .201,.532),(.997,.294,.142,.396)]:
        rows.append([(x+w*wide*cos(i*TAU/16),y-h*(base if i<8 else top)*sin(i*TAU/16),
                      z+d*f) for i in range(16)])
    def fur(k,i):
        if 1<i<6 and k>4:
            return '#d9c3a0' if cat else tone(coat,1.115)
        if i in (10,11,12,13) and k>5 and deer:
            return tone(coat,.89)
        return coat
    part.loft(rows,fur)
    for s in [-1,1]:
        if ident=='raccoon':
            part.oval((s*w*.731,y+h*.094,z+d*.527),(w*.336,h*.32,d*.379),'#353331',10,6,tilt=-.36*s)
        if dog or deer or cat or rat:
            start=(s*w*.93,y+h*.25,z+d*.26)
            mid=(s*w*.86,y+h*.395,z+d*.44)
            end=(s*w*.627,y+h*.342,z+d*.744)
            part.pipe([start,mid,end],[w*.046,w*.092,w*.029],
                      '#d5bda1' if deer or dog else tone(coat,1.24),7)
        if cat or dog:
            for i in range(3):
                start=(s*w*.643,y-h*(.231+.087*i),z+d*1.043)
                end=(s*w*(1.42-.104*i),y-h*(.14+.224*i),z+d*1.273)
                part.pipe([start,end], [w*.011,w*.004],'#f0dec3',4,False)
        if bear:
            part.oval((s*w*.72,y+h*.29,z+d*.652),(w*.169,h*.136,d*.202),tone(coat,1.28),9,4)


def mammal_neck(part,item,ident):
    a,b=Vector(item['a']),Vector(item['b'])
    r,s=item['radius']
    col=item['color']
    path=[a,blend(a,b,.237),blend(a,b,.54),blend(a,b,.734),b]
    if ident==DEER:
        path[1]=(path[1][0],path[1][1]+.003,path[1][2]-.04)
        path[2]=(path[2][0],path[2][1]+.034,path[2][2]-.095)
        path[3]=(path[3][0],path[3][1]+.022,path[3][2]-.04)
    part.pipe(path,[r*1.21,r*1.15,r*.89,s*.872,s*.88],col,13)
    if ident==DEER:
        part.pipe([(0,p[1]-.14,p[2]+.035) for p in path[1:]],
                  [.093,.068,.081,.079],'#dbbea1',10)


def wader_neck(part,segments,ident):
    a=segments[0]
    path=[a['a']]+[p['b'] for p in segments]
    radii=[a['radius'][0]]+[p['radius'][1] for p in segments]
    smooth=[r[0] for r in interpolate([[p] for p in path])]
    sizes=[r[0][0] for r in interpolate([[(v,)] for v in radii])]
    part.pipe(smooth,sizes,a['color'],11)
    if ident in {'greatBlueHeron','sandhillCrane','anhinga'}:
        part.pipe([(x,y,z+.935*r) for (x,y,z),r in zip(smooth,sizes)],
                  [.154*r for r in sizes],'#dfcfaa',6)


def shell(part,p,ident):
    x,y,z=p['p']
    w,h,d=p['radius']
    base=p['color']
    # More arch and a flatter plastron than a mammal's rib cage.
    rings=[]
    for radius,rise in [(.672,-.73),(.954,-.358),(1.034,-.087),(.99,.117),
                        (.88,.476),(.671,.792),(.326,.975),(.009,1.023)]:
        rings.append(section(x,y+rise*h,z,w*radius,d*radius,16,power=.903))
    def scute(j,k):
        if j<2:
            return tone(base,1.25)
        if j==2:
            return tone(base,.76)
        return tone(base,.91+.045*((j+(k//2))%4))
    part.loft(rings,scute)
    for n in range(0,16,2):
        points=[row[n] for row in rings[2:7]]
        part.pipe(points,w*.014,tone(base,.62),5,False)
    for row in rings[3:6:2]:
        part.pipe(row+row[:1],w*.014,tone(base,.63),5,False,axis=(0,1,0))


def gator(part,item,ident,body):
    x,y,z=item['p']
    w,h,d=item['radius']
    col=item['color']
    if body:
        profiles=[(-.96,.49),(-.76,.73),(-.56,.92),(-.37,1),(.02,1.06),
                  (.38,.96),(.57,.88),(.74,.738),(.916,.38)]
        rows=[]
        for t,r in profiles:
            rows.append([(x+w*r*cos(TAU*j/16),y-h*r*sin(TAU*j/16)*(.72 if j<8 else 1),
                          z+t*d) for j in range(16)])
        part.loft(rows,lambda k,i:tone(col,1.29) if i in (2,3,4,5) else col)
        for i in (9,11,13,15):
            for j in range(1,8):
                a,b=Vector(rows[j-1][i]),Vector(rows[j][i])
                c=(a+b)*.5
                c.y+=.049
                wide=Vector((.04,0,0))
                for k in [-1,1]:
                    part.face([a,c,b+wide*k],tone(col,.81 if k==1 else .95),(k,.95,0))
    else:
        scale=.61 if ident=='americanCrocodile' else .893
        for up in [-1,1]:
            rings=[]
            for t,wr,hr in [(-.87,.657,.557),(-.53,.921,.941),(-.264,1.1,1),
                            (.213,.913,.876),(.71,scale,.852),(.914,scale*.784,.63),(.983,.228,.338)]:
                rings.append(ring_z(x,y+h*(up*.47-.081),z+t*d,w*wr,h*.459*hr,12))
            part.loft(rings,col if up>0 else tone(col,1.25))
        for side in [-1,1]:
            part.oval((side*w*.49,y+.069,z+d*.739),(w*.203,.018,.039),tone(col,.71),7,4)


def bird_head(part,p,ident):
    x,y,z=p['p']
    w,h,d=p['radius']
    col=p['color']
    if ident in {'greatBlueHeron','woodStork','sandhillCrane','roseateSpoonbill','whiteIbis'}:
        crown='#5b666c' if ident=='greatBlueHeron' else '#913d35' if ident=='sandhillCrane' else tone(col,.935)
        part.oval((x,y+h*.789,z+d*.034),(w*.79,h*.316,d*.671),crown,9,5)
    for side in [-1,1]:
        if ident=='greatBlueHeron':
            part.pipe([(side*w*.89,y+h*.32,z+d*.313),(side*w*.87,y+h*.362,z-d*.616),
                       (side*w*.731,y+h*.218,z-d*2.36)],[h*.13,h*.165,.003],'#2b3538',7)
        if ident in {'osprey','baldEagle','barredOwl'}:
            part.pipe([(side*w*.823,y+h*.394,z+d*.279),(side*w*.772,y+h*.421,z+d*.639),
                       (side*w*.511,y+h*.341,z+d*.782)],[w*.041,w*.084,w*.068],tone(col,1.14),7)


def butterfly(part,p,ident):
    col=p['color']
    if ident not in {'monarch','zebraLongwing'} or len(p['pts'])<3:
        return
    a,b,c=map(Vector,p['pts'][:3])
    if max(a.x,b.x,c.x)-min(a.x,b.x,c.x)<.007:
        return
    for t in [.36,.65]:
        at=a.lerp(b,t).lerp(c,.23)
        at.y+=.0008
        part.face([at+Vector((.0015*cos(i*TAU/7),0,.0015*sin(i*TAU/7))) for i in range(7)],
                  '#f4e1ac' if col!='#f4e1ac' else '#675448',(0,1,0))


def seal(obj):
    # Remove any zero-area faces left where the tips of tiny feathers meet.
    bm=bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=.000001)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.calc_area()<1e-11],context='FACES')
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def animal(key,data,quality,folder,offset=(0,0,0)):
    ident=data['id']
    model=Model(key,offset,{},folder)
    joints=data['joints']
    model.meta={'rig':[[j['o'],j['parent'],j['channel']] for j in joints]}
    high=quality==2
    parts={}
    head_done=set()
    neck=False
    mammal=any(j['channel'][0]=='browse' for j in joints)
    carnivorous=ident in CATS or ident in {'grayFox','coyote'}
    head=None
    ears=set()
    for i,p in enumerate(data['pieces']):
        bone=p['bone']
        kind=joints[bone]['channel'][0] if bone!=-1 else 'body'
        if bone not in parts:
            parts[bone]=model.part(data['name']+' • '+kind,bone)
        part=parts[bone]
        shape=p['shape']
        if high:
            if mammal and i<2:
                if i==0:
                    trunk(part,p,ident)
                continue
            if i==0 and ident in SHELLS:
                shell(part,p,ident)
                continue
            if i in (0,2) and ident in {'americanAlligator','americanCrocodile'}:
                gator(part,p,ident,i==0)
                continue
            if mammal and kind=='browse' and shape=='taper' and not neck:
                mammal_neck(part,p,ident)
                neck=True
                continue
            if kind=='ear' and head and (carnivorous or ident==DEER):
                if bone not in ears:
                    pinna(part,head,joints[bone]['channel'][1],ident)
                    ears.add(bone)
                continue
            if carnivorous and head and kind=='browse':
                continue
            if kind in ('browse','rabbitHead') and shape=='volume' and kind not in head_done:
                head=p
                if carnivorous:
                    carnivore(part,p,ident)
                else:
                    mammal_head(part,p,ident)
                head_done.add(kind)
                continue
            if kind=='waderHead' and shape=='taper' and bone not in head_done:
                if not neck:
                    strokes=[]
                    for candidate in data['pieces'][i:]:
                        if candidate['shape']!='taper':
                            break
                        strokes.append(candidate)
                    wader_neck(part,strokes,ident)
                    neck=True
                continue
            if kind in ('waderHead','raptorHead') and shape=='volume' and bone not in head_done:
                bird_head(part,p,ident)
                head_done.add(bone)
        if shape=='volume':
            form(part,p,quality)
        elif shape=='taper':
            tube(part,p,kind,quality)
        elif shape=='plate':
            laminate(part,p,kind,quality)
            if high and kind=='flutter':
                butterfly(part,p,ident)
        elif shape=='rings':
            sculpt_rings(part,p,high)
        elif shape=='eyes':
            eye_pair(part,p,high,ident)
        else:
            raise ValueError(shape)
    for part in parts.values():
        obj=part.build()
        if obj:seal(obj)
    return model


# Forward-facing predators and long-faced canids use different facial blocks.
# Each socket, lid, lip and whisker root is part of the articulated head.
def carnivore(part,p,ident):
    w,h,d=p['radius']
    x,y,z=p['p']
    top=p['color']
    dog=ident not in CATS
    bob=ident=='bobcat'
    fox=ident=='grayFox'
    pale='#e4cfae' if bob else '#dfd0b5' if dog else '#ebd6af'
    shadow='#49352c' if dog else '#45312b'
    cheek='#ac633e' if fox else tone(top,.87)
    end=1.57 if dog else 1.295
    rows=[]
    # Width, brow arc and jaw depth form a snub, broad feline skull or a
    # long, fine fox muzzle with a pronounced stop.
    dimensions=[(-.98,.285,.368,.311),(-.76,.785,.782,.676),(-.5,.961,.925,.901),
                (-.21,1.038,.976,.994),(.107,1.088,.976,.963),
                (.32,1.064,.967,.927),(.56,.97,.843,.786),
                (.72,.795,.703,.709),(.812,.683,.479,.621),
                (.952,.516 if dog else .628,.198 if dog else .356,.567),
                (1.12 if dog else 1.063,.442 if dog else .492,.085 if dog else .14,.552),
                (end-.14,.317 if dog else .414,.024,.442),(end-.04,.215,.016,.329)]
    for f,r,up,down in dimensions:
        def profile(i):
            angle=TAU*i/20
            u=cos(angle)*(r*(.961 if sin(angle)<0 else 1.012))
            v=-sin(angle)*(down if i<10 else up)
            return (x+u*w,y+v*h,z+f*d)
        rows.append([profile(i) for i in range(20)])
    def shading(k,i):
        if 1<=i<=8 and k>6:
            return pale
        if dog and k>3 and i in (0,9):
            return cheek
        if bob and i in (0,9,10,19) and k in (3,5):return shadow
        if (13<=i<=16 and k>=7) or i in (12,17) and k>=5:
            return tone(top,.91)
        return top
    part.loft(rows,shading)
    for s in [-1,1]:
        def local(a,b,c):
            return Vector((x+s*a*w,y+b*h,z+c*d))
        def mask(outline,col):
            part.face([local(*q) for q in outline],col,(s,0,1))
        if not dog:
            part.oval(local(.267,-.323,1.04),(.378*w,.288*h,.296*d),pale,10,6)
            mask([(.98,-.24,.49),(.799,-.373,.678),(.499,-.46,.926),
                  (.614,-.48,.882),(.921,-.334,.646)],tone(top,.69))
        else:
            mask([(.851,.276,.694),(.402,.036,.939),(.408,-.081,.971),(.856,.002,.691)],shadow)
        if bob or fox:
            for k in range(3 if bob else 2):
                height=.093-.18*k
                tip=1.248-.096*k
                part.pipe([local(.794,height,.511),local(1.016,height-.106,.382),
                           local(tip,height-(.344 if bob else .214),.231)],
                          [w*.182,w*.132,.0008],pale if k else cheek,7)
        # Eyelid curves hug the orbital plane. The catchlight and iris sit
        # behind the upper lid and above the narrow lower rim.
        ctr=local(.529 if dog else .468,.213,.897 if dog else .938)
        tangent=Vector((s*.866,.211,-.453)).normalized()
        forward=Vector((s*.469,.109,.876)).normalized()
        up=Vector((-s*.119,.982,-.057)).normalized()
        unit=w*(.94 if dog else 1.04)
        def eye(a,b,t):
            return ctr+(tangent*a+up*b+forward*t)*unit
        arc=[(-.206,0),(-.143,.083),(-.035,.107),(.084,.098),(.197,.053),(.236,.026)]
        lower=[(.135,-.069),(.036,-.099),(-.083,-.096),(-.159,-.044)]
        for k,col,depth in [(1.28,shadow,.021),(1,'#cd8a38' if dog else '#cdb048',.048)]:
            part.face([eye(a*k,b*k,depth) for a,b in arc+lower],col,forward)
        part.face([eye(.085*cos(TAU*j/10),.093*sin(TAU*j/10),.066) for j in range(10)],'#141c1b',forward)
        part.face([eye(.061+.034*cos(TAU*j/7),.048+.028*sin(TAU*j/7),.087)
                   for j in range(7)],'#fff6e6',forward)
        part.pipe([eye(a*1.16,b*1.28,.074) for a,b in arc],[unit*r for r in [.018,.031,.043,.042,.034,.022]],shadow,5)
        part.pipe([eye(a,b+.119,.037) for a,b in arc],[unit*r for r in [.015,.051,.067,.059,.042,.013]],
                  tone(top,1.105),7)
        if not dog and not bob:
            mask([(.641,.091,.879),(.728,.121,.842),(.554,-.17,1.137),(.494,-.184,1.155)],shadow)
        if not dog:
            for i in range(4):
                root=local(.49,-.191-i*.075,1.196-.019*i)
                part.pipe([root,local(.856,-.158-i*.123,1.256),local(1.232-i*.037,-.122-i*.18,1.333)],
                          [.011*w,.008*w,.001*w],'#f8f0ce',4,False)
        lip=1.201 if not dog else 1.448
        part.pipe([local(0,-.45,end-.064),local(.211,-.471,lip+.06),
                   local(.383,-.461,lip-.055),local(.472,-.414,lip-.147)],
                  [w*.021,w*.032,w*.019,w*.014],shadow,5)
        # Soft triangular nose pad and a nostril on either side.
        mask([(0,.029,end+.031),(.233,.001,end),(.179,-.15,end),
              (0,-.243,end+.038)],'#4b3030' if not dog else '#242321')
        part.oval(local(.124,-.094,end+.03),(.079*w,.045*h,.023*d),'#141416',8,4,tilt=s*.3)
    part.oval((0,y-h*.091,z+d*(end-.057)),(.25*w,.148*h,.104*d),'#362729',10,5)
    part.oval((0,y-h*.551,z+d*(end-.282)),(.356*w,.151*h,.281*d),pale,9,5)


def pinna(part,head,s,ident):
    x,y,z=head['p']
    w,h,d=head['radius']
    col=head['color']
    tip=1.24 if ident=='floridaPanther' else 1.46 if ident=='bobcat' else 1.71 if ident in ('grayFox','coyote') else 1.57
    spread=1.446 if ident==DEER else 1.062 if ident=='floridaPanther' else 1.129
    def p(u,v,f):
        return Vector((s*w*u,y+h*v,z+d*f))
    edge=[(.31,.717,-.025),(.586,1.064,-.179),(.875,tip-.076,-.215),
          (spread,tip,-.263),(spread+.027,tip-.154,-.237),
          (1.054,.912,-.172),(.941,.563,-.032),(.683,.517,.062)]
    if ident=='floridaPanther':
        edge=[(.284,.734,-.11),(.443,1.074,-.19),(.625,1.261,-.213),(.862,1.282,-.25),
              (1.036,1.174,-.216),(1.129,.926,-.172),(1.007,.621,-.084),(.672,.543,-.035)]
    centre=p(.764,.882,-.278)
    rim=[p(*a) for a in edge]
    inner=[centre.lerp(a,.695)+Vector((0,0,d*.086)) for a in rim]
    back=p(.79,.807,-.465)
    for i,a in enumerate(rim):
        j=(i+1)%len(rim)
        b=rim[j]
        part.face([a,b,inner[j],inner[i]],tone(col,1.146) if i<=3 else col,(s,0,1))
        part.face([inner[i],inner[j],centre],'#ac7c68' if ident!=DEER else '#dbbe9d',(s,0,1))
        part.face([a,back,b],tone(col,.67),(s,0,-1))
    if ident=='bobcat':
        part.pipe([p(spread-.065,tip-.133,-.259),p(spread+.018,tip+.175,-.281)],[w*.084,.001],'#312828',7)
