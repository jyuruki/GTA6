"""Portraits for Bayline. Dimensions are in metres, local to the chin."""
from math import cos, sin, exp, pi
from studio import section, blend, TAU


def portrait(model,narrow,low,traits=None):
    traits_map=traits or {}
    p=model.part('Profile • ears and facial planes',32)
    lid=model.part('Lids',37)
    lips=model.part('Lip movement',38)
    y0,z0=1.518,-.024
    sx=traits_map.get('width',.935 if narrow else 1.025)
    sy=traits_map.get('height',.975 if narrow else 1.015)

    def head(x,y,d):
        return (x*sx,y0+y*sy,z0+d)

    # Anatomy in horizontal sections. The extra loops at the bridge, nostrils
    # and brow carry their own depth, keeping the profile continuous in motion.
    jaw=traits_map.get('jaw',.87 if narrow else 1.06)
    rows=[
        (.000,.024*jaw,-.082,.030,-.023),
        (.006,.037*jaw,-.093,.041,-.012),
        (.017,.054*jaw,-.095,.054,.001),
        (.026,.060*jaw,-.093,.066,.006),
        (.028,.061*jaw,-.092,.069,.007),
        (.031,.063*jaw,-.092,.072,.008),
        (.042,.070*jaw,-.096,.080,.011),
        (.052,.075*jaw,-.097,.085,.013),
        (.062,.078*jaw,-.096,.090,.013),
        (.071,.081*(.65+.35*jaw),-.094,.094,.010),
        (.076,.082*(.70+.30*jaw),-.094,.096,.009),
        (.081,.083,-.095,.099,.008),
        (.086,.084,-.096,.103,.007),
        (.091,.085,-.097,.105,.006),
        (.100,.087,-.095,.108,.006),
        (.110,.088,-.094,.111,.006),
        (.119,.087,-.094,.113,.006),
        (.128,.086,-.096,.115,.005),
        (.137,.086,-.100,.116,.004),
        (.146,.087,-.102,.116,.003),
        (.157,.088,-.102,.115,.003),
        (.174,.089,-.100,.112,.002),
        (.191,.087,-.094,.106,.001),
        (.207,.079,-.083,.095,.001),
        (.222,.065,-.065,.078,.003),
        (.232,.045,-.045,.061,.006),
        (.238,.020,-.017,.030,.007)]
    # Blend the jaw into the zygomatic arch over the whole lower face.
    # A single transition loop gives an unnatural shelf in grazing light.
    def width(y,w):
        prev=jaw if y<=.062 else (.65+.35*jaw) if y==.071 else (.70+.30*jaw) if y==.076 else 1
        f=max(0,min(1,(y-.029)/.081))
        return w/prev*(1+(jaw-1)*(1-f*f*(3-2*f)))*(1+.55*traits_map.get('cheek',0)*exp(-((y-.104)/.031)**2))
    rows=[(y,width(y,w),front-traits_map.get('chin',0)*exp(-((y-.018)/.024)**2),back,side)
          for y,w,front,back,side in rows]
    if low:
        rows=[rows[i] for i in (1,6,10,12,16,19,22,24)]
    edge=[0,.058,.108,.158,.208,.27,.35,.44,.54,.635,.72,.805,.875,.935,.98,1.]
    if low:
        edge=[0,.19,.47,.74,.93,1.]

    def bump(a,x,w):
        return exp(-((a-x)/w)**2)

    def skin_depth(x,row):
        y,w,front,back,side=row
        f=min(1,abs(x)/w)
        # Flatter anterior arc and an elliptical back of the head.
        d=front+(side-front)*(1-(1-f**2.46)**.59)
        cheek=.0055*bump(y,.102,.026)*bump(f,.65,.28)
        socket=.0052*bump(y,.123,.015)*bump(f,.42,.26)
        chin=.004*bump(y,.014,.012)*bump(f,0,.66)
        muzzle=.0045*bump(y,.051,.019)*bump(f,.05,.53)
        bridge=traits_map.get('bridge',.018 if narrow else .021)*bump(y,.093,.028)*bump(x,0,traits_map.get('nose',.010))
        tip=.009*bump(y,.087,.009)*bump(x,0,.011)
        wing=.010*bump(y,.082,.006)*bump(abs(x),.013,.006)
        if y<.079:
            bridge*=max(0,(y-.071)/.008)
        return d+socket-cheek-chin-muzzle-bridge-tip-wing

    def surface(x,y):
        index=1
        while index+1<len(rows) and rows[index][0]<y:
            index+=1
        a,b=rows[index-1:index+1]
        t=max(0,min(1,(y-a[0])/(b[0]-a[0])))
        def at(r):
            f=abs(x)/r[1]
            k=1
            while k+1<len(edge) and edge[k]<f:
                k+=1
            u,v=edge[k-1:k+1]
            s=min(1,(f-u)/(v-u))
            return skin_depth(u*r[1],r)*(1-s)+skin_depth(v*r[1],r)*s
        return at(a)*(1-t)+at(b)*t

    def ring(row):
        y,w,front,back,side=row
        front_arc=[head(w*f,y,skin_depth(w*f,row)) for f in edge]
        steps=4 if low else 10
        back_arc=[head(w*cos(pi*i/steps),y,side+(back-side)*sin(pi*i/steps)) for i in range(1,steps)]
        return front_arc+back_arc+[head(-w*f,y,skin_depth(-w*f,row)) for f in reversed(edge[1:])]

    p.loft([ring(row) for row in rows],'skin')
    def patch(points,color,obj=p):
        # The raised centre gives lips, lids and eyes a convex silhouette.
        def at(v):
            x,y,h=v
            return head(x,y,surface(x,y)-h)
        if traits and color in ('lip','rose','blush','nostril') and points[0][1]<.065:
            points=[(x*traits_map['mouth'],.050+(y-.050)*traits_map['lip'],d) for x,y,d in points]
        vertices=[at(v) for v in points]
        if len(vertices)==3 or low:
            obj.face(vertices,color,(0,0,-1))
            return
        center=at([sum(v)/len(points) for v in zip(*points)])
        for a,b in zip(vertices,vertices[1:]+vertices[:1]):
            obj.face([center,a,b],color,(0,0,-1))

    for s in [-1,1]:
        def eye(points,color,obj=p):
            if traits and color!='nostril':
                points=[(x+traits_map['eyes'],y+traits_map['tilt']*(x-.034),d) for x,y,d in points]
            patch([(s*x,y,d) for x,y,d in points],color,obj)
        def disc(x,y,w,h,lift,color):
            steps=12 if w>.003 else 7
            eye([(x+w*sin(i*TAU/steps),y+h*cos(i*TAU/steps),lift) for i in range(steps)],color)
        eyeline=.121 if narrow else .119
        eye_shape=[(.016,eyeline,.003),(.024,eyeline+.005,.003),(.036,eyeline+.007,.004),
                   (.046,eyeline+.005,.003),(.054,eyeline+.002,.002),(.044,eyeline-.004,.003),
                   (.033,eyeline-.005,.005),(.023,eyeline-.003,.003)]
        if low:
            eye([(.018,eyeline,.004),(.038,eyeline+.005,.007),(.055,eyeline+.002,.004),(.032,eyeline-.005,.007)],'lash')
        else:
            eye(eye_shape,'sclera')
            disc(.0345,eyeline+.0003,.00675,.006,.0058,'lash')
            disc(.0345,eyeline,.00565,.005,.0066,'iris')
            disc(.0345,eyeline+.0004,.0034,.0037,.0075,'pupil')
            disc(.0345+s*.002,eyeline+.002,.00125,.0013,.0085,'glint')
            eye([(.016,eyeline,.005),(.024,eyeline+.006,.005),(.036,eyeline+.008,.006),
                 (.046,eyeline+.006,.005),(.057,eyeline+.003,.004),(.049,eyeline+.003,.005),
                 (.036,eyeline+.005,.006),(.025,eyeline+.004,.005)],'lash')
            eye([(.018,eyeline-.001,.003),(.033,eyeline-.005,.005),(.047,eyeline-.003,.004),(.053,eyeline,.003),
                 (.044,eyeline-.005,.004),(.032,eyeline-.007,.005)],'blush')
            eye([(.019,eyeline+.007,.002),(.033,eyeline+.012,.003),(.045,eyeline+.010,.003),(.055,eyeline+.006,.002),
                 (.044,eyeline+.008,.003),(.032,eyeline+.010,.003)],'shade')
            eye([(x,eyeline+(y-eyeline)*1.65,.012) for x,y,d in eye_shape],'skin',lid)
            eye([(.018,eyeline,.0124),(.032,eyeline-.002,.013),(.048,eyeline-.001,.0124),
                 (.055,eyeline+.002,.0124),(.048,eyeline-.002,.013),(.032,eyeline-.0035,.013)],'lash',lid)
            eye([(.006,.079,.002),(.012,.081,.003),(.017,.080,.002),(.013,.077,.002)],'nostril')
            if traits and traits.get('fold'):
                eye([(.021,.109,.0015),(.040,.104,.0018),(.055,.107,.0016),(.040,.105,.002)],'shade')
                eye([(.051,.117,.0012),(.066,.112,.0018),(.060,.116,.0019)],'shade')
                eye([(.006,.159,.0014),(.026,.160,.0016),(.048,.158,.0017),(.027,.159,.0018)],'shade')
            if traits_map.get('mature'):
                # Lower lid, several short creases and a nasolabial fold.
                eye([(.029,.103,.0016),(.048,.101,.0019),(.063,.107,.0013),(.048,.103,.0017)],'shade')
                eye([(.053,.116,.002),(.068,.121,.0017),(.061,.117,.0018)],'shade')
                eye([(.061,.114,.0018),(.071,.114,.0015),(.063,.112,.0014)],'shade')
                eye([(.02,.082,.0019),(.028,.071,.0016),(.037,.057,.0018),(.032,.069,.0014)],'shade')
                eye([(.003,.168,.0014),(.021,.169,.0017),(.055,.164,.0015),(.025,.167,.0016)],'shade')
            if traits_map.get('freckles',narrow):
                for x,y,r in [(.058,.102,.0011),(.047,.099,.0009),(.050,.106,.0013),(.031,.102,.0009),(.024,.097,.0008)]:
                    disc(x+s*.001,y+s*.0015,r,r,.0013,'freckle')
            ex=.089
            p.oval(head(s*ex,.108,.006),(.012,.029,.015),'skin',9,5,-s*.22)
            p.oval(head(s*(ex+.005),.110,-.002),(.007,.018,.009),'shade',8,4,-s*.22)
            p.pipe([head(s*x,y,z) for x,y,z in [(.087,.122,-.005),(.096,.128,-.003),(.100,.124,.004),(.100,.110,.010),(.094,.092,.006)]],
                   [.002,.004,.004,.003,.0015],'skin',5)
            if traits_map.get('earring',narrow):
                p.oval(head(s*.092,.084,.002),(.004,.004,.004),'gold',6,3)
                loop=[head(s*(.095+.008*sin(i*pi/8)),.070+.015*cos(i*pi/8),.001+.008*sin(i*pi/8)) for i in range(17)]
                p.pipe(loop,.0019,'gold',5,False)
        top=traits_map.get('brow',.147 if narrow else .141)
        eye([(.015,.137,.004),(.024,top-.003,.004),(.041,top+.001,.004),(.048,top+.001,.004),(.057,top-.002,.004),
             (.067,.134,.003),(.054,top-.005,.004),(.042,top-.004,.004),(.022,.134,.004)],'brow')

    if not low:
        patch([(-.028,.050,.0015),(-.014,.055,.0035),(-.006,.058,.004),(0,.056,.003),(.006,.058,.004),(.015,.054,.003),
               (.028,.050,.0015),(.012,.049,.004),(0,.048,.005),(-.011,.049,.004)],'lip')
        patch([(-.028,.050,.002),(0,.050,.0055),(.028,.050,.002),(.013,.047,.004),(0,.046,.005),(-.012,.047,.004)],'nostril')
        patch([(-.026,.049,.002),(0,.047,.006),(.026,.049,.002),(.016,.043,.004),(0,.041,.004),(-.016,.043,.004)],'rose',lips)
        patch([(-.009,.044,.006),(0,.045,.007),(.009,.044,.006),(0,.043,.006)],'blush',lips)
    else:
        patch([(-.027,.051,.002),(0,.054,.004),(.027,.051,.002),(0,.045,.004)],'lip')
    if traits_map.get('beard',not narrow):
        # Connected sideburns and short tapered beard, with a clean cheek line.
        for s in [-1,1]:
            # Trace a curved line across existing topology and follow every
            # intermediate loop, so the beard stays above the moving jaw.
            for j in range(19):
                if j+1>=len(rows) or rows[j+1][0]>.125:
                    break
                def boundary(y):
                    if y<.028:
                        return 0
                    lip=.48+.025*cos(y*91)
                    return min(.976,lip+.48*min(1,(max(0,y-.050)/.054)**1.12))
                def rail(row,t):
                    y,w=row[:2]
                    f=boundary(y)+(1-boundary(y))*t
                    return head(s*w*f,y,skin_depth(w*f,row)-.0028)
                steps=5 if low else 13
                for k in range(steps):
                    r0,r1=rows[j:j+2]
                    lo,hi=k/steps,(k+1)/steps
                    dye='beard' if r1[0]<=.026 or low or k else 'stubble'
                    p.face([rail(r0,lo),rail(r1,lo),rail(r1,hi),rail(r0,hi)],dye,(s*.45,0,-1))
            if not low:
                patch([(s*.001,.064,.002),(s*.012,.068,.003),(s*.024,.064,.003),(s*.037,.055,.004),
                       (s*.035,.048,.003),(s*.025,.055,.003),(s*.014,.059,.002),(s*.004,.059,.002)],'beard')
    p.build()
    lid.build()
    lips.build()
    if traits is None:
        hairstyle(model,narrow,low,head)


