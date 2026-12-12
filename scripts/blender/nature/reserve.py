"""Savanna, rain garden and rookery sculpture for Sundown Wildlife Park."""
from math import sin,cos,pi
from mathutils import Vector
from anatomy import band
from studio import TAU,blend,section
from sculpt import tone

# Shoulder height, half width and length, chest height, coat and underbelly.
MEASUREMENTS={
    'giraffe':(2.04,.51,1.12,.61,'#eeb969','#f6dca7'),
    'elephant':(1.71,.88,1.62,.94,'#858b8c','#868585'),
    'rhino':(1.38,.82,1.47,.77,'#888884','#7d7a75'),
    'zebra':(1.35,.475,1.05,.54,'#dad2bf','#f1e4d4'),
    'okapi':(1.42,.49,1.06,.56,'#673e32','#8d5942'),
    'ibex':(1.04,.36,.84,.428,'#b4946e','#e4cdb1'),
    'capybara':(.512,.35,.64,.355,'#9e7049','#c59a6a'),
    'tapir':(.866,.509,.916,.535,'#393842','#49454a'),
    'otter':(.473,.294,.731,.293,'#74503d','#b3805d')
}
HOOVES={'giraffe','zebra','okapi','ibex'}
THICK={'rhino','elephant'}
DARK='#272332'


def stripe(kind):
    return '#251f28' if kind=='zebra' else '#e8d6a9' if kind=='okapi' else '#9e592b'


def barrel(m,h,w,d,v,coat,bib):
    k=m.kind
    cat=k=='otter'
    # Rump, loin, rib cage and withers are deliberately asymmetric.
    profile=[(-1,.041,.108,.105),(-.929,.032,.532,.571),(-.81,.027,.814,.86),
             (-.62,.036,.97,1.051),(-.39,.01,.981,.995),(-.11,-.041,.99,.978),
             (.18,-.03,.984,1.04),(.385,.029,.986,1.103),(.65,.084,.896,1.096),
             (.813,.072,.733,.91),(.944,.114,.38,.69),(1,.146,.084,.225)]
    tilt=.43 if k=='giraffe' else -.183 if k=='tapir' else .245 if k=='okapi' else -.07 if cat else 0
    if not m.medium:
        profile=profile[::3]+profile[-1:]
    elif not m.high:
        profile=[profile[i] for i in (0,2,3,5,7,8,10,11)]
    pattern=k in ('zebra','giraffe','okapi')
    density=3 if m.high and pattern else 2 if m.high and k=='tapir' else 1
    if density>1:
        profile=[tuple(p+(q-p)*j/density for p,q in zip(a,b)) for a,b in zip(profile,profile[1:])
                 for j in range(density)]+[profile[-1]]
    n=([5,9,24] if pattern else [5,8,16])[m.level]
    rings=[]
    for j,(z,y,r,thick) in enumerate(profile):
        row=[]
        for i in range(n):
            a=TAU*i/n
            u=sin(a)
            X=w*r*cos(a)*(.956+.058*u)
            Y=h+v*(y-thick*u+tilt*z)
            Z=d*z
            if pattern and m.medium:
                Z+=d*.081*thick*(.6*cos(j*.6+a*2)+u*(.42+z*.8))
                if k=='giraffe':
                    Y+=v*.046*thick*cos(j*1.27-a*3.1)
            if k=='rhino' and z>.267:
                Y+=v*max(0,-u)*.19
            row.append((X,Y,Z))
        rings.append(row)

    def paint(j,i):
        z=(profile[j][0]+profile[j+1][0])/2
        a=TAU*(i+.5)/n
        if k=='tapir' and -.78<z<.231+.11*sin(a):
            return '#c6c3bc'
        if sin(a)>.76 and k not in THICK:
            return bib
        if k=='giraffe':
            if not m.high:
                return stripe(k) if (j%3 and i%3) else coat
            ix=(j+int(cos(a*5+j*.41)*1.22))%5
            iy=(i+int(sin(j*1.07+a)*1.08))%4
            if ix!=0 and iy!=0:
                return '#95522e' if (i+j)//6%2 else '#a4602d'
        if k=='zebra':
            if j%2==1 or (m.high and sin(a)>.54 and j%5==1):
                return stripe(k)
        if k=='okapi' and z<-.716 and i%2==1:
            return stripe(k)
        if k=='rhino' and m.high and j in (2,7):
            return '#777673'
        return tone(coat,1.07) if sin(a)<-.54 else coat
    m.root.loft(rings,paint)


