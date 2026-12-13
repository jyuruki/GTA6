"""In-place furniture and inventory, around the actual collision centres."""
from math import sin, cos, pi
from masonry import Kit, box, panel, tube, basin, ring, slab, plant

PAINT=['band','brass','pearl','blue','red','cap','leaf','clay']
STOCK=['Books','Music','Flowers','Bakery','Supply','Fabric']


def item(name,off,w,h,d,typ='stock'):
    m=Kit(name,off,height=h,start=0,bag='#965537',ink='#142d38',coral='#d75b47',steel='#799596',
          mint='#7bb79d',sun='#e8b455',paper='#f3ead6',art='#f7d698',
          pale='#e2d6b9',satin='#a27587',glint='#f4dec0',bean='#6e4537')
    m.meta.update(width=w,depth=d,fitting=typ)
    return m


def vase(p,x,y,z,r,c,n=8):
    p.pipe([(x,y,z),(x,y+r*.34,z),(x,y+r*1.49,z),(x,y+r*1.61,z),(x,y+r*1.74,z)],
           [r*.64,r*.68,r*.923,r,r],c,n)


def bouquet(p,x,y,z,tone,seed=0,r=.117):
    vase(p,x,y,z,r,'mint' if seed%2==0 else 'clay')
    for j in range(6):
        a=j*2.383+seed
        u,v=r*cos(a),r*sin(a)
        t=y+r*1.65
        tip=(x+1.12*u,t+r*(1.26+(j%3)*.32),z+v*1.12)
        p.face([(x,t,z),(x+.26*u+.33*v,t+.64*r,z+.26*v-.33*u),tip,
                (x+.26*u-.33*v,t+.64*r,z+.26*v+.33*u)],'boxwood' if j%2 else 'green')
        if j%2==0:
            p.oval(tip,(r*.51,r*.41,r*.45),tone,5,3)


def rack(kind,off):
    m=item('Rack-'+kind,off,4,1.72,.72)
    body=m.layer(2)
    q=m.layer(1)
    a=m.layer(0)
    box(body,0,.87,-.293,3.94,1.66,.104,'wood')
    box(body,0,.125,0,4,.25,.70,'darkwood')
    for s in (-1,1):
        box(body,1.969*s,.972,0,.082,1.484,.72,'wood')
        box(q,1.966*s,.964,.363,.075,1.535,.045,'brass')
    box(q,0,1.669,0,3.874,.098,.711,'lightwood')
    for j in range(3):
        y=.241+j*.454
        box(q,0,y,0,3.88,.065,.706,'lightwood')
        box(a,0,y,.364,3.84,.077,.025,'brass')
        for k in range(4):
            x=(k-1.5)*.955
            c=PAINT[(j*5+k)%8]
            if kind=='Books':
                # Alternating upright bindings and face-out dust jackets.
                for t in range(5):
                    h=.31+.068*sin(k*5+t*1.77+j)
                    x0=x+(t-2)*.166
                    box(q,x0,y+.031+h*.5,.025,.157,h,.451,PAINT[(k+j+3*t)%8])
                    panel(a,x0,y+h-.036,.261,.087,.026,'pearl')
                    panel(a,x0,y+.105,.261,.13,.032,'brass')
            elif kind=='Music':
                box(q,x,y+.127,.04,.88,.207,.569,'accent')
                for s in (-1,1):
                    u=x+s*.203
                    box(q,u,y+.24,.181,.372,.386,.088,c if s==1 else 'paper')
                    tube(a,[(u,y+.306,.221),(u,y+.306,.236)],.115,'coal',10)
                    tube(a,[(u,y+.306,.233),(u,y+.306,.251)],.043,'coral',7)
                panel(a,x,y+.132,.338,.223,.072,'pearl')
            elif kind=='Flowers':
                box(q,x,y+.129,.044,.857,.175,.507,'clay')
                box(q,x,y+.231,.06,.813,.082,.44,'green')
                for s in (-1,1):
                    bouquet(a,x+s*.208,y+.14,.141,c,k+2*j+s,.07)
            elif kind=='Bakery':
                box(q,x,y+.095,.035,.873,.116,.532,'wood')
                panel(q,x,y+.147,.328,.693,.13,'linen')
                for t in (-1,0,1):
                    px=x+t*.248
                    a.oval((px,y+.248,.023),(.125,.113,.269),'lightwood' if (j+t)%2 else 'sand',7,4,.12*t)
                    for f in (-.067,.067):
                        a.face([(px-.071,y+.33,f-.021),(px+.042,y+.358,f+.043),
                                (px+.043,y+.354,f+.083),(px-.071,y+.33,f+.01)],'paper')
            elif kind=='Supply':
                box(q,x,y+.179,.017,.859,.316,.514,c)
                box(a,x,y+.36,.017,.891,.056,.523,'ink')
                panel(a,x,y+.194,.288,.28,.103,'paper')
                panel(a,x,y+.184,.305,.214,.031,'shade')
            else:
                for t in range(3):
                    box(q,x,y+.101+t*.123,.013,.811-.04*t,.11,.532-.031*t,
                        PAINT[(j+3*k+t)%8],.051)
                box(a,x,y+.233,.291,.094,.36,.025,'linen')
        for k in (-1.42,0,1.42):
            panel(a,k,y+.017,.391,.211,.042,'paper')
    return m


