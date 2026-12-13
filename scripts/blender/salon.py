"""Groom the street cast. Signed dimensions in the local frame of the head."""
from math import sin,cos,exp,pi
from mathutils import Vector
from studio import TAU


def smooth(t):
    t=min(1,max(0,t))
    return t*t*(3-2*t)


def stroke(p,controls,col,rings=5,steps=2,axis=(1,0,0)):
    """Interpolate centreline and section on the same cubic spline."""
    path=[]
    radii=[]
    def put(q):
        x,y,z,w,d=q
        path.append((x,y+1.518,z-.024))
        radii.append((w,d))
    for i in range(len(controls)-1):
        a,b,c,d=(controls[min(len(controls)-1,max(0,i+j))] for j in (-1,0,1,2))
        for j in range(steps):
            t=j/steps
            put([v+.5*t*(w-u+t*(2*u-5*v+4*w-r+t*(3*(v-w)+r-u)))
                 for u,v,w,r in zip(a,b,c,d)])
    put(controls[-1])
    p.pipe(path,radii,col,rings,False,axis)


def scalp(p,cut,high):
    """A turned-in root line, swept whorl and graduated sideburns."""
    bob=cut=='Bob'
    shag=cut=='Shag'
    parted=cut in ('Braids','Twists')
    long=bob or shag or parted
    short=cut in ('Crop','Silver','Fade')
    tied=cut in ('Puff','Knot','Coils')
    hat=cut in ('Ballcap','Visor','Field')
    n=(52 if long else 44 if not hat else 32) if high else (16 if bob else 12)
    whorl=.012 if bob else -.005 if cut=='Waves' else .004
    depth=.123 if bob or shag else .116 if tied else .110
    lift=.027 if tied or shag or cut=='Waves' else .021 if long else .010 if hat else .013
    def base(a):
        c,s=cos(a),sin(a)
        if bob:
            # The part sits off centre. Continue the front across the
            # forehead, then turn the ends in below the cheekbone.
            t=smooth((c-.51)/.32)
            y=.017-.018*max(0,-c)+.004*sin(7*a)+.0045*cos(15*a)
            brow=.190+.011*sin(3*a-.49)+.010*cos(5*a)-.004*cos(8*a)
            return y+(brow-y)*t
        if long:
            t=smooth((c-.41)/.34)
            y=(.024 if parted else .036)-.027*max(0,-c)+.008*sin(7*a)
            return y+((.166 if shag else .184)+.006*sin(6*a)-y)*t
        edge=.124+.059*c+.017*exp(-((c+.022)/.168)**2)
        edge-=.029*exp(-((c-.315)/.107)**2)
        edge+=.019*exp(-((c-.722)/.197)**2)
        if short:
            edge+=.010*max(0,-c)
            if cut=='Silver':edge+=.018*max(0,c)**2+.009*sin(a+.2)
            if cut=='Fade':edge+=.006*c
        if hat:edge-=.012*max(0,c)
        return edge+.0035*sin(5*a+.8)+.002*cos(11*a-.4)

    def surface(a,t,extra=0.):
        h=base(a)
        k=smooth(t)
        # Each fluting grows continuously out of a common cap. The
        # cross-section contracts towards the part, with no flat pole.
        angle=a+(.24*sin(2*a+.53) if bob else -.37 if short else .34)*t+.033*sin(5*t+a)
        c,s=cos(angle),sin(angle)
        width=.108 if long else .097 if tied else .0945
        h0=.174
        lower=max(.032,min(.56,(h0-h)/(.249+lift-h)))
        if t<lower:
            u=t/lower
            y=h+(max(h+.001,h0)-h)*u
            radius=1.
            if bob:
                radius=.883+.159*smooth(u/.30)+.031*sin(u*pi)
            elif long:
                radius=.997+.028*sin(u*pi)
            else:
                radius=.978+.028*smooth(u)
        else:
            u=(t-lower)/(1-lower)
            q=u*pi*.5
            begin=max(h+.001,h0)
            y=begin+(.24+lift-begin)*sin(q)
            radius=max(0,cos(q))**.86
            if bob:radius*=1.042
            elif short:radius*=1.006
        b=.141 if long else .125 if tied else .118
        ripple=sin(14*a+1.42*sin(a*3)+.91*t)+.48*cos(22*a-.45)
        profile=(.0025 if long else .0016 if tied else .00096)*ripple
        r=radius*(1+.027*sin(3*a+2.41*t))
        # The styled part can lean away from the temple. Keep a rounded
        # volume under it so a turn cannot expose a patch of the cranium.
        shifted=whorl*smooth((y-.21)/.045)
        core=.091*(1-min(1,max(0,(y-.181)/.067))**2)**.43
        extent=max(width*r+profile*radius,core+abs(shifted))
        x=shifted+extent*s
        length=max((depth if c>0 else b)*r+profile*radius,core*1.222)
        z=-c*length
        z+=.012*k-.008*max(0,c)*(1-abs(c))+.002
        if bob:z-=.036*max(0,c)*(1-k)*smooth((.173-y)/.093)
        # A recessed return under the roots hides the cut edge.
        y+=.002*sin(8*a-.7)*(1-k)
        if t>=1:return Vector((whorl,.24+lift,.014))
        if extra:
            normal=Vector((s*radius,smooth((t-.42)/.54),-c*radius))
            x,y,z=Vector((x,y,z))+normal.normalized()*extra
        return Vector((x,y,z))

    def world(q):
        x,y,z=q
        return (x,y+1.518,z-.024)
    levels=([0,.036,.099,.186,.292,.411,.54,.658,.759,.854,.932,1] if high
            else [0,.22,.46,.71,.915,1] if bob else [0,.43,.79,1])
    rings=[]
    for t in levels:rings.append([world(surface(i*TAU/n,t)) for i in range(n)])
    lower=[(x*(.864 if long else .924),y+(.005 if long else .003),(z+.024)*.88-.024)
           for x,y,z in rings[0]]
    p.loft([lower,*rings],lambda j,i:'lock' if short and j<3 else 'hair',False)
    if not high:return
    # Flattened locks follow the surface rather than sticking up through
    # the part. Short tufts have a tighter radius towards the temple.
    count=22 if bob or parted else 25 if shag else 17 if not hat else 8
    for i in range(count):
        a=(i+.21*sin(i*3.49))*TAU/count
        width=(.0089 if shag else .0067 if bob else .0048 if not hat else .0021)
        w=width*(1+.28*sin(2.1*i))
        if bob and cos(a)>.61 or hat and cos(a)>.12:continue
        t0=.044+(.032 if short or shag else .072)*cos(2.51*i)
        path=[]
        sizes=[]
        for t,r in zip((t0,.113,.234,.369,.572,.72,.869,.953),(.084,.66,.92,1,.81,.65,.44,.04)):
            if t<0:
                q=surface(a,0,.001)
                q.y+=.007*t/.04
            else:q=surface(a,t,w*r*.23)
            path.append(world(q))
            sizes.append((r*w,r*w*.6))
        p.pipe(path,sizes,'lock' if i%4==1 else 'hair',5,False,axis=(cos(a),0,sin(a)))
    if bob:
        fringe(p)
    if cut=='Waves':
        wave(p)
    if cut in ('Braids','Twists'):
        plait(p,cut=='Braids')
    if cut in ('Knot','Puff','Coils'):
        # Soft tendrils between the earring and eyebrow. The tips turn
        # out of the way of the spectacle hinge.
        for s in (-1,1):
            stroke(p,[(.051*s,.203,-.086,.005,.003),
                      (.077*s,.183,-.072,.008,.005),
                      (.083*s,.154,-.052,.006,.005),
                      (.086*s,.134,-.048,.003,.002),
                      (.082*s,.123,-.053,.0007,.0006)],'lock',axis=(0,0,1))