def leg(m,x,h,z,r,s,end,coat):
    k=m.kind
    thick=k in THICK
    paw=k in ('capybara','otter')
    phase=pi*(s>0)+(.49 if end<0 else 0)+pi*(end>0)
    power=.61 if thick else .94 if k in HOOVES else 1.15
    limb=('Left' if s<0 else 'Right')+(' hind' if end<0 else ' front')
    base=(x,h,z)
    knee=(x*1.079,h*.562,z+(.08 if thick else .094)*end)
    ankle=(x*1.14,h*.179,z-.074*end)
    radius=r*(.761 if thick else .612)
    upper=m.joint(limb+' • shoulder',base,('shoulder',phase,end,power))
    lower=m.joint(limb+' • knee',knee,('knee',phase,end,power),upper)
    foot=m.joint(limb+' • foot',ankle,('paw',phase,end,power),lower)
    low=r*(.736 if thick else .404 if k in HOOVES else .497)
    n=[3,5,11][m.level]
    pigment=stripe(k)
    def hide(i,j):
        if k=='zebra' and i%2==1 or k=='okapi' and i%2==0:
            return pigment
        if k=='giraffe' and (i*2+j+1)%4:
            return pigment
        return coat
    if m.high:
        upper.pipe([base,(x*1.01,h*.932,z),(x*1.025,h*.813,z+.018*end),
                    (x*1.072,h*.686,z+.099*end),knee,(knee[0],h*.514,knee[2])],
                   [r*.89,r*1.176,r*1.086,r*.878,radius,radius*.732],hide,n)
        lower.pipe([(knee[0],h*.615,knee[2]),knee,blend(knee,ankle,.299),blend(knee,ankle,.81),
                    ankle,(ankle[0],ankle[1]-.18*low,ankle[2])],
                   [radius*.7,radius*1.097,radius*.91,low*.944,low*1.26,low*.721],hide,n)
    elif m.medium:
        upper.pipe([base,(x*1.028,h*.859,z+.012*end),knee],
                   [r*.935,r*1.132,radius],hide,n)
        lower.pipe([knee,blend(knee,ankle,.49),ankle],[radius*1.076,radius*.77,low*1.171],hide,n)
    else:
        upper.pipe([base,knee],[r,radius],coat,n)
        lower.pipe([knee,ankle],[radius,low],coat,n)
    dark='#4b3933' if k in HOOVES else tone(coat,.67)
    sole=h*.167
    pad=low*(1.21 if k in HOOVES else 1.35)
    length=pad*(1.14 if thick else 1.61)
    if m.medium:
        rings=[section(ankle[0],y,ankle[2]+f*length,rw*pad,rd*length,n,power=.78)
               for y,f,rw,rd in [(.013,.219,.896,.933),(.044,.261,1,.987),
                                 (sole*.681+.018,.048,.878,.772),(h*.199,0,.655,.449)]]
        foot.loft(rings if m.high else rings[::2]+rings[-1:],lambda i,j:dark if i<(2 if m.high else 1) else coat)
        if m.high and k not in HOOVES:
            for j in (-1,0,1):
                m.oval(foot,(ankle[0]+j*pad*.473,.026+pad*.108,ankle[2]+length*(1.171-.134*abs(j))),
                       (pad*.23,pad*.172,length*.132),'#b6ac96' if thick else '#48362e',small=True)
    else:
        foot.loft([section(ankle[0],.012,ankle[2]+.217*length,pad,length,n),
                   section(*ankle,low,low,n)],dark)


