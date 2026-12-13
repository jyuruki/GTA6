"""Bayside soft furnishings, record nook, veranda and bedroom."""
from math import cos, sin, pi
import random
from bayside import (kit, slab, plate, rail, print_on, disc, tube, rect, TAU, section,
                     EAST, lathe, ring, skin, enamel, planter, mug, BOOKS)


def cushion(p,x,y,z,w,h,d,slot,tilt=0,fold=0,back=False,n=20):
    # Puffy corners, a tight band at the edge, and a shallow middle seam.
    loops=[]
    for t,bulge in ((-.5,.48),(-.461,.791),(-.318,.968),(-.049,1),
                    (.037,.991),(.308,.97),(.452,.785),(.5,.417)):
        shape=section(0,t*h,0,w*.5*bulge,d*.5*bulge,n,power=.43)
        loop=[]
        for i,(a,b,c) in enumerate(shape):
            b+=fold*cos(3*i*TAU/n+.76)*t*t
            a+=fold*sin(i*TAU/n)*sin(t*4.)
            if back:
                b,c=c,-b
            loop.append((x+a,y+b*cos(tilt)-c*sin(tilt),z+b*sin(tilt)+c*cos(tilt)))
        loops.append(loop)
    p.loft(loops,slot)


def settee():
    m=kit('Laguna')
    p,q,t=m.layers
    for x in (-1.331,1.331):
        for z in (-.509,.509):
            tube(q,[(x*1.041,.016,z*1.096),(x*.986,.28,z*.92)],[.029,.043],'walnut',9)
    enamel(p,0,.289,0,3.106,.223,1.372,'spruce',.127,.043,4)
    for x in (-1.426,1.426):
        enamel(p,x,.612,.014,.255,.72,1.376,'lagoon',.113,.068,5)
        cushion(q,x,.943,.042,.268,.125,1.249,'jade')
    # Rear rail and three upholstered, separately piped seats.
    plate(p,0,.749,-.556,3.024,.922,.249,'spruce',.123,4)
    for j in (-1,0,1):
        x=j*.863
        cushion(p,x,.528,.142,.872,.301,1.108,'jade',.032,.017)
        cushion(p,x,.925,-.351,.866,.301,.857,'jade',-.151,.021,True)
        tube(q,[(x-.362,.523,.686),(x,.529,.696),(x+.362,.523,.686)],.009,'pool',6,(0,1,0))
        for dx in (-.222,.222):
            t.oval((x+dx,.949,-.214),(.019,.019,.009),'spruce',7,4)
    for i,(x,z,c) in enumerate([(-.981,.021,'papaya'),(-.644,.109,'saffron'),(.934,.063,'salmon')]):
        cushion(q,x,.944,z,.551 if i!=1 else .439,.226,.564 if i!=1 else .44,c,-.356,.022,True,24)
        t.oval((x,.951,z+.104),(.022,.018,.014),'chalk',9,4)
    return m.finish()


def coffee():
    m=kit('Pebble')
    p,q,t=m.layers
    for j in (-1,1):
        for s in (-1,1):
            tube(p,[(j*.826,.024,s*.376),(j*.652,.434,s*.29)],[.033,.059],'walnut',8)
    enamel(p,0,.487,0,2.074,.116,1.211,'beech',.427,.023,6)
    enamel(q,0,.26,0,1.543,.044,.816,'teak',.311,.012,4)
    # A photography book with a smaller paperback lying on top.
    for i,(w,d,c) in enumerate([(.479,.324,'ocean'),(.419,.276,'rust')]):
        x,y,z=.361-i*.04,.549+i*.069,.005+i*.021
        slab(q,x,y+.006,z,w,.012,d,c,.008)
        slab(q,x,y+.032,z,w-.018,.041,d-.017,'cotton')
        slab(q,x,y+.058,z,w,.012,d,c,.008)
        q.box((x-w*.5+.007,y+.032,z),(.014,.061,d),c)
        if i:
            ring(t,x-.065,y+.067,z,.071,'orange')
            skin(t,x+.066,y+.067,z-.021,.157,.026,'chalk')
            skin(t,x+.046,y+.068,z+.012,.123,.017,'chalk')
    ring(t,-.541,.548,.016,.114,'cork')
    mug(q,-.547,.549,.016,'pearl')
    return m.finish()


