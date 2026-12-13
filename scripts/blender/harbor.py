"""Working waterfront models. All positions use game metres, with -Z forward."""
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import Model,TAU,blend,clear,export,linear,section,xyz,cos,sin

palette=dict(paint='#287e86',shadow='#1f555e',shine='#5d999b',gel='#f2e8d2',
    pearl='#d9daca',sand='#c1c2b5',ivory='#faf3dc',silver='#adbcbf',metal='#92a2ab',
    edge='#f8f2dc',nickel='#728693',coal='#222f39',rail='#3d5060',ink='#15222e',
    window='#3d6675',window2='#53808b',foam='#e7cfaf',seat='#ba744b',piping='#894b38',
    teak='#af6945',honey='#c78459',cedar='#a65c3c',stripe='#f8bb65',dark='#142c40',
    leather='#875633',rose='#eb5049',mint='#53bc87',dial='#b6d8cc',red='#ac333a',
    deep='#273848',uniform='#314f69',sky='#3e6d89',sun='#e7aa44',white='#edf2e7',
    soot='#4b5e68',blue='#336da1')
models={}
def vessel(name,offset,paint,shadow,shine):
    model=Model(name,offset,dict(palette,paint=paint,shadow=shadow,shine=shine))
    models[name]=model
    return model

def oval_z(x,y,z,w,h,n=12,shape=1):
    def signed(t):return math.copysign(abs(t)**shape,t)
    return [(x+w*signed(sin(TAU*i/n)),y+h*signed(cos(TAU*i/n)),z) for i in range(n)]

def pad(p,x,y,z,w,h,d,paint,cord=None,n=12):
    rings=[section(x,y+t*h,z,a*w*.5,a*d*.5,n,power=.39)
           for t,a in [(-.5,.84),(-.3,1),(.27,1),(.5,.89)]]
    p.loft(rings,lambda k,i:cord if cord and k==0 else paint)

def dashwheel(p,x,y,z,r):
    # Three-spoke helm inclined towards the driver.
    axis=lambda a,k=1:(x+k*r*sin(a),y+k*r*cos(a)*.92,z-k*r*cos(a)*.39)
    p.pipe([axis(TAU*i/14) for i in range(15)],.017,'coal',5,False)
    p.pipe([(x,y-.047,z-.11),(x,y,z),(x,y+.012,z+.036)],[.04,.055,.039],'nickel',7)
    for i in range(3):
        a=i*TAU/3+math.pi
        p.pipe([(x,y,z),axis(a,.98)],.014,'metal',4,False)
    p.oval((x,y+.018,z+.042),(.024,.023,.012),'stripe',7,4)

def seats(p,x,y,z,w=.54):
    # The bottom of a seated character is 42 cm above the footwell.
    pad(p,x,y+.352,z-.092,w,.145,.50,'foam','piping')
    pad(p,x,y+.115,z-.054,.283,.223,.29,'nickel',None,8)
    back=[oval_z(x,y+.672,z+.142,w*.51,.322,12,.56),
          oval_z(x,y+.675,z+.181,w*.517,.331,12,.57),
          oval_z(x,y+.67,z+.239,w*.50,.316,12,.58)]
    p.loft(back,lambda k,i:'seat' if k<1 else 'piping')
    p.loft([oval_z(x,y+.685,z+.108,w*.351,.266,10,.63),
            oval_z(x,y+.685,z+.145,w*.418,.274,10,.58)],'foam')
    p.pipe([(x-w*.36,y+.761,z+.108),(x+w*.36,y+.761,z+.108)],.011,'seat',5)

