"""Animal sculpture for fresh water, the open ocean and coastal pools."""
from math import sin,cos,pi
from mathutils import Vector
from studio import section,TAU
from sculpt import tone
from anatomy import band

DARK='#262932'


def chelonian(m):
    sea=m.kind=='turtle'
    y=.059 if sea else .395
    width,height,length=(.68,.36,.885) if sea else (.668,.652,.927)
    amber='#756446' if sea else '#745642'
    olive='#566137' if sea else '#68543d'
    tan='#b79d63' if sea else '#9c8154'
    edge='#d9c897' if sea else '#ae986c'
    n=[8,12,24][m.level]
    rows=[]
    for fraction,h in [(.35,-.48),(.698,-.43),(.925,-.238),(1,-.044),(.988,.135),(.877,.427),
                       (.69,.746),(.408,.932),(.165,1.015)]:
        row=[]
        for i in range(n):
            a=i*TAU/n
            taper=1-(.262 if sea else .073)*max(0,-cos(a))
            pt=(width*fraction*taper*sin(a),y+height*h+.036*max(cos(a),0),-length*fraction*cos(a))
            row.append(pt)
        rows.append(row)
    if not m.medium:rows=rows[::2]
    if m.high:
        # Build the raised scutes as the actual shell. No backing polygons
        # share the edges of the plates or invert the normals of the crown.
        m.root.loft(rows[:4],lambda j,i:edge if j==2 else tan,False)
        m.root.face(rows[0],tan,(0,-1,0))
        crown=(0,y+height*1.09,.026)
        for i,a in enumerate(rows[-1]):
            m.root.face([a,rows[-1][(i+1)%n],crown],tone(amber,1.097),(0,1,0))
        for j in range(3,len(rows)-1):
            for i in range(n):
                k=(i+1)%n
                ring=[Vector(rows[j][i]),Vector(rows[j+1][i]),Vector(rows[j+1][k]),Vector(rows[j][k])]
                centre=sum(ring,Vector((0,0,0)))*.25
                normal=(centre-Vector((0,y,0))).normalized()
                top=[centre.lerp(pt,.891)+normal*.024 for pt in ring]
                stone=tone(amber,1.137) if (i+j)%4==1 else amber
                for u,p in enumerate(ring):
                    v=(u+1)%4
                    m.root.face([p,ring[v],top[v],top[u]],olive,normal)
                    m.root.face([top[u],top[v],centre+normal*.049],stone,normal)
    else:
        m.root.loft(rows,lambda j,i:edge if j==2 else tan if j<2 else amber if (i+j)%2 else olive)
    neck=m.joint('Neck',(0,y,.554),('head',.139,.28,1.33))
    hy=y+.179 if sea else .618
    m.pipe(neck,[(0,y,.479),(0,hy-.073,.783),(0,hy,.979)],[.219,.167,.139],tan)
    head=m.joint('Head',(0,hy,.979),('head',.103,.092),neck)
    m.torso(head,[(.879,hy,.125,.112),(.958,hy,.191,.178),(1.085,hy-.002,.198,.17),
                  (1.23,hy-.064,.143,.151),(1.313,hy-.083,.081,.094),(1.342,hy-.098,.027,.06)],
                 lambda i,a:band(a,edge,tan))
    for s in (-1,1):
        m.eye(head,(s*.164,hy+.043,1.141),.041,'#956c37',.74)
        if m.medium:
            m.pipe(head,[(0,hy-.138,1.338),(s*.092,hy-.138,1.287),(s*.161,hy-.111,1.171)],
                   [.008,.012,.006],DARK,True)
        for r in (-1,1):
            hip=(s*.367,y+.018,r*.494)
            phase=(1 if s*r>0 else -1)*1.57
            if sea:
                fin=m.joint('Flipper',hip,('flipper',s,1.712,1.41 if r>0 else .58))
                dx,dz=(1.289,.605) if r>0 else (.88,-.541)
                mask=[(.336,dz+.132),(.743,dz+.255),(dx,dz-.291),(dx*.998,dz-.567),
                      (dx*.718,dz-.513),(.479,dz-.216),(.384,dz-.183)]
                m.fin(fin,[(s*x,y-.026*x,z) for x,z in mask],(0,1,0),.116,tan,edge)
                if m.high:
                    for j,(x,z) in enumerate(mask[1:5]):
                        m.pipe(fin,[(s*x,y-.026*x,z),(s*mask[j+2][0],y-.026*mask[j+2][0],mask[j+2][1])],
                               [.025,.017],edge,True)
            else:
                leg=m.joint('Leg',hip,('shoulder',phase,r,.686))
                foot=(s*.535,.09,r*.671)
                m.pipe(leg,[hip,(s*.543,.274,r*.665),foot,(foot[0],.022,foot[2])],
                       [.178,.158,.128,.112],tan)
                if m.medium:
                    for i in (-1,0,1):
                        m.oval(leg,(foot[0]+i*.071,.051,foot[2]+.091-abs(i)*.016),
                               (.048,.033,.057),tone(edge,.77),small=True)
    m.pipe(m.root,[(0,y-.012,-.693),(.075,y-.061,-1.071)],[.094,.014],tan)


