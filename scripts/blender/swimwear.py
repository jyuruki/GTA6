"""Breakwater • bonded tops, long-johns and split-tread reef boots."""
from math import cos, sin, pi
from pathlib import Path
import sys

sys.path.insert(0,str(Path(__file__).resolve().parent))

from actors import palettes
from studio import Model, TAU, blend, clear, export, section
from contact import bake
from fabric import bend, denim_weights, print_blocks, shoulder_weights, sleeve_rings, sleeve_weights, weight_layer
from tailor import extra


def surf_top(model,slim,low):
    # The two angled shoulder tapes and the side seams are cut into the
    # panels. No second layer sits on the same surface as the suit.
    p=model.part('Breakwater • bonded yoke',33)
    n=12 if low else 28
    scale=.902 if slim else 1.049
    chest=(.198 if slim else .23)/scale
    rows=[
        (.924,.187,.147,.15,.006),(.941,.19,.148,.15,.005),
        (.952,.191,.149,.15,.005),(.982,.188,.143,.148,.007),
        (1.065,.173,.13,.137,.005),(1.135,.161 if slim else .176,.122,.129,.003),
        (1.195,.17 if slim else .183,.129,.132,.002),
        (1.225,.177 if slim else .191,.139,.135,.001),
        (1.24,.184 if slim else .194,.145,.137,0),
        (1.271,.193 if slim else .199,.15,.138,-.001),
        (1.334,chest*.958,.153,.138,-.002),
        (1.38,chest,.137,.131,.002),
        (1.429,chest*.971,.113,.117,.006),
        (1.451,chest*.816,.097,.101,.008),
        (1.469,chest*.521,.081,.085,.009),
        (1.475,.077/scale,.072,.079,.007),
        (1.489,.073/scale,.066,.071,.006),
        (1.501,.069/scale,.064,.068,.006),
        (1.504,.058/scale,.058,.061,.006)]
    rings=[]
    for j,(y,w,f,b,z) in enumerate(rows):
        drop=(.0,.0,.0,.0,.0,.024,.056,.074,.074,.074,.034,.012,0,0,0,0,0,0,0)[j]
        profile=section(0,y,z,w*scale,f,n,b,.93)
        rings.append([(x,h+drop*(abs(sin(i*TAU/n))**1.6-.26),d) for i,(x,h,d) in enumerate(profile)])
    def colour(k,i):
        arc=abs(cos((i+.5)*TAU/n))
        if k==1 or k==16:return 'stripe'
        if k<=2 or k>=14:return 'hem'
        if k==7:return 'tee'
        if k==8:return 'stripe'
        if k>=9 and arc<.844:return 'panel'
        if arc<.312:return 'hem'
        if arc<.47 and k<8:return 'panel'
        return 'coat'
    if low:
        cuts=[0,3,5,7,9,11,13,15,18]
        p.loft([rings[k] for k in cuts],lambda k,i:colour(cuts[k],i))
    else:
        p.loft(rings,colour)
    neck=[(1.459,.009,.068,.062),(1.488,.005,.062,.058),
          (1.51,.001,.055,.054),(1.556,-.005,.05,.052),(1.588,-.009,.053,.055)]
    # Both ends are inside the body. A flat closing face across a
    # refractive boundary can project through a narrow collar.
    p.loft([section(0,y,z,w,d,8 if low else 16) for y,z,w,d in neck],'shade',False)
    p.build()
    if not low:
        p=model.part('Breakwater • sun on water and back zip',33)
        stamp=print_blocks(rings)
        def print_sun(x,y,r,back=False):
            def panel(poly,c):
                stamp(p,[(x+a*r,y+b*r) for a,b in poly],c,.0045,back)
            panel([(cos(pi*i/12),sin(pi*i/12)) for i in range(13)],'stripe')
            panel([(-1.6,-.16),(1.6,-.16),(1.29,-.4),(-1.29,-.4)],'tee')
            panel([(-.91,-.57),(.91,-.57),(.06,-.845),(-.06,-.845)],'tee')
        print_sun(.073,1.353,.021)
        print_sun(0,1.117,.044,True)
        for side in (-1,1):
            path=[(side*.002,1.19),(side*.009,1.203),(side*.01,1.467),(side*.002,1.468)]
            stamp(p,path,'hem',.005,True)
        stamp(p,[(-.002,1.183),(.002,1.183),(.002,1.468),(-.002,1.468)],'tee',.005,True)
        p.box((0,1.422,.134),(.012,.023,.009),'metal')
        p.pipe([(0,1.427,.141),(.009,1.408,.148),(.028,1.36,.155),
                (.036,1.333,.154)],.0031,'hem',6)
        p.box((.036,1.33,.155),(.012,.016,.007),'stripe')
        p.build()
    for s in (-1,1):
        sleeve(model,slim,low,s)