def weave():
    m=kit('Tidepool')
    p,q,t=m.layers
    for y,w,h,c in ((.019,5.064,3.707,'spruce'),(.023,4.941,3.586,'rope'),
                     (.027,4.821,3.466,'jade'),(.031,4.762,3.404,'lagoon')):
        skin(p,0,y,0,w,h,c,.036,2)
    # Handwoven motif, a dropping sun and the lines of its reflection.
    for x in (-1.557,1.547):
        s=-1 if x<0 else 1
        for i in range(10):
            u=x+.072*i*s
            skin(q,u,.034,0,.034,3.388,'jade' if i%3 else 'pool')
        ring(q,x*1.048,.038,-.119*s,.677,'pool',40)
        ring(q,x*1.048,.042,-.119*s,.529,'lagoon',40)
        ring(q,x*1.048,.046,-.119*s,.374,'pearl',40)
        ring(q,x*1.048,.049,-.119*s,.292,'papaya',40)
        for i in range(7):
            skin(q,x*1.048,.052,.136*s*i,1.358,.061,'lagoon')
    for i in range(46):
        for s in (-1,1):
            skin(t,s*2.566,.017,-1.773+i*.079,.11,.029,'linen')
    return m.finish()


def floorboards():
    m=kit('Parquet')
    p,q,t=m.layers
    rng=random.Random(1529)
    # Unbroken, single-layer floor. Every run terminates at the same wall plane.
    for row in range(36):
        z=-5.2+row*.30
        u=-6.799
        while u<6.79:
            d=rng.uniform(1.49,2.68) if u>-6.795 else rng.uniform(.41,2.18)
            v=min(6.799,u+d)
            if v>6.501:v=6.799
            c=rng.choice(range(8))
            skin(p,(u+v)*.5,.007,z,v-u,.3,'plank'+str(c))
            if d>.66 and row%3==0 and v-u>.596:
                a=u+.097
                b=a+.311
                c0=v-.169
                z0=z+rng.uniform(-.09,.09)
                q.face([(a,.009,z0),(b,.009,z0-.021),(c0,.009,z0-.011),
                        (b,.009,z0-.002)],'plank'+str((c+2)%8),(0,1,0))
            u=v
    return m.finish()


def fan():
    m=kit('Tradewind')
    p,q,t=m.layers
    lathe(p,0,0,0,[(-.049,.097),(-.031,.123),(0,.134),(.054,.137),(.087,.099)],'walnut')
    lathe(q,0,0,0,[(-.116,.041),(-.106,.095),(-.082,.114),(-.052,.12)],'lamp')
    lathe(q,0,0,0,[(-.061,.116),(-.05,.129),(-.036,.129)],'brass')
    for i in range(4):
        a=i*pi*.5
        def pos(x,y,z):
            return (x*cos(a)-z*sin(a),y,x*sin(a)+z*cos(a))
        outline=[(.091,-.031),(.618,-.126),(.886,-.139),(.999,-.072),(1.014,.038),
                 (.924,.091),(.652,.115),(.132,.059),(.091,.023)]
        p.loft([[pos(u,h+v*.168,v) for u,v in outline] for h in (-.014,.014)],'teak')
        tube(q,[pos(.061,.003,0),pos(.24,.028,0)],(.019,.026),'brass',8,(0,1,0))
        t.oval(pos(.201,-.018,0),(.013,.009,.014),'gold',8,4)
    return m.finish()


def bracket():
    m=kit('Stem')
    p,q,t=m.layers
    tube(p,[(0,-.326,0),(0,-.032,0)],.023,'walnut',10)
    lathe(p,0,0,0,[(-.093,.043),(-.063,.078),(-.038,.113),(-.008,.114)],'brass',16)
    return m.finish()

