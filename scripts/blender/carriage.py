"""Bayline carriage glazing, threshold geometry, grab rails and seats.

Coordinates are vehicle-local metres. The front of each car points toward
-Z. The positive X side opens towards the boarding platform.
"""
from math import cos,sin,pi
from studio import section


def openings(rail,side):
    if rail:
        return [-3.05,3.05]
    return [-3.65,1.31] if side>0 else []


def shell(p,rings,paint,rail):
    """Split the actual side panels at the four jambs, down to the sill."""
    for level,(a,b) in enumerate(zip(rings,rings[1:])):
        glass=level==5
        for i in range(len(a)):
            j=(i+1)%len(a)
            c='windscreen' if glass and i in (0,3,6,9) else paint[level]
            if i not in (3,9) or level not in range(1,6):
                p.face([a[i],b[i],b[j],a[j]],c)
                continue
            s=1 if i==3 else -1
            x,y,z=a[i]
            X,Y,Z=b[i]
            left,top=-abs(z),-abs(Z)
            def strip(l,r,h,t):
                p.face([(x,y,l),(x,y,r),(X,Y,t),(X,Y,h)],c,(s,0,0))
            for d in openings(rail,s):
                strip(left,d-.621,top,d-.621)
                left=top=d+.621
            strip(left,abs(z),top,abs(Z))
    p.face(rings[0],'rubber')
    p.face(rings[-1][::-1],'silver')


def sides(p,rail,w,k,length):
    # Narrow jambs return into the saloon. The opening and the dark
    # rubber gasket have real depth, even looking obliquely through a door.
    for s in (-1,1):
        x=s*(w+.008)
        start=-length+(.881 if rail else .47)
        z0=start
        def span(a,b):
            if b-a<.01:
                return
            mid=(a+b)*.5
            p.box((x,k+1.201,mid),(.066,.102,b-a),'seam')
            p.box((x,k+2.474,mid),(.068,.095,b-a),'seam')
            p.box((s*(w-.027),k+2.352,mid),(.061,.163,b-a-.026),'dark')
            n=max(1,round((b-a)/1.23))
            for j in range(1,n):
                z=a+j*(b-a)/n
                p.box((s*(w-.012),k+1.835,z),(.081,1.254,.082),'seam')
                p.box((s*(w+.036),k+1.862,z),(.02,1.182,.031),'metal')
            for j in range(n):
                z=a+(j+.5)*(b-a)/n
                p.box((x+s*.019,k+2.385,z),(.018,.036,(b-a)/n*.891),'reflection')
        for d in openings(rail,s):
            span(z0,d-.636)
            z0=d+.636
            for j in (-1,1):
                p.box((s*(w+.002),1.418+k,d+.644*j),(.206,2.211,.075),'seam')
                p.box((s*(w-.112),1.419+k,d+.661*j),(.043,2.112,.078),'metal')
            p.box((s*(w+.029),2.553+k,d),(.182,.088,1.371),'rubber')
            p.box((s*(w+.138),2.546+k,d),(.047,.048,1.146),'light')
            p.box((s*(w-.019),.304+k,d),(.383,.068,1.267),'steel')
            p.box((s*(w+.084),.343+k,d),(.155,.021,1.263),'step')
            if not rail:
                p.box((s*(w+.034),.207,d),(.239,.055,1.26),'rubber')
                p.box((s*(w+.126),.233,d),(.036,.029,1.234),'step')
        span(z0,-start)
        # Double stripe behind the sweeps. Shorten the last panel on
        # street coaches to leave the rear door unobstructed.
        for j,col in enumerate(('brand','mint','brand')):
            z=-1.13+j*.42
            p.face([(s*(w+.032),.48+k,z-.36),(s*(w+.032),.48+k,z),
                    (s*(w+.032),.889+k,z+.48),(s*(w+.032),.889+k,z+.12)],col,(s,0,0))
        for end in (-1,1):
            p.box((x,1.087+k,end*(length-.74)),(.034,.068,.13),'amber')


def leaf(p,sign,x,y,z,way):
    # Units move with their own glass. The stile and head rail frame
    # the transparent pane, leaving a view across the entire car.
    def box(u,h,v,w,t,d,c):
        p.box((sign*(x+u),y+h,z+v),(w,t,d),c)
    box(.017,.727,0,.055,.753,.606,'brand')
    box(.019,2.41,0,.051,.245,.607,'brand')
    for j in (-1,1):
        box(.021,1.699,j*.266,.059,1.206,.073,'brand')
        box(.024,1.694,j*.225,.046,1.192,.018,'rubber')
    panel=[(sign*(x+.026),y+v,z+u) for u,v in
           ((-.226,1.094),(.226,1.094),(.226,2.306),(-.226,2.306))]
    p.face(panel,'windscreen',(sign,0,0))
    box(.055,2.333,0,.027,.051,.541,'dark')
    box(.056,1.097,0,.026,.038,.56,'dark')
    box(.057,.611,0,.026,.058,.564,'mint')
    box(.065,1.312,-.259*way,.035,.316,.023,'metal')
    box(.042,.485,0,.023,.071,.579,'steel')
    box(.068,1.503,0,.013,.028,.435,'silver')