def alligator(m):
    coat='#4e6242'
    buff='#bcaf7e'
    m.torso(m.root,[(-1.057,.275,.124,.153),(-.85,.243,.298,.195),(-.648,.241,.374,.223),
            (-.331,.237,.419,.252),(-.036,.238,.421,.257),(.187,.231,.401,.248),
            (.496,.237,.353,.219),(.694,.249,.315,.203),(.823,.264,.264,.172)],
            lambda i,a:band(a,buff,coat))
    if m.medium:
        for i in range(-2 if m.high else -1,3 if m.high else 2):
            for j in range(13 if m.high else 7):
                u=j/(12 if m.high else 6)
                x=i*.106
                y=.483-.074*(2*u-1)**2-x*x*.944
                z=-.83+u*1.446
                m.fin(m.root,[(x-.063,y-.041,z-.059),(x+.063,y-.041,z-.059),
                           (x+.053,y-.018,z+.07),(x-.053,y-.018,z+.07)],
                      (0,1,0),.137 if i else .106,'#374332')
    head=m.joint('Head • turn',(0,.239,.601),('head',.051,.209,1.21))
    m.torso(head,[(.563,.262,.252,.122),(.863,.272,.317,.164),(1.118,.259,.301,.107),
            (1.405,.241,.23,.079),(1.76,.236,.21,.094),(1.897,.233,.172,.097),(1.928,.235,.136,.078)],coat)
    jaw=m.joint('Lower jaw',(0,.215,.845),('jaw',.141),head)
    m.torso(jaw,[(.757,.203,.263,.128),(1.077,.168,.271,.089),(1.606,.137,.205,.056),
                 (1.81,.146,.187,.058),(1.91,.163,.125,.039)],buff)
    for s in (-1,1):
        m.oval(head,(s*.188,.374,.991),(.111,.094,.152),coat,small=True)
        m.eye(head,(s*.231,.42,1.071),.042,'#c9952c',.968,True)
        if m.medium:
            m.oval(head,(.102*s,.324,1.782),(.046,.012,.066),DARK,small=True)
        if m.high:
            for i in range(12):
                x=.236-.005*i
                z=1.168+.058*i
                m.pipe(head,[(s*x,.225,z),(s*x,.135+.029*(i%2),z-.023)],[.016,.002],'#ece1c0',True)
        for r in (-1,1):
            p=(s*.23,.269,r*.524)
            leg=m.joint('Forearm',p,('shoulder',s*r*1.57,r,.581))
            end=(s*.553,.044,r*.542)
            m.pipe(leg,[p,(s*.49,.208,r*.42),end],[.124,.089,.061],coat)
            for j in (-1,0,1):
                x,y,z=end
                m.pipe(leg,[end,(x+.061*j,.026,z+.162-abs(j)*.03)],[.041,.009],coat,True)
    tail=m.root
    for j,(w,v) in enumerate(zip([.294,.243,.166,.111,.059],[.239,.154,.108,.064,.009])):
        p=(0,.213-.032*j,-.773-.281*j)
        tail=m.joint('Tail • wave',p,('stroke',j,1.47,.103),tail)
        m.pipe(tail,[(p[0],p[1],p[2]+.056),(p[0],p[1]-.036,p[2]-.304)],
               [(w,w*.808),(v,v*.869)],coat)
        if m.medium:
            x,y,z=p
            m.fin(tail,[(x,y+.46*w,z+.031),(x,y+w+.032,z-.04),
                        (x,y+w+.051,z-.303),(x,y+.314*v,z-.286)],(1,0,0),.037,'#3b4938')


