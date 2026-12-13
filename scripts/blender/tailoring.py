"""Clothing, anatomy and accessories for the two original cast rigs."""
from math import cos,sin,pi
from studio import section, TAU, blend
from hands import forearm, hand
from fabric import denim_weights, shoulder_weights, sleeve_rings, sleeve_weights, print_blocks


def dress(model,narrow,low,*,neck=False):
    torso(model,narrow,low,neck=neck)
    trousers(model,narrow,low)
    for s in [-1,1]:
        shoes(model,narrow,low,s)
        arms(model,narrow,low,s)


def torso(model,narrow,low,layers=None,*,pattern=None,neck=False):
    part=model.part('Canvas • lining, waist and shoulders',33)
    n=10 if low else 24
    fit=.894 if narrow else 1.06
    shoulder=.204*.96 if narrow else .227*1.08
    rows=[
        (.965,.185*fit,.136,.145,.008),
        (.994,.186*fit,.139,.147,.006),
        (1.008,.186*fit,.14,.149,.009),
        (1.023,.195*fit,.144,.151,.008),
        (1.053,.177*fit,.136,.144,.007),
        (1.130,(.162 if narrow else .178)*fit,.132,.134,.001),
        (1.210,(.173 if narrow else .185)*fit,.140,.138,.001),
        (1.288,.202*fit,.154,.142,-.003),
        (1.339,shoulder,.157,.145,-.003),
        (1.391,shoulder*1.017,.142,.133,.002),
        (1.430,shoulder,.124,.115,.005),
        (1.454,shoulder*.846,.099,.103,.009),
        (1.475,shoulder*.600,.076,.088,.009),
        (1.485,.076,.068,.076,.009)]
    if pattern:
        rows=pattern(rows,narrow)
    if low:
        rows=[rows[k] for k in (0,4,8,10,13)]
    rings=[]
    for j,(y,w,f,b,z) in enumerate(rows):
        ring=section(0,y,z,w,f,n,b,.89)
        # A little slack at the hem and two folds over the shoulder blades.
        for k,(x,h,d) in enumerate(ring):
            a=TAU*k/n
            warp=max(0,1-abs(y-1.054)*7)
            lift=sin(a*7+y*44)*warp*.005
            ring[k]=(x+sin(a)*lift,h+.004*warp*cos(a*4+.7),d-cos(a)*lift)
        rings.append(ring)
    part.loft(rings,'coat')
    neck_rings=[section(0,y,z,w,d,8 if low else 16) for y,z,w,d in [
        (1.441,.018,.104,.085),(1.480,.009,.067,.065),(1.506,.001,.055,.054),
        (1.559,-.006,.050,.052),(1.584,-.010,.053,.055)]]
    if low or layers:
        part.loft(neck_rings,'shade')
    part.build()
    if low:
        return

    def cloth(x,y,lift=.004,back=False):
        sign=1 if back else -1
        i=1
        while i+1<len(rows) and y>rows[i][0]:
            i+=1
        def depth(r):
            hits=[]
            for a,b in zip(r,r[1:]+r[:1]):
                if min(a[0],b[0])<=x<=max(a[0],b[0]) and abs(b[0]-a[0])>1e-6:
                    hits.append(a[2]+(b[2]-a[2])*(x-a[0])/(b[0]-a[0]))
            return (max if back else min)(hits or [0])
        t=max(0,min(1,(y-rows[i-1][0])/(rows[i][0]-rows[i-1][0])))
        return (x,y,depth(rings[i-1])*(1-t)+depth(rings[i])*t+lift*sign)

    if layers:
        layers(model,narrow,cloth,rings)
        return
    jacket=model.part('Outer layer • cuffs, storm flap, hardware',33,'jacket')
    applique=print_blocks(rings)
    def patch(points,color,lift=.005,back=False,part=jacket):
        # Trim to the actual triangles. A single flat ray sinks through
        # a rounded shoulder or collar, especially on the smaller jacket.
        applique(part,points,color,lift,back)
    # Collar and ribbing are real volumes, including a contrasting folded edge.
    def collar(y,w,d):
        # Low at the throat, raised stand at the nape.
        return [(x,h-.041*max(0,cos(i*TAU/24))**3,z)
                for i,(x,h,z) in enumerate(section(0,y,.010,w,d,24))]
    jacket.loft([collar(y,w,d) for y,w,d in [
        (1.458,.112,.103),(1.482,.091,.086),(1.492,.078,.077),(1.497,.072,.070),(1.497,.063,.061)]],
        lambda k,i:'stripe' if k==2 else 'hem',False)
    openings=[(.967,.031),(.996,.034),(1.021,.032),(1.052,.030),(1.130,.033),(1.21,.037),(1.288,.040),
              (1.339,.043),(1.391,.052),(1.430,.061)]
    for (a,x),(b,z) in zip(openings,openings[1:]):
        patch([(-x,a),(x,a),(z,b),(-z,b)],'tee',.007)
        for s in [-1,1]:
            patch([(s*x,a),(s*(x+.009),a),(s*(z+.009),b),(s*z,b)],'hem',.008)
    # Fit each band to the exact triangles under the neckline. The
    # ribbing turns into a folded edge at each end of the collar.
    def neck(u):
        rim=1.443+.031*u*u
        return [(.061*u,1.430),(.067*u,rim-.004),(.068*u,rim+.002),(.071*u,1.485)]
    # Include the crossings on the uppermost coat ring. This welds
    # the clipped surface to the neck without a T seam on either side.
    widths=sorted([rings[-1][i][0]/.071 for i in range(1,5)]+[.158,.458,.684,1.])
    columns=[-w for w in widths[::-1]]+[0.]+widths
    line=[neck(u) for u in columns]
    for a,b in zip(line,line[1:]):
        for j,col in enumerate(['tee','hem','skin' if neck else 'shade']):
            patch([a[j],b[j],b[j+1],a[j+1]],col,.007)
    # Bridge the front of the clavicle into the actual neck ring.
    # Starting exactly at the projected patches avoids a floating lip
    # on the collar when seen from below.
    edge=[cloth(.071*u,1.485,.007) for u in columns]+neck_rings[1][5:12]
    def throat(ring):
        return [blend(ring[i//2],ring[i//2+1],(i%2)*.5) for i in range(-8,9)]+ring[5:12]
    upper=[throat(ring) for ring in neck_rings[2:]]
    mid=[]
    for i,(a,b) in enumerate(zip(edge,upper[0])):
        x,y,z=blend(a,b,.42)
        mid.append((x*.976,y-.0013,z-.0003))
    if neck:
        from nape import collar as collar_bridge,attach
        jacket.loft([edge,mid],'skin',False)
        weights=collar_bridge(jacket,mid)
    else:
        jacket.loft([edge,mid,*upper],'shade',False)
    for s in [-1,1]:
        patch([(s*.060,1.430),(s*.07,1.430),(s*.081,1.48),(s*.068,1.479)],'hem',.008)
        def side(poly):
            return [(s*x,y) for x,y in poly]
        if not narrow:
            patch(side([(.077,1.468),(.133,1.431),(.102,1.367),(.053,1.385)]),'panel',.012)
            patch(side([(.069,1.472),(.118,1.449),(.106,1.394),(.055,1.403)]),'stripe',.015)
            patch(side([(.067,1.344),(.160,1.352),(.155,1.277),(.110,1.255),(.067,1.271)]),'hem')
            patch(side([(.065,1.348),(.164,1.357),(.161,1.328),(.113,1.317),(.065,1.325)]),'panel',.009)
            jacket.oval(cloth(s*.109,1.328,.013),(.005,.005,.002),'button',6,3)
        else:
            patch(side([(.049,1.400),(.167,1.424),(.169,1.409),(.046,1.386)]),'panel')
            patch(side([(.043,1.381),(.164,1.404),(.163,1.394),(.043,1.374)]),'stripe')
            patch(side([(.055,1.110),(.138,1.182),(.143,1.161),(.057,1.091)]),'hem')
            patch(side([(.079,1.471),(.135,1.453),(.089,1.390),(.048,1.391)]),'hem',.010)
        for j in range(3):
            x=.015+j*.046
            patch(side([(x,1.387+x*.19),(x+.046,1.396+x*.19),(x+.046,1.386+x*.19),(x,1.377+x*.19)]),
                  'panel',.006,True)
    if not narrow:
        for i,(y,w) in enumerate(openings[1:-1:2]):
            jacket.oval(cloth(w+.015,y,.009),(.004,.004,.002),'button',6,3)
    else:
        jacket.box(cloth(.044,1.298,.012),(.011,.024,.008),'gold')

    # A stitched migrating tern on the back, split over the curvature of the cloth.
    for s in [-1,1]:
        for pts,color in [
            ([(0,1.292),(.052,1.338),(.109,1.349),(.051,1.318)],'panel'),
            ([(0,1.292),(.051,1.318),(.033,1.296),(.007,1.285)],'stripe'),
            ([(.053,1.339),(.128,1.348),(.087,1.332),(.051,1.318)],'panel'),
            ([(0,1.289),(.025,1.251),(.003,1.267)],'panel')]:
            patch([(x*s,y) for x,y in pts],color,.008,True)
    fabric=jacket.build()
    if neck:attach(fabric,weights)
    tee=model.part('Cotton tee • crew neck and chest print',33,'tee')
    tee.loft(neck_rings,'shade')
    tee.loft([section(0,y,.006,w,d,20) for y,w,d in [(1.465,.108,.096),(1.486,.084,.082),(1.487,.062,.066)]],'hem',False)
    patch([(.064,1.340),(.122,1.339),(.117,1.283),(.090,1.272),(.065,1.282)],'hem',part=tee)
    patch([(.068,1.335),(.116,1.335),(.116,1.323),(.068,1.323)],'stripe',.008,part=tee)
    tee.build()
    necklace=model.part('Pendant • hammered brass',33)
    chain=[(.071,1.477),(.062,1.462),(.052,1.446),(.045,1.428),(.039,1.411),(.031,1.388),(.017,1.370)]
    necklace.pipe([cloth(x,y,.017) for x,y in ([(-x,y) for x,y in chain]+[(0,1.359)]+chain[::-1])],.0016,'gold',5)
    necklace.oval(cloth(0,1.348,.016),(.010,.014,.004),'gold',8,4)
    necklace.oval(cloth(0,1.348,.019),(.005,.008,.003),'dial',6,4)
    necklace.build()


def trousers(model,narrow,low):
    n=8 if low else 18
    w=.183 if narrow else .196
    base=model.part('Waist and belt')
    base.loft([section(0,y,z,r*w,d,n,power=.92) for y,z,r,d in [
        (.792,.019,.63,.092),(.821,.024,.86,.099),(.866,.024,1.03,.121),
        (.910,.021,1.02,.135),(.964,.007,.98,.131),(.995,.007,.94,.121)]],'pants')
    if not low:
        base.loft([section(0,y,.007,w*a,b,n,power=.89) for y,a,b in [(.927,1.015,.146),(.931,1.025,.148),(.960,1.019,.141),(.966,1.008,.138)]],
                  lambda k,i:'leather' if k==1 else 'seam',False)
        base.box((0,.946,-.142),(.058,.040,.012),'button')
        base.box((0,.946,-.149),(.043,.024,.006),'leather')
        base.box((.009,.946,-.153),(.024,.006,.003),'button')
        for s in [-1,1]:
            base.box((s*.075,.946,-.124),(.016,.054,.019),'pants')
    base.build()
    for s in [-1,1]:
        leg=model.part('Denim • thigh and pocket',10+(s==1))
        rows=[
            (.439,.116,-.018,.026,.027),(.453,.116,-.018,.053,.057),
            (.482,.116,-.018,.072,.075),(.519,.116,-.012,.077,.078),
            (.544,.116,-.013,.079,.087),(.557,.115,-.011,.075,.081),
            (.598,.114,-.006,.085,.094),(.688,.112,.004,.098,.105),
            (.756,.109,.008,.108,.119),(.814,.105,.012,.108,.127),
            (.853,.105,.016,.105,.132),(.887,.102,.014,.100,.129),
            (.931,.100,.010,.096,.117)]
        if low:
            rows=[rows[i] for i in (1,3,8,11)]
        def denim(rows):
            result=[]
            for i,(y,x,z,a,b) in enumerate(rows):
                ring=section(x*s,y,z,a if narrow else a*1.06,b,6 if low else 12,power=.93)
                for k,(x,h,d) in enumerate(ring):
                    fold=max(0,1-abs(y-.50)*11)*sin(k*pi/6+.9)*.012
                    ring[k]=(x,h+fold,d)
                result.append(ring)
            return result
        if low:
            leg.loft(denim(rows),'pants')
        else:
            # Share the kneecap with the calf. No end cap inside the fold.
            joint=section(s*.116,.490,-.017,.075 if narrow else .0795,.0785,12,power=.93)
            rings=[joint]+denim(rows[3:])
            leg.loft(rings,'pants',False)
            leg.face(rings[-1][::-1],'pants')
        if not low:
            if not narrow:
                # Gusseted side pocket with a separate flap.
                leg.loft([section(s*x,y,.004,r,d,8,power=.52) for y,x,r,d in [
                    (.568,.197,.012,.049),(.590,.202,.019,.067),(.715,.208,.023,.073),(.732,.200,.017,.070)]],'wash')
                leg.loft([section(s*x,y,.001,r,d,8,power=.50) for y,x,r,d in [
                    (.685,.222,.014,.069),(.712,.221,.020,.077),(.738,.205,.017,.072)]],'seam')
                leg.box((s*.241,.703,.001),(.005,.018,.025),'button')
            # Sew into the bent thigh, including the row where the seat
            # rolls under. Place the folded top edge above the pocket.
            pocket=print_blocks(rings)
            def panel(points,color,lift):
                pocket(leg,[(s*x,y) for x,y in points],color,lift,True)
            panel([(.05,.905),(.156,.892),(.151,.830),(.105,.808),(.054,.830)],'wash',.0045)
            panel([(.047,.912),(.159,.898),(.157,.888),(.049,.902)],'seam',.008)
            panel([(.05,.906),(.155,.893),(.155,.89),(.05,.903)],'wash',.010)
        thigh=leg.build()
        if not low:
            denim_weights(thigh,True)
        shin=model.part('Denim • shin',14+(s==1))
        rows=[(.116,.123,.015,.056,.058),(.144,.123,.016,.067,.066),
              (.157,.123,.016,.073,.068),(.170,.123,.014,.070,.065),
              (.183,.122,.016,.060,.059),(.209,.122,.013,.067,.067),
              (.264,.121,.014,.066,.070),(.346,.120,.013,.077,.086),
              (.397,.118,.007,.079,.088),(.453,.117,-.011,.074,.079),
              (.482,.116,-.016,.074,.078),(.508,.116,-.019,.073,.074),
              (.532,.116,-.019,.053,.056),(.542,.116,-.019,.025,.032)]
        if low:
            rows=[rows[i] for i in (0,7,10,12)]
        if low:
            shin.loft(denim(rows),'pants')
            shin.build()
        else:
            rings=denim(rows[:10])+[joint]
            shin.loft(rings,lambda k,i:'wash' if k in (1,2) else 'pants',False)
            shin.face(rings[0],'pants')
            denim_weights(shin.build(),False)


def shoes(model,narrow,low,s):
    shoe=model.part('Court shoe • leather, suede, laces',34+(s==1))
    x=s*.123
    profile=[(0,-.190),(.042,-.183),(.065,-.153),(.071,-.103),(.064,-.027),
             (.057,.037),(.051,.091),(.031,.108),(0,.112),(-.032,.107),
             (-.050,.091),(-.056,.039),(-.058,-.029),(-.073,-.108),(-.065,-.155),(-.047,-.183)]
    if low:
        profile=profile[::2]
    def ring(y,w,d,f=0,recess=0):
        return [(x+u*w,y+f*max(0,(-v-.13)/.06),.015+v*d+recess) for u,v in profile]
    if low:
        shoe.loft([ring(.026,.99,1),ring(.079,1,1),ring(.153,.83,.58,recess=.021)],'shoe')
    else:
        shoe.loft([ring(.024,.96,.96,.013),ring(.035,1.028,1,.015),ring(.061,1.018,1.01,.014),ring(.073,1,.99,.013)],
                  lambda k,i: ['tread','sole','stripe'][k])
        shoe.loft([ring(.071,.99,.99,.011),ring(.091,.975,.935,.005),ring(.102,.95,.835,.004,.007),
                   ring(.132,.92,.599,0,.019),ring(.161,.879,.521,0,.024),ring(.164,.805,.451,0,.024)],'shoe')
        for j in range(4):
            y=.108+j*.011
            z=-.106+j*.017
            shoe.pipe([(x-.035,y,z),(x,y+.007,z-.007),(x+.035,y+.002,z+.002)],.0028,'lace',5)
        for k in [-1,1]:
            for j in range(2):
                shoe.face([(x+k*.062,.093,-.070+j*.028),(x+k*.067,.081,-.060+j*.028),
                           (x+k*.056,.134,.024+j*.025),(x+k*.057,.135,.008+j*.024)],'panel',(k,0,0))
        shoe.box((x,.138,.101),(.046,.030,.009),'hem')
        shoe.box((x,.142,.107),(.032,.007,.004),'stripe')
    shoe.build()


def arms(model,narrow,low,s):
    shoulder=(s*(.204*.96 if narrow else .227*1.08)*.86,1.414,.003)
    elbow=(s*(.246 if narrow else .271),1.158,.013)
    wrist=(s*(.235 if narrow else .26),.916,-.032)
    arm=12+(s==1)
    fore=16+(s==1)
    fit=.866 if narrow else 1.01
    n=6 if low else 12
    def form(p,start,end,rows,color,cap=True):
        p.pipe([blend(start,end,t) for t,w,d in rows],[(w*fit,d*fit) for t,w,d in rows],color,n,cap)
    upper=model.part('Short sleeve • rounded shoulder',arm)
    rows=[(-.175,.020,.026),(-.130,.044,.054),(-.074,.061,.069),
          (.016,.070,.078),(.165,.077,.083),(.329,.076,.078),
          (.436,.071,.071),(.462,.075,.075),(.501,.074,.075),(.517,.064,.063)]
    form(upper,shoulder,elbow,rows[::3] if low else rows,
         'coat' if low else lambda k,i: 'hem' if k==7 else 'coat')
    cap=upper.build()
    if not low:
        shoulder_weights(cap,shoulder)
    for jacket in (True,False):
        variant='jacket' if jacket else 'tee'
        mid=model.part('Rolled sleeve' if jacket else 'Upper arm',arm,variant)
        rows=[(.46,.061,.064),(.55,.067,.069),(.73,.059,.066),(.81,.057,.062),
              (.92,.055,.055),(1,.052,.052),(1.083,.044,.043),(1.147,.031,.029),(1.17,.014,.014)]
        if jacket:
            rows=[(t,w+.005,d+.005) for t,w,d in rows]
        if low:
            rows=[rows[k] for k in (0,2,5,7)]
        col='coat' if jacket else 'skin'
        if not low and jacket:
            def col(k,i):
                if k==1:
                    return 'panel'
                if k==2:
                    return 'stripe'
                return 'coat'
        if low:
            form(mid,shoulder,elbow,rows,col)
            mid.build()
        else:
            width=(.057,.059) if jacket else (.051,.053)
            rings=sleeve_rings(shoulder,elbow,wrist,fit,rows[:5]+[(1,*width)],True,n)
            mid.loft(rings,col,False)
            mid.face(rings[0],'coat' if jacket else 'skin')
            sleeve_weights(mid.build(),shoulder,elbow,wrist,True)
        lower=model.part('Cuff' if jacket else 'Elbow',fore,variant)
        rows=[(-.10,.036,.037),(.035,.049,.053),(.19,.052,.058),(.30,.050,.055)]
        if jacket:
            rows=[(-.1,.045,.042),(.02,.056,.058),(.145,.059,.064),
                  (.165,.059,.064),(.31,.058,.064),(.34,.052,.053)]
        if low:
            rows=rows[::2]+[rows[-1]]
        if low:
            form(lower,elbow,wrist,rows,'skin' if not jacket else 'hem')
            lower.build()
        else:
            rows[0]=(0,*width)
            if jacket:
                rows[1]=(.069,.058,.061)
            else:
                rows[1]=(.075,.052,.055)
            rings=sleeve_rings(shoulder,elbow,wrist,fit,rows,False,n)
            color=(lambda k,i:'coat' if k<2 else 'hem' if k!=3 else 'panel') if jacket else 'skin'
            lower.loft(rings,color,False)
            lower.face(rings[-1][::-1],'hem' if jacket else 'skin')
            sleeve_weights(lower.build(),shoulder,elbow,wrist,False)
    lower=model.part('Forearm • wrist and timepiece',fore)
    rows=[(.266,.049,.055),(.378,.048,.052),(.57,.040,.047),(.701,.035,.040),(.84,.030,.034),(1.03,.026,.030)]
    if low:
        form(lower,elbow,wrist,rows[::2]+[rows[-1]],'skin',False)
        lower.build()
    else:
        loop=forearm(lower,shoulder,elbow,wrist,fit,rows)
    if not low and s<0:
        lower=model.part('Timepiece • leather and brass',fore)
        form(lower,elbow,wrist,[(.802,.034,.037),(.895,.034,.037)],'watch')
        cx,y,z=blend(elbow,wrist,.852)
        lower.pipe([(cx-.027,y,z),(cx-.038,y,z),(cx-.040,y,z)],[.021,.022,.019],'metal',12,axis=(0,0,1))
        lower.pipe([(cx-.040,y,z),(cx-.041,y,z)],.017,'dial',12,axis=(0,0,1))
        lower.box((cx-.042,y+.006,z),(.003,.014,.002),'gold')
        lower.box((cx-.042,y,z+.004),(.003,.002,.010),'gold')
        lower.build()
    if not low:
        hand(model,wrist,s,fit,loop)
        return
    x,y,z=wrist
    palm=model.part('Palm and thumb',fore)
    palm.loft([section(x+s*d,y-h,z+q,w*fit,b*fit,6)
              for h,d,q,w,b in [(.086,.001,-.009,.018,.032),(.066,.004,-.007,.022,.041),
                                 (.039,.005,-.005,.023,.038),(.009,.002,-.002,.024,.030),(-.010,0,0,.025,.030)]],'skin')
    palm.pipe([(x-.006*s,y-.027,z-.019),(x-.014*s,y-.048,z-.041),
               (x-.019*s,y-.070,z-.053),(x-.025*s,y-.087,z-.058)],
              [.017,.016,.012,.008],'skin',5)
    palm.build()
    for closed in (False,True):
        digits=model.part('Hand • flexed' if closed else 'Hand • open',fore,'closed' if closed else 'open')
        digits.oval((x-.006*s,y-(.093 if closed else .105),z-.012),(.021,.031 if closed else .049,.038),'skin',6,3)
        digits.build()