def cabin(model,rail,w,k,length):
    floor=.326+k
    p=model.part('Marmoleum, window returns and strip lighting',0,'cabin')
    def box(x,y,z,u,v,t,c):
        p.box((x,y+floor,z),(u,v,t),c)
    def railbar(path,r,c='stanchion',n=6):
        p.pipe([(x,y+floor,z) for x,y,z in path],r,c,n)
    # Through aisle. The train has standing space by all four doors.
    box(0,-.058,0,w*2-.096,.116,length*2-.48,'floor')
    box(0,2.371,0,w*2-.146,.213,length*2-1.257,'ceiling')
    for s in (-1,1):
        box(s*.458,.003,0,.03,.008,length*2-.67,'step')
        box(s*.742,2.225,0,.244,.108,length*2-1.339,'dark')
        box(s*.743,2.161,0,.187,.039,length*2-1.534,'light')
        box(s*(w-.121),2.175,0,.106,.184,length*2-1.544,'metal')
        # Wheel housings, shaped around the two axles of the low-floor coach.
        if not rail:
            for z in (-2.34,2.767):
                rings=[]
                for t in (.795,1.199):
                    rings.append([(s*t,.29,z-.55),(s*t,.29,z+.55),
                                  (s*t,.695,z+.55),(s*t,.973,z+.347),
                                  (s*t,1.067,z+.176),(s*t,1.067,z-.176),
                                  (s*t,.973,z-.347),(s*t,.695,z-.55)])
                p.loft(rings,'vinyl')
        pillars=[-2.241,-.06,2.241] if rail else [-2.824,.513,2.039] if s>0 else [-2.812,-.64,2.026]
        for z in pillars:
            x=s*.581
            railbar([(x,-.019,z),(x,1.921,z),(s*.656,2.081,z),(s*.741,2.198,z)],.033)
            railbar([(x,.048,z),(x,.118,z)],.058,'metal')
            railbar([(x,1.082,z),(x,1.193,z)],.046,'dark')
        for d in openings(rail,s):
            for j in (-1,1):
                # Dog-legged guard at each doorway keeps the aisle open.
                z=d+j*.75
                railbar([(s*1.161,.324,z),(s*.894,.638,z),(s*.894,1.527,z),
                         (s*1.145,1.874,z)],.033)
                if j>0:
                    box(s*.892,1.018,z,.095,.182,.095,'rubber')
                    box(s*.892,1.033,z-.048,.061,.072,.025,'amber')
        grab=1.716 if rail else 1.805
        railbar([(s*.57,1.929,-grab),(s*.57,1.929,grab)],.034,'metal')
        for i in range(6):
            z=grab*(i-2.5)/3
            x=s*.571
            box(x,1.851,z,.041,.145,.048,'rubber')
            railbar([(x,1.801,z),(x,1.661,z-.082),(x,1.649,z+.079),(x,1.801,z)],.016,'stanchion',4)
    # Dashboard and operator's seat behind the raked windscreen.
    front=-length
    drive=-.574
    box(drive,.462,front+.517,1.04,.41,.587,'dark')
    box(drive,.722,front+.55,1.131,.129,.678,'steel')
    box(drive,.837,front+.673,.516,.24,.172,'rubber')
    box(drive,.856,front+.774,.413,.151,.046,'led')
    if rail:
        for s in (-1,1):
            x=drive+s*.383
            railbar([(x,.753,front+.668),(x,.969,front+.866)],.026,'iron')
            box(x,.976,front+.87,.156,.071,.055,'rubber')
    else:
        railbar([(drive,.34,front+.491),(drive,.806,front+.958)],.067,'dark')
        wheel=[(drive+.267*cos(i*pi/9),.806+.142*sin(i*pi/9),
                front+.958-.225*sin(i*pi/9)) for i in range(19)]
        railbar(wheel,.026,'rubber',6)
        for i in [0,9,14]:
            railbar([(drive,.806,front+.958),wheel[i]],.039,'dark',5)
    box(drive,.146,front+.922,.665,.293,.859,'vinyl')
    box(drive,.262,front+1.281,.28,.552,.28,'iron')
    box(drive,.491,front+1.23,.574,.141,.519,'dark')
    box(drive,.936,front+1.495,.556,.832,.111,'fabric')
    box(drive,1.411,front+1.523,.413,.213,.123,'dark')
    if rail:
        for end in (-1,1):
            z=end*(length-1.837)
            box(0,1.899,z,1.991,.363,.087,'dark')
            box(0,1.9,z-end*.056,1.835,.259,.066,'rubber')
            for side in (-1,1):
                box(.87*side,1.9,z-end*.094,.031,.184,.018,'led')
            for s in (-1,1):
                railbar([(s*.953,.017,z),(s*.953,2.282,z)],.042,'metal')
    else:
        box(0,2.093,-2.894,1.336,.285,.162,'dark')
        box(0,2.097,-2.809,1.26,.217,.067,'rubber')
    p.build()
    seats=model.part('Pressed shells with indigo upholstery and contrasting welts',0,'cabin')
    def seat(x,z,side,raised=False):
        # Passengers face each other on the train. On a bus they face
        # forward with additional headroom above the rear suspension.
        rise=.313 if raised else 0
        def at(u,y,v):
            return (x+v*side,y+floor+rise,z-u*side) if side else (x+u,y+floor+rise,z+v)
        def cushion(profile,color):
            seats.loft([[at(*p) for p in section(0,h,d,a,b,8,power=.29)]
                        for h,d,a,b in profile],color)
        def beam(u,y,v,w,h,d,color):
            seats.box(at(u,y,v),(d,h,w) if side else (w,h,d),color)
        # Steel pedestal, rounded cushion and two swept back panels.
        beam(0,.164-rise*.5,0,.241,.329+rise,.253,'steel')
        cushion([(.292,.035,.234,.192),(.369,.021,.263,.238),(.402,.029,.248,.192)],'fabric')
        cushion([(.356,.219,.241,.052),(.987,.261,.248,.074),
                 (1.104,.273,.184,.053)],'vinyl')
        beam(0,.917,.184,.419,.158,.048,'brand')
        beam(0,.936,.156,.408,.038,.021,'seat')
        beam(0,.812,.311,.383,.129,.057,'dark')
    if rail:
        for s in (-1,1):
            for i in range(-3,4):
                seat(.928*s,.577*i,s)
    else:
        for s in (-1,1):
            for z in (-1.22,-.456,.321):
                seat(.833*s,z,0)
            if s<0:
                seat(-.833,1.109,0)
                seat(-.879,1.917,0)
            seat(.867*s,2.879,0,True)
        for i in range(-1,2):
            seat(i*.592,3.965,0)
    seats.build()
    street_cabin(model,rail,w,k,length)

