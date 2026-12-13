"""Portraits for Bayline. Dimensions are in metres, local to the chin."""
from math import cos, sin, exp, pi
from studio import TAU


def portrait(model,narrow,low,traits=None,*,focus=None,neck=False):
    traits_map=traits or {}
    p=model.part('Profile • ears and facial planes',32)
    lid=model.part('Lids',37)
    brow=p if low else model.part('Brow acting',49)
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
    scalp=rows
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

    # The street face follows the same outer contour. Simplify only
    # the rigid base. Facial controls and the small raised patches still
    # sample the full surface so the eyes and lips do not change axes.
    street=focus=='street'
    coords=[0,.108,.208,.35,.54,.72,.875,.98,1.] if street else edge
    profile=[row for j,row in enumerate(rows) if j not in (1,4,6,9,13,15,17)] if street else rows

    def ring(row):
        y,w,front,back,side=row
        front_arc=[head(w*f,y,skin_depth(w*f,row)) for f in coords]
        steps=4 if low else 6 if street else 10
        back_arc=[head(w*cos(pi*i/steps),y,side+(back-side)*sin(pi*i/steps)) for i in range(1,steps)]
        return front_arc+back_arc+[head(-w*f,y,skin_depth(-w*f,row)) for f in reversed(coords[1:])]

    rings=[ring(row) for row in profile]
    if neck:
        from nape import jaw_arc
        jaw_arc(rings,traits_map.get("chin_lift",0))
    beard=traits_map.get('beard',not narrow)
    if beard:
        from beard import cut_beard
        cut_beard(p,profile,rings,coords,low,neck)
    elif neck:
        n=len(rings[0]);s=len(coords)-1
        for j,(a,b) in enumerate(zip(rings,rings[1:])):
            for i in range(n):
                if j<7 and s<=i<n-s:continue
                k=(i+1)%n
                p.face([a[i],b[i],b[k],a[k]],'skin')
        p.face(rings[-1][::-1],'skin')
    else:
        p.loft(rings,'skin')
    if neck:
        from nape import anatomy,attach
        weights=anatomy(p,rings,len(coords)-1,narrow,beard,traits_map.get('influences'))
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

    eyeline=.121 if narrow else .119
    if not low:
        # Fit the centre of rotation to each cornea. The local tangent
        # varies with the spacing of the eyes and width of the face.
        x=.0345+traits_map.get('eyes',0)
        y=eyeline+.0005*traits_map.get('tilt',0)
        dx=(surface(x+.001,y)-surface(x-.001,y))/(.002*sx)
        dy=(surface(x,y+.001)-surface(x,y-.001))/(.002*sy)
        radius=.0155/(1+dx**2+dy**2)**.5
        pole=head(x-dx*radius/sx,y-dy*radius/sy,surface(x,y)-.007+radius)
        if not hasattr(model,'meta'):
            model.meta={}
        model.meta['iris']=[round(t,6) for t in pole]
    for s in [-1,1]:
        def eye(points,color,obj=p):
            if traits and color!='nostril':
                points=[(x+traits_map['eyes'],y+traits_map['tilt']*(x-.034),d) for x,y,d in points]
            patch([(s*x,y,d) for x,y,d in points],color,obj)
        def disc(x,y,w,h,lift,color,obj=p):
            steps=12 if w>.003 else 7
            eye([(x+w*sin(i*TAU/steps),y+h*cos(i*TAU/steps),lift) for i in range(steps)],color,obj)
        eye_shape=[(.016,eyeline,.003),(.024,eyeline+.005,.003),(.036,eyeline+.007,.004),
                   (.046,eyeline+.005,.003),(.054,eyeline+.002,.002),(.044,eyeline-.004,.003),
                   (.033,eyeline-.005,.005),(.023,eyeline-.003,.003)]
        if low:
            eye([(.018,eyeline,.004),(.038,eyeline+.005,.007),(.055,eyeline+.002,.004),(.032,eyeline-.005,.007)],'lash')
        else:
            eye(eye_shape,'sclera')
            iris=model.part('Iris and pupil '+('.L' if s<0 else '.R'),47+int(s>0))
            disc(.0345,eyeline+.0003,.00655,.0058,.0063,'lash',iris)
            disc(.0345,eyeline,.00565,.005,.0071,'iris',iris)
            disc(.0345,eyeline+.0004,.0033,.0036,.008,'pupil',iris)
            disc(.0345+s*.002,eyeline+.002,.00118,.0012,.0089,'glint',iris)
            iris.build()
            eye([(.016,eyeline,.005),(.024,eyeline+.006,.005),(.036,eyeline+.008,.006),
                 (.046,eyeline+.006,.005),(.057,eyeline+.003,.004),(.049,eyeline+.003,.005),
                 (.036,eyeline+.005,.006),(.025,eyeline+.004,.005)],'lash')
            eye([(.018,eyeline-.001,.003),(.033,eyeline-.005,.005),(.047,eyeline-.003,.004),(.053,eyeline,.003),
                 (.044,eyeline-.005,.004),(.032,eyeline-.007,.005)],'blush')
            eye([(.019,eyeline+.007,.002),(.033,eyeline+.012,.003),(.045,eyeline+.010,.003),(.055,eyeline+.006,.002),
                 (.044,eyeline+.008,.003),(.032,eyeline+.010,.003)],'shade')
            # A lid wraps around the curved cornea and returns to the skin.
            # Draw one continuous row of lashes across its lower edge.
            last=None
            for x in (.010,.016,.024,.031,.039,.046,.054,.061):
                u=(x-.035)/.025
                w=max(0,1-u**4)
                h=eyeline+u*(.001+.002*u)
                xx=s*(x+traits_map.get('eyes',0))
                h+=traits_map.get('tilt',0)*(x-.034)
                def cover(d,lift):
                    y=h+d*(.64+.36*w)
                    return head(xx,y,surface(xx,y)+.0006-w*lift)
                edge_points=[cover(d,v) for d,v in [(.016,0),(.009,.0106),
                            (-.00135,.0121),(-.00135-.0015*w,.0121),(-.007,.0098),(-.015,0)]]
                if last:
                    for k in range(len(edge_points)-1):
                        lid.face([last[k],last[k+1],edge_points[k+1],edge_points[k]],
                                 'lash' if k==2 else 'skin',(0,0,-1))
                last=edge_points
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
        eye([(.014,.137,.004),(.023,top-.004,.004),(.033,top,.0042),(.042,top+.001,.004),
             (.048,top+.0004,.004),(.056,top-.002,.004),(.063,.136,.004),(.068,.133,.003),
             (.058,top-.005,.004),(.048,top-.005,.004),(.041,top-.005,.004),(.033,top-.006,.0042),
             (.022,.134,.004),(.016,.134,.004)],'brow',brow)

    if not low:
        from speech import mouth
        mouth(model,p,head,surface,traits_map)
    else:
        patch([(-.027,.051,.002),(0,.054,.004),(.027,.051,.002),(0,.045,.004)],'lip')
    if beard and not low:
        for s in (-1,1):
            patch([(s*.0009,.064,.002),(s*.009,.068,.003),(s*.016,.0685,.003),
                   (s*.024,.065,.003),(s*.032,.059,.003),(s*.037,.053,.003),
                   (s*.036,.046,.003),(s*.031,.052,.003),(s*.022,.057,.003),
                   (s*.014,.059,.002),(s*.005,.059,.002)],'beard')
    profile_obj=p.build()
    if neck:attach(profile_obj,weights)
    lid.build()
    if not low:
        brow.build()
    if traits is None:
        from groom import groom
        groom(model,narrow,low,head,scalp,skin_depth,focus)