def counter(off):
    m=item('Register',off,3.8,1.04,1.15)
    b=m.layer(2)
    q=m.layer(1)
    p=m.layer(0)
    box(b,0,.094,0,3.64,.188,1.04,'darkwood')
    box(b,0,.569,0,3.69,.794,1.119,'accent',.161)
    box(b,0,.993,0,3.8,.096,1.15,'lightwood',.155)
    box(q,0,.894,0,3.742,.047,1.151,'brass',.19)
    box(q,0,.233,0,3.744,.047,1.15,'brass',.18)
    for k in range(-8,9):
        box(p,k*.194,.568,.576,.148,.582,.046,'wood')
    box(q,.96,1.114,-.1,.524,.132,.435,'coal',.041)
    box(q,.96,1.247,-.1,.099,.21,.094,'rail')
    box(q,.96,1.421,-.076,.58,.32,.071,'coal',.029)
    panel(p,.96,1.421,-.028,.513,.262,'ink')
    for t in range(3):
        panel(p,.91,1.358+.068*t,-.016,.28+.066*cos(t),.029,'neon')
    box(q,-.45,1.1,.06,1.19,.113,.63,'band',.048)
    box(p,-.47,1.177,.087,.789,.085,.485,'paper')
    for x in (-.72,-.35):
        panel(p,x,1.164,.355,.24,.037,'darkwood')
    bouquet(p,-1.497,1.049,.161,'rose',3,.171)
    return m


def table(off):
    m=item('Bistro',off,1.35,.78,1.35)
    b=m.layer(2)
    q=m.layer(1)
    p=m.layer(0)
    tube(b,[(0,.706,0),(0,.779,0)],.446,'wood',12)
    tube(q,[(0,.767,0),(0,.803,0)],.449,'lightwood',16)
    tube(b,[(0,.047,0),(0,.119,0),(0,.17,0),(0,.674,0),(0,.693,0),(0,.724,0)],
         [.219,.176,.064,.06,.188,.194],'iron',6)
    for s in (-1,1):
        x=s*.413
        z=s*.438
        tube(b,[(x,.397,z),(x,.459,z)],.241,'band',8)
        arc=[]
        for i in range(8):
            a=pi*.02+i*.202
            arc.append((x+s*cos(a)*.253,.809,z+s*sin(a)*.253))
        tube(q,arc,.031,'wood')
        for k in range(3):
            u,v=cos(k*pi*2/3+.22),sin(k*pi*2/3+.22)
            tube(q,[(x+u*.211,.001,z+v*.211),(x+u*.144,.412,z+v*.144)],.025,'iron',5)
            pt=arc[k*3]
            tube(p,[(pt[0],.425,pt[2]),pt],.018,'band',5)
        u,v=s*.209,s*.165
        tube(p,[(u,.808,v),(u,.821,v)],.114,'paper',10)
        tube(p,[(u,.814,v),(u,.896,v),(u,.904,v)],[.043,.063,.065],'pearl',9)
        tube(p,[(u,.906,v),(u,.909,v)],.051,'bean',9)
    vase(p,0,.808,0,.081,'mint',8)
    tube(p,[(0,.928,0),(.039,1.026,0)],.018,'green',5)
    p.oval((.04,1.035,0),(.051,.04,.05),'clay',6,3)
    return m


