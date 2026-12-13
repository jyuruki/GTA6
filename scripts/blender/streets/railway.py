"""Ocean Beach and downtown elevated stations. Coordinates in metres.

Local X follows the alignment. Local Z runs across the street, with
positive Z on the entrance side. The rail surface is at 13.60 metres.
"""
from math import pi,sin,cos,sqrt
from masonry import Kit,box,panel,ring,slab,tube

STONE=dict(band='#197e7b',paint='#dfd4bd',limestone='#cabfa9',coping='#efe5d0',
           wetstone='#877f74',concrete='#b2b1a8',iron='#364e58',rail='#658287',
           teal='#136861',verdigris='#348884',gold='#db9d41',white='#ffefd1',
           sunset='#e47545',dark='#23414e',sea='#578486',opal='#b5d9c8',
           enamel='#126660',amber='#edba65',steel='#abbdc3',rubber='#27333a',
           zincpanel='#7d9397',neon='#ffe5a6',oak='#b37648',guide='#ffbe4c',
           yellow='#eeb644',pane='#35576b',paper='#efe6ca',frost='#8dafb5')


def module(name,offset,width,depth,h):
    m=Kit(name,offset,start=0,height=h,**STONE)
    m.meta.update(fitting='station',width=width,depth=depth)
    return m


def sides(p,points,c,caps=True):
    # Extrude a convex planar cross section through a curved spine.
    for a,b in zip(points,points[1:]):
        for i in range(len(a)):
            j=(i+1)%len(a)
            p.face([a[i],a[j],b[j],b[i]],c[i] if isinstance(c,(tuple,list)) else c)
    if caps:
        p.face(points[0][::-1],c[0] if isinstance(c,(tuple,list)) else c)
        p.face(points[-1],c[0] if isinstance(c,(tuple,list)) else c)


def portal(beach,off):
    r=10.45 if beach else 6.05
    m=module('OceanArch' if beach else 'ArcArch',off,1.68,(r+.84)*2,12.72)
    p,q,a=(m.layer(i) for i in (2,1,0))
    for s in (-1,1):
        z=r*s
        # Fluted cream stone shoes, a shaft narrowing above the rubbing
        # band, and a flared pier cap. Chamfers carry their own shadow.
        slab(p,ring(0,z,1.42,1.29,.23),-.41,.49,'wetstone','limestone')
        curves=[(.49,.658,.588,.201),(.82,.594,.538,.171),
                (5.13,.509,.473,.128),(6.65,.578,.502,.161),(7.31,.65,.57,.178)]
        p.loft([[(x,y,t) for x,t in ring(0,z,w*2,d*2,k)] for y,w,d,k in curves],'paint',False)
        slab(q,ring(0,z,1.284,1.143,.17),.747,.926,'band','accent','accent')
        slab(q,ring(0,z,1.202,1.101,.17),5.078,5.419,'band','accent','accent')
        slab(a,ring(0,z,1.214,1.114,.164),5.147,5.226,'gold')
        for h in (-1,1):
            # Use slanted surfaces to follow the taper without sharing a plane.
            for j in (-1,0,1):
                t=z+j*.173
                a.face([(h*.605,.99,t-.038),(h*.605,.99,t+.038),
                        (h*.523,5.016,t+.038),(h*.523,5.016,t-.038)],'limestone',(h,0,0))
            panel(q,h*.602,6.06,z,.501,.81,'iron',1 if h>0 else 3)
            panel(q,h*.629,6.06,z,.331,.60,'neon',1 if h>0 else 3)
        # Painted salt line above the footing.
        panel(a,0,1.217,z-s*.555,.62,.113,'band',2 if s>0 else 0)
    # The parabola remains below the track slab at every cross section.
    # Split where the deck ceases to bear on the arch, leaving an open
    # spandrel at both ends of the wider crossing.
    inner=r-.526
    rise=4.627
    def crown(z):
        f=min(1,abs(z)/inner)
        return 6.765+rise*sqrt(max(0,1-f*f))
    zs=[inner*sin(i*pi/20) for i in range(-10,11)]
    def band(target,w,lower,upper,c):
        sides(target,[[(-w,lower(z),z),(w,lower(z),z),(w,upper(z),z),(-w,upper(z),z)] for z in zs],c,target is p)
    band(p,.633,crown,lambda z:crown(z)+1.03,('iron','paint','concrete','paint'))
    band(q,.68,lambda z:crown(z)+.047,lambda z:crown(z)+.274,('teal','band','band','band'))
    band(a,.704,lambda z:crown(z)+.251,lambda z:crown(z)+.304,'gold')
    for side in (-1,1):
        tube(q,[(.49*side,crown(z)-.042,z) for z in zs],.047,'neon',5)
        for k in range(1,7):
            z=side*inner*sin(k*pi/16)
            y=crown(z)
            box(a,0,y+.665,z,1.309,.713,.076,'limestone',.031)
    for s in (-1,1):
        z=r*s
        reach=1.33
        # Structural knees at the springline overlap the stone pier only
        # below its cap. No decorative face lies on the arch's flank.
        outline=[(z-s*.643,6.35),(z-s*.39,6.13),(z+s*.54,6.33),
                 (z+s*.613,8.51),(z-s*.11,9.376),(z-s*reach,8.42)]
        a0=[(-.653,y,t) for t,y in outline]
        a1=[(.653,y,t) for t,y in outline]
        sides(p,[a0,a1],'paint')
        slab(q,ring(0,z,1.504,1.336,.181),6.39,6.578,'limestone','coping','wetstone')
    # Laminated steel runner under the deck and tapered bearing blocks.
    box(p,0,12.54,0,1.371,.44,10.98,'iron',.117)
    for sign in (-1,1):
        for z in (2.21,4.527):
            h=crown(z)+.941
            if h<12.34:
                box(p,0,(12.37+h)*.5,z*sign,.837,12.37-h,.695,'zincpanel',.126)
                box(q,0,12.27,z*sign,1.018,.163,.904,'dark',.096)
        slab(p,ring(0,4.263*sign,1.197,2.084,.154),12.717,13.511,'concrete','iron')
        box(q,0,13.226,4.263*sign,1.237,.136,2.126,'dark',.155)
    return m