def fish(m):
    k=m.kind
    shark=k in ('shark','hammerhead')
    hammer=k=='hammerhead'
    striped=k=='reef'
    sardine=k=='sardine'
    l,w,h,back,belly={
      'shark':(1.496,.394,.381,'#5d7988','#d4e1dc'),
      'hammerhead':(1.237,.369,.362,'#6e858a','#d4dcd1'),
      'reef':(.482,.161,.318,'#ec7f27','#ffbd52'),
      'sardine':(.388,.076,.106,'#347d93','#dfedf1')
    }[k]
    profile=[(-.59,.482,.61),(-.529,.596,.721),(-.4,.747,.832),(-.291,.851,.906),(-.136,.945,.971),
             (.006,.988,.994),(.153,1,1),(.289,.967,.955),(.397,.916,.892),(.492,.852,.832),
             (.586,.771,.742),(.699,.646,.601),(.816,.521,.421),(.917,.37,.275),(.981,.218,.131),(1,.056,.073)]
    if hammer:profile=profile[:-4]+[(.838,.51,.359),(.926,.297,.216)]
    if not m.high and not striped:profile=profile[::2]+profile[-1:]
    if not m.medium:profile=profile[:-1:2]+[profile[-1]]
    def paint(j,a):
        z=profile[j][0]
        if striped:
            if -.48<z<-.27 or .079<z<.291 or .496<z<.82:
                return '#fff0cb'
            if z in (-.529,-.291,.006,.289,.492,.816):
                return '#4b2b2b'
        if sardine:
            return '#c0d5db' if abs(sin(a))<.434 else band(a,belly,back)
        if not striped and -.092<sin(a)<.272:
            return '#95a9ab'
        return band(a,belly,back)
    m.torso(m.root,[(l*z,h*(.021-.079*z),w*rw,h*rh) for z,rw,rh in profile],paint,
            n=([4,6,12] if sardine else [5,9,15])[m.level])
    if hammer:
        # A continuous cephalofoil with the eyes at the outer ends.
        foil=[(-.904,.998,.113,.197),(-.81,1.073,.155,.228),(-.604,1.135,.137,.209),
              (-.34,1.106,.121,.189),(0,1.104,.197,.264),(.34,1.106,.121,.189),
              (.604,1.135,.137,.209),(.81,1.073,.155,.228),(.904,.998,.113,.197)]
        n=[4,8,14][m.level]
        rings=[[(x,-.014+cos(TAU*i/n)*ry,z+sin(TAU*i/n)*rz) for i in range(n)] for x,z,ry,rz in foil]
        m.root.loft(rings,lambda j,i:back if cos(TAU*(i+.5)/n)>-.227 else belly)
    crest='#e68735' if striped else back
    m.fin(m.root,[(0,h*.663,l*.447),(0,h*(1.77 if striped else 2.128 if shark else 1.589),-l*.108),
                  (0,h*1.167,-l*.133),(0,h*.789,-l*.371),(0,h*.36,-l*.187)],
          (1,0,0),w*.219,crest)
    for s in (-1,1):
        if hammer:m.eye(m.root,(s*.91,.031,1.085),.057,'#917555',.116)
        else:m.eye(m.root,(w*.564*s,.166*h,l*.715),h*(.106 if shark else .206 if sardine else .149),
                   '#b9994e' if not shark else '#528187',.311)
        fin=m.joint('Pectoral fin',(s*w*.633,-h*.253,.338*l),('flipper',s,2.89 if not shark else 1.728,.368 if shark else .944))
        if shark:
            shape=[(.64,-.24,.434),(1.179,-.287,.227),(2.557,-.476,-.276),(2.403,-.513,-.289),
                   (1.211,-.511,.011),(.521,-.526,.048)]
        else:
            shape=[(.664,.077,.47),(1.438,.066,.242),(1.85,-.315,-.124),(1.111,-.511,.115),(.661,-.216,.142)]
        m.fin(fin,[(s*w*x,h*y,l*z) for x,y,z in shape],(s*.28,1,0),h*.148,
              '#ffb741' if striped else back,belly)
        if shark and m.medium:
            for i in range(5):
                x=.876+i*.022
                z=.491-i*.043
                m.pipe(m.root,[(s*w*x,.23*h,l*z),(s*w*(x+.016),-.014*h,l*(z-.014)),
                               (s*w*(x-.09),-.369*h,l*(z-.006))],[.005,.011,.003],'#334652',True)
            m.pipe(m.root,[(0,-h*.564,l*(.748 if not hammer else .687)),
                           (s*w*.415,-h*.509,l*.711),(s*w*.68,-h*.414,l*.575)],
                   [.011,.014,.007],DARK,True)
    tail=m.root
    knots=[(-.551,.061,.539,.659),(-.78,.089,.312,.383),(-.983,.119,.205,.247),
           (-1.088,.129,.142,.179)]
    for i,(a,b) in enumerate(zip(knots,knots[1:])):
        z,y,r,v=a
        z0,y0,r0,v0=b
        p=(0,h*y,l*z)
        tail=m.joint('Caudal peduncle',p,('stroke',i,3.86 if sardine else 2.21 if shark else 3.16,.124 if shark else .219),tail)
        m.torso(tail,[(l*(z+.021),h*y,w*r,h*v),(l*(z0-.022),h*y0,w*r0,h*v0)],paint if sardine else lambda j,a:band(a,belly,back),
                n=[4,6,12][m.level])
    caudal=m.joint('Caudal fin',(0,h*.112,-l*1.069),('stroke',3,3.86 if sardine else 2.21 if shark else 3.16,.239),tail)
    for side in (-1,1):
        depth=1.68 if shark and side==1 else .941 if shark else 1.049
        outline=[(-.987,.161),(-1.171,.311),(-1.432,depth),(-1.423,.47*depth),
                 (-1.278,.041),(-1.075,-.058)]
        m.fin(caudal,[(0,(.116+side*y)*h,z*l) for z,y in outline],(1,0,0),w*.178,crest)


