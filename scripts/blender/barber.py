"""Modular cuts. All work in the same local frame as portrait.py."""
from math import sin,cos,exp,pi
from studio import section,TAU

CUTS=['Crop','Waves','Coils','Bob','Braids','Fade','Silver','Shag','Knot','Twists',
      'Ballcap','Field','Visor','Puff']


def point(x,y,z):
    return (x,1.518+y,z-.024)


def crown(p,n,high,cut):
    rings=[]
    # Keep a distinct temple break. Taper the asymmetric part towards the crown.
    length=cut in ('Bob','Shag','Braids','Twists')
    fade=cut in ('Fade','Silver')
    for k in ([0,1,2,3,4,5] if high else [0,2,4]):
        row=[]
        for i in range(n):
            a=i*TAU/n
            c,s=cos(a),sin(a)
            wave=sin(4*a+.5)*.003
            base=.112+.058*c+.022*max(0,c)**3-.037*exp(-((c-.30)/.106)**2)
            if length:
                base=.035+.05*c+.123*max(0,c)**3-.030*sin(4*a)*max(0,c)
            if fade:
                base+=.023-.032*exp(-((c-.29)/.1)**2)
            if cut=='Silver':
                base+=.017+.008*sin(a+.5)
            if cut=='Shag':
                base-=.038*max(0,c)**2
            if length:
                # Sweep the bangs off the eyelids. The old temple falloff
                # reached the pupil on the cheek side of a narrow head.
                u=max(0,min(1,(c-.59)/.21))
                base=max(base,(.158+.01*sin(5*a))*u*u*(3-2*u))
            if cut in ('Ballcap','Visor','Field'):
                base-=.023*max(0,c)
            h=[base,.164+.037*c,.194+.015*c,.218,.239,.249][k]
            w=[.095,.098,.095,.087,.066,.030][k]
            d=[.110,.109,.102,.090,.064,.027][k]
            b=[.119,.124,.119,.107,.081,.038][k]
            if length and k<3:
                w+=[.016,.010,.007][k]
                b+=.017
            if cut in ('Waves','Coils','Shag','Twists','Puff','Knot') and k>=1:
                h+=.006*k
                w+=.006
            if k and length:
                h+=.005*c
            h+=wave if k!=5 else 0
            if k:
                h=max(h,base+.005*k)
            if k==0 and fade:
                w*=.985
            side=w*s
            if cut=='Waves':
                side+=.008*k
                h+=.009*k*max(0,-s)
            if cut in ('Twists','Braids') and k<3:
                h+=.010*abs(s)-.011*max(0,c)
            if cut=='Bob' and k==0:
                h-=.012*abs(s)
            row.append(point(side,h,-c*(d if c>=0 else b)-.011*(abs(s)**2)*max(0,c)+.002))
        rings.append(row)
    # The underside of a long hairstyle is open at the face. Use a separate
    # turned-in rim instead of stretching a single polygon through the neck.
    p.loft(rings,lambda j,i:'lock' if fade and j==0 else 'hair',False)
    if high and cut in ('Twists','Bob','Braids','Coils','Shag','Puff'):
        # Fluted locks with a raised ridge down the centre of each segment.
        for i in range(n):
            if cut=='Bob' and i%2:
                continue
            col=['hair','lock','shine','lock'][(i*11)%4]
            path=[]
            for k,row in enumerate(rings):
                r=i+k*.34
                a,b=row[int(r)%n],row[(int(r)+1)%n]
                x,y,z=[v+(r%1)*(w-v) for v,w in zip(a,b)]
                path.append((x*1.04,y+.0012*k,(z+.024)*1.046-.024))
            p.pipe(path,[.002,.006,.008,.008,.007,.002],col,5,False)
    p.face(rings[-1][::-1],'hair')
    edge=[(x*.83,y+.009,(z+.024)*.84-.024) for x,y,z in rings[0]]
    p.loft([edge,rings[0]],'hair',False)


