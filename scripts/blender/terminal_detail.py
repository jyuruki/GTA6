"""Passenger furniture for the original Coast Air terminal, measured in metres."""
from math import cos, sin, pi
from studio import Model, TAU, section

COLORS=dict(
    kiln='#c35f3e',sun='#f4b15b',main='#216269',dark='#173d47',mint='#85c9bc',
    bone='#ece7d8',stone='#d3cabe',cap='#e6d7b7',wood='#9e5f39',honey='#c4824e',
    groove='#604236',shell='#456277',metal='#a4acaa',alloy='#76858a',bright='#d8dace',
    brass='#c49c5c',rubber='#242e35',graphite='#354650',ink='#142435',night='#202b3a',
    aqua='#75e2d4',glass='#223e4f',teal='#3c8790',water='#a5d8d8',blue='#4184a7',
    white='#fff7dd',lamp='#ffe3ab',green='#627c44',leaf='#435f42',sage='#9ca754',
    fern='#628a55',soil='#604932',berry='#bd5147',tag='#f0c875',seat='#326373',
    grain='#d4a36d',steel='#6e818e',rope='#58463c',nylon='#404558',stripe='#7e988d',
    steelblue='#77979e',shade='#857767',wine='#a24b49')


class Fixture(Model):
    """Main outline, middle distance details, and small hardware."""
    def __init__(self,key,offset=(0,0,0),**overrides):
        super().__init__(key,offset,{**COLORS,**overrides})
        self.layers=[self.part(key+' • '+label,i)
                     for i,label in enumerate(('Structure','Trim','Hardware'))]
        self.meta={}

    def finish(self):
        for p in self.layers:
            ob=p.build()
            if ob:
                for f in ob.data.polygons:
                    f.use_smooth=False
        self.palette={k:v for k,v in self.palette.items() if any(k in p.colors for p in self.layers)}
        return self


def rect(x,z,w,d,r=0,n=1):
    """Order the corners so the front face is on positive Z."""
    if not r:return [(x-w/2,z-d/2),(x+w/2,z-d/2),(x+w/2,z+d/2),(x-w/2,z+d/2)]
    r=min(w*.49,d*.49,r)
    points=[]
    for i,(a,b) in enumerate(((-1,-1),(1,-1),(1,1),(-1,1))):
        for j in range(n+1):
            t=(i+2+j/n)*pi/2
            points.append((x+(w/2-r)*a+r*cos(t),z+(d/2-r)*b+r*sin(t)))
    return points


def slab(p,x,y,z,w,h,d,c,r=0,n=1,caps=True):
    plan=rect(x,z,w,d,r,n)
    p.loft([[(u,t,v) for u,v in plan] for t in (y-h/2,y+h/2)],c,caps)


def plate(p,x,y,z,w,h,d,c,r=0,n=1):
    # Spin the cross section through 90 degrees for rounded vertical plates.
    contour=rect(x,y,w,h,r,n)
    p.loft([[(u,v,t) for u,v in contour] for t in (z+d/2,z-d/2)],c)


def print_on(p,x,y,z,w,h,c,r=0,n=1):
    p.face([(u,v,z) for u,v in rect(x,y,w,h,r,n)],c,(0,0,1))


def disc(p,x,y,z,r,c,n=12):
    p.face([(x+r*cos(TAU*i/n),y+r*sin(TAU*i/n),z) for i in range(n)],c,(0,0,1))


def wing(p,x,y,z,scale=1):
    """Three tapered enamel panels, used on the gate desks and boards."""
    disc(p,x+.176*scale,y+.102*scale,z,.073*scale,'sun',12)
    for i in range(3):
        y0=y+.084*scale-i*.061*scale
        a=x+(-.267+.037*i)*scale
        b=x+(.115-.041*i)*scale
        p.face([(a,y0,z),(b,y0-.012*scale,z),(b-.062*scale,y0-.049*scale,z),
                (a+.034*scale,y0-.043*scale,z)],'white',(0,0,1))


def tube(p,path,r,c,n=6,axis=(1,0,0)):
    p.pipe(path,r,c,n,True,axis)


