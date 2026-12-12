"""Uniforms and clothes layered on the two adult rigs. Y-up metres."""
from math import cos,sin,pi
from studio import section,TAU,blend
from tailoring import torso,arms,shoes

# Small independent pieces let the same pattern fit fitted and regular cuts.
def edge(a,b,p):
    return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])


def clip(points,a,b,sign):
    # Clip the fabric against the print, retaining its exact 3D surface.
    last=points[-1]
    u=sign*edge(a,b,last)
    result=[]
    for p in points:
        v=sign*edge(a,b,p)
        if (v<0)!=(u<0):
            ratio=u/(u-v)
            result.append(tuple(x+(y-x)*ratio for x,y in zip(last,p)))
        if v>=0:
            result.append(p)
        u,last=v,p
    return result


def print_blocks(rings):
    # The browser splits the quads across the first and third vertices.
    panels=[]
    for lo,hi in zip(rings,rings[1:]):
        for i in range(len(lo)):
            j=(i+1)%len(lo)
            for tri in ([lo[i],hi[i],hi[j]],[lo[i],hi[j],lo[j]]):
                if abs(edge(*tri))<1e-9:
                    continue
                x,y,z=zip(*tri)
                panels.append((min(x),min(y),max(x),max(y),edge(*tri)>0,tri))

    def print_patch(obj,pts,col,lift=.007,back=False):
        x,y=zip(*pts)
        xmin,ymin,xmax,ymax=min(x),min(y),max(x),max(y)
        borders=list(zip(pts,pts[1:]+pts[:1]))
        area=sum(a[0]*b[1]-a[1]*b[0] for a,b in borders)
        sign=1 if area>0 else -1
        for x0,y0,x1,y1,rear,tri in panels:
            if back!=rear or x0>=xmax or y0>=ymax or x1<=xmin or y1<=ymin:
                continue
            poly=tri
            for a,b in borders:
                poly=clip(poly,a,b,sign)
                if len(poly)<3:
                    break
            if len(poly)>=3:
                obj.face([(x,y,z+(lift if back else -lift)) for x,y,z in poly],col)
    return print_patch