def cut_mesh(model,cut,level):
    high=level==0
    mid=level==1
    p=model.part(cut+' • hairline',32)
    crown(p,24 if high else 12 if mid else 7,high,cut)
    def strand(pts,r,col,n=5):
        p.pipe([point(*v) for v in pts],r,col,n,False)
    def tuft(v,r,col,n=7,m=4,a=0):
        p.oval(point(*v),r,col,n,m,a)
    fiber=['lock','hair','lock','shine','hair']
    if cut in ('Knot','Puff'):
        bun=cut=='Knot'
        x=.017 if bun else -.009
        top=.25 if bun else .274
        z=.090 if bun else .116
        scale=.076 if bun else .117
        tuft((x,top,z),(scale,.082 if bun else .101,scale),'hair',12 if high else 7,7 if high else 4)
        if high and bun:
            for i in range(11):
                t=TAU*i/11
                pts=[]
                for j in range(7):
                    a=pi*j/6
                    pts.append((x+.075*sin(t+.45*a)*sin(a),top+.080*cos(a),z+.075*cos(t+.45*a)*sin(a)))
                strand(pts,[.004,.008,.011,.013,.012,.008,.002],fiber[i%5])
        elif high:
            for i in range(43):
                # Equal-area spiral gives a soft, irregular outline.
                u=(2*i+1)/43-1
                a=2.4*i
                r=(1-u*u)**.5*.110
                tuft((x+r*sin(a),top+u*.096,z+r*cos(a)),(.022,.019,.021),fiber[i%5],6,3)
    if cut=='Coils':
        for j,(count,w,d,y,r) in enumerate([(17,.094,.112,.200,.027),(14,.084,.093,.235,.028),(10,.057,.069,.263,.029),(4,.022,.027,.279,.025)] if high else [(8,.086,.100,.209,.034),(5,.046,.053,.248,.044)] if mid else [(1,0,0,.237,.079)]):
            for i in range(count):
                a=(i+.36*j)*TAU/count
                tuft((w*sin(a),y+.009*sin(19*i+j),-d*cos(a)),(r,r*.93,r),fiber[(3*i+j)%5],6 if high else 5,4 if high else 3)
    if cut in ('Twists','Braids','Bob'):
        count=21 if high else 10 if mid else 6
        for i in range(count):
            t=1.+(TAU-2.)*i/(count-1)
            s,c=sin(t),cos(t)
            end=(.020 if cut=='Bob' else -.040 if cut=='Twists' else -.090)+.012*sin(i*2.2)
            wav=sin(i*7.8)*.009
            pts=[(.073*s,.229,-.088*c),(.105*s,.178,-.124*c),(.108*s,.116,-.136*c),
                 (.112*s,.064,-.144*c),(.119*s,.046+end*.5,-.139*c+.013),(.111*s+wav,end+.024,-.132*c+.024),
                 (.100*s,end,-.134*c+.035)]
            if cut=='Bob':
                pts=[(x*(1.04 if j<6 else .94),y,z-.029*max(0,c)) for j,(x,y,z) in enumerate(pts)]
            if high:
                r=.011 if cut=='Braids' else .015
                if cut=='Twists':
                    for j in (-1,1):
                        strand([(x+.009*j*sin(2.1*k+i),y,z+.009*j*cos(2.1*k+i)) for k,(x,y,z) in enumerate(pts)],
                               [.004,.012,.012,.011,.011,.010,.006],fiber[(i*3+j)%5])
                else:
                    strand(pts,[.007,r,r,r,r*.96,r*.79,r*.32],fiber[(i*3)%5])
                if cut=='Braids' and i%3==0:
                    x,y,z=pts[-2]
                    strand([(x,y+.005,z),(x,y-.006,z)],[.0118,.011],'gold',6)
            else:
                strand(pts[::3],[.015,.025 if mid else .043,.012 if mid else .024],['lock','hair'][i%2],4)
    if cut=='Waves':
        for i in range(7 if high else 3 if mid else 1):
            t=(i/(6 if high else 2 if mid else 1))-.38
            d=-.102+.135*t
            pts=[(-.075,.183-.022*t,d+.04),(-.067,.246-.038*t,d+.016),
                 (-.038,.275-.038*t,d+.010),(.023,.286-.032*t,d+.020),
                 (.082,.253-.021*t,d+.046),(.097,.188,d+.064)]
            if high:
                strand(pts,[.005,.019,.021,.024,.019,.002],fiber[i%5],7)
            else:
                strand(pts[::2]+[pts[-1]],[.005,.041,.036,.003],'lock',5)
    if high and cut in ('Shag','Crop','Puff','Silver','Knot','Fade'):
        for i in range(17):
            t=TAU*i/17
            c,s=cos(t),sin(t)
            start=.128+.058*c+.014*max(0,c)**3
            reach=.010
            if cut=='Crop':
                start+=.025-.015*abs(s)
            if cut=='Shag':
                start-=.064+.018*cos(7*t+.3)
                if c>.65:start=max(start,.149+.009*sin(t*4))
                reach=.019
            if cut=='Silver':
                start+=.045
            pts=[(.094*s,start,-(.105 if c>0 else .119)*c),
                 (.100*sin(t+.06),.184+.021*c,-.117*cos(t+.06)),(.088*sin(t+.21),.218+.005*c,-.100*cos(t+.21)),
                 (.064*sin(t+.42),.239,-.079*cos(t+.42)+.009),(.023,.25,.024)]
            if cut in ('Puff','Knot','Shag'):
                pts=[(x,y+.005*j,z) for j,(x,y,z) in enumerate(pts)]
            strand(pts,[.0015,reach*.79,reach,reach,.003],fiber[(i*3)%5])
    p.build()
    if cut in ('Ballcap','Field','Visor'):
        headwear(model,cut,level)


