"""Municipal works and the Ocean Beach promenade, in game metres.

Local X points away from the carriageway and +Z toward approaching traffic.
The prop origin is the attachment point on the pavement. All three layers
share the same foot, so a change in detail cannot move a cast shadow.
"""
from math import sin, cos, pi, sqrt
from pathlib import Path
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from studio import clear, export, section, xyz, TAU
from terminal_detail import Fixture, plate, slab, rect, print_on, disc
from contact import bake


COLOURS = dict(
    enamel='#11605e', cap='#e9cd8c', salt='#eee0bc', hint='#9ed9c2', pine='#214748',
    copper='#b57947', bronze='#9e6a3a', gold='#ecaf56', goldleaf='#ffd680',
    terra='#df7248', coast='#177177', navy='#14334a', aqua='#42bfb6',
    canvas='#f9dcaa', shade='#345b65', redcloth='#e55e52', sand='#d7bb83',
    post='#526674', metal='#89959c', flint='#415766', steel='#627b86',
    bright='#b2bbb9', pearl='#e3dfc6', tile='#d5c8af', black='#17242c',
    glass='#6495a0', window='#6a8fa2', shadeglass='#2c5d6b', dotted='#4f8492',
    brass='#c29156', darkwood='#6e4732', amber='#cc884c', wood='#af713e',
    teak='#b67844', heartwood='#97532b', sapwood='#db9c5c', cocoa='#884d30',
    charcoal='#293b3e', mirror='#b0d0cf', iron='#385052', cable='#253333',
    shell='#ccbc9f', basalt='#827b68', dirt='#624b3d', clay='#a67857',
    reflector='#f9c54b', sign='#1e5b4c', ink='#112725', panel='#d5a140',
    lens='#ffe6ad', white='#fff6d4', light='#fff1bd', exit='#e7ae42',
    brick='#894729', pin='#efc994', hinge='#384346', trim='#c9ac74',
    warm='#f7dc9f', swept='#cfb688', deep='#182a39', burnt='#a33c2d',
    red='#ff5730', yellow='#ffc434', green='#31f49e', grey='#454e54',
    bark='#5e382a', moss='#518151', jade='#2b7461', leaf='#9ca849',
    paper='#f8edce', dark='#1b393d', wash='#4c959b', fin='#a7bab8'
)


def make(key):
    return Fixture(key, **COLOURS)


def turned(part, x, z, stops, n=10, caps=True):
    rings = [section(x, y, z, r, r, n) for y, r, _ in stops]
    part.loft(rings, lambda j, i: stops[j][2], caps)


def loop(part, centre, r, thickness, paint, count=18, steps=6, axis=1):
    x, y, z = centre
    def at(i, j):
        a, b = TAU*i/count, TAU*j/steps
        t = r+thickness*cos(b)
        point = [t*sin(a), t*cos(a)]
        point.insert(axis, thickness*sin(b))
        return (x+point[0], y+point[1], z+point[2])
    for i in range(count):
        for j in range(steps):
            q = [at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j)]
            part.face(q if axis != 1 else q[::-1], paint)


def insignia(part, plane, u, v, r, paint, depth=0):
    """Three tapered wakes beneath a rising sun."""
    def patch(points, color):
        part.face([plane(u+r*x,v+r*y,depth) for x,y in points], color)
    patch([(.71*cos(j*pi/12), .11+.71*sin(j*pi/12)) for j in range(13)], paint)
    for i in range(3):
        w=.99-.185*i
        y=-.044-.229*i
        patch([(-w,y),(w,y),(.86*w,y-.13),(-.86*w,y-.13)], paint)


def base_plate(t, d, radius, tone='post'):
    turned(t,0,0,[(.016,radius,'basalt'),(.112,radius,'shell'),(.128,radius-.021,'shell')], 8)
    turned(t,0,0,[(.114,radius*.78,tone),(.158,radius*.78,tone),(.172,radius*.71,tone),
                   (.194,radius*.519,tone),(.246,radius*.478,'metal')],12)
    for i in range(4):
        a=pi/4+i*pi/2
        x,z=radius*.633*cos(a),radius*.633*sin(a)
        turned(d,x,z,[(.155,.026,'black'),(.174,.026,'bright'),(.178,.021,'post'),
                      (.204,.021,'post'),(.211,.018,'metal')],6)