def ray(m):
    ink='#344856'
    bone='#c6d5ce'
    m.torso(m.root,[(-.81,.062,.117,.061),(-.459,.073,.29,.124),(.037,.072,.467,.201),
            (.479,.065,.436,.145),(.705,.102,.282,.131),(.907,.055,.15,.032)],lambda i,a:band(a,bone,ink))
    for s in (-1,1):
        m.eye(m.root,(.264*s,.202,.557),.057,'#9b7a52',.511,True)
        end=m.root
        points=[(.276,.727,-.698,.138),(.794,.404,-.628,.116),(1.252,.039,-.479,.081),
                (1.61,-.252,-.367,.028)]
        for i,(a,b) in enumerate(zip(points,points[1:])):
            link=m.joint('Wing • ripple',(a[0]*s,0,0),('mantle',s,i),end)
            rings=[]
            for j,(x,z0,z1,r) in enumerate((a,b)):
                x=x+(.05 if j else -.061)
                rings.append([(x*s,.047+r*cos(k*TAU/8),.5*(z0+z1)+.5*(z0-z1)*sin(k*TAU/8)) for k in range(8)])
            link.loft(rings,lambda j,k:ink if cos((k+.5)*TAU/8)>0 else bone)
            end=link
            if m.high:
                for j in range(4):
                    q=(j+1)/5
                    x=s*(a[0]*(1-q)+b[0]*q)
                    yy=a[3]*(1-q)+b[3]*q+.047
                    zz=.5*((a[1]+a[2])*(1-q)+(b[1]+b[2])*q)
                    m.oval(link,(x,yy,zz+.056*sin(i*3+j)),(.042,.012,.037),'#ccd8ce',small=True)
        m.pipe(m.root,[(s*.202,.052,.661),(s*.267,.036,.916),(s*.238,.071,1.109)],[.106,.072,.019],ink)
    tail=m.joint('Whip tail',(0,.073,-.589),('tail',1,1.574,.259))
    m.pipe(tail,[(0,.073,-.595),(.046,.034,-.951),(.095,-.019,-1.371),(.223,-.073,-2.042)],
           [.132,.064,.032,.006],ink)