def spinner():
    m=Fixture('Spinner',main='#be5e3e')
    p,q,t=m.layers
    # Two polycarbonate halves meet at a recessed zip. The bevel is part
    # of the shell, so its edge holds up while the case travels on the belt.
    rows=[(-.151,.857),(-.146,.948),(-.118,1),(-.018,1),(-.013,.984),
          (.013,.984),(.018,1),(.116,1),(.144,.954),(.15,.856)]
    p.loft([[(u,v,z) for u,v in rect(0,.365,.48*k,.584*k,.06*k,2)] for z,k in reversed(rows)],
           lambda j,i:'rubber' if j==4 else 'alloy' if j in (3,5) else 'main')
    for s in (-1,1):
        for z in (-.088,.088):
            x=s*.164
            slab(p,x,.091,z,.074,.055,.079,'rubber',.012)
            # Castors turn about their axle, which is parallel to X.
            tube(p,[(x-.028,.041,z),(x+.028,.041,z)],.041,'rubber',8,(0,1,0))
            tube(t,[(x+s*.028,.041,z),(x+s*.034,.041,z)],.018,'metal',7,(0,0,1))
        for i in range(5):
            x=(i-2)*.073
            y=.359
            zz=s*.15
            q.face([(x-.013,y-.216,zz),(x-.006,y-.221,zz+s*.006),
                    (x-.006,y+.216,zz+s*.006),(x-.013,y+.211,zz)],'main',(0,0,s))
            q.face([(x-.006,y-.221,zz+s*.006),(x+.012,y-.216,zz),
                    (x+.012,y+.211,zz),(x-.006,y+.216,zz+s*.006)],'main',(0,0,s))
        slab(p,s*.075,.668,.038,.04,.033,.047,'alloy',.009)
        slab(q,s*.241,.325,0,.013,.103,.044,'rubber',.005)
        slab(t,s*.249,.325,.005,.009,.041,.029,'metal',.004)
    grip=m.part('Spinner • telescoping grip',3)
    posts=m.part('Spinner • rails',4)
    plate(grip,0,.702,.038,.198,.036,.048,'rubber',.012,2)
    for x in (-.075,.075):
        slab(posts,x,.815,.038,.018,.291,.024,'metal',.004)
    m.layers.extend((grip,posts))
    plate(q,.145,.529,.168,.074,.121,.013,'tag',.011)
    print_on(t,.145,.544,.176,.059,.019,'white')
    for k in range(6):
        print_on(t,.121+.0095*k,.507,.176,.004 if k%3 else .007,.033,'ink')
    tube(t,[(.143,.584,.169),(.171,.614,.129),(.173,.637,.04)],.004,'rope',5)
    m.meta=dict(extension=.264,grip=.702,post=.075)
    return m.finish()


def carryall():
    m=Fixture('Holdall',main='#567d79')
    p,q,t=m.layers
    p.loft([[(x,y,z) for x,z in rect(0,0,w,d,r,2)] for y,w,d,r in [
        (.015,.512,.28,.056),(.048,.568,.331,.063),(.115,.594,.356,.081),
        (.257,.564,.323,.069),(.314,.483,.22,.072),(.337,.425,.128,.049)]],
        lambda j,i:'nylon' if j==0 else 'main')
    for s in (-1,1):
        for i in (-1,1):
            x=.149*i
            tube(q,[(x,.039,.164*s),(x,.117,.179*s),(x,.261,.163*s),
                    (x*.97,.319,.108*s)],(.016,.005),'cap',6)
        tube(q,[(-.144,.31,.111*s),(-.116,.422,.088*s),(-.064,.451,.083*s),
                (.064,.451,.083*s),(.116,.422,.088*s),(.144,.31,.111*s)],.014,'groove',6)
        plate(q,0,.163,s*.175,.209,.143,.028,'dark',.019)
        slab(t,0,.207,s*.191,.184,.008,.004,'brass')
    plate(t,.085,.15,.196,.028,.04,.01,'tag')
    plate(t,0,.152,.197,.081,.036,.01,'honey',.005)
    return m.finish()