def soundboard():
    m=kit('Hifi')
    p,q,t=m.layers
    for x in (-1.202,1.202):
        for z in (-.236,.237):
            tube(p,[(x*1.055,.014,z*1.219),(x,.238,z)],[.028,.056],'walnut',9)
    p.box((0,.507,-.292),(2.772,.573,.059),'darkwood')
    for x in (-1.358,-.463,.463,1.358):
        p.box((x,.513,0),(.049,.592,.663),'walnut')
    for y in (.211,.829):enamel(p,0,y,0,2.86,.098,.723,'beech',.051,.012,2)
    # Sleeve spines with different heights, shops and catalogue bands.
    for side in (-.923,.917):
        for j in range(17):
            x=side-.364+j*.045
            y=.443+.016*cos(j*76.7)
            d=.289+.021*sin(j*52.64)
            color=BOOKS[(j+round(abs(side)*117))%10]
            q.box((x,y,.065),(.044,2*(y-.26),2*(d-.065)),color)
            for k in (0,1):
                print_on(t,x,.321+k*.021,d+.003,.032,.008,'cotton')
            print_on(t,x,.483,d+.002,.01,.091,'cotton' if j%2 else 'ocean')
    q.box((0,.501,.039),(.884,.039,.584),'beech')
    for j in range(2):
        y=.382+j*.236
        plate(q,0,y,.069,.786,.18,.512,'iron',.023)
        print_on(q,0,y,.329,.747,.148,'alloy' if j else 'nickel')
        for x in (-.301,.301):
            tube(t,[(x,y,.324),(x,y,.362)],[.057,.047],'graphite',16)
            disc(t,x,y,.365,.041,'metal')
            print_on(t,x+.021,y+.02,.367,.006,.017,'noir')
        print_on(t,0,y,.332,.429,.081,'ink')
        for i in range(15):
            h=.022+.014*sin(i*2.457)
            print_on(t,-.159+i*.023,y-.016+h*.5,.334,.012,h,'aqua' if i<11 else 'orange')
    return m.finish()


def speaker():
    m=kit('Monitor')
    p,q,t=m.layers
    enamel(p,0,.286,0,.346,.569,.37,'teak',.029,.015,2)
    plate(p,0,.287,.182,.317,.531,.029,'iron',.021)
    for y,r in ((.2,.141),(.432,.08)):
        for i,(w,c) in enumerate(((1,'black'),(.938,'nickel'),(.876,'noir'),(.774,'graphite'),(.437,'iron'))):
            disc(q,0,y,.199+.002*i,r*w,c,24)
        t.oval((0,y,.207),(r*.354,r*.354,r*.223),'honey' if r<.1 else 'dark',16,6)
    for x in (-.129,.129):
        for y in (.066,.518):disc(t,x,y,.201,.0067,'brass',7)
    return m.finish()


def deck():
    m=kit('Needle')
    p,q,t=m.layers
    enamel(p,0,.061,0,.704,.113,.531,'wood',.026,.013,3)
    slab(q,0,.122,0,.691,.016,.516,'ocean',.031,3)
    for j in range(4):
        slab(q,.103+j*.044,.139,.202,.03,.014,.03,['coral','chalk','chalk','jade'][j],.004)
    lathe(q,.239,.131,-.132,[(0,.063),(.029,.059),(.048,.043),(.061,.041)],'steel',16)
    tube(q,[(.244,.196,-.181),(.236,.193,-.1),(.219,.197,.056),(.164,.189,.073),(.115,.186,.091)],
         .009,'metal',9)
    plate(t,.113,.185,.091,.052,.024,.034,'noir',.007)
    tube(t,[(.102,.183,.092),(.0965,.164,.098)],.004,'metal')
    for i in range(4):ring(t,-.3+i*.025,.131,.215,.008,'aqua',9)
    return m.finish()


def platter():
    m=kit('LongPlay')
    p,q,t=m.layers
    lathe(p,0,0,0,[(0,.19),(.014,.204),(.025,.202),(.029,.201)],'steel',40)
    lathe(q,0,0,0,[(.028,.199),(.034,.197)],'noir',48)
    for i in range(5):
        r=.089+.021*i
        ring(t,0,.035,0,r,'iron',48,r-.005)
    ring(q,0,.036,0,.071,'coral',32)
    ring(t,0,.037,0,.061,'saffron',24,.057)
    skin(t,0,.038,-.037,.068,.012,'paper')
    for k in range(3):skin(t,0,.038,.023+.009*k,.066-.009*k,.005,'wine')
    lathe(t,0,0,0,[(.035,.009),(.049,.007)],'metal',10)
    return m.finish()