def street_lamp(name, h, arm):
    m=make(name)
    b,t,d=m.layers
    m.meta.update(height=h, light=[-arm,h+.04,0])
    # Swaged tube sunk into a cast base. The fixture sits below the
    # crook with the underside exactly over the pool of light.
    b.pipe([(0,0,0),(0,h-.76,0),(-arm*.28,h-.163,0),(-arm*.67,h+.148,0),(-arm+.21,h+.18,0)],
           [.142,.088,.075,.063,.056],'steel',6,True,(0,0,1))
    slab(b,-arm,h+.18,0,.958,.186,.466,'flint')
    slab(b,-arm-.041,h+.084,0,.784,.059,.365,'lens')
    base_plate(t,d,.317)
    turned(t,0,0,[(.14,.164,'post'),(.401,.152,'steel'),(.45,.157,'metal'),(.48,.143,'flint')],12)
    turns=[(0,h-.818,0),(-.037,h-.55,0),(-arm*.174,h-.187,0),
           (-arm*.42,h+.042,0),(-arm*.719,h+.231,0),(-arm+.332,h+.202,0)]
    t.pipe(turns,[.042,.048,.045,.04,.036,.031],'bright',6,True,(0,0,1))
    t.pipe([(0,h-1.98,0),(-.076,h-1.56,0),(-arm*.27,h-.679,0),(-arm*.55,h-.046,0)],
           [.043,.052,.041,.035],'post',6,True,(0,0,1))
    for y,diam in ((h-2,.111),(h-.868,.104),(1.27,.151)):
        turned(t,0,0,[(y-.057,diam,'flint'),(y-.041,diam+.013,'metal'),(y+.04,diam+.013,'post'),
                       (y+.056,diam,'steel')],10)
    t.loft([[(u,h+k,v) for u,v in rect(-arm-.028,0,w,depth,.065,2)] for k,w,depth in
            [(.163,1.044,.495),(.273,1.082,.501),(.327,.739,.432),(.35,.375,.245)]],
           lambda j,i:['post','steel','metal'][j])
    slab(t,-arm-.04,h+.077,0,.839,.039,.411,'salt',.035,2)
    for side in [-1,1]:
        d.pipe([(-arm-.456,h+.158,side*.241),(-arm-.359,h+.211,side*.253),
                (-arm+.429,h+.211,side*.253)],.011,'bright',5)
    for i in range(9):
        slab(d,-arm-.352+i*.078,h+.051,0,.009,.014,.333,'cap')
    for i in range(6):
        slab(d,-arm+.08*(i-3),h+.335,0,.019,.055,.31,'post')
    turned(d,-arm,0,[(h+.341,.065,'flint'),(h+.382,.069,'shadeglass'),(h+.403,.054,'glass')],8)
    # Inspection hatch, signal-yellow utility tag and two fasteners.
    plate(d,0,1.05,.135,.151,.421,.031,'post',.022)
    plate(d,0,1.05,.153,.115,.373,.012,'steel',.019)
    for y in [.89,1.21]:
        disc(d,0,y,.161,.012,'bright',6)
    print_on(d,0,1.109,.163,.085,.071,'exit')
    return m.finish()


def promenade():
    m=make('Esplanade')
    b,t,d=m.layers
    m.meta.update(height=5.5,light=[-.94,5.329,0])
    turned(b,0,0,[(0,.156,'pine'),(.742,.127,'enamel'),(4.942,.085,'pine'),(5.701,.071,'enamel')],7)
    b.pipe([(0,4.946,0),(-.106,5.316,0),(-.339,5.576,0),(-.858,5.654,0)],
           [.067,.062,.06,.052],'enamel',5,True,(0,0,1))
    turned(b,-.94,0,[(5.324,.267,'light'),(5.469,.322,'pine'),(5.528,.379,'enamel'),(5.668,.143,'gold')],8)
    base_plate(t,d,.298,'enamel')
    turned(t,0,0,[(.171,.179,'pine'),(.213,.184,'cap'),(.242,.18,'enamel'),(.698,.173,'pine'),
                   (.752,.147,'copper'),(.805,.149,'pine'),(.859,.134,'enamel')],12)
    t.pipe([(-.05,4.697,0),(-.242,5.022,0),(-.58,5.375,0),(-.826,5.607,0)],
           [.034,.044,.032,.033],'gold',6,True,(0,0,1))
    t.pipe([(-.047,5.492,0),(-.31,5.773,0),(-.58,5.828,0),(-.956,5.742,0),(-.956,5.617,0)],
           .038,'enamel',6,True,(0,0,1))
    for y,r in [(.91,.144),(4.711,.117),(4.864,.113),(5.504,.098),(5.74,.091)]:
        turned(t,0,0,[(y-.047,r,'pine'),(y-.019,r+.014,'gold'),(y+.018,r+.014,'enamel'),(y+.047,r,'pine')],12)
    turned(t,0,0,[(5.586,.094,'pine'),(5.811,.069,'gold'),(5.86,.025,'gold')],10)
    turned(t,-.94,0,[(5.297,.174,'cap'),(5.326,.285,'bronze'),(5.354,.29,'light')],14)
    for y,r in [(5.318,.264),(5.441,.328),(5.518,.379)]:
        loop(d,(-.94,y,0),r,.016,'copper',22,5)
    for i in range(10):
        a=i*TAU/10
        d.pipe([(-.94+.252*cos(a),5.314,.252*sin(a)),(-.94+.344*cos(a),5.484,.344*sin(a)),
                (-.94+.365*cos(a),5.522,.365*sin(a)),(-.94+.149*cos(a),5.664,.149*sin(a))],
               .012,'bronze',5)
    for side in (-1,1):
        d.pipe([(0,y,r*side) for y,r in [(.935,.138),(3.24,.113),(4.718,.094)]],.012,'brass',5)
    return m.finish()


def signal_column():
    m=make('SignalColumn')
    b,t,d=m.layers
    turned(b,0,0,[(0,.162,'steel'),(5.967,.101,'post')],6)
    base_plate(t,d,.358)
    turned(t,0,0,[(.14,.184,'flint'),(.481,.174,'steel'),(.511,.171,'metal'),
                   (.555,.163,'steel'),(.581,.162,'steel')],10)
    for y,r in [(5.827,.127),(5.129,.121),(3.137,.142),(1.112,.16)]:
        turned(t,0,0,[(y-.066,r,'post'),(y-.033,r+.02,'metal'),(y+.033,r+.02,'flint'),
                       (y+.066,r,'post')],10)
    turned(t,0,0,[(5.948,.13,'flint'),(6.004,.127,'metal'),(6.037,.078,'metal')],10)
    # Street-side wiring runs up the rear. The call button faces the pavement.
    for z in (-.043,.043):
        t.pipe([(x,y,z) for x,y in [(.071,.27),(.185,.495),(.185,.854)]],.028,'post',6)
    slab(t,.206,1.103,0,.326,.531,.369,'post',.035)
    plate(t,.218,1.113,.19,.299,.448,.032,'steel',.019)
    plate(d,.228,1.111,.212,.204,.317,.027,'salt',.023)
    print_on(d,.226,1.189,.23,.18,.067,'ink')
    for i,c in enumerate(['gold','black','metal','charcoal']):
        disc(d,.228,1.053,.23+i*.006,.074-i*.013,c,14)
    for j in range(4):
        print_on(d,.203+j*.017,1.189,.236,.008,.044,'white')
    d.pipe([(.246,1.328,-.091),(.224,1.449,-.092),(.091,1.563,-.094),
            (.013,2.856,-.133),(.016,5.29,-.114),(-.052,5.731,-.073)],.021,'metal',6)
    for i,y in enumerate([2.926,3.293,5.742]):
        for z in [-.111,.111]:
            slab(d,-.045,y,z,.121,.065,.063,'metal')
        for x in [-.072,-.018]:
            disc(d,x,y,.148,.015,'flint',6)
    return m.finish()