def sleeve(model,slim,low,s):
    a=(s*(.204*.96 if slim else .227*1.08)*.86,1.414,.003)
    b=(s*(.246 if slim else .271),1.158,.013)
    c=(s*(.235 if slim else .26),.916,-.032)
    fit=.866 if slim else 1.01
    fold=(.057,.058)
    high=[(-.142,.023,.026),(-.097,.05,.051),(-.013,.067,.071),
          (.109,.072,.078),(.297,.073,.076),(.346,.072,.075),
          (.452,.069,.071),(.583,.065,.07),(.758,.062,.065),
          (.916,.056,.058),(1,*fold)]
    low_arm=[(0,*fold),(.128,.058,.064),(.27,.056,.062),(.394,.052,.058),
             (.483,.049,.055),(.65,.043,.048),(.77,.04,.045),(.806,.039,.043),
             (.863,.039,.043),(.905,.036,.04),(.94,.034,.038)]
    n=6 if low else 12
    for upper in (True,False):
        title,joint=('raglan',12) if upper else ('gauntlet',16)
        body=model.part('Breakwater • '+title,joint+int(s>0))
        rows=high if upper else low_arm
        if low:
            cut=high[1::2]+[(1.154,.04,.04)] if upper else [(-.154,.04,.04)]+low_arm[2:10:2]+[(1.031,.033,.037)]
            body.pipe([blend(a if upper else b,b if upper else c,t) for t,w,d in cut],
                      [(w*fit,d*fit) for _,w,d in cut],
                      (lambda k,i:'panel' if k<2 else 'coat') if upper else 'coat',n)
            body.build()
            continue
        rings=sleeve_rings(a,b,c,fit,rows,upper,n)
        def colour(k,i):
            outside=sin((i+.5)*TAU/n)*s
            if upper:
                if k<4:return 'panel'
                if k==4:return 'tee'
                if k==5:return 'stripe'
                if outside>.89:return 'panel'
            else:
                if k==6:return 'tee'
                if k==7:return 'stripe'
                if k>=8:return 'hem'
                if outside>.89 and k<4:return 'panel'
            return 'hem' if outside<-.49 else 'coat'
        body.loft(rings,colour,False)
        if upper:body.face(rings[0],'panel')
        else:
            # Join the 12-point elbow tube directly to the 10-point
            # crease on the palm. Both use precisely half wrist weight
            # on the last loop, even through a full turn of the hand.
            palm=section(*c,.025*fit,.030*fit,10)
            wrist=[palm[(5-i)%10] for i in range(10)]
            lo,hi=rings[-1],wrist
            for i in range(n):
                j,k=round(10*i/n),round(10*(i+1)/n)
                body.face([lo[i],hi[j%10],hi[k%10],lo[(i+1)%n]],'hem')
        obj=body.build()
        sleeve_weights(obj,a,b,c,upper)
        if upper:shoulder_weights(obj,a)
        else:weight_layer(obj,lambda x,h,z:bend(c[1]-h,.052))


def dive_legs(model,slim,low):
    seat=model.part('Soundings • seat and waistband',0)
    n=10 if low else 20
    fit=.179 if slim else .196
    cuff=[(.787,.019,.59,.086),(.824,.025,.87,.109),(.866,.019,1.02,.124),
          (.903,.014,1.05,.134),(.929,.009,1.021,.14),(.95,.008,.994,.137),
          (.984,.008,.913,.129),(1.001,.008,.901,.128)]
    if low:cuff=cuff[::2]+[cuff[-1]]
    seat.loft([section(0,y,z,r*fit,d,n,power=.88) for y,z,r,d in cuff],
              'pants' if low else lambda k,i:'seam' if k==4 else 'pants')
    seat.build()
    n=6 if low else 12
    scale=1 if slim else 1.056
    knee=(.49,.116,-.017,.063,.069)
    thigh=[knee,(.53,.115,-.012,.068,.075),(.57,.113,-.008,.073,.084),
           (.605,.112,-.003,.078,.091),(.672,.11,.003,.087,.097),
           (.692,.11,.004,.092,.103),(.712,.109,.007,.095,.109),
           (.739,.108,.009,.097,.112),(.808,.105,.014,.103,.123),
           (.852,.103,.016,.101,.126),(.89,.099,.014,.095,.124),
           (.927,.097,.011,.09,.116)]
    calf=[(.113,.123,.015,.039,.046),(.147,.123,.015,.041,.049),
          (.18,.123,.013,.043,.052),(.198,.122,.012,.044,.054),
          (.214,.122,.012,.045,.055),(.252,.121,.013,.052,.064),
          (.298,.121,.014,.058,.072),(.35,.12,.012,.063,.075),
          (.408,.118,.002,.062,.072),(.435,.117,-.007,.059,.068),
          (.46,.116,-.013,.06,.068),knee]
    for s in (-1,1):
        for upper in (True,False):
            title,joint=('quadriceps',10) if upper else ('shin',14)
            p=model.part('Soundings • '+title,joint+int(s>0))
            rows=thigh if upper else calf
            if low:
                rows=([(.429,.116,-.017,.048,.052),thigh[1],thigh[4],thigh[8],thigh[-1]]
                      if upper else [calf[0],calf[4],calf[7],calf[9],(.539,.115,-.012,.052,.057)])
            loops=[]
            for j,(y,x,z,w,d) in enumerate(rows):
                ring=section(s*x,y,z,w*scale,d,n)
                if not low:
                    # Shape the reinforcing tape around the outer hip.
                    slope=((0,.0,.0,.017,.039,.04,.04,.04,.018,0,0,0) if upper else
                           (0,0,.015,.015,.015,.018,.012,.008,0,0,0,0))[j]
                    ring=[(u,h+slope*sin(TAU*i/n)*s,v) for i,(u,h,v) in enumerate(ring)]
                loops.append(ring)
            if low:
                p.loft(loops,'pants')
                p.build()
                continue
            def colour(k,i):
                theta=TAU*(i+.5)/n
                rim=s*sin(theta)
                front=cos(theta)
                if not upper and k<2:return 'seam'
                if (upper and k<2 or not upper and k>=9) and front>.193:return 'seam'
                if rim>.487:
                    if k==(5 if upper else 3):return 'band'
                    if rim>.76:return 'wash'
                    if front>0:return 'seam'
                return 'pants'
            p.loft(loops,colour,False)
            if upper:p.face(loops[-1][::-1],'pants')
            else:p.face(loops[0],'seam')
            denim_weights(p.build(),upper)