def layers(model,narrow,cloth,rings):
    patch=print_blocks(rings)
    def piece(name,key):
        return model.part(name,33,key)
    def strip(p,lo,hi,w,c,lift=.007,back=False):
        for i in range(-4,4):
            x=i*w*.25
            patch(p,[(x,lo),(x+.25*w,lo),(x+.25*w,hi),(x,hi)],c,lift,back)
    def mirrored(s,points):
        return [(x*s,y) for x,y in points]
    def band(p,col):
        # Trace the actual neck opening from shoulder to nape. A rigid
        # ellipse would sit inside the wider of the two shirt patterns.
        rows=[]
        for k in range(4):
            row=[]
            for i in range(len(rings[0])):
                front=max(0,cos(i*TAU/len(rings[0])))
                y=[1.478,1.482,1.486,1.490][k]-[.020,.012,.007,0][k]*front**2
                x0,y0,z0=rings[-2][i]
                x1,y1,z1=rings[-1][i]
                f=min(1,(y-y0)/(y1-y0))
                if f<0:
                    x0,y0,z0=rings[-3][i]
                    x1,y1,z1=rings[-2][i]
                    f=(y-y0)/(y1-y0)
                ratio=[1.072,1.087,1.075,.89][k]
                row.append(((x0+(x1-x0)*f)*ratio,y,(z0+(z1-z0)*f)*ratio))
            rows.append(row)
        p.loft(rows,col,False)
    p=piece('Ribbed neckline','crew')
    band(p,'hem')
    p.build()
    p=piece('Marina • woven stripe','marina')
    for back in (False,True):
        for j,(lo,hi) in enumerate([(1.276,1.293),(1.301,1.320),(1.329,1.349)]):
            strip(p,lo,hi,.155 if narrow else .184,['hem','stripe','tee'][j],.006,back)
    p.build()
    p=piece('Sunrise • screen print','sunset')
    # A rising sun over three waves, curved over the front of the knit.
    for y,h,w,col in [(1.231,.012,.081,'panel'),(1.252,.014,.101,'stripe'),(1.277,.012,.103,'tee')]:
        strip(p,y,y+h,w,col,.006)
    # Concentric rings keep the print above the convex chest even in a
    # slim cut. A single fan can sink into the cloth halfway along a ray.
    def sun(j,r):
        a=j*pi/12
        return cloth(.092*r*cos(a),1.302+.076*r*sin(a),.009)
    for j in range(12):
        for k in range(4):
            r,t=k*.25,(k+1)*.25
            pts=[sun(j,r),sun(j,t),sun(j+1,t),sun(j+1,r)]
            p.face(pts,'stripe' if j<10 else 'panel',(0,0,-1))
    p.build()
    p=piece('Polo • folded collar and button stand','polo')
    band(p,'panel')
    for s in (-1,1):
        patch(p,mirrored(s,[(.066,1.468),(.125,1.444),(.069,1.381),(.015,1.409)]),'panel',.014)
        patch(p,mirrored(s,[(.066,1.472),(.110,1.455),(.062,1.412),(.019,1.422)]),'hem',.019)
    for y,h in [(1.323,1.348),(1.348,1.386),(1.386,1.413),(1.413,1.434)]:
        patch(p,[(-.013,y),(.013,y),(.013,h),(-.013,h)],'hem')
    for y in (1.334,1.366,1.398):
        p.oval(cloth(0,y,.010),(.0038,.0038,.002),'button',5,3)
    p.build()
    p=piece('Field shirt • breast pockets and pin','field')
    for s in (-1,1):
        patch(p,mirrored(s,[(.046,1.335),(.145,1.335),(.141,1.25),(.095,1.236),(.047,1.250)]),'hem',.007)
        patch(p,mirrored(s,[(.042,1.347),(.148,1.347),(.147,1.320),(.096,1.306),(.042,1.320)]),'panel',.012)
        p.oval(cloth(.092*s,1.319,.014),(.005,.005,.003),'button',6,3)
        patch(p,mirrored(s,[(.095,1.449),(.165,1.428),(.158,1.412),(.086,1.425)]),'hem',.018)
    patch(p,[(-.126,1.360),(-.066,1.360),(-.066,1.379),(-.126,1.379)],'stripe',.010)
    p.build()
    p=piece('Transit • tailored lapels and brass buttons','blazer')
    band(p,'tee')
    for s in (-1,1):
        for lo,w,hi,r in [(1.164,0,1.25,.021),(1.25,.021,1.341,.046),(1.341,.046,1.399,.063),(1.399,.063,1.454,.075)]:
            patch(p,[(0,lo),(s*w,lo),(s*r,hi),(0,hi)],'tee',.010)
            patch(p,mirrored(s,[(w,lo),(w+.028,lo),(r+.043,hi),(r,hi)]),'hem',.014)
        patch(p,mirrored(s,[(.033,1.223),(.120,1.361),(.095,1.392),(.077,1.367)]),'panel',.017)
        patch(p,mirrored(s,[(.088,1.367),(.126,1.409),(.068,1.466),(.055,1.416)]),'panel',.020)
        patch(p,mirrored(s,[(.071,1.473),(.091,1.454),(.024,1.374),(.005,1.404)]),'tee',.022)
        patch(p,mirrored(s,[(.052,1.095),(.120,1.104),(.116,1.126),(.052,1.118)]),'hem')
    for y in (1.140,1.071,1.012):
        p.oval(cloth(0,y,.011),(.008,.008,.0035),'button',7,4)
    for lo,a,hi,b in [(1.215,0,1.236,.020),(1.236,.020,1.332,.012),(1.332,.012,1.394,.010),(1.394,.010,1.410,.021)]:
        patch(p,[(-a,lo),(a,lo),(b,hi),(-b,hi)],'stripe',.024)
    p.build()
    p=piece('Ground services • enamel wings','wings')
    for s in [-1,1]:
        patch(p,[(.117,1.336),(.117+.036*s,1.353),(.117+.036*s,1.345),(.117,1.326)],'gold',.016)
    p.oval(cloth(.117,1.338,.020),(.008,.008,.004),'button',8,4)
    p.build()
    p=piece('Market • waist apron, pen and ties','apron')
    for s in (-1,1):
        path=[cloth(s*x,y,.010) for x,y in [(.066,1.468),(.095,1.434),(.097,1.395),(.103,1.341),(.107,1.302)]]
        p.pipe(path,(.013,.005),'apron',6)
        p.box(cloth(.104*s,1.312,.016),(.018,.015,.006),'button')
    for j,(lo,hi) in enumerate(zip([.967,1.031,1.125,1.208,1.270],[1.031,1.125,1.208,1.27,1.316])):
        strip(p,lo,hi,.13 if j<2 else .119,'apron',.014)
    strip(p,1.060,1.131,.081,'panel',.020)
    strip(p,1.123,1.137,.081,'stripe',.024)
    p.box(cloth(-.052,1.16,.026),(.010,.087,.009),'hem')
    p.box(cloth(-.052,1.201,.025),(.011,.023,.011),'button')
    p.build()
    p=piece('Street crew • contrast tape','utility')
    for back in (False,True):
        for s in [-1,1]:
            for lo,hi in zip([1.141,1.207,1.288,1.339,1.39],[1.207,1.288,1.339,1.39,1.445]):
                for a,b,key in [(.072,.125,'stripe'),(.083,.116,'tee')]:
                    patch(p,mirrored(s,[(a,lo),(b,lo),(b,hi),(a,hi)]),key,.010 if key=='tee' else .006,back)
        strip(p,1.096,1.139,.135,'stripe',.007,back)
        strip(p,1.106,1.128,.134,'tee',.010,back)
    p.build()
    p=piece('Clinic • medicine patch','clinic')
    for back in (False,True):
        x,y,k=(0,1.299,2.2) if back else (.1,1.312,1)
        for cx,w,h in [(0,.013,.039),(-.026,.013,.013),(.026,.013,.013)]:
            patch(p,[(x+(cx+u*w)*k,y+v*h*k) for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]],'tee',.009,back)
    p.build()