def eel(m):
    shadow='#545336'
    cream='#c4b36a'
    body=m.root
    sizes=[.181,.186,.182,.175,.159,.142,.122,.102,.07,.042,.008]
    for j,(a,b) in enumerate(zip(sizes,sizes[1:])):
        z=.571-j*.205
        body=m.joint('Spine • %02d'%(j+1),(0,.014,z),('stroke',j,2.794,.109),body)
        def skin(i,u):
            if m.high and (sin(j*1.62+u*4.29+i*1.8)>.619):return cream
            return band(u,'#807e46' if j%2 else '#97935a',shadow)
        m.torso(body,[(z-.223,.019,b*.84,b),(z-.079,.011,a*.846,a),(z+.018,.011,a*.839,a)],
                 skin,n=[4,6,12][m.level])
        if m.medium:
            m.fin(body,[(0,a*.83,z+.009),(0,a*1.336,z),(0,b*1.571,z-.195),(0,b*.844,z-.229)],
                  (1,0,0),.023,'#918448')
    face=m.joint('Head',(0,0,.561),('head',.081,.123,1.1))
    m.torso(face,[(.466,.001,.123,.148),(.612,.019,.159,.172),(.76,.043,.168,.152),
            (.908,.074,.131,.105),(1.059,.086,.087,.061),(1.118,.071,.046,.047)],'#797338')
    jaw=m.joint('Lower jaw',(0,0,.747),('jaw',.581),face)
    m.pipe(jaw,[(0,-.03,.67),(0,-.073,.813),(0,-.042,1.08)],
           [(.137,.106),(.112,.074),(.063,.027)],'#9b8e54')
    for s in (-1,1):
        m.eye(face,(s*.127,.128,.862),.043,'#d9c456',.65)
        if m.medium:
            m.pipe(face,[(s*.041,.12,1.042),(s*.087,.147,1.109)],[.019,.006],shadow,True)


def seahorse(m):
    gold='#e6a13d'
    amber='#bf6726'
    bone='#f4ce7a'
    m.root.loft([section(0,y,z,w,d,[6,9,16][m.level]) for y,z,w,d in [
        (-.221,.018,.067,.083),(-.171,.044,.099,.132),(-.066,.062,.157,.173),
        (.054,.031,.182,.198),(.179,.014,.144,.211),(.244,-.017,.134,.153),
        (.328,-.058,.107,.102),(.417,-.069,.091,.086),(.475,-.038,.097,.104)]],
        lambda i,j:gold if i%2 else '#d28a3f')
    if m.medium:
        for i in range(7):
            y=-.14+i*.083
            z=-.09-.097*sin(i*.38)
            m.fin(m.root,[(0,y,z+.068),(0,y+.034,z-.068),(0,y+.067,z-.041),(0,y+.099,z+.064)],(1,0,0),.053,amber)
    head=m.joint('Head',(0,.412,-.068),('head',.194,.235,1.628))
    m.torso(head,[(-.172,.518,.031,.07),(-.094,.557,.101,.119),(.037,.559,.142,.147),
            (.14,.536,.101,.085),(.237,.503,.051,.056),(.371,.461,.058,.055),(.389,.468,.043,.051)],gold)
    for s in (-1,1):
        m.eye(head,(s*.114,.593,.078),.039,'#aa631f',.64)
        m.pipe(head,[(s*.063,.629,.019),(s*.098,.716,-.04),(s*.088,.76,-.074)],[.059,.037,.011],amber,True)
        flap=m.joint('Pectoral fin',(s*.089,.282,-.089),('flipper',s,7.18,.794))
        m.fin(flap,[(s*.078,.34,-.067),(s*.183,.312,-.154),(s*.19,.202,-.227),(s*.086,.219,-.126)],(s,0,0),.021,bone)
    # Four independently rotating sections retain the curl at rest.
    parent=m.root
    knots=[(0,-.189,.02),(0,-.352,.049),(0,-.467,.147),(0,-.486,.268),(0,-.433,.354),
           (0,-.369,.352),(0,-.332,.292),(0,-.347,.233),(0,-.39,.231)]
    for j in range(4):
        start=j*2
        section_tail=m.joint('Curled tail',knots[start],('tendril',.68,j,.44),parent)
        radii=[.07-.0074*(start+i) for i in range(3)]
        m.pipe(section_tail,knots[start:start+3],radii,gold if j%2 else amber)
        parent=section_tail