def print_panel(p,q,t,x,y,z,w,h,key=0):
    # A three-colour screen print with a hand-drawn skyline.
    s=min(w,h)
    plate(p,x,y,z,w,h,.066,'walnut',.017,2)
    print_on(q,x,y,z+.035,w-.045,h-.045,'chalk')
    print_on(q,x,y,z+.037,w-.096,h-.096,['papaya','sea','berry'][key])
    disc(q,x-w*.11,y+s*.116,z+.039,s*.218,'butter' if key!=1 else 'pearl',32)
    rng=random.Random(key+68)
    for i in range(11):
        d=rng.uniform(.143,.341)*s
        step=(w-.11)/11
        u=x+(i-5)*step
        print_on(t,u,y+d*.5-.175*s,z+.041,step*.993,d,'plum' if key==0 else 'tide')
        for k in range(3):
            print_on(t,u,y-.126*s+s*.054*k,z+.043,step*.6,s*.015,'salmon')
    for i in range(4):
        print_on(q,x,y-s*.174-i*.054*s,z+.045,w-.096,s*.055,
                 ['lagoon','ocean','bay','jade'][i])
    for i in range(5):
        print_on(t,x+s*.184,y+s*.242-i*s*.037,z+.047,w*.178,.011,'paper')


def playlist():
    m=kit('Pressings')
    p,q,t=m.layers
    for i in range(3):
        print_panel(p,q,t,(i-1)*.733,1.828,0,.66,.66,i)
    return m.finish()


def bird():
    m=kit('BirdOfParadise')
    p,q,t=m.layers
    planter(p,q,0,0,0,1.09)
    for i,a in enumerate((.657,2.311,4.821)):
        c,s=cos(a),sin(a)
        y=1.213+i*.176
        tube(q,[(.032*c,.396,.032*s),(.207*c,y,.207*s)],.009,'green',7)
        for j in range(4):
            u=.126-.028*j
            v=.122+.033*j
            points=[(.205*c,y,.205*s),((.206+u*.611)*c,y+v*.32,(.206+u*.611)*s),
                    ((.207+u)*c,y+v,(.207+u)*s)]
            tube(t,points,[.008,.024,.002],['coral','papaya','orange','yellow'][j],7)
    return m.finish()

def mattress():
    m=kit('Daybed')
    p,q,t=m.layers
    enamel(p,0,.163,0,2.041,.298,2.676,'walnut',.102,.029,3)
    enamel(p,0,.28,0,2.283,.178,2.859,'beech',.106,.028,3)
    enamel(p,0,.458,.013,2.203,.23,2.772,'chalk',.172,.059,5)
    cushion(p,0,.594,.128,2.29,.193,2.578,'pearl',0,.043,n=36)
    cushion(p,0,.635,-.291,2.306,.165,2.237,'paisley',0,.051,n=36)
    cushion(q,0,.718,.756,2.267,.102,.307,'spruce',-.031,.047,n=24)
    for s in (-1,1):
        cushion(p,s*.536,.793,-.917,1.056,.276,.612,'glaze',.106,.057,False,24)
        cushion(q,s*.505,.933,-1.036,.919,.219,.644,'cotton',-.428,.063,True,24)
        cushion(q,s*.487,.846,-.701,.686,.18,.472,'teal' if s>0 else 'clay',-.45,.034,True)
        t.oval((s*.487,.858,-.608),(.022,.022,.009),'honey',9,5)
    # A woven throw sits on the rumpled coverlet and falls over both sides.
    def top(u):
        a=abs(u)
        return (.763-.021*(a/.864)**4 if a<1.1 else .707-2.28*(a-1.1))
    for j in range(-8,9):
        z=.736+j*.033
        points=[]
        for k in range(-17,18):
            u=k*.075
            x=max(-1.182,min(1.182,u))
            h=top(u)+.009*cos(k*.774+j*.216)
            points.append(((x,h,z-.0165),(x,h,z+.0165)))
        for (a,b),(c,d) in zip(points,points[1:]):
            q.face([a,b,d,c],'rose' if abs(j) in (4,7) else 'butter' if abs(j) in (5,6) else 'papaya',(0,1,0))
    return m.finish()