def simple_torso(model,narrow,level):
    w=.204*.96 if narrow else .227*1.08
    waist=.176 if narrow else .198
    n=12 if level==1 else 7
    p=model.part('Street • shirt and neck',33)
    body=[(.959,waist,.140,.147), (1.051,waist*.951,.137,.137),(1.158,waist*.88,.136,.130),
          (1.271,w*.950,.153,.145),(1.354,w,.157,.145),(1.430,w,.122,.115),(1.467,w*.74,.085,.095),
          (1.483,.080,.071,.075)]
    if level==2:
        body=[body[i] for i in (0,4,5,7)]
    def cross(y,w,f,b):
        return section(0,y,.001,w,f,n,b,.87)
    rings=[cross(*r) for r in body]
    p.loft(rings,lambda j,i:'hem' if j==len(rings)-2 else 'coat')
    p.loft([section(0,y,z,w,d,7 if level==1 else 5) for y,z,w,d in [
        (1.470,.009,.069,.064),(1.559,-.008,.053,.057)]],'shade',False)
    p.build()
    if level>1:
        return
    # Preserve large fields of color in the middle distance. The inset pieces
    # use the same seam vertices as the parent torso with a small lift.
    def panel(name,key,rows,col,lo=4,hi=8,extra=.010):
        obj=model.part(name,33,key)
        for i in range(len(rows)-1):
            for k in range(lo,hi):
                def v(j,s):
                    x,y,z=rings[rows[j]][s%n]
                    return (x,y,z+(extra if z>0 else -extra))
                obj.face([v(i,k),v(i+1,k),v(i+1,k+1),v(i,k+1)],col if type(col)==str else col[i])
        obj.build()
    panel('Deck shirt','marina',[3,4],'stripe',-2,2)
    panel('Deck shirt • back','marina',[3,4],'stripe')
    panel('Chest print','sunset',[3,4],'stripe',-1,1)
    panel('Market overalls','apron',[0,1,2,3,4],'apron',-1,1)
    panel('Dinner jacket','blazer',[4,5,6,7],'tee',-1,1)
    panel('Signal vest','utility',[1,2],'stripe',-2,2)
    panel('Signal vest • back','utility',[1,2],'stripe')