def launch(low=False):
    name='Gull18'+('Lo' if low else '')
    m=vessel(name,(-7.35,0,-1.48),'#247b79','#153c50','#54a295')
    gel=m.part('Gull • flared lapstrake hull',1)
    frame=m.part('Gull • rails and controls',0)
    glass=m.part('Gull • curved safety glass',2 if low else 38)
    lamps=m.part('Gull • navigation lights',4)
    # Station, half-beam, gunwale, keel. The waterline crosses y=.24.
    stations=[(-3.02,.041,1.036,.704),(-2.72,.512,1.012,.375),(-2.28,.811,.991,.155),
        (-1.72,.97,.956,.056),(-1.19,1.035,.928,.021),(-.76,1.072,.904,.008),
        (.49,1.084,.868,.018),(1.86,1.027,.855,.044),(2.22,.952,.821,.083)]
    if low:stations=[stations[i] for i in (0,2,4,6,8)]
    def ring(st):
        z,w,h,b=st
        sides=[(w,h),(.99*w,h-.064),(.954*w,h-.101),(.947*w,h-.124),(.941*w,h-.147),
               (.88*w,b+(h-b)*.407),(.902*w,b+(h-b)*.346),(.625*w,b+(h-b)*.192)]
        if low:sides=[sides[i] for i in [0,2,6]]
        return [(x,y,z) for x,y in sides+[(0,b)]+[(-x,y) for x,y in sides[::-1]]]
    sections=[ring(s) for s in stations]
    for idx,(a,b) in enumerate(zip(sections,sections[1:])):
        for i in range(len(a)-1):
            k=min(i,len(a)-2-i)
            col=(['gel','paint','shadow'] if low else ['gel','ink','paint','stripe','paint','shine','shadow','sand'])[k]
            gel.face([a[i],b[i],b[i+1],a[i+1]],col)
    gel.face(sections[0],'pearl')
    gel.face(sections[-1][::-1],'shadow')
    def top(st,side,offset=0,drop=0):
        z,w,h,b=st
        return (side*(w-offset),h-drop,z)
    for idx,(a,b) in enumerate(zip(stations,stations[1:])):
        if low or idx<5 or idx==7:
            gel.face([top(a,-1),top(b,-1),top(b,1),top(a,1)],'pearl' if low else 'gel')
        else:
            for s in [-1,1]:
                u,v=top(a,s,.167),top(b,s,.167)
                gel.face([top(a,s),top(b,s),v,u],'gel',(0,1,0))
                gel.face([u,v,(v[0],.575,v[2]),(u[0],.575,u[2])],'sand',(-s,0,0))
    if not low:
        for idx,face in [(5,1),(7,-1)]:
            st=stations[idx];x=st[1]-.167
            gel.face([(-x,st[2],st[0]),(x,st[2],st[0]),(x,.58,st[0]),(-x,.58,st[0])],
                'pearl',(0,0,face))
        # Build the cockpit floor from real caulked planks.
        frame.box((0,.57,.55),(1.87,.051,2.645),'piping')
        for k in range(-6,7):
            w=.134 if abs(k)<6 else .126
            frame.box((k*.136,.599,.55),(w,.016,2.614),['teak','cedar','honey','teak'][k%4])
        for s in [-1,1]:
            route=[top(st,s,.047,-.016) for st in stations[1:]]
            gel.pipe(route,.019,'metal',5)
            for i in (2,4,6,7):
                x,y,z=top(stations[i],s,.092,-.024)
                frame.box((x,y,z),(.061,.044,.19),'nickel')
                frame.box((x,y+.036,z),(.045,.035,.249),'metal')
            route=[top(stations[i],s,.087,-h) for i,h in [(4,.02),(3,.182),(2,.245),(1,.219)]]
            route+=[(0,1.255,-2.94)]
            gel.pipe(route,.018,'silver',6)
            gel.pipe([top(stations[2],s,.087),route[2]],.014,'metal',5)
            lamps.oval((s*.456,1.041,-2.72),(.056,.03,.074),'rose' if s<0 else 'mint',7,4)
            gel.pipe([(s*.428,.943,-1.172),(s*.429,.993,-1.95)],.023,'nickel',6)
        pad(frame,0,.986,-1.635,.774,.052,.884,'sand','metal')
        frame.box((0,1.025,-1.42),(.104,.024,.039),'coal')
        for i in range(-5,6):
            frame.box((i*.151,.885-abs(i)*.0002,2.032),(.148,.025,.31),'teak' if i%2 else 'honey')
    # Coaming and cockpit glass use different surfaces, never layered panes.
    corners=[(-.824,.902,.167),(-.766,.94,-.546),(-.479,.959,-.715),
             (.48,.959,-.715),(.767,.94,-.546),(.825,.902,.167)]
    crown=[(-.735,1.19,.121),(-.656,1.503,-.148),(-.398,1.559,-.274),
           (.398,1.559,-.274),(.656,1.503,-.148),(.735,1.19,.121)]
    if low:
        corners=[corners[i] for i in [0,1,4,5]]
        crown=[crown[i] for i in [0,1,4,5]]
    for i in range(len(crown)-1):
        glass.face([corners[i],corners[i+1],crown[i+1],crown[i]],'window',
            ((i-(len(crown)-2)/2),.48,-1 if i and i<len(crown)-2 else 0))
    if not low:
        for points in [corners,crown]:gel.pipe(points,.024,'silver',7)
        for i in (0,1,4,5):gel.pipe([corners[i],crown[i]],.024,'nickel',6)
        frame.box((.28,.954,-.56),(.95,.627,.314),'gel')
        pad(frame,.276,1.262,-.562,1.012,.074,.366,'rail')
        frame.box((.378,1.14,-.391),(.584,.181,.025),'coal')
        m.meta={'gauges':[(.221,1.177,-.352,.045),(.347,1.177,-.352,.062),(.515,1.177,-.352,.049)]}
        for x,y,z,r in m.meta['gauges']:
            frame.pipe([(x,1.177,-.38),(x,1.177,-.361)],[r*1.08,r],'silver',9)
            frame.pipe([(x,1.177,-.362),(x,1.177,-.354)],r*.8,'dial',9)
        dashwheel(frame,.40,1.444,-.197,.17)
        frame.pipe([(.763,.928,-.105),(.739,1.128,-.165)],.019,'nickel',6)
        frame.oval((.738,1.135,-.166),(.033,.052,.045),'ink',8,4)
        seats(frame,.40,.607,.20)
        seats(frame,-.40,.607,.68)
        pad(frame,0,.773,1.566,1.64,.334,.481,'seat','piping')
        pad(frame,0,.975,1.573,1.699,.103,.503,'foam')
        for s in (-1,1):frame.box((s*.49,1.041,1.573),(.035,.026,.495),'seat')
    else:
        for x,z in [(.4,.38),(-.4,.89)]:frame.box((x,1.137,z),(.492,.617,.156),'seat')
        frame.box((0,.967,1.574),(1.71,.239,.48),'foam')
    # Sculpted outboard and mounting bracket clear of the transom.
    frame.box((0,.722,2.278),(.44,.249,.224),'rail')
    frame.loft([section(0,y,z,w,d,n=6 if low else 10,power=.64)
        for y,z,w,d in [(.37,2.405,.148,.123),(.846,2.446,.211,.186),(.962,2.427,.264,.225),
        (1.24,2.432,.263,.238),(1.351,2.385,.22,.188)]],
        lambda k,i:['ink','coal','deep','rail'][k])
    if not low:
        frame.box((0,1.146,2.674),(.259,.041,.022),'stripe')
        for v in (1.07,1.026,.986):frame.box((0,v,2.666),(.273,.019,.022),'ink')
        frame.pipe([(0,.436,2.396),(0,.139,2.436)],(.092,.16),'rail',7)
    for part in (gel,frame,glass,lamps):part.build()
    return m