def pass_card():
    """Perforated card stock. Both sides are visible while walking."""
    m=Fixture('BoardingPass')
    p,q,t=m.layers
    plate(p,0,0,0,.219,.094,.002,'white',.006,2)
    for side in (-1,1):
        z=.002*side
        def label(x,y,width,height,slot,lift=0):
            p.face([(u,v,z+side*lift) for u,v in rect(side*x,y,width,height)],slot,(0,0,side))
        label(-.028,.03,.161,.033,'main')
        label(.080,.030,.054,.033,'kiln')
        label(-.059,.030,.074,.007,'white',.001)
        label(-.006,.031,.020,.006,'lamp',.001)
        for i in range(3):
            label(-.057,-.004-.011*i,.079-.017*i,.004,'ink' if i==0 else 'alloy')
        for i in range(13):
            label(-.008+.0042*i,-.014,.003 if i%3 else .001,.032 if i%2 else .036,'ink')
        for i in range(11):label(.052,-.04+.008*i,.001,.005,'alloy',.001)
        # B8 printed into the coloured coupon as a pair of glyphs.
        for u in [.071,.089]:
            for v in [.023,.030,.037]:label(u,v,.011,.002,'white',.001)
            if u<.08:label(u-.006,.030,.002,.015,'white',.001)
            for v in [.026,.034]:
                for x in ([u+.005] if u<.08 else [u-.005,u+.005]):label(x,v,.002,.005,'white',.001)
        label(.080,-.008,.029,.007,'main')
        label(.080,-.021,.031,.006,'alloy')
    return m.finish()


def belt_post():
    m=Fixture('Post')
    p,q,t=m.layers
    p.loft([section(0,y,0,r,r,10) for y,r in [
        (.012,.191),(.046,.183),(.068,.129),(.087,.047),(.111,.037),
        (.793,.035),(.808,.055),(.952,.055),(.969,.046)]],
        lambda j,i:'graphite' if j in (0,6) else 'brass' if j==7 else 'metal')
    slab(q,0,.868,.054,.057,.083,.022,'rubber')
    return m.finish()


def seat():
    """Moulded shell bent from a single section along the seat and back."""
    m=Fixture('RibSeat')
    p,q,t=m.layers
    # The seated pivot in both rigs is 0.51 m above the floor. Hollow out
    # the cushion at the centre and flare the two upper corners.
    ribs=[(.303,.449,.297,.016),(.309,.482,.325,.022),(.265,.514,.337,.035),
          (.131,.506,.337,.022),(-.141,.478,.332,.023),(-.218,.521,.326,.036),
          (-.239,.656,.335,.044),(-.279,.863,.34,.038),(-.304,1.039,.333,.028),
          (-.321,1.094,.315,.021),(-.344,1.104,.285,.012)]
    cross=[(-1,1),(-.87,.47),(-.50,.08),(0,0),(.5,.08),(.87,.47),(1,1)]
    def loop(i):
        z,y,w,bend=ribs[i]
        return [(w*u,y+bend*d*max(0,1-i/6),z+bend*d*min(1,i/4)) for u,d in cross]
    outside=[]
    for i in range(len(ribs)):
        path=loop(i)
        outside.append([(x,y-.047*max(0,min(1,2-i/3)),z-.043*max(0,min(1,(i-3)/2)))
                        for x,y,z in path])
    runs=list(map(loop,range(len(ribs))))+outside[::-1]
    for i,b in enumerate(runs):
        a=runs[i-1]
        for j in range(len(cross)-1):
            c='dark' if i==0 or i==len(ribs) else 'seat' if i<len(ribs) else 'graphite'
            p.face([a[j],a[j+1],b[j+1],b[j]],c)
    for j in [0,-1]:
        s=1 if j else -1
        for i in range(len(ribs)-1):
            p.face([loop(i)[j],loop(i+1)[j],outside[i+1][j],outside[i][j]],'alloy',(s,0,0))
        tube(q,[(s*.287,.329,.052),(s*.32,.386,.193),(s*.32,.42,.23)],.032,'alloy',5)
    # Sew a welt into the headrest without drawing two coplanar quads.
    for z,y,w in [(-.287,.926,.51),(-.299,.99,.51)]:
        tube(t,[(-w/2,y,z+.022),(0,y,z+.005),(w/2,y,z+.022)],.0032,'mint',4,(0,1,0))
    return m.finish()