def reef_boot(model,slim,low):
    # The heel and ball meet the walking solver's original support marks.
    # Round the toe and carry a siped rubber sole over its leading edge.
    outline=[(0,-.19),(.032,-.184),(.055,-.153),(.066,-.109),
             (.056,-.029),(.049,.036),(.045,.079),(.031,.1),
             (0,.107),(-.029,.098),(-.043,.072),(-.049,.033),
             (-.05,-.022),(-.068,-.107),(-.064,-.161),(-.047,-.19)]
    if low:outline=outline[::2]
    for s in (-1,1):
        p=model.part('Tideline • reef boot',34+int(s>0))
        cx=.123*s
        scale=.978 if slim else 1.035
        def collar(y,w,d,lift=0,shift=0):
            return [(cx+x*scale*w*s,y+lift*max(0,(-z-.128)/.062),.015+shift+z*d)
                    for x,z in outline]
        rows=[(.024,.9,.972,.019),(.034,1.025,1,.021),(.044,1.02,.99,.022),
              (.054,1.011,.964,.02),(.071,.997,.948,.012),(.086,.965,.866,.007,.006),
              (.105,.89,.66,.001,.014),(.122,.89,.517,0,.019),
              (.139,.91,.442,0,.016),(.154,.933,.449,0,.015),
              (.16,.958,.47,0,.015),(.165,.885,.424,0,.015)]
        if low:
            p.loft([collar(*rows[i]) for i in [0,3,5,7,11]],'shoe')
            p.build()
            continue
        def tone(k,i):
            if k==0:return 'sole'
            if k==1:return 'foxing'
            if k==9:return 'lace'
            if k>=8:return 'toe'
            if k<=4 and (i<3 or i>12):return 'toe'
            if k==5 and i in (3,4,11,12):return 'foxing'
            if i in (6,7,8,9):return 'toe'
            return 'shoe'
        rings=[collar(*r) for r in rows]
        if s<0:
            rings=[r[:1]+r[:0:-1] for r in rings]
        p.loft(rings,tone,False)
        p.face(rings[0],'sole')
        p.face(rings[-1][::-1],'toe')
        # Separate tread ribs with rounded chevrons, visible in the kick.
        for j in range(7):
            z=-.103+.029*j
            w=[.045,.048,.043,.036,.032,.032,.033][j]
            p.pipe([(cx-w,.0285,z+.006),(cx-.009,.0285,z-.003),
                    (cx+.009,.0285,z-.003),(cx+w,.0285,z+.006)],.0045,
                   'toe' if j in (1,5) else 'tread',5,axis=(0,1,0))
        p.pipe([(cx,.105,.113),(cx,.138,.1),(cx,.163,.09),(cx,.172,.08),(cx,.15,.073)],
               .006,'foxing',6)
        p.build()


def build():
    clear()
    models=[]
    for name,palette in palettes.items():
        for low in (False,True):
            for style,cut in [('Rash',surf_top),('Dive',dive_legs),('Reef',reef_boot)]:
                m=Model(name+style+('Lo' if low else ''),(0,0,0),dict(palette,**extra))
                cut(m,name=='Mara',low)
                used={mat.name.split(' / ')[1] for o in m.objects for mat in o.data.materials}
                m.palette={key:value for key,value in m.palette.items() if key in used}
                bake(m)
                models.append(m)
    export(models,'studio-swimwear.js')


if __name__=='__main__':
    build()