def boom():
    m=make('SignalSpan')
    b,t,d=m.layers
    # One surveyed span in the source scene. Only its horizontal dimension
    # changes at runtime to suit the lane count at each junction.
    m.meta.update(span=5.7)
    b.pipe([(0,5.837,0),(-5.7,5.741,0)], [.103,.068], 'post', 5, True, (0,0,1))
    t.pipe([(-.036,5.095,0),(-.319,5.192,0),(-1.66,5.542,0),(-3.388,5.735,0)],
           [.067,.069,.048,.041], 'steel',5,True,(0,0,1))
    t.pipe([(-.08,5.922,-.046),(-1.92,5.827,-.044),(-3.676,5.794,-.041),(-5.69,5.822,-.036)],
           .026,'black',5,True,(0,1,0))
    for i in range(4):
        x=-.351-i*1.668
        y=5.84+.016*x
        d.pipe([(x,y,0),(x-.066,y-.001,0)],[.108,.109],'metal',9,True,(0,0,1))
    return m.finish()


def traffic():
    m=make('SignalHead')
    b,t,d=m.layers
    # Red, amber and green are separate slots. One set of lens faces
    # survives every level change. The shader supplies the signal state.
    m.meta.update(centres=[.53,0,-.53], deck=4.76)
    b.box((0,0,0),(.579,1.635,.352),'black')
    b.box((0,0,-.075),(.746,1.765,.106),'panel')
    for i,paint in enumerate(('red','yellow','green')):
        y=.53-i*.53
        disc(b,0,y,.221,.196,paint,10)
        # The outer ring is a hollow sleeve. No backing polygon
        # crosses the lit disc at the opening.
        rings=[[(r*cos(j*TAU/14),y+r*sin(j*TAU/14),z) for j in range(14)]
                for z,r in [(.174,.245),(.208,.245),(.216,.226),(.216,.196),(.208,.188)]]
        t.loft(rings,lambda j,k:['charcoal','flint','black','charcoal'][j],False)
        for j in range(12):
            def lip(n,r,s):
                a=pi*(.034+.932*n/12)
                return (r*cos(a),y+r*sin(a),.201+s*(.154+.124*sin(a)))
            t.face([lip(j,.239,0),lip(j+1,.239,0),lip(j+1,.239,1),lip(j,.239,1)],'black')
            d.face([lip(j,.239,1),lip(j+1,.239,1),lip(j+1,.251,1),lip(j,.251,1)],'post')
            d.face([lip(j,.251,0),lip(j,.251,1),lip(j+1,.251,1),lip(j+1,.251,0)],'charcoal')
        for side in [-1,1]:
            d.box((side*.29,y+.154,.166),(.052,.11,.103),'flint')
            disc(d,side*.29,y+.154,.222,.012,'metal',6)
            for v in [-.193,.193]:
                disc(d,side*.188,y+v,.181,.012,'steel',6)
        plate(t,0,y,-.18,.429,.446,.029,'charcoal',.051)
        for j in range(-2,3):
            d.box((0,y+.063*j,-.202),(.308,.025,.033),'flint')
    plate(t,0,0,-.082,.784,1.8,.072,'charcoal',.082,2)
    for y in [-.872,.87]:
        t.box((0,y,.009),(.662,.029,.087),'reflector')
    t.pipe([(0,.76,-.09),(0,.966,-.09),(0,1.028,-.009)],.078,'flint',8)
    d.pipe([(0,.613,-.19),(0,.787,-.249),(.081,.973,-.218),(.094,1.004,-.059)],.028,'cable',7)
    d.pipe([(.078,-.622,-.183),(.08,-.514,-.231),(.092,.102,-.227),(.02,.642,-.184)],
           .018,'cable',7)
    return m.finish()


def chevron():
    m=make('Reflector')
    b,t,d=m.layers
    b.box((0,1.244,0),(.092,2.488,.075),'metal')
    for r,z,c in [(.652,.051,'black'),(.602,.063,'reflector')]:
        b.face([(0,2.08-r,z),(r,2.08,z),(0,2.08+r,z),(-r,2.08,z)],c,(0,0,1))
    for j in [-1,1]:
        b.face([(-.216,2.08+j*.249,.076),(-.02,2.08+j*.249,.076),
                (.255,2.08,.076),(.062,2.08,.076)],'black',(0,0,1))
    t.face([(0,1.428,-.001),(.652,2.08,-.001),(0,2.732,-.001),(-.652,2.08,-.001)],
           'flint',(0,0,-1))
    for i in range(4):
        def point(j,z):
            return (.652*sin(pi*j/2),2.08+.652*cos(pi*j/2),z)
        t.face([point(i,.051),point(i+1,.051),point(i+1,-.001),point(i,-.001)],'metal')
    for y in [1.74,2.42]:
        disc(d,0,y,.071,.019,'steel',8)
    for j in range(13):
        disc(d,0,.18+j*.092,.04,.009,'flint',7)
    for x in [-.042,.042]:
        t.box((x,1.2,-.036),(.012,2.354,.032),'bright')
    return m.finish()