def tail(m,h,d,coat):
    k=m.kind
    if k=='capybara':return
    tip=('#2c2527' if k in HOOVES else '#514a44')
    a=(0,h*1.152,-.797*d)
    b=(.012,h*.816,-1.116*d)
    c=(.074,h*.49,-1.192*d)
    end=(.046,h*.376,-1.131*d)
    r=.059
    if k=='otter':
        a=(0,h*.91,-.75*d)
        b=(.076,h*.425,-1.399*d)
        c=(.177,h*.29,-1.782*d)
        end=(.246,h*.32,-2.015*d)
        r=.156
    elif k in ('ibex','tapir'):
        b=(.02,h*1.09,-1.1*d)
        c=(.053,h*1.02,-1.198*d)
        end=(.038,h,-1.245*d)
        r=.078
    root=m.joint('Tail • root',a,('tail',0,1.714,1))
    swing=m.joint('Tail • tip',b,('tail',1,1.714,.812),root)
    m.pipe(root,[a,blend(a,b,.58),b],[r*1.24,r,r*.701],coat)
    m.pipe(swing,[b,c,end],[r*.703,r*(.5 if k=='otter' else 1.17),.009],coat if k=='otter' else tip)


def ear(m,base,size,s,paint,parent):
    q=Vector(base)
    part=m.joint('Pinna',q,('ear',s,.163),parent)
    mid=q+Vector((s*.55,.53,-.19))*size
    ring=[q+size*Vector((s*i,j,k)) for i,j,k in [(-.12,.034,.046),(.121,.613,.095),
          (.624,.996,-.17),(1.006,1.017,-.31),(1.072,.681,-.387),(.798,.187,-.22),(.287,-.097,.061)]]
    if m.kind in ('capybara','otter'):
        ring=[q+size*Vector((s*i,j,k)) for i,j,k in [(-.072,.12,.005),(-.069,.552,-.035),
              (.082,.888,-.124),(.369,1.024,-.173),(.727,.975,-.148),(.972,.653,-.146),
              (.956,.325,-.096),(.661,.021,.041),(.292,-.098,.018)]]
    if not m.medium:
        m.fin(part,ring[::2],(s*.27,0,1),size*.125,paint)
        return
    inside=[mid.lerp(pt,.723)+Vector((0,0,.062*size)) for pt in ring]
    for i,a in enumerate(ring):
        j=(i+1)%len(ring)
        part.face([a,ring[j],inside[j],inside[i]],tone(paint,1.178),(s,0,1))
        part.face([mid,inside[i],inside[j]],'#aa7563',(s,0,1))
        part.face([a,mid-Vector((0,0,.184*size)),ring[j]],paint,(s,0,-1))