def octopus(m):
    red='#b15038'
    blush='#d37c61'
    ivory='#efd0a4'
    m.oval(m.root,(0,.375,.097),(.347,.29,.337),red)
    dome=m.joint('Mantle',(0,.46,-.026),('breathe',.16,.837))
    m.oval(dome,(0,.677,-.117),(.381,.462,.426),'#c26742')
    for s in (-1,1):
        m.oval(m.root,(s*.244,.541,.282),(.151,.147,.142),red,small=True)
        m.eye(m.root,(s*.314,.549,.383),.074,'#e09638',1.028)
    for i in range(8):
        phase=i*TAU/8
        def at(r,y,k):
            a=phase+k
            return Vector((r*cos(a),y,r*sin(a)))
        turn=.311+.092*sin(i*4.017)
        knots=[at(.157,.358,0),at(.398,.237,.018),at(.692,.192,.117),at(.863,.171,.226),
               at(.985,.203,turn),at(1.076,.261,turn+.112),at(1.084,.338,turn+.169)]
        radii=[.182,.147,.119,.081,.059,.035,.008]
        parent=m.root
        for j in range(3):
            pivot=2*j
            part=m.joint('Arm %02d • %02d'%(i+1,j+1),knots[pivot],('arm',phase,j),parent)
            points=list(knots[pivot:pivot+3])
            points[0]=points[0].lerp(points[1],-.103)
            if j<2:points[2]=points[2].lerp(points[1],-.122)
            r=radii[pivot:pivot+3]
            color=red if not j else blush
            if m.medium:
                m.pipe(part,points,r,color)
            else:
                m.pipe(part,[points[0],points[-1]],[r[0],r[-1]],color)
            if m.high and j!=2:
                for u in [0,.68,1.31,1.71]:
                    t=int(u)
                    base=points[t].lerp(points[t+1],u-t)
                    size=r[t]+(r[t+1]-r[t])*(u-t)
                    a=phase+j*.169
                    seat=base+Vector((-.647*size*sin(a),-.721*size,.647*size*cos(a)))
                    part.oval(seat,(.33*size,.275*size,.34*size),ivory,5,3)
            parent=part


def jelly(m):
    rose='#dd91b0'
    white='#ffe6d9'
    mauve='#b1659f'
    # Split the scalloped skirt into overlapping lobes. All are driven by
    # the same 2.6-radian bell pulse with a slight wave around the rim.
    m.root.loft([section(0,y,0,r,r,[7,12,22][m.level]) for y,r in [
        (.115,.285),(.214,.424),(.312,.411),(.391,.361),(.485,.24),(.541,.066)]],
        lambda i,j:[mauve,rose,'#ecadc4','#f4bcce','#fdd7cf'][i])
    for j in range(8):
        a=j*TAU/8
        def radial(r,y,u=0):
            return Vector((r*cos(a+u),y,r*sin(a+u)))
        lobe=m.joint('Bell • lobe',radial(.29,.28),('bell',a))
        ring=[radial(.318,.336,-.43),radial(.319,.354,.422),radial(.448,.219,.444),
              radial(.482,.139,.387),radial(.488,.113,0),radial(.49,.156,-.407),radial(.451,.223,-.451)]
        m.fin(lobe,ring,(cos(a),.068,sin(a)),.104,'#edafbf',mauve)
        if m.high:
            m.pipe(lobe,ring[3:6],[.013,.022,.016],white,True)
        parent=lobe
        length=.31+.065*sin(a*2.316)
        for i in range(3):
            p=radial(.28-.022*i,.192-length*i,.126*i)
            q=radial(.28-.022*(i+1),.192-length*(i+1),.126*(i+1))
            r=.039-.011*i
            link=m.joint('Oral arm',p,('tendril',a,i,1.053),parent)
            if m.high:
                wave=[p.lerp(q,u/5)+radial(.044*cos(a*2+pi*(i+u/5)),0,.073) for u in range(6)]
                link.pipe(wave,[r*v for v in (.97,1.23,1.307,.914,.75,.636)],rose if j%2 else white,6)
                link.pipe([v+radial(.065,0) for v in wave],[.006,.005,.004,.004,.004,.003],mauve,4)
            else:
                link.pipe([p,q],[r,r*.433],rose if j%2 else white,3)
            parent=link