def aerofoil(p,stations,colors,low):
    """Leading edge, camber line and a fine trailing edge, in span sections."""
    loops=[]
    for x,y,z,chord,thick in stations:
        uv=[(0,0),(.22,1),(.94,.07),(1,-.04),(.25,-.36),(.033,-.237)]
        if low:uv=[(0,0),(.26,1),(1,0)]
        # Looking down the increasing X axis, the cap faces -X.
        loops.append([(x,y+v*thick,z+u*chord) for u,v in uv[::-1]])
    p.loft(loops,lambda i,j:colors[i])

def skippers_wing(body,trim,lamps,low):
    for s in (-1,1):
        def leaf(x,y,z,chord,t):return (s*x,y,z,chord,t)
        rows=[leaf(.06,2.971,-1.458,1.936,.202),leaf(1.07,3,-1.413,1.93,.196),
              leaf(3.454,3.109,-1.321,1.893,.153),leaf(4.981,3.197,-1.224,1.823,.138),
              leaf(5.245,3.211,-1.203,1.797,.128),leaf(5.395,3.218,-1.193,1.786,.123),
              leaf(5.807,3.241,-1.13,1.649,.097),leaf(5.962,3.273,-.988,1.389,.044)]
        colors=['gel','gel','gel','paint','gel','paint','shadow']
        if low:
            rows=[rows[i] for i in (0,3,7)];colors=['gel','paint']
        if s<0:rows.reverse();colors.reverse()
        aerofoil(body,rows,colors,low)
        # Horizontal stabilizers.
        tail=[leaf(.07,2.259,2.734,.999,.079),leaf(1.74,2.304,3.011,.827,.064),
              leaf(1.937,2.332,3.163,.606,.034)]
        aerofoil(body,tail if s>0 else tail[::-1],['pearl','paint'] if s>0 else ['paint','pearl'],low)
        trim.pipe([(s*.512,1.571,-.41),(s*3.77,3.13,-.821)],(.044,.075),'pearl',4 if low else 7)
        if low:continue
        trim.pipe([(s*.494,1.571,.446),(s*3.651,3.129,.215)],.035,'pearl',6)
        trim.pipe([(s*3.631,3.154,.433),(s*5.647,3.255,.464)],.014,'metal',4)
        for x,y,z in [(3.619,3.157,.427),(5.647,3.254,.458)]:
            trim.pipe([(s*x,y,z),(s*x,y-.027,z+.148)],.013,'metal',4)
        lamps.oval((s*5.959,3.294,-.61),(.041,.048,.124),'mint' if s>0 else 'rose',8,4)
        body.oval((s*3.981,3.132,-1.287),(.14,.095,.059),'nickel',8,4)
        lamps.oval((s*3.981,3.132,-1.337),(.124,.074,.028),'ivory',8,4)
    # Roll the wing through the centreline. The split avoids coincident caps.
    body.box((0,3.045,-.578),(.127,.153,1.715),'gel')
    body.box((0,2.27,3.195),(.16,.061,.837),'pearl')