def platform(off):
    # Floor at y=14.204. The train is on the negative Z side.
    m=module('Breeze',off,16.01,2.8,4.412)
    p,q,a=(m.layer(i) for i in (2,1,0))
    slab(p,ring(0,0,15.86,2.32,.08),-.738,0,'concrete','coping','wetstone')
    box(p,0,-.268,-1.138,15.71,.183,.156,'band')
    box(q,0,-.512,1.161,15.787,.194,.085,'limestone')
    box(p,0,.009,-.923,15.78,.041,.318,'yellow',.036)
    box(q,0,.012,-.70,15.74,.037,.068,'iron')
    for x in (-6.41,-3.05,-.43,3.05,6.41):
        for j in range(-5,6):
            box(a,x+j*.163,.043,-.942,.073,.023,.165,'guide')
    # Burnished corner stanchions. A clear landing at the centre of
    # each platform lets a group reach the two doors simultaneously.
    for s in (-1,1):
        for x in (s*7.591,s*4.36,s*1.34):
            p.loft([[(u,y,z) for u,z in ring(x,v,w,d,.039)] for y,v,w,d in
                          [(-.027,1.024,.185,.231),(2.477,1.024,.125,.171),
                           (2.982,.917,.159,.264),(3.193,.7,.166,.535)]],'iron')
            box(q,x,.214,1.031,.258,.409,.281,'rail',.034)
            tube(q,[(x,2.46,1.021),(x,2.874,.428),(x,3.731,-1.129)],.054,'steel')
        # Perforated rear parapet and tubular end rails.
        box(p,s*4.642,.521,1.116,6.461,.978,.069,'sea')
        box(q,s*4.655,.973,1.174,6.474,.078,.064,'opal')
        tube(p,[(s*1.375,1.122,1.092),(s*7.851,1.122,1.092),
                (s*7.851,1.122,-.863),(s*7.851,.028,-.998)],.055,'band',6)
        for j in range(17):
            x=s*(1.623+j*.372)
            panel(a,x,.524,1.166,.167,.676,'teal')
        for k in range(5):
            x=7.846*s
            z=.92-k*.368
            tube(q,[(x,-.018,z),(x,1.098,z)],.041,'iron',5)
        # Ribbed timber bench with a pair of sinuous cast brackets.
        x=s*5.412
        for j in (-1,1):
            u=x+.873*j
            tube(q,[(u,.048,.891),(u,.071,.413),(u,.47,.421),
                    (u,.46,.894),(u,1.084,1.005)],.056,'iron')
            box(a,u,.022,.736,.177,.042,.682,'steel',.044)
        for j in range(4):
            box(q,x,.504,.423+j*.151,2.517,.077,.135,'oak',.035)
            box(q,x,.636+j*.132,.859+j*.019,2.517,.109,.07,'oak',.024)
        for j in (-1,0,1):
            h=x+1.146*j
            tube(a,[(h,.522,.378),(h,.733,.406),(h,.753,.794),(h,.52,.938)],.03,'iron')
        # A slim glass guide case above the bench.
        box(q,x,1.848,1.043,2.612,1.061,.113,'dark',.046)
        panel(q,x,1.848,.966,2.49,.95,'paper',2)
        for j in range(4):
            panel(a,x,1.573+j*.171,.929,2.19,.053,('band','sunset','guide','sea')[j],2)
            for k in range(4-j%2):
                panel(a,x-1+.603*k+.119*sin(j*4+k),1.573+j*.171,.918,.089,.127,'dark',2)
    # A curved cantilever canopy with a folded, luminous lip.
    def arch(t):
        return 3.338+.341*cos((t+.97)*pi*.58)
    cover=[]
    for i in range(13):
        z=-1.246+i*2.592/12
        y=arch(z)
        cover.append([(-7.976,y,z),(7.976,y,z),(7.976,y+.202,z),(-7.976,y+.202,z)])
    sides(p,cover,('coping','band','paint','band'))
    for side in (-1,1):
        z=-1.229 if side<0 else 1.333
        y=arch(z)
        box(p,0,y+.136,z,16.041,.347,.099,'band',.045)
        box(q,0,y+.013,z+side*.057,15.837,.067,.048,'gold')
        tube(q,[(side*7.907,arch(z)-.04,z) for _,_,z in (b[0] for b in cover)],.086,'iron')
    for k in (-1,0,1):
        box(q,k*5.09,3.278,-.574,4.731,.117,.308,'iron',.043)
        box(q,k*5.09,3.204,-.571,4.576,.076,.21,'dusk',.037)
        for j in (-1,1):
            x=k*5.09+j*1.721
            tube(q,[(x,3.325,-.551),(x,3.702,-.551)],.044,'rail',5)
    # Platform number to the right of the lift, clear of the centre path.
    for s in (-1,1):
        x=s*2.565
        box(q,x,2.509,.89,1.928,.488,.13,'dark',.054)
        for k in range(3):
            panel(a,x-.216,2.414+k*.099,.817,1.218,.035,'amber',2)
        for j in (-1,1):
            tube(a,[(x+j*.72,2.705,.872),(x+j*.72,3.172,.872)],.021,'iron',4)
        a.face([(x+.511,2.369,.804),(x+.833,2.513,.804),(x+.511,2.659,.804)],'dusk',(0,0,-1))
    return m