def armrest():
    m=Fixture('Elbow')
    p,q,t=m.layers
    tube(p,[(0,.28,0),(0,.354,-.07),(0,.589,-.173),(0,.647,-.157),
            (0,.666,-.111),(0,.673,.184)],(.025,.031),'metal')
    slab(p,0,.684,.066,.078,.057,.367,'rubber',.032,2)
    plate(t,0,.679,.253,.048,.03,.006,'metal',.008)
    print_on(t,0,.68,.258,.033,.012,'ink')
    return m.finish()


def seating_rail():
    m=Fixture('SpineRail')
    p,q,t=m.layers
    slab(p,0,.318,0,2.36,.109,.154,'graphite',.031)
    for x in [-.86,.86]:
        slab(p,x,.054,-.012,.134,.069,.605,'alloy',.039)
        for z in (-.226,.205):
            slab(q,x,.021,z,.105,.033,.121,'rubber',.013)
        tube(p,[(x,.061,-.1),(x,.129,-.093),(x,.301,.004)],.068,'metal',7)
    return m.finish()


def island():
    m=Fixture('Island')
    p,q,t=m.layers
    # Terminal counters, from a 2.32 m gate to the double service desk,
    # scale horizontally. Keep the displays and task lights independent.
    rings=[(.024,3.42,.815,.111),(.156,3.42,.815,.111),(.19,3.56,.956,.151),
           (.224,3.6,.985,.17),(.801,3.6,.985,.17),(.906,3.55,.937,.147),
           (.962,3.55,.937,.147)]
    p.loft([[(x,y,z) for x,z in rect(0,0,w,d,r,3)] for y,w,d,r in rings],
           lambda j,i:['graphite','metal','brass','main','dark','honey'][j])
    slab(p,0,1,.002,3.655,.092,1.072,'bone',.162,3)
    slab(p,0,1.053,.002,3.64,.016,1.054,'cap',.162,3)
    # A central enamel wing, two banks of timber ribs, and recessed cabinets.
    plate(q,0,.514,.498,.918,.475,.035,'dark',.04,2)
    wing(q,0,.535,.521,1.19)
    for s in (-1,1):
        plate(q,s*.944,.512,.497,.834,.551,.023,'groove',.022)
        for k in range(10):
            x=s*(.576+k*.082)
            slab(q,x,.518,.518,.06,.539,.032,'wood' if k%3 else 'honey')
        plate(q,s*.787,.534,-.501,1.413,.5,.024,'dark',.013)
        for i in (-1,1):
            x=s*.787+i*.344
            plate(q,x,.534,-.518,.66,.47,.025,'main',.009)
            slab(t,x,.702,-.551,.205,.021,.033,'metal')
    for j in range(5):
        for i in range(2):
            print_on(t,1.438+.054*j,.329+i*.07,.496,.017,.048,'dark')
    return m.finish()


def terminal_screen():
    m=Fixture('Reader')
    p,q,t=m.layers
    slab(p,0,.026,0,.297,.051,.204,'graphite',.039,2)
    slab(p,0,.179,-.013,.057,.284,.07,'alloy',.016)
    plate(p,0,.312,.006,.578,.359,.058,'night',.022,2)
    print_on(p,0,.315,.036,.541,.317,'glass',.007)
    print_on(q,0,.315,.037,.517,.276,'main')
    wing(q,0,.337,.039,.54)
    for k in range(3):
        print_on(q,0,.232-.014*k,.039,.259-.057*k,.005,'mint')
    disc(t,.238,.153,.038,.005,'aqua',8)
    for k in range(4):
        for sign in (-1,1):
            slab(t,.184*sign,.332+.02*k,-.027,.117,.009,.012,'graphite')
    # Customer display and agent console share a shallow swivel stand.
    q.face([(u,v,-.026) for u,v in rect(0,.319,.291,.236,.018)],'glass',(0,0,-1))
    for i in range(5):
        line=rect(-.021+.016*(i%2),.387-.033*i,.185+.037*(i%3),.013)
        t.face([(u,v,-.028) for u,v in line],'aqua' if i in (0,4) else 'bright',(0,0,-1))
    for section in (p,q,t):
        section.verts=[(x+.221,y,z) for x,y,z in section.verts]
        section.indices={tuple(round(v,6) for v in (a,c,-b)):i
                         for i,(a,b,c) in enumerate(section.verts)}
    slab(q,-.079,.012,-.28,.404,.023,.14,'rubber',.009)
    for row in range(3):
        z=-.319+row*.036
        slab(q,-.089,.026,z,.349,.008,.031,'graphite')
        for j in range(12):
            if row==0 and 4<=j<=7:continue
            wide=row==0 and j==3
            x=-.089+(j-5.5+(2 if wide else 0))*.029
            keys=rect(x,z,.141 if wide else .025,.026)
            t.face([(a,.0325,b) for a,b in keys],'mint' if j==11 and row==1 else 'alloy',(0,1,0))
    return m.finish()