def street_cabin(model,rail,w,k,length):
    """Keep the view through the windows for passing street cameras.
    Fine seams and small fittings are resolved only near the vehicle.
    """
    p=model.part('Street view • cabin',0,'street')
    floor=.326+k
    def panel(x,y,z,a,b,c,slot):
        p.box((x,y+floor,z),(a,b,c),slot)
    # Only the top of the floor and the underside of the roof are visible.
    for y,z,m in [(0,length-.24,'floor'),(2.264,length-.63,'ceiling')]:
        p.face([(i*(w-.061),floor+y,j*z) for i,j in [(-1,-1),(-1,1),(1,1),(1,-1)]],
               m,(0,1 if y<1 else -1,0))
    for s in (-1,1):
        panel(s*.742,2.171,0,.188,.046,length*2-1.534,'light')
        for z in ([-2.241,-.06,2.241] if rail else [-2.818,.516,2.035]):
            panel(s*.581,1.067,z,.058,2.213,.057,'stanchion')
        if rail:
            panel(.91*s,.346,0,.424,.11,3.972,'fabric')
            panel(1.183*s,.756,0,.107,.69,3.974,'vinyl')
            for i in range(-3,4):
                panel(1.066*s,.918,.577*i,.046,.151,.417,'brand')
        else:
            for z in (-2.34,2.767):
                panel(.992*s,.352,z,.401,.737,1.082,'vinyl')
            for z in ([-1.22,-.456,.321,1.109,1.917] if s<0 else [-1.22,-.456,.321]):
                panel(.833*s,.723,z+.263,.492,.759,.12,'vinyl')
                panel(.833*s,.909,z+.184,.419,.15,.043,'brand')
            panel(.867*s,1.07,3.142,.492,.723,.12,'vinyl')
    if rail:
        for end in (-1,1):
            panel(0,1.899,end*(length-1.837),1.99,.363,.087,'dark')
    else:
        panel(0,.723,4.226,1.68,.725,.128,'vinyl')
        panel(0,2.093,-2.894,1.336,.285,.162,'dark')
    panel(-.574,.514,-length+.526,1.081,.57,.576,'dark')
    panel(-.574,1.014,-length+1.503,.543,1.067,.118,'fabric')
    obj=p.build()
    obj.hide_viewport=obj.hide_render=True