def floats(body,trim,low):
    for s in [-1,1]:
        x=.97*s
        stations=[(-3.04,.041,.512,.342),(-2.713,.212,.535,.112),(-2.26,.305,.521,.036),
                  (-1.15,.334,.513,.017),(.406,.35,.5,.007),(.52,.35,.5,.053),
                  (1.41,.304,.483,.151),(2.293,.172,.46,.297),(2.45,.086,.454,.362)]
        if low:stations=[stations[i] for i in (0,2,4,8)]
        rings=[]
        for z,w,y,b in stations:
            side=[(w*.746,y),(w*.96,y-.039),(w,y-.09),(w*.923,b+.33*(y-b))]
            if low:side=[side[0],side[-1]]
            rings.append([(x+u,h,z) for u,h in side+[(0,b)]+[(-u,h) for u,h in side[::-1]]])
        body.loft(rings,lambda j,i:(['pearl','nickel','paint','shadow','shadow','paint','nickel','pearl','sand']
            if not low else ['pearl','shadow','shadow','pearl','sand'])[i])
        for z in (-1.42,1.07):
            trim.pipe([(s*.445,1.68,z),(x,.466,z+.12)],.071,'nickel',4 if low else 6)
            if not low:
                trim.pipe([(s*.481,1.569,z+.65),(x,.491,z+.12)],.039,'metal',6)
                trim.box((x,.541,z+.111),(.215,.102,.16),'coal')
        if not low:
            trim.box((s*1.025,.524,-.361),(.421,.038,1.383),'rail')
            for i in range(6):trim.box((s*1.025,.549,-.972+.227*i),(.43,.021,.049),'nickel')
            trim.box((x,.606,1.593),(.046,.221,.04),'metal')
            trim.pipe([(x,.692,1.609),(x,.166,2.37)],.02,'nickel',5)
            trim.box((x,.155,2.388),(.046,.273,.223),'coal')
            trim.pipe([(s*1.015,.747,-.88),(s*1.022,.75,.301)],.043,'silver',6)
            for z in [-.88,.301]:trim.pipe([(s*.984,.51,z),(s*1.015,.75,z)],.032,'metal',5)
    if not low:
        for z in (-1.295,1.192):
            trim.pipe([(-.918,.473,z),(.918,.473,z)],.04,'nickel',6)

def spinner(blades,body,low):
    center=2.16
    body.pipe([(0,center,z) for z in (-3.414,-3.379,-3.28,-3.175,-3.065)],
              [.025,.082,.159,.185,.147],'metal',7 if low else 12)
    for j in range(3):
        a=j*TAU/3
        def rot(r,w,d):return (r*cos(a)-w*sin(a),center+r*sin(a)+w*cos(a),-3.198+d)
        rows=[(.109,-.029,.036),(.492,-.071,.121),(.991,-.079,.111),
              (1.073,-.081,.095),(1.164,-.072,.061),(1.19,-.028,.008)]
        if low:rows=[rows[i] for i in [0,2,4]]
        rings=[[rot(r,w,h) for w,h in [(l,-.026),(l+.015,.016),(u,.019),(u-.013,-.021)]] for r,l,u in rows]
        blades.loft(rings,lambda i,k:'stripe' if i==len(rings)-2 or i==3 else 'ink')