def bedhead():
    m=kit('CaneArch')
    p,q,t=m.layers
    plate(p,0,.781,0,2.388,1.444,.12,'teak',.179,5)
    plate(q,0,.963,.059,2.272,.984,.033,'darkwood',.171,5)
    for i in range(33):
        x=(i-16)*.067
        d=.896-.087*(i/16-1)**12
        plate(q,x,.967,.09,.055,d,.049,'beech',.022,2)
    for i in (-1,0,1):
        print_panel(p,q,t,i*.826,2.312,0,.743,1.062,[1,2,0][i+1])
    return m.finish()


def bedside():
    m=kit('Reading')
    p,q,t=m.layers
    enamel(p,0,.354,0,.536,.665,.546,'teak',.044,.031,2)
    for y in (.241,.477):
        plate(q,0,y,.276,.474,.221,.033,'beech',.009)
        disc(t,0,y,.296,.031,'walnut',12)
        tube(t,[(0,y,.297),(0,y,.331)],.019,'brass')
    lathe(q,0,.688,0,[(0,.116),(.016,.133),(.049,.121),(.114,.037),
                       (.269,.014),(.32,.013)],'brass',18)
    lathe(p,0,.688,0,[(.243,.186),(.497,.116)],'lamp',24)
    for i in range(18):
        a=i*TAU/18
        tube(t,[(.188*cos(a),.932,.188*sin(a)),(.118*cos(a),1.184,.118*sin(a))],.004,'cork',5)
    return m.finish()


def clipboard():
    m=kit('Outings')
    p,q,t=m.layers
    plate(p,0,1.647,0,1.214,.804,.068,'walnut',.031,3)
    print_on(q,0,1.647,.036,1.12,.689,'cork',.011)
    for i in range(3):
        x,y=(i-1)*.331,1.68-(i%2)*.064
        print_on(q,x,y,.038,.289,.419,'cotton')
        print_on(q,x,y+.046,.04,.253,.249,['aero','salmon','bay'][i])
        disc(t,x-.042,y+.055,.042,.06,'butter',18)
        print_on(t,x,y-.019,.044,.254,.043,'ocean')
        print_on(t,x,y-.054,.045,.254,.026,'jade')
        for j in range(3):
            print_on(t,x-.024*j,y-.103-.027*j,.041,.215-.049*j,.011,'teak')
        tube(t,[(x,y+.17,.035),(x,y+.17,.064)],.016,['coral','lagoon','green'][i],8)
    return m.finish()


def linen():
    m=kit('Linen')
    p,q,t=m.layers
    for i in range(11):
        u=(i-5)*.081
        def stitch(k,j):
            h=3.07*j/8
            x=u+.081*(k/8-.5)
            a=.954+.17*cos(.12+h*2.185)+.056*(1-h*.33)
            return (x*a,h+.045,.081*cos(k*TAU/8+.37*h)+.037*sin(1.863*h))
        for k in range(8):
            for j in range(8):
                row=[stitch(k,j),stitch(k+1,j),stitch(k+1,j+1),stitch(k,j+1)]
                p.face(row,'canvas' if k in (3,4) else 'linen',(0,0,1))
    tube(q,[(-.592,3.165,0),(.592,3.165,0)],.021,'brass')
    return m.finish()