def roller_scale():
    m=Fixture('Weigh')
    p,q,t=m.layers
    slab(p,0,.188,0,.87,.31,1.061,'metal',.038)
    slab(p,0,.081,0,.82,.116,1.01,'rubber',.035)
    slab(p,0,.328,0,.80,.042,1.07,'graphite')
    for x in (-.408,.408):slab(q,x,.346,0,.056,.064,1.057,'alloy',.017)
    for i in range(12):
        z=-.482+i*.087
        tube(q,[(-.379,.345,z),(.379,.345,z)],.038,'metal' if i%2 else 'bright',6,(0,1,0))
    plate(q,0,.221,.536,.371,.109,.035,'night',.012)
    for k in range(4):print_on(t,-.126+k*.036,.217,.555,.023,.05,'aqua')
    for x in (.07,.11,.15):disc(t,x,.22,.555,.011,'sun',7)
    return m.finish()


def kiosk():
    m=Fixture('Kiosk')
    p,q,t=m.layers
    # Lean the service display toward the customer, with a retained
    # lower cabinet for a printer, a ticket lip and an indented foot.
    levels=[(.012,.695,.652,0),(.071,.689,.648,0),(.108,.562,.54,-.014),
            (.716,.528,.474,-.033),(.887,.616,.594,.005),
            (.96,.635,.62,.005),(1.055,.616,.514,-.033)]
    p.loft([[(x,y,z) for x,z in rect(0,v,w,d,.057,2)] for y,w,d,v in levels],
           lambda j,i:['graphite','alloy','main','dark','metal','bone'][j])
    plate(q,0,.414,.21,.387,.481,.019,'dark',.018)
    plate(q,0,.42,.225,.355,.453,.018,'main',.012)
    for i in range(5):print_on(t,0,.29+.017*i,.236,.22,.006,'dark')
    wing(q,0,.538,.24,.532)
    plate(q,0,.912,.323,.463,.09,.03,'graphite',.016)
    print_on(q,-.043,.918,.34,.275,.022,'ink')
    slab(t,-.029,.9,.368,.202,.007,.086,'white')
    for j in range(2):
        slab(t,-.037,.906,.364+.019*j,.129,.004,.006,'teal')
    print_on(t,.18,.916,.342,.038,.012,'aqua')
    slab(p,0,1.354,-.138,.259,.663,.131,'alloy',.044)
    plate(p,0,1.431,.021,.673,.76,.145,'bone',.055,3)
    plate(p,0,1.426,.105,.623,.709,.033,'night',.033,2)
    # The dynamic painting is mounted 6 mm in front of the screen glass.
    print_on(q,0,1.463,.126,.555,.543,'glass')
    for i in (-1,1):
        disc(t,.142*i,1.151,.131,.022,'metal',9)
        disc(t,.142*i,1.151,.134,.015,'mint' if i>0 else 'kiln',9)
    print_on(q,0,1.15,.13,.163,.036,'dark')
    disc(t,0,1.762,.131,.012,'steelblue',8)
    return m.finish()