def legs(model,narrow,level):
    n=[10,7,5][level]
    w=.183 if narrow else .195
    p=model.part('Hips and waistband')
    hips=[(.793,.69,.103),(.85,1,.125),(.912,1.02,.137),(.94,1.02,.134),(.995,.95,.122)]
    if level:
        hips=[hips[0],hips[1],hips[-1]]
    p.loft([section(0,y,.013,w*r,d,n+2,power=.88) for y,r,d in hips],'pants')
    if not level:
        p.loft([section(0,y,.007,w*r,d,14,power=.86) for y,r,d in
                [(.925,1.026,.141),(.961,1.012,.142)]],'leather',False)
        p.box((0,.946,-.139),(.055,.035,.012),'button')
        p.box((0,.946,-.146),(.040,.022,.009),'leather')
        for s in [-1,1]:
            p.box((s*.077,.946,-.12),(.014,.05,.016),'pants')
    p.build()
    for j in (0,1):
        s=2*j-1
        leg=model.part('Thigh • hem and knee',10+j)
        thigh=[(.448,.116,-.019,.044,.057),(.476,.116,-.018,.070,.070),(.511,.116,-.013,.075,.077),
               (.561,.115,-.012,.081,.085),(.576,.115,-.012,.089,.091),(.591,.114,-.010,.091,.093),
               (.659,.112,.000,.096,.105),(.750,.110,.008,.104,.115),(.822,.105,.010,.109,.13),
               (.889,.102,.016,.103,.132),(.932,.100,.011,.094,.114)]
        def ring(row):
            y,x,z,w,d=row
            return section(s*x,y,z,w if narrow else w*1.050,d,n,power=.91)
        ids=[[0,1,2,3,4,5,6,7,8,9,10],[0,2,4,5,7,8,10],[0,4,9]][level]
        def color(k,i):
            v=ids[k]
            if v<4:
                return 'knee'
            if v==4 and level<2:
                return 'cuff'
            return 'seam' if not level and i==(2 if j else 7) else 'pants'
        leg.loft([ring(thigh[i]) for i in ids],color)
        if not level:
            for a in range(n):
                b=(a+1)%n
                if a not in (4,5):
                    continue
                lo,hi=ring(thigh[7]),ring(thigh[9])
                leg.face([(x,y,z+.004) for x,y,z in (lo[a],hi[a],hi[b],lo[b])],'wash')
        leg.build()
        calf=model.part('Ankle • calf and socks',14+j)
        shin=[(.117,.123,.015,.051,.053),(.154,.123,.017,.060,.063),(.185,.123,.018,.061,.068),
              (.204,.122,.017,.061,.066),(.276,.121,.023,.065,.070),(.360,.12,.015,.073,.085),
              (.393,.118,.007,.076,.087),(.442,.117,-.006,.073,.080),(.49,.116,-.017,.072,.074),
              (.519,.116,-.020,.063,.066),(.538,.116,-.020,.033,.036)]
        ids=[list(range(11)),[0,2,4,6,8,9],[0,5,9]][level]
        calf.loft([ring(shin[i]) for i in ids],lambda k,i:'sock' if ids[k]<2 else 'knee')
        calf.build()


def simple_arms(model,narrow,level,s):
    top=(s*(.204*.96 if narrow else .227*1.08)*.86,1.414,.003)
    elbow=(s*(.246 if narrow else .271),1.158,.013)
    wrist=(s*(.235 if narrow else .26),.916,-.032)
    upper=12+(s>0)
    lower=16+(s>0)
    fit=.87 if narrow else 1
    mid=level==1
    def form(part,start,end,sizes,colors,n):
        part.pipe([blend(start,end,t) for t,r in sizes],[(r*fit,r*1.05*fit) for t,r in sizes],
                  lambda j,i:colors[j],n)
    p=model.part('Short sleeve • shoulder',upper)
    if mid:
        form(p,top,elbow,[(-.14,.038),(.10,.079),(.42,.074),(.5,.073),(.76,.062),(.98,.052),(1.1,.037)],
             ['coat','coat','hem','sleeve','sleeve','sleeve'],6)
    else:
        form(p,top,elbow,[(-.12,.061),(.46,.078),(1.04,.05)],['coat','sleeve'],5)
    p.build()
    p=model.part('Wrist and hand',lower)
    if mid:
        form(p,elbow,wrist,[(-.07,.042),(.18,.055),(.34,.052),(.90,.03),(1.04,.028)],
             ['sleeve','sleeve','skin','skin'],6)
        x,y,z=wrist
        p.loft([section(x,y+h,z-.007,w,d,6) for h,w,d in
                [(-.142,.011,.02),(-.102,.019,.039),(-.051,.024,.044),(.006,.023,.029)]],'skin')
        p.pipe([(x,y-.04,z-.03),(x-.015*s,y-.084,z-.055)],[.016,.009],'skin',5)
    else:
        form(p,elbow,wrist,[(-.05,.047),(.91,.03),(1.34,.037),(1.57,.020)],['skin']*3,5)
    p.build()


def body(model,narrow,level):
    model.meta={'slim':narrow}
    if level:
        simple_torso(model,narrow,level)
    else:
        torso(model,narrow,False,layers)
    legs(model,narrow,level)
    for s in (-1,1):
        if not level:
            arms(model,narrow,False,s)
        else:
            simple_arms(model,narrow,level,s)
        if level==2:
            p=model.part('Distant trainer',34+(s>0))
            p.loft([section(.123*s,y,z,w,d,6) for y,z,w,d in [(.024,-.035,.074,.153),(.128,.008,.066,.110)]],'shoe')
            p.build()
        else:
            shoes(model,narrow,level==1,s)