def cantilever():
    m=make('ExitBoard')
    b,t,d=m.layers
    turned(b,0,0,[(0,.213,'steel'),(7.936,.157,'steel')],7)
    for y in (5.83,7.40):
        b.box((-3.122,y,-.227),(6.31,.167,.173),'metal')
        t.pipe([(-.042,y-.831,-.19),(-1.617,y-.152,-.224),(-2.291,y,-.231)],
               [.091,.075,.067],'post',6)
    b.box((-2.8,6.855,0),(7.2,2.79,.18),'sign')
    b.box((-.25,8.578,.012),(2.054,.687,.164),'exit')
    base_plate(t,d,.411)
    def band(x,y,w,h,paint='salt'):
        print_on(b,x,y,.105,w,h,paint)
    for x in [-6.277,.677]:
        band(x,6.855,.046,2.518)
    for y in [5.573,8.137]:
        band(-2.8,y,7.002,.046)
    for x in [-4.6,-1.0]:
        t.pipe([(x,5.693,-.223),(x,5.357,.006),(x,5.329,.529)],.05,'metal',6)
        slab(t,x,5.35,.532,.618,.113,.225,'steel',.031)
        slab(t,x,5.417,.532,.487,.023,.168,'lens')
        for i in [-1,1]:
            slab(d,x+i*.314,5.342,.534,.022,.123,.242,'post')
    for j in range(7):
        x=.187-j*1.059
        t.box((x,6.88,-.123),(.076,2.75,.082),'steel')
        for y in [5.83,7.4]:
            d.box((x,y,-.307),(.134,.312,.071),'post')
            for dy in [-.109,.109]:
                d.pipe([(x,y+dy,-.34),(x,y+dy,-.36)],.024,'bright',6)
    for y in [5.474,8.224]:
        t.box((-2.8,y,-.094),(7.273,.047,.124),'metal')
    return m.finish()


def seat():
    """Cypress slats ride on two continuous castings from foot to back."""
    m=make('SeaGrape')
    b,t,d=m.layers
    m.meta.update(seat=.488,back=-.225,front=.257,places=[-.537, .537])
    paints=['teak','wood','amber','teak','heartwood','amber']
    def plank(i,x,y,w,h,angle=0):
        def pt(u,v,z):
            return x+u*cos(angle)-v*sin(angle),y+u*sin(angle)+v*cos(angle),z
        plank_part=b if i in (0,3,4,5) else t
        plank_part.loft([[pt(u,v,z) for u,v in rect(0,0,w,h)] for z in [1,-1]],paints[i])
        for a in [-.774,.774]:
            if i<4:
                d.pipe([pt(0,h*.491,a),pt(0,h*.535,a)],.012,'bronze',7)
            else:
                d.pipe([pt(w*.495,0,a),pt(w*.539,0,a)],.014,'brass',8)
        # End grain is recessed into the dark ferrule.
        for z in [-1.003,1.003]:
            d.face([pt(u,v,z) for u,v in rect(0,0,w-.017,h-.017,.007)],'sapwood',(0,0,z))
    # Closed seat in the distant mesh. At arm's length the extra two
    # boards cap its middle and a narrow black reveal separates them.
    for i in [0,1,2,3]:
        plank(i,-.164+.12*i,.449,[.112,.114,.114,.115][i],.072)
    b.box((.016,.407,0),(.471,.047,1.953),'darkwood')
    plank(4,-.238,.621,.052,.131,.12)
    plank(5,-.268,.806,.055,.169,.12)
    for sign in [-1,1]:
        a=.774*sign
        b.box((.004,.224,a),(.167,.394,.079),'pine')
        b.box((.012,.368,a),(.551,.083,.088),'iron')
        b.pipe([(-.223,.347,a),(-.264,.477,a),(-.316,.877,a)],
               [.042,.041,.034],'enamel',5,True,(0,0,1))
        t.pipe([(-.248,.4,a),(-.105,.212,a),(-.026,.147,a),(.118,.205,a),(.224,.367,a)],
               .031,'enamel',8,True,(0,0,1))
        t.pipe([(.143,.354,a),(.188,.44,a+.048*sign),(.226,.556,a+.06*sign),
                (.209,.636,a+.06*sign),(.16,.681,a+.06*sign),(-.164,.692,a+.06*sign),
                (-.257,.63,a+.047*sign),(-.309,.523,a)],.023,'pine',8,True,(0,0,1))
        slab(t,-.01,.704,a+.06*sign,.342,.043,.068,'teak',.024,2)
        slab(t,0,.036,a,.519,.072,.143,'enamel',.041,2)
        t.pipe([(-.213,.045,a),(-.051,.136,a),(.052,.136,a),(.213,.045,a)],
               .025,'iron',7,True,(0,0,1))
        for u in [-.199,.199]:
            turned(d,u,a,[(.059,.024,'black'),(.073,.025,'metal'),(.088,.016,'metal')],6)
        for i in [-1,1]:
            d.pipe([(-.255,.692,a+i*.021),(-.304,.691,a+i*.021)],.016,'brass',7)
    # Maker's plate, set on the front of the top rail.
    slab(d,-.237,.806,.022,.013,.092,.271,'gold',.005)
    plane=lambda u,v,d:(-.228+d,v,u)
    insignia(d,plane,.023,.803,.048,'pine')
    return m.finish()


