"""Fitted hairlines, swept locks and a short curl pattern for the two leads."""
from math import cos, sin, exp, pi
from mathutils import Vector
from studio import TAU


def smooth(t):
    t=max(0,min(1,t))
    return t*t*(3-2*t)


def groom(model,narrow,low,head,profile,depth,focus=None):
    p=model.part('Hair • swept crown' if narrow else 'Hair • tapered curls',32)
    # Sample the same skull as the face. At the nape the skull tapers
    # quickly into the neck. Above the ear the roots pass behind its rim.
    rows=[*profile,(.242,0,.006,.006,.006)]
    def parting(a):
        c=cos(a)
        h=.117+.064*c+.022*exp(-((c-.02)/.19)**2)-.035*exp(-((c-.32)/.111)**2)
        h+=.019*exp(-((c-.66)/.209)**2)
        if narrow:
            h+=.005*sin(a*3)+.002*sin(a*8.2)-.003*exp(-((a-.066)/.125)**2)
        else:
            h+=.005*exp(-((c-.813)/.13)**2)-.009*exp(-((c-.53)/.12)**2)+.009*max(0,-c)**2
        return h
    def point(a,t,extra=0):
        h=parting(a%TAU if sin(a)>=0 else a%TAU-TAU)
        t=min(1,t)
        y=.242-(.242-h)*(1-t)**1.53
        j=1
        while j+1<len(rows) and rows[j][0]<y:
            j+=1
        lo,hi=rows[j-1:j+1]
        u=(y-lo[0])/(hi[0]-lo[0])
        row=[v+(w-v)*u for v,w in zip(lo,hi)]
        w,back,side=row[1],row[3],row[4]
        s,c=sin(a),cos(a)
        z=depth(w*s,row) if c>0 and w>1e-6 else side-(back-side)*c
        crown=smooth((y-.153)/.089)
        if narrow:
            lift=.0052+.0075*crown+.002*cos(3*a-.9*t)*sin(pi*t)**2
        else:
            lift=.0022+.0086*crown+.0012*cos(8*a+.9*t)*sin(pi*t)**2
        lift=(lift-.0012)*smooth(t*7)+.0012+extra
        if t<0:
            lift-=.0034
        normal=Vector((s,-.39+.42*smooth((y-.054)/.073),-c))
        normal=normal.lerp(Vector((0,1,0)),crown*.955).normalized()
        if t>=1:
            return head(0,.242+lift,.006)
        return head(w*s+normal.x*lift,y+normal.y*lift,z+normal.z*lift)
    if focus:
        from hair_studio import swept, curled
        (swept if narrow else curled)(p,head,point,focus=='close')
    else:
        # Turn the root edges into the scalp. No flat underside at the neck.
        n=16 if low else 40
        levels=[-.012,.0,.17,.41,.64,.866,1] if low else [-.013,0,.042,.121,.21,.32,.438,.559,.68,.8,.895,.96,1]
        rings=[[point(TAU*i/n,t) for i in range(n)] for t in levels]
        p.loft(rings,lambda j,i:'hair' if narrow or low or j>1 else 'fade',False)
        if narrow:
            twist(p,low,head,point)
        elif not low:
            curls(p,point)
    obj=p.build()
    for mat in obj.data.materials:
        # Reduce the hard plastic-like reflections on individual coils.
        node=mat.node_tree.nodes.get('Principled BSDF')
        node.inputs['Roughness'].default_value=.695
        node.inputs['Specular IOR Level'].default_value=.23


def twist(p,low,head,point):
    # The knot leans slightly away from the centre part. Taper the
    # outside of each fold into the next turn of the knot.
    center=head(.014,.238,.085)
    p.oval(center,(.075,.069,.075),'hair',10 if low else 16,6 if low else 8,.18)
    if low:
        return
    for i in range(10):
        a=TAU*i/10
        strand=[]
        for k in range(9):
            b=.18+(pi-.24)*k/8
            t=a+.91*b
            strand.append(head(.018+.073*sin(t)*sin(b)-.009*cos(b),
                               .236+.066*cos(b)+.007*sin(t)*sin(b),
                               .088+.067*cos(t)*sin(b)))
        p.pipe(strand,[.006,.011,.015,.018,.019,.017,.014,.010,.003],
               ['lock','hair','shine','lock'][i%4],5)
    # Every ridge follows the scalp, including the back of the head.
    # The part opens near the left temple and twists as it reaches the bun.
    for i in range(25):
        a=TAU*(i+.36)/25
        side=1 if sin(a+.09)>0 else -1
        ridge=[]
        for j,t in enumerate((.003,.072,.19,.34,.5,.665,.8,.925)):
            drift=.18*t+side*(.43+.22*sin(a))*t*t
            u=a+drift+.037*sin(t*5+i*.85)
            w=(.004,.045,.081,.097,.101,.094,.076,.008)[j]
            h=(.0007,.0021,.0033,.0047,.0052,.0056,.0045,.0012)[j]
            ridge.append([point(u+v*w,t,h if v==0 else -.0019) for v in (-1,0,1)])
        for lo,hi in zip(ridge,ridge[1:]):
            for k in (0,1):
                slot='shine' if k==0 and i%4==1 else 'lock' if k==0 or i%3==2 else 'hair'
                p.face([lo[k],hi[k],hi[k+1],lo[k+1]],slot)
    for s in (-1,1):
        path=[(.053,.202,-.068),(.069,.183,-.073),(.081,.163,-.061),
              (.077,.130,-.054),(.084,.099,-.044),(.079,.077,-.046),(.070,.062,-.052)]
        p.pipe([head(s*x,y+(s+1)*.004,z) for x,y,z in path],
               [.002,.008,.006,.005,.0038,.0026,.0005],'lock',6)
        p.pipe([head(s*(x-.001),y-.004,z-.003) for x,y,z in path[1:]],
               [.002,.003,.0015,.0012,.0009,.0004],'shine',4)
        p.pipe([head(s*x,y,z) for x,y,z in [(.078,.156,.022),(.088,.129,.026),(.082,.085,.032),(.070,.064,.025)]],
               [.004,.005,.003,.0006],'lock',5)


def curls(p,point):
    # Lay curved locks across the top of the fade. The centre paths are
    # shallow spirals with varying phase, thickness and exposed tips.
    for ring,(count,height,radius) in enumerate([(22,.350,.0098),(19,.471,.0123),(15,.593,.0129),
                                                (11,.728,.0122),(6,.845,.011),(2,.943,.010)]):
        for i in range(count):
            a=TAU*(i+ring*.46)/count
            t=height+.024*sin(i*12.237+ring*2.87)
            t-=.126*(1-height)*max(0,cos(a))
            base=Vector(point(a,t))
            along=(Vector(point(a+.05,t))-Vector(point(a-.05,t))).normalized()
            normal=(Vector(point(a,t+.018))-Vector(point(a,t-.018))).cross(along).normalized()
            meridian=along.cross(normal)
            phase=.51*sin(7*i+5*ring)+.47
            arc=[]
            r=radius*(1+.15*cos(i*8+ring*4))
            for k in range(6):
                v=k*.2
                angle=phase+v*3.82
                step=r*(1.23-.55*v)
                offset=along*(step*cos(angle))+meridian*(step*sin(angle))
                arc.append(base+offset+normal*(r*(-.53+.88*sin(v*pi))))
            p.pipe(arc,[.20*r,.76*r,.91*r,.91*r,.70*r,.17*r],['hair','lock','lock','shine','hair'][(i+ring*3)%5],5,False,normal)