def pier(off):
    """A seaside reinforced pier. The upper and lower rings stay faceted."""
    m=module('Branch',off,1.76,1.76,12.09)
    p,q,a=(m.layer(i) for i in (2,1,0))
    levels=[(0,.873),(1.205,.852),(10.211,.596),(11.908,1.509)]
    def rim(y,r):
        return [(cos(k*pi/4)*r,y,sin(k*pi/4)*r) for k in range(8)]
    p.loft([rim(h,r) for h,r in levels],'concrete',False)
    p.loft([rim(11.868,1.529),rim(12.09,1.533)],'iron')
    q.loft([rim(.376,.895),rim(1.043,.892),rim(1.191,.872)],'wetstone')
    q.loft([rim(10.305,.698),rim(10.627,.866)],'band')
    a.loft([rim(10.334,.725),rim(10.416,.771)],'gold')
    a.loft([rim(1.773,.861),rim(2.063,.853)],'limestone')
    for k in range(8):
        t=k*pi/4+pi/8
        a.face([(r*cos(t)-u*sin(t),y,r*sin(t)+u*cos(t))
                for r,y,u in [(.773,2.154,-.049),(.773,2.154,.049),
                              (.576,9.76,.049),(.576,9.76,-.049)]],'wetstone')
    return m


def transom(off):
    m=module('Pillow',off,6.416,1.777,.73)
    p,q,a=(m.layer(i) for i in (2,1,0))
    p.loft([[(x,h,z) for x,z in ring(0,0,w,d,.116)] for h,w,d in
            [(0,5.644,1.262),(.437,6.416,1.677),(.73,6.277,1.777)]],
           'concrete')
    slab(q,ring(0,0,6.46,1.713,.126),.376,.514,'iron','iron','wetstone')
    for s in (-1,1):
        panel(a,0,.458,.872*s,5.994,.048,'gold',0 if s>0 else 2)
        for t in (-1,1):
            panel(a,s*2.291,.596,t*.886,.716,.083,'zincpanel',0 if t>0 else 2)
    return m