def ungulate(m,h,w,d,coat):
    k=m.kind
    giraffe=k=='giraffe'
    equine=k in ('okapi','zebra')
    # Height, upper skull depth and muzzle slope vary with the species.
    y,z,r,b,depth={
      'giraffe':(4.32,1.482,.225,.239,.611),'okapi':(2.31,1.172,.183,.228,.492),
      'zebra':(2.089,1.136,.203,.263,.586),'ibex':(1.681,.866,.165,.185,.387),
      'rhino':(1.402,1.571,.434,.473,.868),'capybara':(.683,.611,.228,.191,.372),
      'tapir':(1.129,.984,.307,.293,.543),'otter':(.622,.63,.263,.214,.308)
    }[k]
    start=(0,h*1.009,d*.48)
    lean=m.joint('Neck • reach',start,('head',.081 if giraffe else .139,.121,.81))
    pivot=(0,y,z-.207*depth)
    face=m.joint('Head • look',pivot,('head',.11,.176,1.38),lean)
    n=[4,7,14][m.level]
    neck=coat if k!='okapi' else '#775345'
    def mark(i,j):
        if giraffe and (j+i//2)%3 and i%3:return stripe(k)
        if k=='zebra' and i%2==1:return stripe(k)
        return neck
    steps=(14 if giraffe else 10) if m.high else 4 if m.medium else 2
    path=[];radii=[]
    for i in range(steps+1):
        u=i/steps
        neckRadius=w*(.747-u*.429) if k in HOOVES else w*(.858-u*.252)
        path.append((0,start[1]+(y-start[1])*u,start[2]+(pivot[2]-start[2])*u-.082*sin(pi*u)))
        radii.append((neckRadius,neckRadius*(1.274 if equine else 1)))
    lean.pipe(path,radii,mark,n)
    if m.medium and k in HOOVES:
        # The ridge follows the actual rear profile of the neck.
        mane='#40312c' if k!='giraffe' else '#804320'
        for i in range(steps):
            a,bp=path[i],path[i+1]
            def back(pt,width,f):return Vector((0,pt[1]+.029*f,pt[2]-width*f))
            aa,ab=back(a,radii[i][1],.78),back(bp,radii[i+1][1],.78)
            cc,cd=back(bp,radii[i+1][1],1.38),back(a,radii[i][1],1.38)
            m.fin(lean,[aa,ab,cc,cd],(1,0,0),.049,mane if k!='zebra' or i%2 else '#ebe3c8')
    slope=.902 if equine or k=='rhino' else .276 if k=='otter' else .529 if giraffe else .398
    profile=[(-.709,-.017,.14,.156),(-.556,.012,.702,.739),(-.231,.009,.99,1.049),
             (.038,.008,1.017,1.028),(.315,-.063,.873,.838),(.564,-.157,.697,.683),
             (.751,-.132,.722,.692),(.896,-.137,.704,.561),(.993,-.13,.496,.426),(1.042,-.126,.173,.237)]
    if k=='capybara':
        profile=[(-.81,.018,.219,.291),(-.64,.103,.724,.808),(-.269,.13,.958,1.024),
                 (.042,.091,1.012,1.027),(.289,.056,1.001,.978),(.466,.043,.965,.963),
                 (.743,-.003,.949,.917),(.917,-.041,.874,.843),(.977,-.027,.661,.709),(1,-.036,.453,.58)]
    if not m.medium:profile=profile[::3]
    elif not m.high:profile=[profile[i] for i in (0,2,3,5,7,9)]
    muzzle='#594439' if giraffe else '#60524c' if k=='okapi' else '#29262c' if k=='zebra' else tone(coat,.874)
    if k=='otter':muzzle='#d4b088'
    if k=='capybara':muzzle='#815435'
    def facial(j,a):
        u=profile[j][0]
        if u>=.564:return muzzle
        if k=='okapi' and u>-.23:return '#d0b595'
        if k=='zebra' and j%2:return stripe(k)
        if sin(a)>.51:return tone(coat,1.19)
        return coat
    m.torso(face,[(z+depth*f,y+b*(e-slope*max(0,f)),r*rw,b*rh) for f,e,rw,rh in profile],facial)
    for s in (-1,1):
        ear(m,(r*.601*s,y+b*.57,z-depth*.219),r*(.685 if k in ('capybara','otter') else 1.276 if k=='okapi' else 1.016),s,coat,face)
        p=(r*.904*s,y+b*.18,z+.221*depth)
        if k=='capybara':
            p=(r*.935*s,y+b*.446,z+.226*depth)
            if m.medium:
                m.oval(face,(s*r*.449,y-b*.138,z+depth*.992),(r*.141,b*.105,depth*.057),'#2a2021',s*.27,True)
            if m.high:
                for i in range(4):
                    m.pipe(face,[(s*r*.814,y-b*(.57-i*.106),z+depth*.882),
                              (s*r*(1.23+.026*i),y-b*(.639-i*.127),z+depth*.929),
                              (s*r*1.527,y-b*(.786-i*.164),z+depth*.905)],[.0028,.0021,.0007],'#f2d9ba',True)
        m.eye(face,p,(.101 if k=='rhino' else .123 if k=='capybara' else .157)*r,'#b47a3b')
        if giraffe or k=='okapi':
            length=.296 if giraffe else .114
            m.pipe(face,[(r*.457*s,y+b*.76,z-.216*depth),(r*.581*s,y+b*.76+length,z-.278*depth)],
                   [.049,.041],tone(coat,.854))
            m.oval(face,(r*.581*s,y+b*.76+length,z-.278*depth),(.059,.064,.057),'#6d4332',small=True)
        if k=='ibex':
            horn=[(s*.088,y+.134,z),(s*.179,y+.394,z-.034),(s*.227,y+.649,z-.206),
                  (s*.276,y+.784,z-.427),(s*.301,y+.792,z-.618),(s*.321,y+.665,z-.811)]
            face.pipe(horn,[.090,.104,.094,.076,.051,.009],lambda i,j:'#6e5b42' if i%2 else '#534438',n)
            if m.high:
                for i,(a,bp) in enumerate(zip(horn[1:-2],horn[2:])):
                    face.pipe([a,blend(a,bp,.184)],[.114-i*.013,.111-i*.013],'#977e55',n)
        if m.high and k not in ('tapir','capybara'):
            m.oval(face,(s*r*.43,y-b*(.946*slope-.047),z+depth*.953),
                   (r*.136,b*.115,depth*.067),'#272229',s*.34,True)
            m.pipe(face,[(0,y-b*(slope+.285),z+depth*1.009),
                   (s*r*.449,y-b*(slope+.293),z+depth*.978),
                   (s*r*.681,y-b*(slope+.218),z+depth*.823),
                   (s*r*.656,y-b*(slope+.053),z+depth*.543)],
                  [b*.029,b*.034,b*.026,b*.021],DARK,True)
    if k=='ibex':
        m.pipe(face,[(0,y-.15,z+.126),(0,y-.301,z+.077),(0,y-.41,z-.072)],[.102,.073,.004],'#58442e')
    if k=='rhino':
        for j,(f,length) in enumerate([(.854,.622),(.412,.35)]):
            base=(0,y-b*(f*slope-.37),z+f*depth)
            m.pipe(face,[base,Vector(base)+Vector((0,.19,.016)),
                         Vector(base)+Vector((0,length*.71,.081)),Vector(base)+Vector((0,length,.17))],
                   [.169-j*.026,.136-j*.023,.078-j*.017,.007],'#d0b99b')
    if k=='tapir':
        base=(0,y-.022,z+.379)
        jaw=m.joint('Prehensile snout',base,('jaw',.371),face)
        m.pipe(jaw,[base,(0,y-.069,z+.54),(0,y-.146,z+.628),(0,y-.238,z+.637)],
               [(.171,.13),.116,.101,.089],'#444145')
        for s in [-1,1]:
            m.oval(jaw,(.044*s,y-.222,z+.711),(.024,.026,.022),'#24242a',small=True)
    if k=='otter':
        m.oval(face,(0,y+.008,z+depth*1.02),(.101,.061,.048),'#262123',small=True)
        if m.high:
            for s in [-1,1]:
                for i in range(4):
                    m.pipe(face,[(.096*s,y-.054+i*.018,z+.291),(.231*s,y-.078+i*.028,z+.317),
                             (.362*s,y-.073+i*.041,z+.292)],[.005,.004,.001],'#ffe7c7',True)


def elephant(m,h,w,d,coat):
    skull=m.joint('Head • sway',(0,2.01,1.04),('head',.076,.144,.776))
    m.torso(skull,[(.608,2.071,.247,.279),(.834,2.046,.569,.517),
            (1.075,2.061,.684,.691),(1.316,2.072,.648,.721),(1.524,2.074,.542,.626),
            (1.737,1.968,.319,.415),(1.793,1.917,.186,.25)],coat)
    for s in (-1,1):
        m.eye(skull,(s*.511,2.092,1.542),.059,'#a4572b',.84)
        lobe=m.joint('Ear • fan',(s*.404,2.306,1.109),('ear',s,.329),skull)
        edge=[(.389,2.526,1.178),(.69,2.702,1.241),(1.049,2.726,1.173),
              (1.417,2.514,.865),(1.446,2.196,.821),(1.326,1.983,.853),
              (1.109,1.599,.818),(.93,1.39,.976),(.773,1.508,1.075),(.526,1.83,1.31)]
        ring=[Vector((s*x,y,z)) for x,y,z in edge]
        centre=Vector((s*.869,2.208,1.179))
        pad=[centre.lerp(p,.855)+Vector((0,0,.039)) for p in ring]
        for j,p in enumerate(ring):
            k=(j+1)%len(ring)
            if m.medium:
                lobe.face([p,ring[k],pad[k],pad[j]],'#aaa6a4',(s,0,1))
                lobe.face([pad[j],pad[k],centre],'#9a8c8d' if k%3 else '#918385',(s,0,1))
            else:
                lobe.face([p,ring[k],centre],'#9b8e89',(s,0,1))
            lobe.face([p,centre-Vector((0,0,.188)),ring[k]],'#78777c',(s,0,-1))
        m.pipe(skull,[(s*.281,1.831,1.562),(s*.364,1.586,1.711),(s*.453,1.456,1.944),
                      (s*.537,1.431,2.151),(s*.587,1.476,2.298)],
               [.126,.101,.077,.047,.008],'#ede0c2')
        if m.high:
            m.pipe(skull,[(s*.587,2.129,1.419),(s*.548,2.168,1.522),(s*.442,2.132,1.624)],
                   [.028,.058,.024],'#6f7176')
    knots=[(0,2.135,1.573),(0,1.862,1.759),(-.01,1.504,1.89),(.008,1.112,1.944),
           (.063,.773,1.913),(.122,.586,2.061),(.182,.611,2.31)]
    radii=[.302,.24,.197,.160,.138,.11,.087]
    parent=skull
    for j,(a,b) in enumerate(zip(knots,knots[1:])):
        pivot=m.joint('Trunk • %02d'%(j+1),a,('trunk',j),parent)
        u,v=radii[j:j+2]
        if m.high:
            pivot.pipe([blend(a,b,q) for q in (-.157,.161,.208,.562,.606,.851,1.073)],
                    [u*1.031,u,.447*u+.512*v,v*1.056,v*.957,v,v*.938],
                    lambda i,k:'#737174' if i in (1,3) else coat,12)
        else:
            m.pipe(pivot,[blend(a,b,-.141),blend(a,b,1.047)],[u,v],coat)
        parent=pivot
    if m.high:
        for s in (-1,1):m.oval(parent,(.194+s*.035,.624,2.318-s*.017),(.025,.035,.027),'#423f43',small=True)


def mammal(m):
    h,w,d,v,coat,bib=MEASUREMENTS[m.kind]
    barrel(m,h,w,d,v,coat,bib)
    k=m.kind
    for s in (-1,1):
        for end in (-1,1):
            r=w*(.368 if k in THICK else .334 if k in HOOVES else .397)
            leg(m,w*.563*s,h*(1.011+end*(.067 if k=='giraffe' else .024)),end*d*.577,r,s,end,coat)
    if k=='elephant':elephant(m,h,w,d,coat)
    else:ungulate(m,h,w,d,coat)
    tail(m,h,d,coat)


def bird(m):
    k=m.kind
    flamingo=k=='flamingo'
    pelican=k=='pelican'
    macaw=k=='macaw'
    penguin=k=='penguin'
    y,w,v,d,coat,edge,chest={
      'flamingo':(1.026,.224,.269,.466,'#ff9d99','#ed5874','#ffd3bb'),
      'pelican':(.713,.334,.342,.716,'#e2d9c9','#6d7373','#fff1cf'),
      'macaw':(.418,.196,.275,.295,'#d83c2e','#b6252b','#ed5630'),
      'penguin':(.624,.297,.537,.322,'#293343','#27303d','#fbefd4')
    }[k]
    def plumage(i,a):
        if penguin:
            return chest if i>=4 and sin(a)>-.81 else coat
        return band(a,chest,coat)
    m.torso(m.root,[(d*f,y+v*o,w*u,v*r) for f,o,u,r in [
        (-1.33,.29,.086,.087),(-.914,.193,.412,.373),(-.742,.167,.664,.664),(-.44,.126,.921,.893),
        (-.066,.011,.998,.992),(.288,-.042,.992,.997),(.533,-.115,.874,.889),
        (.783,-.043,.627,.693),(.953,.089,.406,.418),(1.067,.088,.133,.18)]],plumage)
    if macaw:
        trunk=m.joint('Long tail',(0,.376,-.151),('tail',0,1.22,.43))
        for j in range(-4 if m.high else -2,5 if m.high else 3):
            x=j*.032
            length=.76-.061*abs(j)
            m.fin(trunk,[(x-.051,.46,-.13),(x-.026,.33-length*.33,-length),
                        (x,.304-length*.34,-length-.045),(x+.037,.31-length*.32,-length*.946),
                        (x+.063,.432,-.137)],(0,1,0),.041,
                  '#1b579e' if abs(j)>1 else '#d13d34')
    # S-curves for the waders, and a short, heavier neck for a diving bird.
    knots={
      'flamingo':[(0,1.106,.241),(0,1.279,.463),(0,1.497,.411),(0,1.616,.296),
                  (0,1.772,.293),(0,1.859,.42),(0,1.864,.562)],
      'pelican':[(0,.744,.28),(0,.978,.477),(0,1.067,.433),(0,1.271,.276),(0,1.341,.43)],
      'macaw':[(0,.572,.092),(0,.733,.177),(0,.806,.212)],
      'penguin':[(0,.93,-.061),(0,1.077,.061),(0,1.192,.131)]
    }[k]
    t=m.joint('Neck',knots[0],('head',.084,.18,1.1))
    m.pipe(t,knots,{'flamingo':[.121,.089,.066,.064,.064,.073,.081],'pelican':[.219,.194,.167,.131,.157],
                    'macaw':[.146,.13,.121],'penguin':[.208,.176,.153]}[k],coat)
    pivot=knots[-1]
    face=m.joint('Head',pivot,('head',.11,.221,1.67),t)
    x,hy,hz=pivot
    r=.149 if macaw else .129 if flamingo else .188 if penguin else .196
    m.oval(face,pivot,(r,r*.956,r*1.14),coat)
    for s in (-1,1):
        if macaw or penguin:
            m.oval(face,(r*.779*s,hy-.12*r,hz+.37*r),(.237*r,.589*r,.723*r),
                   '#f7ecce' if macaw else '#edbc62',s*.16,True)
        m.eye(face,(r*.832*s if not macaw and not penguin else r*.965*s,hy+r*.203,hz+.483*r),r*.176,
              '#8eb8cd' if macaw or pelican else '#f2b742',.571)
    if flamingo:
        m.pipe(face,[(0,hy,hz+.062),(0,hy-.026,hz+.179),(0,hy-.118,hz+.241),(0,hy-.205,hz+.256)],
               [(.066,.063),(.072,.092),(.059,.075),(.029,.026)],lambda i,j:'#f8d3c2' if i==0 else '#352a3b')
    elif macaw:
        m.pipe(face,[(0,hy+.018,hz+.095),(0,hy-.009,hz+.194),(0,hy-.094,hz+.246),(0,hy-.161,hz+.225)],
               [.093,.083,.05,.007],'#d5c8a3')
        chin=m.joint('Beak',pivot,('jaw',.22),face)
        m.pipe(chin,[(0,hy-.07,hz+.082),(0,hy-.105,hz+.167),(0,hy-.079,hz+.21)],
               [.057,.061,.029],'#242331')
    elif pelican:
        m.pipe(face,[(0,hy,hz+.095),(0,hy-.031,hz+.548),(0,hy-.083,hz+.981)],
               [(.117,.066),(.083,.033),(.027,.022)],'#c59a5c')
        jaw=m.joint('Throat pouch',pivot,('jaw',.136),face)
        m.pipe(jaw,[(0,hy-.07,hz+.087),(0,hy-.161,hz+.259),(0,hy-.226,hz+.441),
                    (0,hy-.172,hz+.689),(0,hy-.113,hz+.946)],
               [.083,(.124,.134),(.146,.121),(.076,.056),.014],'#d7a650')
    else:
        m.pipe(face,[(0,hy-.025,hz+.123),(0,hy-.043,hz+.262),(0,hy-.078,hz+.473)],
               [(.076,.077),(.061,.047),.007],'#e3ad59')
    for s in (-1,1):
        wing=m.joint('Wing',(w*.71*s,y+v*.501,d*.21),('flipper',s,3.73,1.81) if penguin else ('wing',s,.195 if macaw else .116))
        if penguin:
            m.fin(wing,[(s*.13,.869,.104),(s*.33,.877,.067),(s*.543,.623,-.121),
                        (s*.657,.301,-.381),(s*.462,.423,-.343),(s*.185,.674,-.186)],
                  (s,0,.36),.073,coat,'#b4b4b0')
        else:
            m.oval(wing,(s*w*.803,y+v*.181,-d*.18),(w*.34,v*.78,d*.931),edge)
            count=[3,6,11][m.level]
            for j in range(count):
                u=j/(count-1)
                a=(s*w*(.93+.29*sin(u*pi)),y+(.437-.66*u)*v,(.459-1.108*u)*d)
                b=(s*w*(.756+.141*sin(pi*u)),y-(.507-.596*u)*v,-d*(.41+.968*u))
                mid=Vector(blend(a,b,.501))
                m.fin(wing,[a,mid+Vector((s*.049,-v*.325,0)),b,mid+Vector((s*.027,v*.33,0))],
                      (s,.36,0),.037,'#205d9b' if macaw else '#864658' if flamingo and u>.66 else edge)
                if macaw and m.medium:
                    m.fin(wing,[a,Vector(a)+Vector((0,-.047,-.032)),
                           mid+Vector((s*.053,-.031,.018)),mid+Vector((s*.026,.043,.012))],(s,0,0),.021,
                          '#f3b338' if u<.778 else '#368967')
        length=y-v*.41
        radius=.019 if flamingo else .033 if macaw else .054
        start=(s*w*.423,length,.025)
        toes=m.joint('Foot',start,('flipper',s,2.42,.224) if penguin else ('breathe',s,.115 if macaw else .021))
        ankle=(s*w*.572,.066,-.09 if penguin else .012)
        leg_color='#eb867f' if flamingo else '#51525d' if macaw else '#cd974c'
        m.pipe(toes,[start,(s*w*.473,length*.54,-.072),ankle],[radius*1.63,radius,radius*.83],leg_color)
        for j in (-1,0,1):
            end=(ankle[0]+j*.049,.022,ankle[2]+(.112 if macaw else .246 if pelican else .173)-abs(j)*.024)
            m.pipe(toes,[ankle,end],[radius*.72,.007],leg_color,True)
            if j==1 and not macaw:
                toes.face([ankle,end,(end[0]-.055,.021,end[2]+.023),(end[0]-.098,.024,end[2])],leg_color,(0,1,0))