def fringe(p):
    for j in range(7):
        a=j/6
        stroke(p,[(.029+.012*a,.248+.009*a,-.034+.041*a,.003,.002),
                  (.014,.248+.014*a,-.075+.034*a,.009+.003*a,.007),
                  (-.029-.017*a,.220+.023*a,-.108+.035*a,.014,.008),
                  (-.068-.025*a,.184+.023*a,-.093+.024*a,.012,.007),
                  (-.085-.021*a,.155-.034*a,-.076+.026*a,.01,.006),
                  (-.108-.013*a,.089-.032*a,-.061+.021*a,.009,.005),
                  (-.112+.017*a,.048-.027*a,-.07+.045*a,.005,.003),
                  (-.091+.005*a,.028-.009*a,-.062+.056*a,.0008,.0005)],
               'lock' if j in (0,3,5) else 'hair',6,axis=(0,1,0))
    for j in range(5):
        a=j/4
        stroke(p,[(.025,.247+.007*a,-.043+.032*a,.004,.002),
                  (.053,.233+.017*a,-.083+.048*a,.012,.008),
                  (.078+.006*a,.196+.019*a,-.092+.045*a,.013,.008),
                  (.096+.011*a,.150+.01*a,-.076+.025*a,.011,.007),
                  (.106+.014*a,.084,-.055+.02*a,.009,.006),
                  (.117-.012*a,.047+.006*a,-.045+.033*a,.006,.004),
                  (.097-.001*a,.023-.006*a,-.04+.037*a,.0006,.0006)],
               'lock' if j in (1,4) else 'hair',6,axis=(0,1,0))