def terrace():
    m=kit('Loggia')
    p,q,t=m.layers
    for x in (-3.94,-.88,4.9):
        p.box((x,1.452,2.55),(.079,2.897,.104),'steel')
        q.box((x,1.442,2.61),(.02,2.883,.023),'alloy')
    p.box((.484,2.829,2.579),(8.869,.094,.1),'steel')
    for i in range(16):
        x=-6.539+i*.872
        p.box((x,.51,0),(.046,1.019,.042),'iron')
        if i<15:
            for j in range(4):
                q.box((x+.172+j*.174,.525,0),(.021,.853,.021),'steel')
    for y in (.103,.941):
        p.box((0,y,0),(13.524,.049,.054),'steel')
    slab(p,0,1.019,0,13.534,.085,.091,'teak',.031,2)
    return m.finish()


def easy():
    m=kit('Bistro')
    p,q,t=m.layers
    for s in (-1,1):
        tube(p,[(s*.32,.006,.32),(s*.291,.49,.296),(s*.273,.628,-.224),
                (s*.31,.984,-.31)],.027,'beech',9)
        tube(p,[(s*.298,.004,-.347),(s*.291,.46,-.307),
                (s*.309,.584,.013)],.023,'teak',9)
        tube(q,[(s*.306,.426,.233),(s*.326,.72,.289),(s*.328,.721,-.191),
                (s*.284,.596,-.254)],.018,'wood',9)
    for i in range(7):
        x=(i-3)*.078
        plate(p,x,.819,-.304,.062,.418,.061,'beech',.031,3)
    cushion(q,0,.575,0,.68,.192,.713,'saffron',.037,.037)
    cushion(q,0,.889,-.191,.573,.119,.466,'bay',-.242,.031,True)
    return m.finish()


def veranda_table():
    m=kit('Rosette')
    p,q,t=m.layers
    lathe(p,0,0,0,[(0,.239),(.039,.271),(.061,.237),(.121,.084),(.178,.042),
                     (.566,.042),(.673,.146),(.734,.421)],'spruce',24)
    lathe(p,0,0,0,[(.722,.443),(.767,.462),(.788,.433)],'beech',28)
    ring(q,0,.79,0,.424,'pearl',32)
    ring(q,0,.791,0,.398,'jade',32,.384)
    ring(t,.181,.793,.118,.109,'clay',18)
    mug(t,.181,.794,.118,'butter')
    slab(q,-.103,.809,-.095,.252,.029,.32,'berry',.009)
    disc(t,.1,.781,.297,.012,'metal')
    for i in range(3):skin(t,-.116,.827,-.194+.025*i,.131,.014,'pearl')
    ring(t,-.103,.828,-.031,.067,'coral',19)
    return m.finish()


def rooms():
    return [settee(),coffee(),weave(),floorboards(),fan(),bracket(),soundboard(),speaker(),
            deck(),platter(),playlist(),bird(),mattress(),bedhead(),bedside(),clipboard(),
            linen(),terrace(),easy(),veranda_table(),walnut_wall(),lounge_wall(),sill(),sun_print()]


def decorate(put):
    put('Parquet',0,0,0)
    put('Tambour',3.871,0,5.163,pi)
    put('Sconces',-6.757,0,-.23,-EAST)
    put('Causeway',-6.681,2.041,-.23,-EAST)
    put('Cornice',0,0,0)
    put('Tidepool',-2.99,0,-.12)
    put('Laguna',-5.47,0,-.04,-EAST)
    put('Pebble',-3.32,0,-.1,EAST)
    put('Stem',-2.5,3.213,-.4)
    put('Tradewind',-2.5,2.898,-.4,spin=1.85)
    put('Hifi',-2.211,0,4.49,pi)
    put('Pressings',-2.233,0,5.138,pi)
    for x in (-3.292,-1.131):
        put('Monitor',x,.878,4.477,pi)
    put('Needle',-2.313,.878,4.474,pi)
    put('LongPlay',-2.21,1.0084,4.474,pi,spin=TAU*100/180)
    put('BirdOfParadise',-6.053,.007,-4.367)
    put('BirdOfParadise',5.831,-.011,-6.777,1.256,(.888,.888,.888))
    put('Daybed',4.054,.007,3.547,pi)
    put('CaneArch',4.054,.007,4.983,pi)
    for x in (2.558,5.533):put('Reading',x,.008,4.574,pi)
    put('Outings',1.827,0,5.028,pi)
    put('Loggia',0,0,-7.923)
    for s in (-1,1):put('Linen',s*4.749,0,-5.061)
    put('Bistro',-4.78,-.011,-6.77,.157)
    put('Rosette',-3.73,-.011,-6.92,.348)