def bin_model():
    m=make('Receptacle')
    b,t,d=m.layers
    turned(b,0,0,[(0,.242,'charcoal'),(.071,.267,'iron'),(.726,.296,'pine'),
                   (.791,.29,'black'),(.877,.25,'black'),(.909,.321,'enamel'),
                   (.956,.297,'enamel'),(.992,.146,'pine')],9)
    turned(t,0,0,[(.044,.276,'enamel'),(.067,.29,'enamel'),(.112,.29,'pine'),
                   (.129,.277,'pine')],14)
    turned(t,0,0,[(.661,.3,'pine'),(.682,.316,'enamel'),(.711,.316,'gold'),
                   (.725,.313,'enamel'),(.756,.305,'enamel')],16)
    turned(t,0,0,[(.912,.327,'pine'),(.932,.32,'enamel'),(.978,.279,'enamel'),
                   (.998,.128,'enamel')],16)
    for i in range(16):
        a=TAU*i/16+.032
        x,z=cos(a),sin(a)
        def at(r,h,u):
            return (x*r-z*u,h,z*r+x*u)
        t.loft([[at(r,h,u) for r,u in rect(R,0,.026,.084,.004)] for R,h in
                [(.272,.086),(.304,.683)]],'enamel' if i%2 else 'pine')
        if i%4==0:
            t.pipe([at(.275,.703,0),at(.312,.827,0),at(.276,.934,0)],.025,'iron',6)
        d.pipe([at(.283,.141,0),at(.316,.661,0)],.006,'wash',5)
    for sign in [-1,1]:
        def patch(u,v,n):
            return (u*sign,v,sign*(.31+n+.053*(v-.49)))
        d.face([patch(u,v,0) for u,v in rect(0,.478,.182,.192,.045,2)],'gold')
        insignia(d,patch,0,.479,.083,'pine',.004)
    return m.finish()


def tree_box():
    m=make('RootGuard')
    b,t,d=m.layers
    turned(b,0,0,[(.018,1.013,'basalt'),(.124,1.001,'tile'),(.261,.986,'dirt')],8)
    turned(b,0,0,[(.254,.871,'cocoa'),(.308,.854,'dirt')],8)
    def point(r,y,j):
        return r*sin(j*TAU/8),y,-r*cos(j*TAU/8)
    for j in range(8):
        def slab_ring(ra,rb,h,offset,mat):
            t.face([point(ra,h,j+offset),point(rb,h,j+offset),
                    point(rb,h,j+1-offset),point(ra,h,j+1-offset)],mat,(0,1,0))
        slab_ring(.855,1.03,.313,.012,'shell' if j%4 else 'swept')
        for r in [1.03,.855]:
            t.face([point(r,h,j+i) for i,h in [(.012,.248),(.988,.248),(.988,.313),(.012,.313)]],
                   'tile' if r>1 else 'basalt')
        # Radial drainage bars attach to both rings.
        for k in range(4):
            a=j+k/4
            d.pipe([point(.311,.323,a),point(.798,.317,a)],.011,'iron',5)
    loop(d,(0,.32,0),.319,.017,'charcoal',32,5)
    loop(t,(0,.317,0),.78,.017,'iron',24,5)
    return m.finish()


def canopy():
    m=make('Palmetto')
    b,t,d=m.layers
    m.meta.update(radius=1.926,height=2.781)
    turned(b,0,0,[(0,.057,'salt'),(2.601,.043,'post'),(2.807,.029,'wood')],7)
    for i in range(10):
        def pt(f,r,lift=0):
            a=TAU*(i+f)/10
            # The outer edge bows inwards between two stretcher tips.
            tension=sin(pi*f)
            radius=r*(1.924-.083*tension)
            return (radius*cos(a),2.757-.578*r+.039*r*tension+.152*sin(r*pi)+lift,radius*sin(a))
        c='canvas' if i%2 else 'redcloth'
        for j in range(3):
            a,beta=j/3,(j+1)/3
            b.face([pt(0,0),pt(a,.535),pt(beta,.535)],c,(0,1,0))
            b.face([pt(a,.535),pt(beta,.535),pt(beta,1),pt(a,1)],c,(0,1,0))
            t.face([pt(a,1),pt(beta,1),pt(beta,1,-.174-.051*sin(pi*beta)),
                    pt(a,1,-.174-.051*sin(pi*a))],c)
            for r in [.882,.91]:
                d.face([pt(f,k,.009) for f,k in [(a,r),(beta,r),(beta,r+.012),(a,r+.012)]],
                       'white' if i%2==0 else 'gold',(0,1,0))
            d.pipe([pt(a,1,-.17-.051*sin(pi*a)),pt(beta,1,-.17-.051*sin(pi*beta))],
                   .009,'salt',5)
        t.pipe([pt(0,.024,-.021),pt(0,.528,-.016),pt(0,1,-.013)],.015,'wood',5)
        t.pipe([(0,1.851+.004*i,0),pt(0,.502,-.039)],.012+.0002*i,'sapwood',5)
        d.oval(pt(0,1,-.011),(.029,.025,.029),'brass',6,4)
    turned(t,0,0,[(1.753,.076,'brass'),(1.832,.076,'flint'),(1.94,.09,'brass')],9)
    turned(t,0,0,[(2.742,.103,'brass'),(2.81,.059,'gold'),(2.856,.021,'gold')],10)
    turned(t,0,0,[(.012,.201,'basalt'),(.072,.18,'clay'),(.163,.094,'sapwood'),(.231,.063,'wood')],10)
    for y in [1.232,1.446]:
        turned(d,0,0,[(y,.057,'copper'),(y+.043,.058,'copper')],9)
    d.pipe([(0,1.839,.068),(.027,1.397,.076),(.048,.957,.097),(.035,.846,.171)],.006,'copper',5)
    d.oval((.035,.838,.168),(.022,.055,.022),'brass',8,4)
    return m.finish()