def settee(off):
    m=item('Settee',off,1.22,.75,1.9)
    b=m.layer(2)
    q=m.layer(1)
    p=m.layer(0)
    box(b,0,.259,0,1.119,.263,1.816,'accent',.128)
    box(b,.463,.548,0,.245,.589,1.873,'band',.117)
    for s in (-1,1):
        box(q,-.041,.429,s*.387,.844,.149,.746,'band',.065)
        box(q,.01,.542,s*.881,1.12,.273,.118,'wood')
        for j in (-1,1):
            tube(p,[(.41*j,.003,.814*s),(.399*j,.196,.764*s)],.041,'darkwood',5)
        p.oval((.248,.626,s*.577),(.113,.194,.18),'linen' if s>0 else 'rose',9,6,.227)
    return m


def plinth(off,pot=False):
    m=item('Planter' if pot else 'Display',off,*((1.15,1.16,.72) if pot else (.82,1.1,1.36)))
    b=m.layer(2)
    q=m.layer(1)
    p=m.layer(0)
    if pot:
        box(b,0,.347,0,1.107,.691,.674,'clay',.119)
        box(q,0,.687,0,1.152,.119,.713,'lightwood',.091)
        for x in (-.3,0,.3):
            q.oval((x,.851,.04),(.281,.213,.241),'green',6,4)
            bouquet(p,x,.753,.018,'rose' if x else 'dusk',int(x*10),.1)
    else:
        box(b,0,.544,0,.739,1.076,1.293,'wood')
        box(q,0,1.069,0,.82,.077,1.353,'lightwood')
        for z in (-.452,0,.452):
            vase(q,0,1.126,z,.17,'mint' if z else 'tile')
            bouquet(p,0,1.271,z,'red',int(z*9),.127)
    return m


def hotelcart(off,cafe):
    m=item('Sidewalk' if cafe else 'Baggage',off,*((.95,.91,1.95) if cafe else (.74,1.1,1.52)))
    b=m.layer(2)
    q=m.layer(1)
    p=m.layer(0)
    if cafe:
        tube(b,[(0,.723,0),(0,.803,0)],.428,'wood',14)
        tube(b,[(0,.101,0),(0,.167,0),(0,.232,0),(0,.728,0)],
             [.218,.218,.06,.06],'coal',7)
        for s in (-1,1):
            z=s*.66
            tube(b,[(0,.423,z),(0,.486,z)],.233,'band',10)
            arc=[(.253*cos(t*.391),.849,z+s*.24*sin(t*.391)) for t in range(9)]
            tube(q,arc,.027,'iron',7)
            for j in (-1,1):
                for k in (-1,1):
                    tube(q,[(j*.189,.083,z+k*.18),(j*.146,.432,z+k*.139)],.023,'iron',5)
                tube(p,[(.153*j,.445,z+.12*s),(.156*j,.841,z+.194*s)],.019,'iron',5)
                u=.22*j
                tube(p,[(u,.809,0),(u,.87,0)],.094,'pearl',9)
                tube(p,[(u,.838,0),(u,.978,0)],[.05,.069],'mint',9)
            box(q,0,2.671,s*1.699,2.91,.14,.089,'iron')
        for i in range(9):
            z=(i-4)*.381
            color='band' if i%2==0 else 'linen'
            q.face([(-1.609,2.78,z-.191),(-1.609,2.78,z+.19),
                    (1.214,2.6,z+.19),(1.214,2.6,z-.191)],color)
            panel(q,1.226,2.521,z,.381,.159,color,1)
    else:
        for s in (-1,1):
            z=s*.52
            box(b,0,.474,z,.62,.683,.371,'bag' if s<0 else 'accent',.069)
            for k in (-1,1):
                tube(q,[(k*.208,.073,z),(k*.208,.169,z)],.054,'coal',7)
                box(q,.018,.484,z+k*.102,.637,.626,.036,'brass')
                tube(p,[(0,.802,z+k*.092),(0,1.137,z+k*.092)],.023,'iron',6)
            tube(p,[(0,1.131,z-.123),(0,1.131,z+.123)],.035,'darkwood',7)
            panel(q,.341,.513,z,.122,.113,'paper',1)
    return m


def cap(off):
    m=item('Parapet',off,14,.475,12,'roof')
    slab(m.layer(2),ring(0,0,14.17,12.17,.312),0,.475,'paint','slate','accent')
    slab(m.layer(1),ring(0,0,14.26,12.26,.36),.421,.546,'trim','stone','shade')
    box(m.layer(0),1.1,.967,-2.22,1.68,.853,1.67,'grate',.121)
    return m