def nautilus(m):
    cream='#f5dcc0'
    red='#aa5332'
    shell=m.root
    rings=[]
    n=[10,22,48][m.level]
    for j in range(n+1):
        t=j/n
        a=-pi/2+(1-t)*TAU*1.352
        r=.038+.217*t*t
        k=.044+.166*t*t
        centre=Vector((0,.175+sin(a)*r,-.094-cos(a)*r+.193*t**4))
        width=[4,7,12][m.level]
        rings.append([centre+Vector((k*sin(i*TAU/width),k*sin(a)*cos(i*TAU/width),
                                      -k*cos(a)*cos(i*TAU/width))) for i in range(width)])
    shell.loft(rings,lambda j,i:red if (j+(i%3==0))%4==1 and j<n-2 else cream)
    if m.medium:
        m.pipe(shell,[(0,.067,.019),(0,-.062,.201)],[.171,.161],'#c56c49')
    face=m.joint('Hood',(0,.044,.073),('breathe',.341,.94))
    m.oval(face,(0,-.033,.222),(.184,.148,.201),'#f5d4b6')
    for s in (-1,1):
        m.eye(face,(s*.142,-.026,.318),.048,'#956647',.748)
    for i in range(9):
        u=TAU*i/9
        p=(.086*cos(u),-.049+.063*sin(u),.322)
        arm=m.joint('Tentacle',p,('tendril',u,0,1.469),face)
        m.pipe(arm,[p,(.084*cos(u),-.074+.103*sin(u),.447),
                   (.162*cos(u+.13),-.167+.128*sin(u+.13),.564)],
               [.026,.023,.006],'#c7967a' if i%2 else '#f2dabc',True)


def horseshoe(m):
    tan='#846851'
    brown='#574b43'
    n=[7,12,22][m.level]
    m.root.loft([section(0,y,z,rw,rd,n) for z,y,rw,rd in [(.125,.027,.257,.322),
             (.138,.063,.473,.448),(.139,.11,.455,.433),(.189,.199,.346,.338),
             (.171,.266,.211,.219),(.143,.294,.084,.076)]],
             lambda i,j:brown if i<2 else tan if j%4 else '#785b41')
    body=m.joint('Abdomen',(0,.101,-.134),('breathe',.2,.754))
    m.oval(body,(0,.108,-.293),(.269,.111,.286),brown)
    for s in (-1,1):
        if m.medium:
            for i in range(5):
                x=.225-.023*i
                z=-.203-.073*i
                m.fin(body,[(s*x,.086,z+.048),(s*(x+.127),.104,z-.079),(s*(x-.076),.081,z-.054)],
                      (0,1,0),.026,'#756453')
        m.eye(m.root,(s*.257,.224,.262),.025,'#473f33',.177,True)
        for i in range(5):
            z=.187-.088*i
            p=(s*.189,.097,z)
            leg=m.joint('Walking leg',p,('scuttle',s,i))
            m.pipe(leg,[p,(s*.317,.077,z-.017),(s*.381,.038,z+.036)],
                   [.031,.023,.006],brown,True)
    tail=m.joint('Telson',(0,.106,-.447),('tail',0,1.11,.487),body)
    m.pipe(tail,[(0,.103,-.43),(.027,.111,-.746),(.066,.155,-1.202)],
           [.054,.041,.005],tan)
