"""Freestanding merchandise, built along local X with the customer at +Z."""
from math import sin, cos, pi
from masonry import box, tube, panel, slab, ring
from stockroom import item, bouquet, vase, PAINT

ISLANDS=['Pastries','Produce','Posies','Gelato','Tailor','LPs','Editions','Marine','Surf','Optician','Pottery']


def stand(name,off):
    h={'Surf':2.05,'Tailor':1.88,'Marine':1.25,'Posies':1.34,'Pottery':1.47}.get(name,1.11)
    m=item('Island-'+name,off,2.08,h,1.06,'merch')
    p=m.layer(2)
    q=m.layer(1)
    a=m.layer(0)
    high=name in ('Tailor','Surf')
    ledge=name in ('Gelato','Pastries','Optician')
    record=name in ('LPs','Editions','Marine')
    y=.142 if high else .656 if ledge else .726
    box(p,0,.073,0,1.981,.146,.963,'iron',.081)
    if not high:
        slab(p,ring(0,0,1.969,.987,.059),.128,y-.067,'band')
        for s in (-1,1):
            box(q,s*.826,y*.58,.51,.049,y*.62,.051,'brass')
            for i in range(3):
                panel(a,s*.367,.252+i*.081,.529,.51,.028,'accent')
    box(q,0,y-.027,0,2.077,.117,1.056,'wood',.063)
    y+=.032
    if high:
        for s in (-1,1):
            tube(q,[(s*.911,y-.021,0),(s*.911,1.783,0)],.036,'iron')
        tube(q,[(-.972,1.783,0),(.972,1.783,0)],.044,'brass')
        if name=='Tailor':
            for j in range(7):
                x=(j-3)*.249
                c=PAINT[(3*j+2)%8]
                tube(a,[(x,1.671,0),(x-.027,1.8,0),(x,1.83,0),(x+.047,1.793,0)],.016,'iron',4)
                q.loft([[(x+side*w,t,side2*d) for side,side2 in ((-1,-1),(1,-1),(1,1),(-1,1))]
                        for t,w,d in ((.481+.071*(j%3),.105,.285),(1.306,.071,.25),
                                      (1.545,.101,.329),(1.661,.056,.125))],c)
                tube(a,[(x,1.617,-.21),(x,1.679,0),(x,1.617,.21)],.024,'lightwood',5)
                panel(a,x,1.26,.316,.082,.118,'paper')
        else:
            for j in range(4):
                x=(j-1.5)*.447
                z=.17
                layers=[(x,y-.026,z,.053,.038),(x,.323,z,.127,.067),(x,.834,z,.202,.093),
                        (x,1.192,z,.207,.096),(x,1.654,z,.162,.079),
                        (x,1.948,z,.089,.063),(x,2.044,z,.018,.027)]
                q.pipe([(u,v,t) for u,v,t,w,d in layers],[(w,d) for u,v,t,w,d in layers],PAINT[(j+3)%8],8)
                a.face([(x-.025,.402,z+.102),(x+.025,.402,z+.102),
                        (x+.019,1.72,z+.088),(x-.019,1.72,z+.088)],'linen')
                a.face([(x,.495,z+.084),(x,.512,z+.257),(x,.689,z+.081)],'iron')
    elif ledge:
        for s in (-1,1):
            for k in (-1,1):
                box(q,s*.985,y+.209,k*.459,.041,.428,.044,'brass')
        box(q,0,y+.42,-.433,2.019,.067,.139,'wood')
        box(q,0,y+.421,.459,2.024,.052,.087,'iron')
        box(q,0,y+.078,.465,1.975,.134,.064,'lightwood')
        for j in range(4):
            x=(j-1.5)*.468
            color=('rose','mint','paper','bean')[j]
            for k in (-1,1):
                z=k*.174
                box(q,x,y+.039,z,.427,.068,.294,'rail' if name=='Gelato' else 'linen')
                if name=='Gelato':
                    a.oval((x,y+.092,z),(.172,.083,.116),color if k>0 else PAINT[j+2],8,4)
                    tube(a,[(x,y+.191,z),(x-.041,y+.246,z-.023)],.019,'brass',5)
                    panel(a,x-.057,y+.286,z-.016,.149,.068,'paper')
                elif name=='Pastries':
                    tube(a,[(x,y+.082,z),(x,y+.188,z)],[.122,.131],'clay',9)
                    tube(a,[(x,y+.18,z),(x,y+.22,z)],[.132,.128],color,9)
                    for s in (-1,1):
                        a.oval((x+s*.046,y+.234,z),(.041,.037,.046),'red',6,4)
                else:
                    for s in (-1,1):
                        a.oval((x+s*.079,y+.103,z),(.078,.036,.091),'iron',7,4)
                        tube(a,[(x+.143*s,y+.127,z),(x+.127*s,y+.158,z-.135)],.014,'brass',5)
                    tube(a,[(x-.052,y+.136,z),(x+.052,y+.136,z)],.012,'brass',5)
    elif record:
        box(q,0,y+.059,0,2.024,.196,.914,'lightwood')
        for j in range(4):
            x=(j-1.5)*.47
            if name=='Marine':
                for k in (-1,1):
                    z=k*.169
                    tube(q,[(x,y+.128,z),(x,y+.314,z)],.149,'wood',8)
                    for v in range(4):
                        tube(a,[(x,y+.159+v*.046,z),(x,y+.198+v*.046,z)],.16,PAINT[j+1],8)
                    tube(a,[(x,y+.323,z),(x,y+.38,z)],.117,'brass',7)
            else:
                for k in range(3):
                    z=(k-1)*.217
                    color=PAINT[(k*3+j*2)%8]
                    box(q,x,y+.229,z,.409,.304,.063,color)
                    if name=='LPs':
                        tube(a,[(x,y+.244,z+.042),(x,y+.244,z+.058)],.124,'coal',10)
                        tube(a,[(x,y+.244,z+.062),(x,y+.244,z+.073)],.038,'pearl',6)
                    else:
                        panel(a,x,y+.277,z+.041,.259,.077,'paper')
                        panel(a,x,y+.216,z+.041,.174,.023,'pearl')
        for j in range(5):
            box(a,(j-2)*.473,y+.194,0,.038,.158,.849,'darkwood')
    else:
        for j in range(3):
            x=(j-1)*.66
            c=('rose','paper','sun')[j]
            box(q,x,y+.079,0,.619,.157,.921,'lightwood')
            for k in (-1,1):
                z=k*.219
                if name=='Posies':
                    bouquet(a,x,y+.154,z,c,j+2*k,.122)
                elif name=='Produce':
                    for u in (-.135,.094):
                        a.oval((x+u,y+.198,z),(.131,.137,.154),('leaf','sun','red')[j],7,4)
                        a.face([(x+u-.037,y+.299,z),(x+u-.146,y+.372,z+.036),
                                (x+u+.012,y+.334,z)],'green')
                else:
                    vase(a,x,y+.14,z,.202,c)
                    tube(a,[(x,y+.491,z),(x,y+.612,z)],[.125,.078],c,10)
                    tube(a,[(x,y+.601,z),(x,y+.633,z)],.093,'brass',9)
            panel(a,x,y+.061,.475,.195,.079,'paper')
    return m