def skipper(low=False):
    m=vessel('Skipper'+('Lo' if low else ''),(0,0,3.27),'#b13b32','#722e34','#dc693b')
    body=m.part('Skipper • stressed skin and floats',1)
    trim=m.part('Skipper • cabin and rigging',0)
    glass=m.part('Skipper • windscreen and windows',2 if low else 38)
    prop=m.part('Skipper • constant-speed propeller',20)
    lamps=m.part('Skipper • running lights',4)
    skippers_wing(body,trim,lamps,low)
    floats(body,trim,low)
    spinner(prop,body,low)
    # Each section has three separate paint belts. Cockpit windows take
    # the place of body panels instead of sitting on an opaque backing.
    frames=[(-3.096,.364,2.16,.325),(-2.944,.564,2.147,.512),
      (-2.56,.637,2.13,.569),(-1.504,.677,2.102,.662),(-1.39,.709,2.098,.69),
      (-.627,.744,2.122,.859),(-.048,.748,2.125,.878),(.076,.748,2.123,.878),
      (.908,.686,2.118,.812),(1.09,.646,2.109,.758),(1.693,.523,2.097,.579),
      (2.695,.281,2.099,.322),(3.62,.109,2.148,.132),(3.956,.037,2.193,.066)]
    if low:frames=[frames[i] for i in (0,1,4,5,8,10,12,13)]
    def row(st):
        z,w,h,r=st
        side=[(0,1),(.761,.923),(.99,.033),(1,-.041),(.99,-.199),(.945,-.279),(.828,-.811),(.548,-.99)]
        if z<=-1.39:
            side[:2]=[(0,.592),(.761,.453)]
        if low:side=[side[i] for i in (0,1,2,4,7)]
        return [(w*u,h+r*v,z) for u,v in side+[(-x,y) for x,y in side[1:][::-1]]]
    rings=[row(t) for t in frames]
    body.face(rings[0],'coal');body.face(rings[-1][::-1],'paint')
    for j,(a,b) in enumerate(zip(rings,rings[1:])):
        for i in range(len(a)):
            k=min(i,len(a)-1-i)
            col=(['gel','gel','paint','pearl','sand'] if low else
                 ['gel','gel','paint','paint','stripe','pearl','pearl','sand'])[k]
            if j<(2 if low else 4) and k<3:col='paint' if k else 'shine'
            if j==0:col='shadow'
            window=(j==(2 if low else 4) and k<2 or j in ([3] if low else [5,7]) and k==1)
            nxt=(i+1)%len(a)
            (glass if window else body).face([a[i],b[i],b[nxt],a[nxt]],'window' if window else col)
    # Dorsal fin and swept rudder. Divide the actual skin at the cheatline.
    rows=[(2.143,2.472,3.844,.104),(2.691,2.867,3.867,.079),(3.044,3.111,3.888,.071),
          (3.153,3.17,3.904,.064),(3.231,3.204,3.922,.052),(3.693,3.471,3.968,.038)]
    if low:rows=[rows[0],rows[2],rows[5]]
    body.loft([[(-w,y,n),(w,y,n),(w,y,a),(-w,y,a)] for y,n,a,w in rows],
              lambda k,i:['pearl','paint','gel','stripe','paint'][k])
    if not low:
        # Cold air intakes, aluminum coaming, and black pilothouse mullions.
        trim.pipe([rings[4][0],rings[5][0]],.021,'nickel',6)
        for s in (-1,1):
            trim.pipe([rings[4][s],rings[5][s]],.032,'gel',6)
            trim.pipe([rings[4][s*2],rings[5][s*2]],.021,'pearl',6)
            trim.pipe([rings[5][s*2],rings[5][s]],.033,'gel',6)
            trim.pipe([rings[6][s*2],rings[6][s]],.023,'gel',6)
            trim.pipe([rings[8][s*2],rings[8][s]],.029,'gel',6)
            body.pipe([(s*.724,1.993,-.923),(s*.781,1.993,-.923)],.042,'metal',7)
            trim.pipe([(s*.782,1.993,-.923),(s*.782,1.993,-.722)],.023,'coal',6)
            for j in range(5):
                x=s*(.653+j*.002)
                z=-2.17+j*.068
                trim.pipe([(x,1.938,z),(x+s*.017,2.112,z-.039)],.021,'coal',5)
            trim.pipe([(s*.407,1.686,-1.951),(s*.449,1.552,-1.946),(s*.459,1.497,-1.837)],.068,'nickel',6)
            trim.pipe([(s*.459,1.497,-1.844),(s*.464,1.476,-1.792)],.051,'coal',6)
            body.pipe([(s*.245,2.143,-3.078),(s*.245,2.143,-3.133)],.072,'silver',9)
            trim.pipe([(s*.245,2.143,-3.119),(s*.245,2.143,-3.145)],.047,'ink',9)
            seats(trim,s*.317,1.352,-.212,.516)
            seats(trim,s*.29,1.349,.663,.49)
            trim.pipe([(s*.317,2.057,-.892),(s*.317,2.216,-.645)],.031,'coal',6)
            trim.pipe([(s*.317-.127,2.291,-.631),(s*.317-.117,2.18,-.615),
              (s*.317+.117,2.18,-.615),(s*.317+.127,2.291,-.631)],.018,'ink',6)
        trim.box((0,1.38,-.04),(1.044,.067,2.19),'rail')
        trim.box((0,2.249,-1.174),(1.169,.328,.54),'ink')
        trim.box((0,2.434,-1.131),(1.219,.06,.665),'rail')
        m.meta={'gauges':[(x,2.317,-.882,.047) for x in (-.48,-.342,-.218,-.076,.066,.2,.331,.461)]}
        for x,y,z,r in m.meta['gauges']:
            trim.pipe([(x,2.317,-.919),(x,2.317,-.89)],.051,'nickel',7)
            trim.pipe([(x,2.317,-.892),(x,2.317,-.884)],.039,'dial',7)
        body.pipe([(0,2.52,1.302),(0,3.231,1.696)],[.033,.012],'metal',6)
        lamps.oval((0,3.714,3.749),(.041,.041,.072),'rose',7,4)
    for part in (body,trim,glass,lamps,prop):part.build()
    return m