def headwear(model,cut,level):
    p=model.part('Brim • '+cut,32)
    n=[24,12,8][level]
    field=cut=='Field'
    def ring(h,w,d,b):
        return [(x,1.518+y+.008*cos(i*TAU/n),z-.02)
                for i,(x,y,z) in enumerate(section(0,h,.004,w,d,n,b,.75 if field else 1))]
    # Leave the lower band open, so it never crosses the eyes.
    if cut=='Visor':
        rows=[(.166,.106,.117,.133),(.179,.110,.12,.138),(.194,.106,.119,.134)]
        p.loft([ring(*r) for r in rows],'cap',False)
    else:
        rows=([(.166,.108,.120,.132),(.186,.111,.122,.135),(.211,.110,.120,.134),
               (.257,.099,.119,.120),(.275,.077,.099,.103)] if field else
              [(.163,.106,.121,.131),(.189,.109,.125,.133),(.212,.104,.122,.123),
               (.243,.090,.108,.105),(.263,.062,.079,.084),(.277,.027,.036,.045)])
        if level==2:
            rows=[rows[0],rows[2],rows[-1]]
        rings=[ring(*r) for r in rows]
        p.loft(rings,lambda j,i:'hem' if field and j==1 else 'cap',False)
        p.face(rings[-1][::-1],'cap')
        if level==0 and not field:
            p.oval(point(0,.278,.012),(.011,.006,.011),'button',8,3)
            for j in range(0,n,4):
                p.pipe([r[j] for r in rings]+[point(0,.278,.012)],.0014,'hem',4,False)
    if field:
        p.loft([ring(*r) for r in [(.168,.109,.124,.135),(.154,.181,.200,.186),(.158,.184,.202,.188),
                                          (.176,.108,.123,.131)]],lambda j,i:['hem','stripe','cap'][j],False)
    else:
        # Arc of the visor, with a shadowed underside and a turned edge.
        prev=None
        count=[13,8,4][level]
        for j in range(count+1):
            t=j/count*2-1
            x,h,z=t*.101,.18-.028*t*t,-.094+.051*t*t
            q=[point(x,h,z),point(x*1.036,h-.006,z-.105+.059*t**4),
               point(x*1.036,h-.013,z-.105+.059*t**4),point(x,h-.007,z)]
            if prev:
                for k,col in enumerate(['cap','stripe','hem']):
                    p.face([prev[k],q[k],q[k+1],prev[k+1]],col)
            prev=q
        if level==0 and cut!='Visor':
            for s in [-1,1]:
                p.face([point(0,.193,-.119),point(s*.025,.211,-.119),point(s*.022,.222,-.118),point(0,.204,-.121)],
                       'stripe',(0,0,-1))
    p.build()


def eyewear(model,frame,level):
    p=model.part('Acetate • '+frame,32)
    aviator=frame=='Sun'
    n=14 if level==0 else 8
    for s in (-1,1):
        points=[]
        for i in range(n):
            a=i*TAU/n
            x=.04+.031*sin(a)
            y=.119+.022*cos(a)
            if aviator:
                x=.041+.034*sin(a)
                y=.119+.025*cos(a)
                if cos(a)<0:
                    y+=.014*(x-.033)/.034
            points.append(point(x*s,y,-.128+.016*(x/.075)**2))
        if aviator:
            p.face(points,'lens',(0,0,-1))
        if level==0 or not aviator:
            p.pipe(points+[points[0]],.0022 if aviator else .0028,'frame',5 if level==0 else 3,False,axis=(0,0,1))
        if level==0:
            p.pipe([point(s*x,y,z) for x,y,z in [(.07,.125,-.115),(.092,.128,-.096),(.096,.131,-.027),(.098,.124,.003)]],
                   [.0035,.004,.003,.002],'frame',5)
            p.oval(point(s*.072,.126,-.117),(.004,.003,.002),'gold',6,3)
    p.pipe([point(-.011,.122,-.129),point(0,.127,-.133),point(.011,.122,-.129)],.002,'frame',4)
    p.build()