def footbridge(off):
    # Raised, weatherproof gallery below the track. The facade pattern
    # repeats along the fitted length between the street and lift lobbies.
    m=module('Gallery',off,3.178,15.6,3.146)
    p,q,a=(m.layer(i) for i in (2,1,0))
    slab(p,ring(0,0,3.132,15.6,.14),0,.392,'wetstone','concrete','limestone')
    slab(p,ring(0,0,2.762,15.218,.123),.384,2.823,'glass')
    slab(p,ring(0,0,3.151,15.585,.117),2.683,3.146,'band','iron','limestone')
    for s in (-1,1):
        box(p,1.471*s,.499,0,.17,.413,15.495,'paint')
        box(q,1.508*s,.728,0,.146,.112,15.362,'iron')
        box(q,1.521*s,2.66,0,.173,.21,15.432,'accent')
        box(a,1.61*s,2.714,0,.042,.058,15.221,'gold')
        tube(q,[(1.176*s,-.038,-7.128),(1.176*s,-.038,7.128)],.042,'neon')
        for i in range(9):
            z=-7.451+i*1.862
            box(q,1.425*s,1.684,z,.19,2.138,.089,'rail')
            panel(a,1.539*s,1.671,z,.042,1.777,'coping',1 if s>0 else 3)
        for j in range(4):
            z=-5.587+3.724*j
            tube(q,[(s*1.542,.717,z-1.776),(s*1.542,2.641,z),
                    (s*1.542,.717,z+1.776)],.071,'steel',5)
    for j in range(7):
        box(q,0,-.048,j*2.163-6.447,2.986,.124,.213,'iron')
        box(a,0,-.121,j*2.163-6.447,1.431,.071,.116,'dusk')
    return m


def headhouse(off):
    """The open platform lift lobby has enough depth for two passengers."""
    m=module('Landing',off,2.61,2.203,8.412)
    p,q,a=(m.layer(i) for i in (2,1,0))
    # The recessed landing extends underneath the platform. Only the
    # bevelled, slightly raised sill should be visible across their seam.
    floor=4.774
    slab(p,ring(0,0,2.593,2.16,.211),0,floor,'concrete','iron','wetstone')
    # Upper three walls leave the central opening clear.
    box(p,0,6.278,-.786,2.437,3.167,.452,'dark',.161)
    for s in (-1,1):
        box(p,1.084*s,6.297,0,.419,3.135,2.141,'paint',.079)
        box(q,s*1.273,4.187,0,.167,7.827,1.181,'glass',.046)
        box(a,s*1.09,6.278,1.099,.138,2.687,.127,'rail',.048)
        box(q,s*.875,6.119,.964,.137,2.663,.338,'band')
        box(a,s*.834,6.104,1.158,.091,2.53,.037,'iron')
        box(a,s*.927,6.783,1.15,.042,.354,.046,'neon')
        box(a,s*.425,6.063,-.524,.825,2.566,.117,'steel')
        panel(a,s*.428,6.534,-.449,.472,.639,'pane')
        for h in (1.094,3.895,4.629,7.33):
            box(q,s*1.331,h,0,.088,.106,1.382,'iron')
    slab(q,ring(0,0,2.641,2.237,.163),.07,.364,'iron','iron','concrete')
    slab(p,ring(0,0,2.78,2.316,.133),7.42,7.99,'band','iron','shadow')
    slab(q,ring(0,-.074,2.583,1.94,.231),7.966,8.234,'paint','coping')
    slab(a,ring(0,-.074,2.362,1.783,.252),8.221,8.336,'teal','rail')
    box(q,0,7.633,1.172,1.324,.332,.089,'dark',.043)
    for j in (-1,1):
        x=j*.314
        a.face([(x-.121,7.698,1.231),(x,7.524,1.231),
                (x+.121,7.698,1.231)],'neon',(0,0,1))
    box(a,0,floor+.017,.941,1.571,.039,.265,'steel',.041)
    box(a,0,7.401,.34,1.31,.074,.317,'dusk')
    for h in range(3):
        panel(q,0,5.829+h*.213,-1.039,1.72,.097,'steel',2)
    return m