def blades(m,low):
    rotor=m.part('Pipit • main rotor',0,'rotor')
    fan=m.part('Pipit • tail fan',0,'fan')
    for i in range(4):
        a=i*TAU/4
        def foil(r,x,y):return (r*cos(a)-x*sin(a),2.93+y-r*.008,r*sin(a)+x*cos(a)-.27)
        stations=[(.086,-.061,.075),(.64,-.073,.142),(4.594,-.066,.172),(4.873,-.072,.146),(5.087,.016,.223)]
        if low:stations=[stations[i] for i in [0,3,4]]
        rows=[[foil(r,x,y) for x,y in [(l,.015),(u,.011),(u-.008,-.014),(l+.015,-.033)]] for r,l,u in stations]
        if low:
            rotor.loft([r[2::-1] for r in rows],lambda k,j:'sun' if k else 'coal',caps=False)
        else:rotor.loft([r[::-1] for r in rows],lambda k,j:'sun' if k==len(rows)-2 else 'coal')
    for j in range(3):
        a=j*TAU/3
        def pt(r,x,y):return (-.221+y,2.62+r*sin(a)+x*cos(a),6.27+r*cos(a)-x*sin(a))
        rows=[[pt(r,x,y) for x,y in [(l,-.012),(l+.007,.018),(u,.013),(u-.005,-.016)]]
              for r,l,u in [(.074,-.054,.042),(.685,-.062,.072),(.821,-.043,.093)]]
        if low:fan.loft([r[2::-1] for r in rows[::2]],'dark',caps=False)
        else:fan.loft([r[::-1] for r in rows],lambda k,j:'white' if k else 'dark')
    rotor.build()
    fan.build()