def print_strip(part, x, y, z, w, h, color, radius=0):
    # Face the bus lane. The vertical edge runs along Z.
    part.face([(x,v,u) for u,v in rect(z,y,w,h,radius,2)],color,(-1,0,0))


def sunset(part, x, y, z, width):
    """A two-colour lino print on the back of a local stop."""
    def patch(layer, pts, c):
        part.face([(x-.006*layer,y+v*width,z+u*width) for u,v in pts],c,(-1,0,0))
    def line(layer, x0,y0,x1,y1,w,c):
        dx,dy=x1-x0,y1-y0
        norm=w*.5/sqrt(dx*dx+dy*dy)
        u,v=-dy*norm,dx*norm
        patch(layer,[(x0-u,y0-v),(x1-u,y1-v),(x1+u,y1+v),(x0+u,y0+v)],c)
    def frond(ux,uy,a,amplitude,droop,c,j):
        def step(t,k):
            leaf=sin(t*pi)*amplitude*.073
            return (ux+amplitude*cos(a)*t-sin(a)*leaf*k,uy+amplitude*sin(a)*t-droop*t*t+cos(a)*leaf*k)
        patch(10+j,[step(i/7,1) for i in range(8)]+[step(i/7,-1) for i in range(6,0,-1)],c)
    patch(0,rect(0,0,.94,1.278),'paper')
    patch(1,rect(0,.022,.862,1.13),'sun')
    patch(2,rect(0,.346,.862,.482),'terra')
    patch(3,[(.101+.279*cos(TAU*i/27),.183+.279*sin(TAU*i/27)) for i in range(27)],'white')
    patch(4,rect(0,-.323,.862,.441),'coast')
    for j in range(7):
        length=.417-.042*j
        shift=.11+.034*sin(j*2.71)
        patch(5,rect(shift,-.118-j*.054,length,.018),'warm' if j%2==0 else 'aqua')
    patch(6,[(-.431,-.543),(.431,-.543),(.431,-.507),(-.431,-.295)],'canvas')
    patch(7,[(-.431,-.447),(.117,-.543),(-.431,-.543)],'pine')
    for j in range(2):
        u,v=.27+j*.052,.346+j*.035
        for sign in [-1,1]:
            line(8+(sign>0),u,v,u+.043*sign,v+.029,.008,'pine')
    patch(9,[(-.35,-.477),(-.303,-.484),(-.234,.272),(-.254,.272)],'pine')
    for j,a in enumerate([-2.67,-3.14,2.24,1.36,.61,-.046,-.62]):
        frond(-.242,.264,a,.287+.107*cos(a),.157 if j!=2 else .08,'pine' if j%2 else 'dark',j)
    for j in range(5):
        patch(18,rect(-.243+j*.062,-.589,.05,.009),'navy')


def network(part, x, y, z):
    print_strip(part,x,y,z,.968,1.49,'paper',.024)
    print_strip(part,x-.008,y+.592,z,.917,.229,'navy',.013)
    def pt(u,v,d=0):
        return x-.013-d,y+v,z+u
    insignia(part,pt,-.346,.588,.08,'goldleaf')
    # Four local lines meet the dark blue rail service.
    for j,c in enumerate(['coast','terra','moss','exit']):
        y0=.361-.211*j
        row=[(-.377,y0-.05*(j%2)),(-.179,y0-.05*(j%2)),(-.101,y0+.026),
             (.218,y0+.026),(.332,y0+.142),(.392,y0+.142)] if j else [
                 (-.377,.244),(-.202,.244),(-.101,.349),(.168,.349),(.267,.262),(.389,.262)]
        if j==1:row[-1]=(.39,.217)
        for a,b in zip(row,row[1:]):
            part.pipe([pt(*a),pt(*b)],.013,c,5,True,(1,0,0))
        for a,b in row[::2]:
            part.pipe([pt(a,b,.011),pt(a,b,.019)],.024,c,9,True,(0,1,0))
            part.pipe([pt(a,b,.017),pt(a,b,.024)],.012,'paper',7,True,(0,1,0))
    part.pipe([pt(-.173,-.387,.022),pt(.061,-.117,.022),pt(.061,.398,.022)],.019,'navy',7,True,(1,0,0))
    for i,v in enumerate([.349,.176,-.035,-.246]):
        u=.061 if i<3 else -.052
        part.pipe([pt(u,v,.033),pt(u,v,.044)],.038,'navy',10,True,(0,1,0))
        part.pipe([pt(u,v,.042),pt(u,v,.052)],.022,'white',8,True,(0,1,0))
    print_strip(part,x-.012,y+.612,z+.047,.502,.024,'salt')
    print_strip(part,x-.012,y+.557,z-.055,.302,.012,'white')
    for j in range(3):
        for i,c in enumerate(['coast','navy','terra']):
            u=z-.29+i*.286
            print_strip(part,x-.015,y-.473-.061*j,u,.213 if j==0 else .165-.041*(j-1),.019,c if not j else 'steel')


def bus_badge(part, x, y, z):
    print_strip(part,x,y,z,.282,.31,'paper',.042)
    print_strip(part,x-.008,y+.027,z,.228,.127,'pine',.013)
    print_strip(part,x-.009,y+.121,z,.134,.019,'coast')
    for side in [-1,1]:
        print_strip(part,x-.005,y-.168,z+.084*side,.051,.063,'paper',.012)
        print_strip(part,x-.009,y-.091,z+.084*side,.046,.052,'coast',.021)