def walnut_wall():
    m=kit('Tambour')
    p,q,t=m.layers
    # A continuous timber backing has a narrow slat reveal at each end.
    p.box((0,1.634,0),(5.798,3.263,.061),'edge')
    for side in (-1,1):
        for i in range(7):
            q.box((side*(2.864-i*.083),1.643,.063),(.047,3.253,.044),'beech')
    for i in range(12):
        x=(i-5.5)*.38
        print_on(p,x,1.639,.036,.375,3.252,'beech' if i%4 else 'cork')
    for x in (-2.221,2.221):
        plate(q,x,1.641,.053,.035,3.26,.037,'brass')
    return m.finish()


def lounge_wall():
    m=kit('Sconces')
    p,q,t=m.layers
    plate(p,0,2.041,.036,3.11,1.467,.058,'teak',.032)
    print_on(q,0,2.041,.069,3.037,1.397,'papyrus')
    for s in (-1,1):
        x=1.961*s
        plate(q,x,2.021,.025,.111,.412,.059,'wood',.042)
        tube(q,[(x,2.01,.054),(x,2.01,.18)],.018,'brass')
        lathe(q,x,2.01,.202,[(-.268,.064),(-.231,.086),(.227,.086),(.268,.064)],'lamp',16)
        for h in (1.763,2.207):
            lathe(t,x,h,.202,[(0,.081),(.047,.092)],'brass',16)
    return m.finish()


def sill():
    m=kit('Cornice')
    p,q,t=m.layers
    for side in (-1,1):
        x=6.74*side
        p.box((x,.089,.047),(.063,.164,10.677),'teak')
        p.box((side*6.69,3.135,.047),(.151,.15,10.663),'chalk')
        q.box((side*6.688,3.054,.047),(.151,.025,10.663),'wood')
    # Long framing rail and two plain uprights at the street threshold.
    for x in (-.788,.968):
        p.box((x,1.237,5.121),(.097,2.47,.085),'teak')
    p.box((.09,2.481,5.121),(1.891,.084,.085),'teak')
    for x,w in ((-3.77,5.833),(3.889,5.649)):
        p.box((x,.084,5.102),(w,.157,.063),'teak')
    return m.finish()

def sun_print():
    """Cut-paper layers built as indexed polygons, with no external texture."""
    m=kit('Causeway')
    p,q,t=m.layers
    print_on(p,0,0,0,2.884,1.265,'ocean')
    print_on(p,0,.167,.003,2.766,.804,'clay')
    for i,c in enumerate(['plum','berry','rose','coral','papaya','sunset']):
        print_on(q,0,.502-i*.13,.006,2.759,.13,c)
    disc(q,.384,.171,.009,.301,'butter',46)
    for i in range(5):
        print_on(q,.384,.126-i*.052,.012,.608,.013+.004*i,'papaya')
    rng=random.Random(47)
    for j in range(17):
        u=-1.311+j*.083
        h=.12+.346*rng.random()+.119*sin(j*.41)
        print_on(q,u,-.19+h*.5,.015,.084,h,'plum' if j%3 else 'violet')
    for i in range(8):
        x=-1.267+.157*i
        h=.209+.156*rng.random()+.178*cos((i-3)*.43)
        print_on(q,x,-.212+h*.5,.018,.157,h,'ocean' if i%3 else 'tide')
        if i%2:
            print_on(t,x,-.202+h,.021,.097,.047,'dark')
        for j in range(max(1,int(h/.056)-1)):
            print_on(t,x,-.154+j*.052,.023,.097,.019,'salmon' if j%4 else 'butter')
    print_on(q,0,-.344,.026,2.759,.448,'tide')
    for i in range(8):
        print_on(q,0,-.157-i*.053,.029,2.759,.028,'bay' if i%2 else 'ocean')
        print_on(t,.361+.062*sin(i),-.162-i*.053,.032,.256+.164*rng.random(),.026,'papaya' if i%2 else 'honey')
    for i in range(21):
        x=-1.254+2.501*rng.random()
        if abs(x-.361)>.336:print_on(t,x,-.191-.335*rng.random(),.035,.065+.121*rng.random(),.011,'pool')
    for i,(x,y,h) in enumerate([(.93,-.147,.554),(1.182,-.193,.378),(-.936,-.165,.527)]):
        a=-1 if i==2 else 1
        def point(u,v,z=.038):return (x+h*u*a,y+v*h,z)
        def poly(points):
            q.face([point(*c) for c in points],'ink',(0,0,1))
        poly([(-.064,0),(.062,0),(.055,.41),(-.013,.423)])
        poly([(-.013,.417),(.055,.407),(-.104,.871),(-.134,.856)])
        for s in (-1,1):
            for k in range(3):
                d=s*(.234+.19*sin(k*1.524))
                tip=(-.147+d,.62+k*.21)
                ridge=(-.161+d*.522,.922+k*.099)
                poly([(-.12,.807),ridge,tip,(-.147+d*.524,.787+k*.069)])
    # A tiny late ferry leaves its lights in the wake.
    q.face([(-.613,-.367,.04),(-.366,-.367,.04),(-.329,-.325,.04),(-.653,-.325,.04)],'ink',(0,0,1))
    print_on(t,-.495,-.302,.043,.182,.042,'pearl')
    print_on(t,-.491,-.273,.043,.116,.016,'ink')
    return m.finish()