def sunburst(part,x,y,z,r):
    # A sunrise in cast brass over three ripples. Rays are individual
    # pieces, clear of the disc edge at the foot of each wedge.
    def at(t,d):
        return (x+d*cos(t),y+d*sin(t),z)
    for k in range(10):
        a=pi*k/10
        part.face([(x,y,z),at(a,r*.44),at(a+pi/10,r*.44)],'gold',(0,0,1))
    for j in range(9):
        t=pi*(j+.5)/9
        part.face([at(t-.061,r*.514),at(t-.14,r),at(t+.14,r),at(t+.061,r*.514)],
                  'neon' if j%2 else 'gold',(0,0,1))
    for j in range(3):
        panel(part,x,y-r*(.112+j*.154),z,r*(1.935-j*.273),.089*r,'opal')


def street_core(off):
    from arcade import enamel
    m=module('Beacon',off,3.644,3.47,13.999)
    p,q,a=(m.layer(i) for i in (2,1,0))
    # Local +Z points from the entrance towards the road. The west pier
    # carries the fare reader. Windows run down both side elevations.
    slab(p,ring(0,0,3.265,2.797,.346),-.094,13.59,'paint','coping')
    slab(q,ring(0,0,3.391,2.908,.373),-.037,.461,'wetstone','limestone')
    slab(p,ring(0,0,3.645,3.131,.385),13.292,13.684,'band','coping','iron')
    slab(q,ring(0,0,3.016,2.668,.399),13.67,13.971,'rail','steel')
    slab(a,ring(0,0,3.679,3.159,.384),13.4,13.502,'gold')
    for s in (-1,1):
        box(p,s*1.609,6.878,0,.219,12.926,1.767,'glass',.079)
        box(q,s*1.636,6.679,1.013,.236,12.804,.208,'limestone',.07)
        box(q,s*1.627,6.753,-1.031,.246,12.891,.171,'limestone',.072)
        for h in [3.19,6.294,9.403,12.522]:
            box(q,s*1.694,h,0,.161,.287,1.937,'rail')
            box(a,s*1.783,h-.12,.001,.055,.081,1.863,'band')
        for t in (-1,1):
            tube(a,[(s*1.751,.531,t*.588),(s*1.751,13.341,t*.588)],.034,'steel',5)
        # Vertical cove lights and polished pilaster.
        box(q,s*1.303,6.769,1.377,.253,13.426,.296,'coping',.069)
        box(a,s*1.31,6.815,1.518,.154,12.964,.084,'rail')
        box(a,s*1.311,6.805,1.569,.067,12.829,.03,'neon')
    box(p,0,1.591,1.411,2.52,3.182,.169,'dark',.063)
    box(q,0,3.053,1.94,3.87,.296,1.459,'band',.307)
    box(a,0,3.024,2.001,3.936,.064,1.401,'gold',.263)
    box(q,0,2.891,2.018,2.381,.068,.338,'neon',.083)
    box(a,0,2.68,1.612,1.451,.372,.157,'iron',.046)
    enamel(m,'BAYLINE',1.183,.202,2.697,1.714,False)
    for s in (-1,1):
        box(q,s*.559,1.24,1.507,1.075,2.472,.127,'steel')
        box(a,s*1.097,1.254,1.591,.094,2.553,.069,'iron')
        panel(a,s*.548,1.634,1.591,.71,.748,'dark')
        panel(a,s*.539,1.63,1.606,.641,.681,'porch')
        panel(a,s*.552,.896,1.597,1.008,.079,'band')
        for j in range(6):
            panel(a,s*.54,.258+j*.069,1.599,.616,.026,'rail')
    # Floor indicator and call button.
    box(q,1.381,1.227,1.533,.252,.648,.133,'iron')
    tube(a,[(1.379,1.206,1.589),(1.379,1.206,1.637)],.079,'steel',12)
    tube(a,[(1.379,1.206,1.631),(1.379,1.206,1.653)],.043,'dusk',12)
    # A rounded fare box, tilt screen, note slot and card reader.
    box(q,1.941,.746,1.936,.449,1.491,.511,'dark',.073)
    box(q,1.934,1.196,1.995,.539,.791,.465,'band',.079)
    box(a,1.933,1.303,2.238,.403,.403,.067,'iron',.029)
    panel(a,1.934,1.349,2.282,.326,.23,'frost')
    for j in range(3):
        panel(a,1.91,1.292+j*.057,2.296,.221-.053*j,.024,'teal')
    box(a,1.934,.968,2.222,.269,.047,.103,'rubber')
    box(a,1.93,.737,2.212,.357,.132,.078,'steel')
    # Sea-green plinth with a circular sunrise above the name board.
    box(p,0,7.107,1.431,2.224,5.066,.146,'band',.056)
    for h in range(7):
        box(q,0,5.266+h*.312,1.524,1.478+h*.074,.067,.083,'opal')
    tube(q,[(0,8.468,1.478),(0,8.468,1.638)],1.067,'gold',24)
    tube(q,[(0,8.468,1.623),(0,8.468,1.687)],.99,'dark',24)
    sunburst(a,0,8.309,1.707,.931)
    for h in range(4):
        panel(a,0,6.618+h*.232,-1.419,1.906,.087,'rail',2)
    return m