def shelter():
    m=make('CoastStop')
    b,t,d=m.layers
    m.meta.update(seat=.625,front=-.277,back=.319,places=[-.79,-.116,.63,1.28])
    # Light terrazzo plinth, radiused canopy and two powder-coated piers.
    b.box((0,.092,0),(1.742,.184,4.892),'tile')
    b.box((-.039,2.492,0),(1.861,.188,5.03),'pine')
    b.box((.601,1.299,.0),(.087,1.646,4.281),'glass')
    for z in [-2.153,2.153]:
        b.box((.609,1.284,z),(.163,2.381,.142),'enamel')
    b.box((-.012,.56,.251),(.529,.107,3.189),'darkwood')
    for z in [-.948,1.448]:
        b.box((.01,.332,z),(.128,.379,.126),'iron')
    b.box((-.893,1.492,-2.927),(.102,2.974,.109),'enamel')
    b.box((-.897,2.673,-2.928),(.122,.735,.54),'pine')
    t.loft([[(x,y,z) for x,z in rect(-.037,0,w,l,r,3)] for y,w,l,r in [
        (2.342,1.993,5.177,.183),(2.408,2.084,5.237,.228),(2.465,2.089,5.239,.236),
        (2.612,2.088,5.234,.242),(2.681,1.984,5.022,.259)]],
        lambda i,k:('coast','gold','enamel','wash')[i])
    slab(t,-.037,2.686,0,1.799,.071,4.788,'fin',.126,2)
    slab(t,-.031,2.729,0,1.5,.057,4.493,'shadeglass',.082,2)
    for z in [-1.95,-.65,.65,1.95]:
        slab(t,-.09,2.339,z,1.514,.089,.078,'iron',.025)
    for x in [-.679,.23]:
        slab(t,x,2.326,0,.088,.042,4.716,'light',.038,2)
    for z in [-2.148,2.148]:
        slab(t,.61,.244,z,.313,.174,.298,'flint',.041)
        t.pipe([(.615,1.677,z),(.436,1.988,z),(.167,2.18,z),(-.239,2.3,z),(-.815,2.342,z)],
               [.059,.059,.063,.066,.06],'enamel',7,True,(0,0,1))
        slab(t,.641,1.11,z,.047,1.72,.19,'metal')
        for i in [0,1,2]:
            slab(d,.488,.211+i*.037,z,.091,.015,.225,'bright')
    for z in [-1.096,.0,1.096]:
        t.box((.606,1.347,z),(.126,2.081,.055),'post')
        for y in [.527,2.014]:
            slab(d,.537,y,z,.08,.043,.077,'bright',.019)
    for y in [.448,2.145]:
        t.box((.603,y,0),(.142,.089,4.404),'enamel')
    # Back glass has an optically dark band and an illustrated poster.
    print_strip(t,.551,1.34,1.59,.947,1.525,'salt')
    print_strip(t,.54,1.34,1.59,.845,1.413,'terra')
    to_shelter=lambda u,v,h:(.531-h,v,u)
    insignia(t,to_shelter,1.595,1.309,.358,'goldleaf')
    sunset(d,.518,1.325,1.59,.948)
    print_strip(t,.549,1.34,-1.59,.953,1.527,'paper')
    print_strip(t,.543,1.904,-1.59,.896,.287,'navy')
    network(d,.534,1.337,-1.59)
    # Reversed poster on the park side of the glass.
    plate_back=lambda u,v,h:(.655+h,v,u)
    d.face([plate_back(u,v,0) for u,v in rect(1.592,1.33,.931,1.41,.026,2)],'coast',(1,0,0))
    insignia(d,plate_back,1.59,1.399,.342,'canvas',.009)
    for z in [-.51,.51]:
        for y in [1.132,1.168,1.205]:
            print_strip(t,.55,y,z,.943,.016,'mirror')
        for j in range(12):
            print_strip(d,.543,1.248,z-.401+j*.072,.028,.026,'paper')
    for i in range(4):
        slab(t,-.212+.136*i,.615,.25,.126,.037,3.194,['amber','wood','teak','sapwood'][i],.022)
    for y,c in [(.79,'wood'),(.952,'amber')]:
        slab(t,.302,y,.25,.069,.119,3.199,c,.018)
    for z in [-1.26,-.497,.251,.998,1.762]:
        t.pipe([(-.221,.501,z),(.219,.484,z),(.325,.568,z),(.36,1,z)],.027,'iron',6,True,(0,0,1))
        d.pipe([(-.157,.495,z),(-.207,.737,z),(-.171,.795,z),(.152,.805,z),
                (.212,.771,z),(.231,.602,z)],.018,'metal',8,True,(0,0,1))
        for y in [.79,.953]:
            d.pipe([(.272,y,z),(.252,y,z)],.011,'brass',6)
    for j in [-1,1]:
        slab(t,.013,.222,.25+1.198*j,.282,.121,.309,'flint',.041)
        slab(d,.013,.281,.25+1.198*j,.234,.041,.255,'steel',.035)
    # Road-facing enamel flag and a duplicate route diagram at reading height.
    t.pipe([(-.893,1.676,-2.926),(-.893,2.029,-2.855),(-.873,2.264,-2.608),(-.839,2.444,-2.401)],
           .035,'enamel',6)
    plate(t,-.893,2.676,-2.931,.14,.796,.551,'enamel',.059)
    print_strip(t,-.967,2.673,-2.932,.474,.715,'gold',.048)
    print_strip(t,-.974,2.673,-2.932,.435,.667,'pine',.043)
    bus_badge(t,-.981,2.749,-2.932)
    for i in range(3):
        print_strip(d,-.982,2.44+i*.033,-2.932,.27,.016,'hint')
    slab(t,-.898,1.522,-2.932,.124,.774,.488,'steel',.041)
    print_strip(t,-.966,1.522,-2.932,.433,.705,'paper')
    print_strip(d,-.972,1.761,-2.932,.39,.094,'coast')
    for i in range(9):
        print_strip(d,-.969,1.668-i*.049,-2.943,.324-.027*(i%3),.012,'steel')
    for z in [-1.887,-.943,0,.943,1.887]:
        slab(d,-.138,2.76,z,1.411,.018,.019,'bright')
    return m.finish()


