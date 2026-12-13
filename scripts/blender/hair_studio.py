"""Paired close and street grooms on a common scalp, in metres."""
from math import cos, sin, pi, asin
from mathutils import Vector
from studio import TAU


def ramp(t):
    t=min(1,max(0,t))
    return t*t*(3-2*t)


def swept(p,head,point,close):
    # Sweep the whole surface over the temple. Changing the spacing
    # between locks makes the channels turn into the crown together.
    def root(a,t):
        turn=.61*t+.46*t*t*sin(a-.28)
        return a+turn+.027*sin(7*t+2*a)
    def relief(a,t):
        v=16*a+1.22*sin(3*a+1.11*t)+.66*sin(6*a+t)+.8*t
        return (.0038+.0021*sin(v)+.0015*sin(7*a-.74*t)+
                .00064*cos(31*a+.7))*ramp(t/.22)*ramp((1.-t)/.2)
    def scalp(a,t,amount=0.):
        return point(root(a,t),t,relief(a,t)+amount)

    n=76 if close else 36
    levels=[-.014,0,.026,.068,.13,.22,.31,.41,.51,.62,.72,.81,.888,.943,.977,1.] if close else [
        -.014,0,.067,.167,.31,.5,.676,.812,.92,1.]
    rings=[[scalp(TAU*i/n,t) for i in range(n)] for t in levels]
    p.loft(rings,'hair',False)

    # Two crossed wraps run under the knot. Turn its outer flutes
    # through almost half a revolution from the tie to the crown.
    n=66 if close else 30
    rings=[]
    steps=16 if close else 9
    for j in range(steps+1):
        b=pi*(j/steps-.5)
        ring=[]
        for i in range(n):
            u=TAU*i/n
            a=u+1.08*b
            flare=cos(b)
            fold=(.0044*sin(u*11+.81*sin(3*u))+.0028*sin(5*u+b)+.0019*sin(3*u-.63*b))*flare
            x=.018+(.076+fold)*sin(a)*flare-.009*sin(b)
            y=.243+.063*sin(b)+flare*(.012*sin(a)-.005*cos(a)+.3*fold)
            z=.088-(.078+fold)*cos(a)*flare+.012*sin(b)
            ring.append(head(x,y,z))
        rings.append(ring)
    p.loft(rings,lambda j,i:'lock' if sin(13.1*i/n+2.1*sin(18*i/n))>.35 else 'hair',False)
    if close:
        # Thin raised ridges run into the base at both ends. Keep each
        # ridge wide enough to survive portrait filtering.
        for k in range(14):
            a=TAU*(k+.115*sin(4.3*k))/14.
            arc=[]
            for j in range(12):
                t=j/11
                u=a+.055*sin(k*1.43+t*5)
                arc.append(scalp(u,.03+.865*t,-.0018+.0033*sin(pi*t)))
            p.pipe(arc,[.00045+.0021*sin(pi*j/11) for j in range(12)],
                   'shine' if k in (2,5,9) else 'lock',5,False)
        for k in range(6):
            u=TAU*k/6+.6
            arc=[]
            for j in range(14):
                b=1.21-2.42*j/13
                a=u+1.114*b
                amp=.0082*sin(pi*j/13)-.0032
                arc.append(head(.018+(.076+amp)*sin(a)*cos(b)-.009*sin(b),
                                .243+.064*sin(b)+cos(b)*(.012*sin(a)-.005*cos(a)),
                                .088-(.078+amp)*cos(a)*cos(b)+.012*sin(b)))
            p.pipe(arc,[.00046+.0028*sin(pi*j/13) for j in range(14)],
                   'shine' if k%3==0 else 'lock',5,False)
    for side in (-1,1):
        # A loose S turn hits the cheek on one side and tucks behind
        # the ear on the other. The phone rests below the temple.
        loop=[(.052,.204,-.068),(.067,.192,-.076),(.076,.179,-.071),
              (.081,.161,-.061),(.081,.144,-.055),(.078,.127,-.051),
              (.079,.113,-.048),(.082,.100,-.044),(.083,.087,-.042),
              (.079,.074,-.045),(.072,.065,-.051)]
        line=[head(side*x,y+(.021*(1-y/.21) if side>0 else 0),z) for x,y,z in loop]
        widths=[.0015,.0054,.0062,.0057,.0049,.0045,.0039,.0033,.0024,.0016,.00038]
        p.pipe(line if close else line[::2],widths if close else widths[::2],
               'lock',6 if close else 4)
        if close:
            for i in (-1,1):
                p.pipe([head(side*(x+.0024*i),y+.005*sin(k*.71)-.002*i,
                             z-.0055+.003*i*sin(k*.49)) for k,(x,y,z) in enumerate(loop[1:])],
                       [.0012,.00155,.00175,.00154,.00132,.00114,.00098,.0008,.00051,.0002],
                       'shine' if i>0 else 'hair',4,False)
            p.pipe([head(side*x,y,z) for x,y,z in [(.077,.158,.019),(.085,.134,.025),
                    (.088,.117,.029),(.084,.096,.035),(.081,.079,.034),(.074,.062,.031)]],
                   [.004,.0042,.0036,.0023,.0016,.00048],'lock',5)
            for k in range(3):
                a=side*(.65+.11*k)
                path=[scalp(a+side*.15*(j/7)**2,.18-.2*j/7,.0008) for j in range(8)]
                p.pipe(path,[.00021+.00068*sin(pi*j/7) for j in range(8)],'lock',4,False)