def station_name(off,key,title):
    from arcade import enamel
    m=module('Stop-'+key,off,4.612,1.054,1.294)
    p,q,a=(m.layer(i) for i in (2,1,0))
    box(p,0,.612,0,4.61,1.114,.461,'band',.132)
    box(q,0,.63,.234,4.317,.886,.123,'dark',.058)
    for s in (-1,1):
        box(a,0,.61+s*.479,.249,4.361,.062,.066,'gold')
    enamel(m,title,min(3.956,len(title)*.442),.481,.629,.329,True)
    return m


def terminus(off,at_airport=False):
    from arcade import enamel
    name='AIRPORT' if at_airport else 'OCEAN BEACH'
    m=module('TerminalAir' if at_airport else 'TerminalSea',off,11.248,3.73,2.593)
    p,q,a=(m.layer(i) for i in (2,1,0))
    # End beam and large trapezoidal enamel sign above the road.
    box(p,0,.697,-.198,6.627,1.159,.65,'iron',.139)
    slab(p,ring(0,-.221,10.897,.895,.214),.31,.722,'limestone','coping','iron')
    slab(q,ring(0,-.211,11.183,.961,.217),.361,.594,'band')
    for d in (-1,1):
        # Two elastomer stops per track, clear of the cab.
        for j in (-1,1):
            x=d*1.72+j*.74
            box(p,x,1.439,-1.233,.293,1.268,.396,'steel',.046)
            tube(q,[(x,1.927,-1.281),(x,.814,-.398)],.111,'gold')
            box(a,x,1.713,-1.47,.388,.348,.161,'rubber',.044)
        box(q,d*1.72,1.977,-1.39,2.063,.241,.217,'sunset',.056)
        for j in range(-2,3):
            panel(a,d*1.72+j*.391,1.975,-1.519,.148,.164,'neon',2)
    box(p,0,1.357,.138,7.274,1.43,.367,'band',.142)
    box(q,0,1.351,.322,6.992,1.169,.168,'dark',.058)
    for s in (-1,1):
        box(q,0,1.358+s*.623,.377,7.082,.067,.156,'gold',.026)
        for j in range(3):
            width=1.883-.32*j
            box(q,s*(3.512+.5*width),1.72-j*.289,.073,width,.221,.571,'teal',.083)
            box(a,s*(3.609+.5*width),1.73-j*.289,.378,width-.254,.076,.058,'neon',.028)
    enamel(m,name,5.98 if not at_airport else 4.776,.748,1.36,.443,True)
    for s in (-1,1):
        box(a,s*3.236,1.361,.429,.094,.786,.074,'gold')
        box(q,s*3.19,2.179,-.16,.259,.317,.382,'iron',.064)
        box(a,s*3.19,2.198,-.164,.145,.118,.444,'red')
    return m