def wave(p):
    # A single sweeping fringe with a few distinct locks. Follow the
    # downward curve at the forehead and recede towards the part.
    for i in range(12):
        t=i/11
        height=.005*sin(i*2.703)
        z=-.088+t*.119
        k=.93+.22*sin(i*2.3)
        control=[(-.076,.174+.024*t,z+.032,.003,.002),
                 (-.081,.208+.015*t,z+.018,.008,.007),
                 (-.061,.245+.016*t+height,z+.004,.010*k,.01*k),
                 (-.022,.26+.016*t+height,z-.012,.015*k,.012*k),
                 (.018,.251+.019*t+height,z-.011,.014*k,.01*k),
                 (.061,.226+.013*t,z+.007,.011,.009),
                 (.085,.203,z+.023,.006,.005),
                 (.088,.173,z+.042,.0008,.0006)]
        stroke(p,control,'lock' if i%4==2 else 'hair',6,axis=(0,0,1))


def plait(p,braided):
    count=22 if braided else 17
    for i in range(count):
        angle=.938+(TAU-1.876)*i/(count-1)
        phase=i*2.373
        tip=-.025+.018*sin(phase)+(.029 if not braided else 0)
        rings=[]
        # The strands share one envelope. Oscillate its cross-section to
        # suggest over and under passes, with a slower turn for twists.
        steps=23 if braided else 19
        sides=7 if braided else 8
        for j in range(steps+1):
            t=j/steps
            a=angle+(.026+.014*sin(phase))*sin(t*pi*2)+.049*t*sin(phase)
            s,c=sin(a),cos(a)
            r=smooth(t/.48)**.71
            fall=smooth((t-.57)/.46)
            x=(.054+.064*r-.004*fall)*s+.009*cos(phase+t*7)*fall
            z=-(.067+.074*r)*c+.024*fall-.011*max(0,c)
            y=1.518+.25+(tip-.25)*t
            width=(.0103 if braided else .015)*(.95+.093*sin(phase))
            width*=.42+.61*smooth(t/.165)-.743*smooth((t-.82)/.18)
            turn=phase+t*(37 if braided else 23)
            row=[]
            for k in range(sides):
                b=TAU*k/sides
                bump=(1+.166*sin((3 if braided else 2)*b+turn)+.082*cos(phase+b+turn*.49))
                row.append((x+width*bump*sin(b),y,z+width*bump*cos(b)))
            rings.append(row)
            if braided and i%3==0 and j==steps-2:
                p.pipe([(x,y-.005,z),(x,y-.004,z),(x,y+.004,z),(x,y+.005,z)],
                       [.009,.0109,.0109,.009],'gold',9,False)
        def shade(j,k):
            return 'lock' if (k+i*3)%7==1 else 'hair'
        p.loft(rings,shade,False)
        p.face(rings[-1][::-1],'lock')


def short_front(p,cut):
    # Work from the part to the hairline. Reduce both section axes at
    # the tips and bury the first control a few mm inside the crown.
    count=14 if cut=='Silver' else 12
    shag=cut=='Shag'
    for i in range(count):
        u=2*i/(count-1)-1
        fall=1-u*u
        q=i*2.06
        x=.084*u
        z=.026*u*u
        if shag:
            tip=.169-.01*sin(3*u+.66)+.009*sin(q)
            controls=[(x*.37+.018,.237,.034,.005,.004),
                      (x*.63+.014,.253+.012*fall+.006*sin(q),-.024+z,.012,.007),
                      (x*.78+.011,.239+.009*fall+.004*cos(q),-.072+z,.014,.008),
                      (x-.006,.209+.009*cos(q+.8),-.110+z,.013,.008),
                      (x-.016,.19+.005*cos(q),-.122+z,.009,.005),
                      (x-.028+.009*sin(q),tip,-.12+z,.0009,.0007)]
        elif cut=='Silver':
            tip=.181+.019*fall+.006*cos(q)
            controls=[(x*.37,.227,.068,.004,.003),
                      (x*.64+.014,.256,.02,.011,.009),
                      (x*.78+.017,.251+.005*sin(q),-.035,.012,.009),
                      (x+.006,.232-.017*u*u,-.072+z,.011,.008),
                      (x-.005,.213-.017*u*u,-.096+z,.007,.0045),
                      (x-.012,tip,-.104+z,.0009,.0007)]
        else:
            tip=.162+.024*fall+.007*cos(q)
            controls=[(x*.55,.227,.024,.006,.003),
                      (x*.75+.002,.253+.007*sin(q),-.033,.013,.008),
                      (x+.005,.228-.005*u*u,-.079+z,.011,.008),
                      (x-.003,.198-.006*u*u,-.103+z,.009,.005),
                      (x-.011+.006*sin(q),tip,-.106+z,.0008,.0006)]
        stroke(p,controls,'lock' if i%4==1 else 'hair',6)