def surroundings():
    """The standalone studio scene needs a view through the open loggia.
    In play the same opening looks onto the actual streamed neighborhood.
    """
    m=kit('Across the water')
    p,q,t=m.layers
    # The sky still lights the open side, with an island just beyond the pier.
    p.box((0,-.718,-26),(127,.2,49),'sea')
    p.box((0,-.119,-10),(42,.197,3.89),'stone')
    rng=random.Random(373)
    for i in range(92):
        skin(q,rng.uniform(-32,32),-.611,-rng.uniform(11,29),rng.uniform(1,5),rng.uniform(.042,.236),
             rng.choice(['surf','pool','sky','turquoise']))
    for j in range(27):
        x=-45+3.813*j
        d=-rng.uniform(24,37)
        w=rng.uniform(2.14,3.808)
        h=rng.uniform(1.668,6.828)+3.46*sin(j*.62)**6
        p.box((x,h*.5-.58,d),(w,h,3.2),rng.choice(['pearl','mint','pale','stone','alloy']))
        count=max(1,int(h/1.124))
        for k in range(count):
            print_on(q,x,.14+k*1.074,d+1.61,w-.524,.649,'laguna' if j%3 else 'tide')
        for i in range(3):
            print_on(t,x+(i-1)*.449,h-.47,d+1.618,.16,.254,'glaze')
    for i in range(-8,10):
        p.box((i*3.682,.414,-17),(.241,2.379,.439),'porcelain')
    p.box((0,1.467,-17),(65,.326,1.413),'pale')
    p.box((0,1.709,-16.343),(65,.096,.069),'steel')
    for x in [-7.4,-4.631,2.928,6.876]:
        h=rng.uniform(3.123,4.778)
        lean=rng.uniform(-.659,.386)
        z=-10.56
        tube(p,[(x,-.08,z),(x+.7*lean,.461*h,z-.212),(x+lean,h,z)],[.152,.107,.082],'walnut',10)
        for k in range(12):
            a=k*2.399
            length=1.323+.392*sin(k)
            high=.31+.43*cos(11*k)
            def point(u,v):
                r=length*u
                return (x+lean+r*cos(a)+v*sin(a),h+high*1.62*u-.739*u*u,z+r*sin(a)-v*cos(a))
            for j in range(6):
                u,v=j/6,(j+1)/6
                r=.152*sin(pi*u)**.48
                s=.152*sin(pi*v)**.48
                p.face([point(u,-r),point(u,r),point(v,s),point(v,-s)],
                       ('leaf','green','basil')[k%3],(0,1,0))
    return m.finish()