def totem(off,rail):
    """A double-skinned route blade above a recessed departure display."""
    from arcade import enamel
    m=module('RailFlag' if rail else 'BusFlag',off,1.524,.437,3.357)
    p,q,a=(m.layer(i) for i in (2,1,0))
    box(p,0,1.651,0,.141,3.302,.152,'iron',.034)
    slab(q,ring(0,0,.318,.31,.07),.028,.338,'steel','limestone')
    box(p,0,1.958,0,1.523,1.315,.201,'rail',.044)
    box(p,0,1.921,.104,1.469,1.145,.102,'dark',.046)
    box(q,0,1.876,.131,1.408,.902,.079,'rubber')
    box(p,0,2.909,.006,1.42,.591,.237,'band',.079)
    box(q,0,3.199,.011,1.507,.113,.298,'iron',.056)
    box(q,0,3.147,.162,1.29,.031,.083,'neon')
    box(q,0,2.577,.057,1.536,.078,.211,'gold',.042)
    enamel(m,'RAIL' if rail else 'BUS',.874 if rail else .732,.281,2.881,.166,True)
    enamel(m,'DEPARTURES    MIN',1.223,.079,2.412,.191,False)
    for j in (-1,1):
        box(q,j*.547,1.883,-.125,.061,.983,.121,'iron')
        box(a,0,2.89+.066*j,-.146,.839-.236*j,.071,.051,'opal')
        tube(a,[(j*.666,1.372,.144),(j*.666,1.372,.182)],.031,'steel')
    return m


def track_panel(off,single=False):
    """Four continuous concrete sleepers, stamped chairs and rail clips."""
    m=module('Sleeper' if single else 'Crossties',off,5.792,1.1 if single else 4.4,.131)
    m.meta['fitting']='ties'
    p,q,a=(m.layer(i) for i in (2,1,0))
    for z in ((0,) if single else (-1.65,-.55,.55,1.65)):
        # The camera only submits these from above. No underside or end
        # cap buried in ballast needs to be sent to the GPU.
        p.face([(-2.89,.071,z-.134),(-2.89,.071,z+.134),
                (2.89,.071,z+.134),(2.89,.071,z-.134)],'concrete')
        for end in (-1,1):
            q.face([(-2.89,.071,z+end*.134),(2.89,.071,z+end*.134),
                    (2.923,-.012,z+end*.156),(-2.923,-.012,z+end*.156)],
                   'wetstone',(0,0,end))
            q.face([(end*2.89,.071,z-.134),(end*2.89,.071,z+.134),
                    (end*2.923,-.012,z+.156),(end*2.923,-.012,z-.156)],
                   'limestone',(end,0,0))
            for t in (-1,1):
                x=end*1.72+t*.74
                q.face([(x+u,.084,z+v) for u,v in
                        [(-.201,-.109),(-.201,.109),(.201,.109),(.201,-.109)]],'iron')
                for r in (-1,1):
                    a.face([(x+r*u,h,z+v) for u,v,h in
                            [(.173,-.061,.092),(.173,.061,.092),(.075,.068,.123),(.075,-.068,.123)]],
                           'gold',(0,1,0))
    return m