def review(models):
    # Arrange one of each object on the same display block. Hidden layers
    # are never required to re-export a model. The street floor is a plinth.
    layouts = {
        'Broadway':(1,0,-15), 'Local':(1,0,15.3),
        'Esplanade':(.11,0,5), 'SignalColumn':(.06,0,-6.04),
        'SignalSpan':(.06,0,-6.04), 'SignalHead':(-5.64,4.76,-6.04),
        'Reflector':(.16,0,12.9), 'ExitBoard':(.18,0,-23),
        'RootGuard':(1.43,0,9.04), 'SeaGrape':(1.34,0,5.85),
        'Receptacle':(.92,0,3.511), 'Palmetto':(4.067,0,6.253),
        'CoastStop':(1.43,0,0)
    }
    for m in models:
        for obj in m.objects:
            obj.location=xyz(layouts[m.key])
            if m.key=='SeaGrape':
                obj.rotation_euler.z=pi
    stage=make('Display block')
    b,t,d=stage.layers
    for z in range(-24,19,3):
        b.box((2.79,-.126,z),(5.98,.25,2.989),'tile')
        b.box((-.327,-.134,z),(.234,.26,2.989),'pearl')
    b.box((-4.837,-.236,-4),(8.781,.16,44),'flint')
    for z in range(-24,19,6):
        t.box((-4.78,-.151,z),(.116,.006,2.822),'paper')
    for x in [-8.78,-.741]:
        t.box((x,-.152,-4),(.103,.006,43.6),'salt')
    for i in range(12):
        t.box((-1.146-i*.665,-.144,-7.612),(.344,.016,2.12),'salt')
    stage.finish()
    scene=bpy.context.scene
    scene.frame_start=1
    scene.render.fps=24
    scene.frame_end=44*24
    scene.render.resolution_x=1600
    scene.render.resolution_y=900
    scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new("Clear sky")
    scene.world.color=(.348,.456,.605)
    scene.view_settings.view_transform='AgX'
    scene.render.engine='CYCLES'
    scene.cycles.samples=24
    scene.cycles.use_denoising=True
    sun=bpy.data.lights.new('Late afternoon','SUN')
    sun.energy=3.7
    sun.angle=.052
    sun.color=(1,.846,.654)
    key=bpy.data.objects.new('Sun',sun)
    scene.collection.objects.link(key)
    key.rotation_euler=Vector(xyz((.76,-1,.42))).to_track_quat('-Z','Y').to_euler()
    for mat in bpy.data.materials:
        if not mat.use_nodes:continue
        tag=mat.name.split(' / ')[-1]
        inputs=mat.node_tree.nodes['Principled BSDF'].inputs
        if tag in ('gold','metal','brass','bright','bronze','post','flint','copper','steel'):
            inputs['Roughness'].default_value=.269
            inputs['Metallic'].default_value=.642
        if tag in ('enamel','gold','ink','aqua','pine','coast','terra'):
            inputs['Coat Weight'].default_value=.468
            inputs['Coat Roughness'].default_value=.231
        if tag in ('glass','mirror','shadeglass'):
            inputs['Roughness'].default_value=.144
            inputs['Metallic'].default_value=.713
        if tag in ('white','lens','light','red','yellow','green'):
            inputs['Emission Color'].default_value=mat.diffuse_color
            strength=inputs['Emission Strength']
            strength.default_value=2.55 if tag!='white' else .273
            if tag in ('red','yellow','green'):
                inputs['Base Color'].default_value=(.006,.008,.009,1)
                # Match road-signals.js, 17 seconds of green, then 3 of amber.
                for second,color in [(0,'green'),(17,'yellow'),(20,'red')]:
                    strength.default_value=2.652 if color==tag else .012
                    strength.keyframe_insert('default_value',frame=second*24+1)
                for curve in mat.node_tree.animation_data.action.fcurves:
                    for point in curve.keyframe_points:
                        point.interpolation='CONSTANT'
    for label,k in [('Go',1),('Caution',409),('Stop',481)]:
        scene.timeline_markers.new(label, frame=k)
    scene.frame_set(96)
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type!='VIEW_3D':continue
        v=area.spaces.active
        v.overlay.show_overlays=False
        v.shading.color_type='MATERIAL'
        v.shading.light='STUDIO'
        v.shading.show_cavity=True
        v.shading.cavity_type='BOTH'
        v.region_3d.view_location=xyz((.97,1.458,.561))
        v.region_3d.view_distance=7.61
        v.region_3d.view_rotation=Vector(xyz((.916,-.271,-.52))).to_track_quat('-Z','Y')


def build():
    clear()
    models=[street_lamp('Broadway',8.8,3.3),street_lamp('Local',7.2,2.6),promenade(),
            signal_column(),boom(),traffic(),chevron(),cantilever(),seat(),bin_model(),
            tree_box(),canopy(),shelter()]
    for m in models:
        bake(m)
    export(models,'studio-avenue.js')
    review(models)
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    out.mkdir(parents=True,exist_ok=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-avenue.blend'),compress=True)


if __name__=='__main__':
    build()