def hairstyle(model,narrow,low,head):
    p=model.part('Hair • braided crown' if narrow else 'Hair • sculpted coils',32)
    n=12 if low else 28
    # Sweep the hairline around the temple towards the nape.
    rings=[]
    for k,(y,w,d,back) in enumerate([(0,.094,.107,.121),(.190,.096,.104,.12),(.217,.088,.091,.106),(.238,.070,.066,.084),(.250,.035,.026,.047)]):
        row=[]
        for i in range(n):
            a=i*TAU/n
            c,s=cos(a),sin(a)
            h=y
            if not k:
                h=.124+.052*c+.016*max(0,c)**2
                h-=.025*exp(-((c-.24)/.105)**2)
                h+=.006*sin(a*3) if narrow else -.007*abs(s)
            if k==1:
                h+=.010*c
            x=w*s
            z=-c*(d if c>0 else back)
            if c>0:
                z-=.010*abs(s)**2*c
            if not narrow:
                h-=.007
            row.append(head(x,h,z+.003))
        rings.append(row)
    p.loft(rings,'hair')
    if narrow:
        # Asymmetrical rolled twist with a soft outline and a tucked-in end.
        center=head(.025,.244,.084)
        p.oval(center,(.081,.073,.079),'hair',10 if low else 16,6 if low else 9)
        if not low:
            for i in range(11):
                a=TAU*i/11
                strand=[]
                for k in range(8):
                    b=k*pi/7
                    t=a+.72*b
                    strand.append(head(.025+.080*sin(t)*sin(b),.244+.072*cos(b),.084+.074*cos(t)*sin(b)))
                p.pipe(strand,[.004,.009,.012,.013,.012,.011,.007,.003],['lock','hair','shine'][i%3],6)
            for i in range(25):
                a=(i+.25)*TAU/25
                c,s=cos(a),sin(a)
                z=-c*(.108 if c>0 else .122)
                y=.13+.06*c+.010*max(0,c)**2
                path=[(.091*s,y+.001,z*.962),(.095*sin(a+.03),.180+.018*c,z*.984),(.090*sin(a+.10),.207+.009*c,z*.892+.002*s),(.076*sin(a+.21),.230,z*.707+.009+.009*s),(.054*sin(a+.31)+.009,.240,z*.46+.029),(.021,.254,.066)]
                p.pipe([head(*v) for v in path],[.0006,.003,.006,.006,.007,.002],'lock' if i%3 else 'shine',6)
            for s in [-1,1]:
                path=[(.057,.194,-.082),(.075,.184,-.070),(.079,.161,-.061),
                      (.075,.130,-.055),(.082,.099,-.047),(.080,.075,-.043),(.074,.057,-.048)]
                p.pipe([head(s*x,y+(s+1)*.004,z) for x,y,z in path],[.003,.009,.007,.006,.004,.003,.0008],'lock',7)
                p.pipe([head(s*x,y,z) for x,y,z in [(.078,.162,.026),(.091,.127,.028),(.081,.081,.037),(.063,.058,.022)]],
                       [.006,.007,.004,.0007],'hair',6)
    elif not low:
        # Staggered curls. Reduce rings towards the crown.
        for row,(count,w,d,y,r) in enumerate([(24,.084,.093,.194,.0135),(20,.076,.084,.210,.015),(16,.063,.064,.224,.016),(13,.048,.049,.235,.015),(8,.028,.028,.242,.014),(3,.008,.009,.247,.011)]):
            for i in range(count):
                t=(i+row*.44)*TAU/count
                offset=.005*sin(13*i+row*5)
                p.oval(head(w*sin(t),y+offset,-d*cos(t)),(r+.001,r+.001,r+.002),
                       ['hair','lock','hair','shine','lock'][(i+2*row)%5],6,4,.37*cos(i*12))
    p.build()