def pipit(low=False):
    m=vessel('Pipit'+('Lo' if low else ''),(7.41,0,-3.29),'#e5e8df','#284459','#657985')
    shell=m.part('Pipit • cabin, doors and boom',1)
    canopy=m.part('Pipit • smoke canopy',2)
    detail=m.part('Pipit • skids and engine',0)
    signal=m.part('Pipit • lights',4)
    blades(m,low)
    sections=[(-3.219,.25,.832,.225),(-3.019,.636,.986,.423),
              (-2.683,.911,1.097,.678),(-1.712,1.167,1.238,.967),(-1.501,1.193,1.247,.992),
              (-.379,1.204,1.272,1.013),(-.194,1.205,1.299,1.017),(.846,1.174,1.334,1.003),
              (1.121,1.128,1.346,.947),(1.856,.879,1.446,.706),(2.664,.385,1.603,.382)]
    if low:sections=[sections[i] for i in (0,2,3,7,9,10)]
    def contour(z,w,y,h):
        side=[(0,1),(.653,.94),(.914,.639),(1,.156),(1,.033),(.997,-.055),
              (.976,-.156),(.901,-.566),(.579,-.965)]
        if low:side=[side[i] for i in (0,1,3,6,8)]
        return [(w*r,y+h*t,z) for r,t in side+[(-r,t) for r,t in side[1:][::-1]]]
    rows=[contour(*st) for st in sections]
    shell.face(rows[0],'deep')
    shell.face(rows[-1][::-1],'rail')
    for i,(a,b) in enumerate(zip(rows,rows[1:])):
        for j in range(len(a)):
            k=min(j,len(a)-1-j)
            color=(['white','paint','sky','uniform','deep'] if low else
                   ['paint','white','paint','pearl','sun','sky','uniform','uniform','deep'])[k]
            windscreen=(i==1 and k<2 if low else i in (1,2) and k<3)
            door=(i==2 and k==1 if low else i in (4,6) and k in (1,2))
            pane=windscreen or door
            next_j=(j+1)%len(a)
            part=canopy if pane else shell
            if pane:color='window2' if k<2 else 'window'
            part.face([a[j],b[j],b[next_j],a[next_j]],color)
    for s in [-1,1]:
        arc=[(1.207,.026,1.834),(1.209,.017,-1.547),(1.198,.051,-1.959),
             (1.165,.165,-2.281),(1.125,.308,-2.459)]
        if low:arc=arc[::2]
        detail.pipe([(x*s,y,z) for x,y,z in arc],.071,'metal',3 if low else 7,not low)
        for z in (-1.161,1.099):
            strut=[(s*.594,.682,z),(s*1.096,.373,z),(s*1.207,.038,z)]
            detail.pipe(strut[::2] if low else strut,.067,'rail',3 if low else 6,not low)
        if not low:
            detail.pipe([(s*1.214,.322,-1.17),(s*1.335,.321,-.956),(s*1.325,.319,.891),
                         (s*1.086,.309,1.10)],.049,'coal',6)
            for r in (3,4,5,6,7):
                detail.pipe([rows[r][s*k] for k in (1,2,3)],.028,'coal',5)
            for idx in (4,6):
                v=rows[idx+1][s*3]
                detail.box((s*(abs(v[0])+.015),v[1]-.084,v[2]-.217),(.034,.045,.261),'nickel')
            detail.pipe([rows[t][s*3] for t in (1,2,3)],.029,'white',6)
            shell.pipe([(s*.316,2.19,-.834),(s*.307,2.314,.68),(s*.315,2.144,1.508)],
                       [(.271,.313),(.373,.381),(.241,.215)],'uniform',9)
            detail.pipe([(s*.316,2.19,-.898),(s*.316,2.19,-.846)],.244,'ink',8)
            for j in range(3):
                detail.box((s*.324,2.117+.071*j,-.911),(.438,.021,.036),'nickel')
            detail.pipe([(s*.323,2.29,1.161),(s*.345,2.377,1.851)],[.192,.167],'metal',9)
            detail.pipe([(s*.345,2.371,1.832),(s*.345,2.382,1.861)],.139,'ink',9)
            for j in (0,1):
                detail.oval((s*(.367+.169*j),.716,-2.879),(.124,.107,.095),'soot',7,4)
            signal.oval((s*.396,.671,-2.937),(.09,.078,.089),'ivory',7,4)
    if not low:detail.pipe([r[0] for r in rows[1:4]],.043,'coal',6)
    # Raised tail, rotor hub, hinge plates and swept empennage.
    boom=[(2.26,.483,1.611),(3.07,.329,1.757),(5.579,.178,2.081),(6.267,.128,2.167)]
    rudder=[(1.429,5.921,6.217,.062),(2.028,5.461,6.42,.135),(3.154,6.062,6.708,.08),
            (3.263,6.142,6.746,.064),(3.65,6.391,6.826,.064)]
    if low:boom=[boom[0],boom[-1]];rudder=[rudder[i] for i in (0,1,4)]
    shell.loft([oval_z(0,h,z,w,w*.911,5 if low else 9,.68) for z,w,h in boom],
               lambda j,i:'white' if i in (0,7,8) else 'uniform')
    shell.loft([[(-w,y,a),(w,y,a),(w,y,b),(-w,y,b)] for y,a,b,w in rudder],
               lambda i,j:['uniform','sky','sun','uniform'][i])
    aerofoil(shell,[(-1.526,1.958,4.793,.554,.038),(0,1.994,4.446,.596,.081),
                    (1.526,1.958,4.793,.554,.038)],['white','white'],True)
    if low:
        detail.pipe([(0,2.21,-.27),(0,2.991,-.27)],[.337,.122],'nickel',4)
        detail.pipe([(-.255,2.62,6.27),(.168,2.62,6.27)],.106,'metal',3,False)
    else:
        detail.pipe([(-.255,2.62,6.27),(.168,2.62,6.27)],.106,'metal',9)
        detail.pipe([(0,h,-.27) for h in [2.21,2.618,2.721,2.902,2.987]],[.30,.229,.096,.094,.173],'nickel',9)
        detail.pipe([(0,2.856,-.27),(0,2.984,-.27)],.274,'rail',11)
        for s in (-1,1):
            detail.pipe([(s*.389,2.201,-.364),(s*.109,2.744,-.343)],.045,'metal',6)
            detail.pipe([(s*.246,2.389,-.445),(s*.144,2.951,-.412)],.03,'silver',5)
        detail.oval((0,3.009,-.27),(.292,.077,.292),'pearl',9,4)
        signal.oval((0,3.688,6.607),(.058,.066,.083),'rose',7,4)
    for p in (shell,canopy,detail,signal):p.build()
    return m

def landing():
    m=vessel('Landing',(7.41,-.065,-3.29),'#485e63','#354857','#7f9798')
    pad=m.part('Pipit • painted rooftop landing disc')
    # Separate rings in one surface, sharing the paint boundaries.
    def pt(i,r):return (r*sin(TAU*i/32),-.035,-r*cos(TAU*i/32))
    for i in range(32):
        j=i+1
        for r,a,col in [(5.29,5.56,'stripe'),(5.56,6.183,'paint'),(6.183,6.32,'shadow')]:
            pad.face([pt(i,r),pt(i,a),pt(j,a),pt(j,r)],col,(0,1,0))
        pad.face([(0,-.035,0),pt(i,5.29),pt(j,5.29)],'paint',(0,1,0))
    for x,z,w,d in [(-1.137,0,.374,3.57),(1.137,0,.374,3.57),(0,0,1.9,.374)]:
        pad.face([(x+u*w,-.015,z+v*d) for u,v in [(-.5,-.5),(-.5,.5),(.5,.5),(.5,-.5)]],'ivory')
    pad.build()