def curled(p,head,point,close):
    # Hairline to crown in angular distance. Rows near the back start
    # lower than those at the forehead, so a rectangular grid of evenly
    # spaced texture coordinates would stretch the curls at the nape.
    y0=head(0,0,0)[1]
    sy=head(0,1,0)[1]-y0
    def loc(a,u):
        h=(point(a,0)[1]-y0)/sy
        c=cos(a)
        if u<0:
            return u
        y=max(h+.010,.142+.039*c+.012*max(0,c)**2+.0025*sin(5*a))
        start=asin((y-.115)/.127)
        rad=start+(pi/2-start)*u
        y=.115+.127*sin(rad)
        return 1-max(0,(.242-y)/(.242-h))**(1/1.53)

    # One set of irregular, overlapping clumps supplies both meshes.
    # Sculpting the valleys into the surface keeps the roots connected.
    seeds=[]
    for ring,count in enumerate((26,25,22,19,15,11,6,2)):
        for i in range(count):
            k=8.616*i+11.782*ring
            a=TAU*(i+.577*ring+.176*cos(k))/count
            u=(ring+.58+.23*sin(k*2.36))/8
            t=loc(a,u)
            base=Vector(point(a,t))
            radius=.0158+.0019*sin(k*1.33)
            height=.0093+.0024*cos(k*1.76)
            seeds.append((base,1/radius**2,height,k,a,t))

    def relief(a,t,u):
        # Distance to the closest roots in real space keeps the waves
        # round around the upper forehead and the top of the head.
        pt=Vector(point(a,t))
        peaks=0.
        for base,inv,height,*_ in seeds:
            h=1.-(pt-base).length_squared*inv
            if h>0:
                peaks=max(peaks,height*h**1.25)
        waves=.00145*(sin(24*a+19*u)+.6*cos(14*a-11*u))*ramp((1-u)*7)
        return ramp((u+.011)/.095)*(.00636+.0041*u+peaks*.58+waves)

    n=58 if close else 44
    steps=18 if close else 16
    rings=[]
    for j in range(steps+4):
        ring=[]
        for i in range(n):
            a=TAU*i/n
            if j<3:
                t=(-.013,0,min(.055,loc(a,0)*.59))[j]
                ring.append(point(a,t))
            else:
                u=(j-3)/steps
                t=loc(a,u)
                ring.append(point(a,t,relief(a,t,u)))
        rings.append(ring)
    p.loft(rings,lambda j,i:'fade' if j<2 else 'hair',False)

    # Curl groups spring out of the under-layer. The crest of each
    # group gradually turns through the surface, so the cheek follows
    # a natural curve without a ring of dark isolated tips.
    for i,(_,inv,h,k,a,t) in enumerate(seeds):
        if not close and i>=26 and i%2==0:
            continue
        radius=inv**-.5*(1.166-.17*cos(a)+.12*sin(k*1.44))
        root=Vector(point(a,t,.0064+.004*t))
        along=(Vector(point(a+.05,t))-Vector(point(a-.05,t))).normalized()
        normal=(Vector(point(a,min(.999,t+.012)))-Vector(point(a,t-.012))).cross(along).normalized()
        across=along.cross(normal).normalized()
        rings=[]
        bands=[(-.67,.86),(.28,1.),(.965,.77),(1.23,.436),(1.085,.062)] if close else [(-.42,.91),(.65,.93),(.946,.08)]
        n=7 if close else 5
        for j,(v,d) in enumerate(bands):
            turn=j/(len(bands)-1)
            ring=[]
            for m in range(n):
                u=TAU*m/n+k*.84
                drift=.741*turn
                r=radius*d*(1+.086*sin(3*u+k)+.082*cos(2*u-k))
                x=r*cos(u+drift)+radius*turn*.31*cos(k)
                y=r*.866*sin(u+drift)+radius*turn*.305*sin(k)
                height=h*(v+.39*cos(u+k*.51)*d+.112*sin(3*u)*d)
                ring.append(root+normal*height+along*x+across*y)
            rings.append(ring)
        slot=('hair','lock','lock','hair','hair','lock','hair')[(i+int(k))%7]
        p.loft(rings,lambda j,m:'shine' if j==2 and m==1 and i%3==0 else slot,False)
        p.face(rings[-1][::-1],slot,normal)