def foliage():
    m=Fixture('FanPalm')
    p,q,t=m.layers
    rows=[(.007,1.544,.669),(.07,1.541,.678),(.114,1.582,.743),
          (.446,1.735,.828),(.47,1.751,.842),(.507,1.735,.815),(.51,1.602,.696)]
    p.loft([[(x,y,z) for x,z in rect(0,0,w,d,.19,3)] for y,w,d in rows],
           lambda j,i:['alloy','brass','stone','honey','cap','bone'][j],False)
    slab(p,0,.47,0,1.612,.035,.726,'soil',.165,2)
    for k,(x,y,z) in enumerate([(-.38,1.154,-.005),(.183,1.284,.022),(.454,.93,-.056)]):
        tube(p,[(x,.469,z),(x-.022,y-.221,z+.015),(x+.012,y,z)],
             [.036,.026,.018],'green',6)
        for i in range(9):
            a=i*2.4+k*.71
            u,v=cos(a),sin(a)
            height=.27+.23*cos(a*4+.62)**2
            span=.215+.334*sin(a*3+.19)**2
            def point(t,f):
                h=(1-t)*t
                w=.238*h*f
                return (x+u*t*span-w*v,y-.148+height*(1.1*t+h)-.32*t**3-.068*h*abs(f),
                        z+v*t*span+w*u)
            color=['leaf','sage','green','fern','green'][i%5]
            for j in range(4):
                for s in (-1,1):
                    a0=j*.25;a1=a0+.25
                    p.face([point(a0,0),point(a0,s),point(a1,s),point(a1,0)],color,(0,1,0))
            if i%3==0:
                tube(t,[point(t,0) for t in (0,.25,.5,.75,1)],.003,'sage',4)
    return m.finish()


def claim_column():
    m=Fixture('Beacon')
    p,q,t=m.layers
    def turn(rows,c):
        p.loft([section(0,y,0,r,r,16) for y,r in rows],c)
    turn([(0,.49),(.036,.49),(.12,.369),(.17,.34),(.28,.236),(.312,.221),
          (1.27,.221),(1.345,.264),(1.404,.263),(1.449,.208),(1.517,.216)],
         lambda j,i:['graphite','metal','main','alloy','brass','main','metal','lamp','dark','main'][j])
    for k in range(8):
        a=TAU*k/8
        tube(q,[(.218*sin(a),.329,.218*cos(a)),(.218*sin(a),1.207,.218*cos(a))],
             .014,'brass',6)
    return m.finish()


def jet_door():
    m=Fixture('Threshold')
    p,q,t=m.layers
    plate(p,0,1.39,0,2.36,2.775,.082,'graphite',.287,4)
    plate(p,0,1.39,.045,2.229,2.72,.085,'metal',.286,4)
    plate(p,0,1.375,.094,1.92,2.694,.043,'rubber',.32,5)
    plate(p,0,1.369,.122,1.851,2.664,.042,'bone',.301,5)
    plate(q,0,1.942,.155,.546,.674,.043,'cap',.23,4)
    plate(q,0,1.942,.179,.457,.592,.026,'alloy',.187,4)
    plate(q,0,1.942,.199,.406,.554,.02,'glass',.181,5)
    print_on(t,0,1.943,.211,.345,.489,'teal',.148,4)
    print_on(t,.015,1.924,.214,.254,.409,'water',.11,4)
    plate(q,-.578,1.139,.155,.285,.363,.033,'stone',.031)
    tube(q,[(-.616,1.25,.18),(-.616,1.25,.239),(-.616,1.029,.239),
            (-.616,1.029,.182)],.024,'metal',8)
    print_on(t,-.495,1.239,.182,.056,.035,'aqua')
    wing(q,.048,.874,.147,1.247)
    for y in [.51,1.6,2.27]:
        plate(q,.885,y,.171,.237,.152,.062,'alloy',.024)
        for x in (.808,.962):disc(t,x,y,.207,.012,'dark',7)
    slab(q,0,.036,.194,1.612,.051,.328,'metal',.038)
    for z in [.281,.33]:slab(t,0,.065,z,1.471,.008,.012,'rubber')
    return m.finish()


def light_strip():
    m=Fixture('Fluted')
    p,q,t=m.layers
    # A slim, anodized housing with six warm diffusers. Span is 4 m.
    slab(p,0,.032,0,4,.177,.391,'dark',.059,2)
    slab(p,0,-.054,0,3.966,.051,.366,'brass',.032,2)
    for i in range(6):
        x=(i-2.5)*.651
        slab(p,x,-.081,0,.628,.047,.317,'lamp',.012)
    for x in (-1.68,1.68):
        slab(q,x,.197,0,.021,.175,.066,'alloy')
    return m.finish()


def gallery():
    return [seat(),armrest(),seating_rail(),island(),terminal_screen(),roller_scale(),kiosk(),
            foliage(),belt_post(),claim_column(),jet_door(),light_strip()]