def instrument():
    # Unit radius. The printed divisions, jewel, bezel and pointer can be
    # instanced independently on the two craft, close to a pilot's eye.
    m=vessel('Gauge',(0,0,0),'#242f3a','#11202a','#606f75')
    p=m.part('Gull and Skipper • black face')
    q=m.part('Gull and Skipper • luminous graduations',4)
    needle=m.part('Gull and Skipper • painted pointer',4,'sweep')
    def xy(r,a,z):return (r*sin(a),r*cos(a),z)
    p.face([xy(.974,-i*TAU/24,.027) for i in range(24)],'ink',(0,0,1))
    for i in range(16):
        t=(i/15-.5)*4.617
        r=.59 if not i%3 else .687
        q.face([xy(r,t-.035,.082),xy(.85,t-.022,.082),
                xy(.85,t+.022,.082),xy(r,t+.035,.082)],
               'rose' if i>12 else 'dial',(0,0,1))
    q.face([(-.26,-.43,.08),(.26,-.43,.08),(.29,-.36,.08),(-.29,-.36,.08)],'metal',(0,0,1))
    needle.face([(-.068,-.196,.128),(.068,-.196,.128),(.023,.79,.128),(-.023,.79,.128)],'stripe',(0,0,1))
    q.face([xy(.141,-i*TAU/7,.18) for i in range(7)],'ivory',(0,0,1))
    for piece in (p,q,needle):piece.build()


def animate(obj,pivot,axis,turns):
    # Export happens before the preview animation. The game rotates the
    # indexed parts about these same spindle axes at the live engine speed.
    shift=Vector(xyz(pivot))
    for vert in obj.data.vertices:vert.co-=shift
    obj.location+=shift
    obj.rotation_euler[axis]=0
    obj.keyframe_insert('rotation_euler',index=axis,frame=1)
    obj.rotation_euler[axis]=TAU*turns
    obj.keyframe_insert('rotation_euler',index=axis,frame=121)
    for curve in obj.animation_data.action.fcurves:
        for k in curve.keyframe_points:k.interpolation='LINEAR'


def build():
    clear()
    for fn in (launch,skipper,pipit):
        fn()
        fn(True)
    landing()
    instrument()
    for model in models.values():
        for ob in model.objects:
            for poly in ob.data.polygons:poly.use_smooth=False
            for mat in ob.data.materials:
                if 'window' in mat.name and ob['joint']==38:
                    bsdf=mat.node_tree.nodes['Principled BSDF']
                    bsdf.inputs['Alpha'].default_value=.47
                    bsdf.inputs['Roughness'].default_value=.18
                    mat.diffuse_color=(*mat.diffuse_color[:3],.46)
        slots={m.name.split(' / ')[1] for o in model.objects for m in o.data.materials}
        model.palette={c:model.palette[c] for c in sorted(slots)}
    export(models.values(),'studio-harbor.js')
    for name,m in models.items():
        if name.endswith('Lo') or name=='Gauge':m.collection.hide_render=m.collection.hide_viewport=True
        for obj in m.objects:
            if obj['joint']==20:animate(obj,(0,2.16,-3.198),1,-11)
            if obj['variants']=='rotor':animate(obj,(0,2.93,-.27),2,-7)
            if obj['variants']=='fan':animate(obj,(-.221,2.62,6.27),0,-14)
    from actors import studio
    cam,orient=studio()
    sc=bpy.context.scene
    sc.frame_end=120
    sc.frame_set(1)
    sc.render.fps=24
    sc.render.resolution_x=1616
    sc.render.resolution_y=912
    cam.data.type='ORTHO'
    cam.data.ortho_scale=26.23
    cam.location=xyz((9.41,12.78,-22.47))
    orient(cam,(.86,1.003,.31))
    for lamp in [o for o in sc.objects if o.type=='LIGHT']:
        lamp.location*=7.55
        lamp.data.energy*=72
        lamp.data.size*=5.66
    bpy.data.objects['Backdrop'].location.z=-.136
    sc.view_settings.look='AgX - Medium High Contrast'
    sc.render.threads_mode='FIXED'
    sc.render.threads=int(os.environ.get('THREADS',2))
    out=Path(os.getenv('BLENDER_OUT','/tmp'))
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bayline-harbor.blend'),compress=True)
    if os.getenv('RENDER'):
        sc.render.filepath='/tmp/harbor-lineup.png'
        sc.cycles.samples=8
        sc.cycles.use_denoising=bool(os.getenv('DENOISE'))
        bpy.ops.render.render(write_still=True)


if __name__=='__main__':build()
