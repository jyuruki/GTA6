"""Patterns for Bayline's walk-in tailor. Dimensions are in metres."""
from math import cos, sin, pi
from mathutils import Vector
from studio import TAU, blend, section
from tailoring import torso
from fabric import denim_weights, print_blocks, shoulder_weights, sleeve_rings, sleeve_weights

TOPS=('Shell','Blazer','Hoops','Camp','Knit')
BOTTOMS=('Track','Slacks','Shorts','Chinos')
SHOES=('Boot','Brogue','Trainer','Slip')
EYEWEAR=('Shades','Round','Pilot')


def pattern(name):
    """Reshape the same 14 cross sections. Keep the neck and hips fixed."""
    def cut(rows,slim):
        shaped=[]
        for i,(y,w,f,b,z) in enumerate(rows):
            waist=max(0,1-abs(y-1.124)/.3)
            end=max(0,min(1,(1.156-y)/.173))
            top=max(0,min(1,(y-1.35)/.125))
            width,depth,drop={
                'Shell':(.133*waist+.055,.125*waist+.064,.041),
                'Blazer':(.028*waist+.054,.041,.101),
                'Hoops':(.177*waist-.184*top,.013,.016),
                'Camp':(.08*waist+.033,.041,.043),
                'Knit':(.126*waist+.035,.108*waist+.026,.042)
            }[name]
            if name in ('Blazer','Camp') and i<=3:
                width+=(4-i)*.021
                depth+=(.018*(3-i) if name=='Camp' else .146-.014*i)
            if name=='Blazer' and i>8:
                width+=.035
            if name in ('Shell','Knit') and i<3:
                width-=.043
                depth-=.032
            shaped.append((y-end*drop,w*(1+width),f*(1+depth),b*(1+depth),z))
        return shaped
    return cut


def upper(model,slim,low,style):
    def detail(m,narrow,cloth,body):
        p=m.part(style+' • cut panels',33)
        sew=print_blocks(body)
        def stripe(points,c='hem',lift=.004,back=False):
            sew(p,points,c,lift,back)
        def band(a,b,c):
            stripe([(-.27,a),(.27,a),(.27,b),(-.27,b)],c)
            stripe([(-.27,a),(.27,a),(.27,b),(-.27,b)],c,back=True)
        def path(points,r,c,d=.007,back=False):
            p.pipe([cloth(x,y,d,back) for x,y in points],r,c,6)
        def fastening(x,y,c='button',r=.005,d=.016):
            p.oval(cloth(x,y,d),(r,r,.003),c,8,3)
        def collar(rows,scoop,c='hem'):
            loops=[]
            for y,w,h in rows:
                ring=section(0,y,.009,w,h,24)
                loops.append([(x,b-scoop*max(0,cos(i*TAU/24))**3,z)
                              for i,(x,b,z) in enumerate(ring)])
            p.loft(loops,c,False)

        if style=='Shell':
            # An open collar and zipped placket run down into the waistband.
            collar([(1.454,.112,.112),(1.523,.105,.099),
                    (1.527,.096,.094),(1.498,.077,.073)],.078,'panel')
            stripe([(-.010,.935),(.010,.935),(.012,1.415),(-.012,1.415)],'hem',.009)
            stripe([(-.002,.935),(.002,.935),(.002,1.415),(-.002,1.415)],'stripe',.011)
            band(.93,.96,'hem')
            for sign in (-1,1):
                def half(points):return [(x*sign,y) for x,y in points]
                stripe(half([(.014,1.39),(.264,1.253),(.27,1.437),(.118,1.489),(.012,1.434)]),'panel')
                stripe(half([(.016,1.368),(.255,1.216),(.254,1.242),(.016,1.381)]),'stripe',.006)
                stripe(half([(.034,1.043),(.109,1.176),(.182,1.128),(.189,1.019),(.048,1.016)]),'panel')
                stripe(half([(.04,1.051),(.107,1.171),(.115,1.164),(.049,1.042)]),'stripe',.007)
                path(half([(.065,1.433),(.051,1.392),(.067,1.343),(.06,1.261)]),.003,'lace',.023)
                p.box(cloth(sign*.06,1.267,.023),(.008,.024,.009),'metal')
                fastening(.065*sign,1.428,'metal',.007,.022)
            p.box(cloth(0,1.391,.016),(.013,.03,.009),'metal')
            for s in (-1,1):
                stripe([(0,1.309),(.26*s,1.241),(.26*s,1.399),(0,1.399)],'panel',.004,True)
            stripe([(-.23,1.239),(0,1.304),(0,1.291),(-.225,1.22)],'stripe',.006,True)
            stripe([(.23,1.239),(0,1.304),(0,1.291),(.225,1.22)],'stripe',.006,True)
        if style=='Blazer':
            stripe([(-.071,1.47),(0,1.14),(.071,1.47)],'tee',.008)
            stripe([(-.017,1.415),(-.014,1.343),(0,1.155),(.015,1.346),(.011,1.416)],'stripe',.013)
            stripe([(-.018,1.43),(-.01,1.40),(.012,1.4),(.017,1.43)],'hem',.015)
            collar([(1.451,.096,.091),(1.49,.077,.078),(1.502,.071,.068),
                    (1.499,.061,.058)],.034,'tee')
            for sign in (-1,1):
                def half(points):return [(x*sign,y) for x,y in points]
                stripe(half([(.071,1.466),(.114,1.413),(.082,1.411),(0,1.134)]),'panel',.013)
                stripe(half([(.073,1.427),(.142,1.392),(.023,1.165),(0,1.133)]),'hem',.016)
                stripe(half([(.066,1.457),(.001,1.428),(.042,1.361)]),'tee',.02)
                stripe(half([(.054,1.06),(.163,1.053),(.159,1.016),(.051,1.021)]),'panel',.011)
                stripe(half([(.053,1.053),(.161,1.046),(.161,1.038),(.053,1.043)]),'hem',.014)
                # Two long back seams converge at the waist, with a centre vent.
                seam=[(.09,1.405),(.067,1.213),(.069,1.075),(.104,.91)]
                for (x,y),(a,b) in zip(seam,seam[1:]):
                    stripe(half([(x-.00135,y),(a-.00135,b),(a+.00135,b),(x+.00135,y)]),
                           'hem',.0021,True)
            stripe([(-.137,1.336),(-.108,1.367),(-.102,1.348),(-.099,1.332)],'tee',.013)
            stripe([(-.099,1.332),(-.102,1.348),(-.08,1.358),(-.073,1.331)],'tee',.013)
            stripe([(-.153,1.339),(-.071,1.326),(-.071,1.312),(-.148,1.324)],'panel',.016)
            stripe([(-.004,.873),(.005,.873),(.005,1.16),(-.004,1.16)],'hem',.005)
            for y in (1.145,1.056):
                fastening(.008,y,'button',.008,.014)
            fastening(-.111,1.393,'stripe',.008,.025)

        if style=='Hoops':
            collar([(1.45,.112,.102),(1.477,.099,.092),(1.484,.071,.073),
                    (1.484,.062,.067)],.057,lambda k,i:'stripe' if k==1 else 'hem')
            for sign in (-1,1):
                for back in (False,True):
                    for x,w,c in [(.121,.027,'panel'),(.131,.009,'stripe')]:
                        stripe([(sign*a,b) for a,b in [(x,1.003),(x+w,1.003),(x+w+.043,1.39),
                                                      (x+.032,1.394)]],c,.006 if c=='panel' else .009,back)
            # A pair of appliqué digits, including a larger set on the back.
            for back in (False,True):
                size=.0145 if back else .011
                horizontal=size if back else -size
                for dx,digit in [(-3.08,'abcdef'),(3.08,'acdefg')]:
                    for letter,corners in {
                        'a':(-2,3,2,4),'b':(1,0,2,3),'c':(1,-3,2,0),
                        'd':(-2,-4,2,-3),'e':(-2,-3,-1,0),'f':(-2,0,-1,3),
                        'g':(-1,0,2,1)
                    }.items():
                        if letter not in digit:continue
                        x,y,u,v=corners
                        stripe([((dx+i)*horizontal,1.235+j*size) for i,j in [(x,y),(u,y),(u,v),(x,v)]],
                               'stripe',.004,back)
                for sign in (-1,1):
                    stripe([(sign*x,y) for x,y in [(0,1.388),(.109,1.35),(.096,1.335),(0,1.366)]],
                           'panel',.005,back)
            band(.985,.998,'hem')
        if style=='Camp':
            # Lightweight open collar, parallel pintucks and pocket stitching.
            for sign in (-1,1):
                def half(points):return [(x*sign,y) for x,y in points]
                stripe(half([(.066,1.469),(.135,1.421),(.076,1.354),(.019,1.416)]),'panel',.012)
                stripe(half([(.063,1.472),(.111,1.45),(.076,1.37),(.022,1.423)]),'coat',.016)
                for x in (.049,.062,.074):
                    stripe(half([(x,.942),(x+.003,.942),(x+.004,1.372),(x,1.372)]),'hem')
                for a,b in [(.995,1.085),(1.245,1.34)]:
                    stripe(half([(.085,a+.012),(.115,a),(.148,a+.012),(.15,b),(.083,b)]),'hem',.006)
                    stripe(half([(.09,a+.014),(.116,a+.004),(.144,a+.015),(.145,b-.004),(.088,b-.004)]),'coat',.009)
                    stripe(half([(.083,b),(.15,b),(.149,b-.009),(.084,b-.009)]),'stripe',.012)
                stripe(half([(.01,1.418),(.202,1.38),(.19,1.365),(.01,1.402)]),'hem',.006,True)
            stripe([(-.005,.949),(.012,.949),(.012,1.389),(-.005,1.389)],'panel')
            stripe([(-.052,1.469),(.052,1.469),(0,1.373)],'tee',.007)
            for i in range(7):fastening(.004,.983+i*.063,'button',.005,.011)
        if style=='Knit':
            collar([(1.446,.13,.108),(1.478,.109,.101),(1.529,.089,.078),
                    (1.538,.085,.075),(1.537,.059,.064)],.014,
                   lambda k,i:'hem' if k==0 or i%4==0 else 'panel')
            for h in (1.216,1.286):
                band(h,h+.041,'panel')
                band(h+.046,h+.052,'stripe')
            band(.925,.966,'hem')
            for i in range(-3,4):
                x=i*.042
                for s in (-1,1):
                    path([(x+.01*s*sin(k*.82),1.008+.017*k) for k in range(12)],.0025,'hem',.005)
        p.build()

    torso(model,slim,low,detail,pattern=pattern(style))
    if style=='Shell':
        hood(model,slim,low)
    if style!='Camp':
        for sign in (-1,1):
            sleeve(model,slim,low,style,sign)


def hood(model,slim,low):
    p=model.part('Hood • folded lining and bound edge',33)
    n=12 if low else 26
    # The opening is pushed back against the shoulder blades. Keep the
    # front clear of the chin, including when the neck turns to the side.
    rows=[]
    for width,height,front,back,drop in [
            (.085,1.438,.088,.131,.095),(.151,1.459,.101,.199,.163),
            (.171,1.487,.122,.228,.161),(.144,1.512,.127,.223,.147),
            (.117,1.529,.101,.191,.148),(.097,1.489,.066,.141,.118),
            (.073,1.452,.052,.091,.033)]:
        ring=section(0,height,.028,width*(.918 if slim else 1),front,n,back)
        rows.append([(x,y-drop*max(0,-cos(i*TAU/n))**2-.058*max(0,cos(i*TAU/n))**3,z)
                     for i,(x,y,z) in enumerate(ring)])
    p.loft(rows,lambda k,i:'coat' if k<3 else 'stripe' if k==3 else 'panel',False)
    p.build()


def sleeve(model,slim,low,style,s):
    shoulder=(s*(.204*.96 if slim else .227*1.08)*.86,1.414,.003)
    elbow=(s*(.246 if slim else .271),1.158,.013)
    wrist=(s*(.235 if slim else .26),.916,-.032)
    width=(.866 if slim else 1.01)
    n=6 if low else 12
    full=style!='Hoops'
    wide=style=='Shell'
    k=1.115 if wide else 1.039 if style=='Knit' else 1
    joint=(.063*k,.065*k)
    shoulder_rows=[(-.16,.024,.029),(-.118,.051,.058),(-.018,.069,.074),
                   (.132,.076,.083),(.244,.075,.083),(.281,.076,.083),(.442,.073,.076),
                   (.562,.067,.071),(.774,.065,.069),(.922,.059,.064),(1,*joint)]
    if not full:
        shoulder_rows=[(-.104,.021,.022),(-.062,.051,.052),(.043,.063,.067),
                       (.192,.069,.073),(.3,.068,.072),(.452,.066,.066),(.526,.062,.064)]
    elif not low:
        shoulder_rows=[(t,w*k,d*k) if t!=1 else (t,w,d) for t,w,d in shoulder_rows]
    def body_color(j,i):
        if not full:return 'skin'
        if wide:return 'panel' if j<4 else 'stripe' if j==4 else 'coat'
        if style=='Knit':return 'panel' if j==6 else 'hem' if j==5 else 'coat'
        return 'coat'
    p=model.part(style+' • shoulder',12+int(s>0))
    if low:
        a,b=shoulder,elbow
        rows=shoulder_rows[1::2]+([shoulder_rows[-1]] if not full else [(1.135,.034,.036)])
        p.pipe([blend(a,b,t) for t,_,_ in rows],[(w*width,d*width) for _,w,d in rows],
               'coat' if full else 'skin',n)
        p.build()
    else:
        rings=sleeve_rings(shoulder,elbow,wrist,width,shoulder_rows,True,n)
        p.loft(rings,body_color,False)
        p.face(rings[0],'coat' if full else 'skin')
        if not full:p.face(rings[-1][::-1],'skin')
        obj=p.build()
        if full:sleeve_weights(obj,shoulder,elbow,wrist,True)
        shoulder_weights(obj,shoulder)
    if not full:return
    q=model.part(style+' • long sleeve',16+int(s>0))
    rows=[(0,*joint),(.094,.064*k,.067*k),(.274,.061*k,.069*k),(.495,.057*k,.059*k),
          (.576,.052*k,.058*k),(.708,.052*k,.054*k),(.746,.048*k,.05*k),
          (.789,.051*k,.053*k),(.806,.045,.049),(.895,.044,.045),(.947,.043,.044)]
    if low:
        rows=[(-.097,.054,.055),rows[3],rows[7],rows[-1]]
        q.pipe([blend(elbow,wrist,t) for t,_,_ in rows],[(w*width,d*width) for _,w,d in rows],'coat',n)
        q.build()
        return
    rings=sleeve_rings(shoulder,elbow,wrist,width,rows,False,n)
    def cuff(j,i):
        if style=='Blazer':return 'tee' if j==9 else 'coat'
        if j==8:return 'hem'
        if j==9:return 'stripe' if wide else 'hem'
        return 'coat'
    q.loft(rings,cuff,False)
    q.face(rings[-1][::-1],'tee' if style=='Blazer' else 'hem')
    if style=='Blazer':
        for j in range(3):
            x,h,z=blend(elbow,wrist,.728+j*.064)
            q.oval((x+s*(.05-j*.002)*width,h,z+.01),(.004,.005,.005),'button',7,3)
    sleeve_weights(q.build(),shoulder,elbow,wrist,False)


def lower(model,slim,low,style):
    """Four waist and leg patterns with a 12-point common knee loop."""
    short=style=='Shorts'
    pressed=style in ('Slacks','Chinos')
    elastic=style=='Track' or short
    p=model.part(style+' • waistband')
    n=8 if low else 20
    w=.183 if slim else .196
    outline=[(.787,.019,.61,.093),(.817,.024,.86,.105),(.858,.022,1.017,.122),
             (.892,.017,1.046,.139),(.939,.008,1.028,.143),(.97,.008,.973,.138),(.994,.008,.91,.128)]
    if low:outline=[outline[i] for i in [0,2,4,6]]
    p.loft([section(0,y,z,r*w,d,n,power=.9) for y,z,r,d in outline],
           'pants' if low else lambda k,i:'seam' if k==4 else 'pants')
    p.build()
    if not low:
        p=model.part(style+' • fastenings',0,'waist')
        if elastic:
            for s in (-1,1):
                p.pipe([(0,.913,-.133),(.018*s,.895,-.145),(.046*s,.902,-.14),
                        (.034*s,.917,-.141),(s*.007,.912,-.141),(s*.022,.849,-.137)],
                       .003,'lace',5)
        else:
            p.box((0,.944,-.141),(.048,.031,.009),'buck')
            p.box((0,.944,-.147),(.035,.017,.005),'seam')
            for s in (-1,1):
                p.box((s*.088,.941,-.118),(.014,.047,.016),'pants')
        p.build()
    for s in (-1,1):
        n=6 if low else 12
        # Width, depth, and knee positions come from the walking rig.
        fit=1 if slim else 1.056
        def rings(rows):
            result=[]
            for y,x,z,a,b in rows:
                ring=section(s*x,y,z,a*fit,b,n,power=.911 if pressed else 1.)
                if pressed and not low:
                    # A sharp pressed line along the centre of the shin.
                    ring=[(u,v,d-.004*max(0,1-abs(y-.572)*1.8) if i==0 else d)
                          for i,(u,v,d) in enumerate(ring)]
                result.append(ring)
            return result
        knee=(.49,.116,-.017,.066 if short else .081,.069 if short else .0835)
        leg=model.part(style+' • upper leg',10+int(s>0))
        if short:
            cut=[knee,(.548,.115,-.013,.067,.079),(.58,.114,-.008,.073,.084),
                 (.586,.114,-.008,.102,.105),(.607,.114,-.005,.103,.106),
                 (.616,.114,-.005,.103,.107),(.716,.109,.005,.104,.122)]
        else:
            cut=[knee,(.541,.115,-.013,.083,.091),(.558,.115,-.011,.082,.087),
                 (.626,.114,.001,.089,.102),(.683,.112,.004,.097,.109),(.728,.109,.008,.102,.118)]
        cut.extend([(.776,.107,.011,.105,.125),(.815,.105,.012,.108,.128),
                    (.85,.105,.016,.106,.132),(.886,.102,.014,.101,.131),(.93,.100,.010,.095,.117)])
        def side(i):
            return i in ((2,3) if s>0 else (8,9))
        def top(k,i):
            if short and k<2:return 'skin'
            if short and k in (2,3,4):return 'band' if k!=3 else 'seam'
            if not pressed and side(i):return 'wash' if i in (2,9) else 'seam'
            return 'pants'
        if low:
            leg.loft(rings([(.435,.116,-.018,.057,.058),cut[1],cut[4],cut[-4],cut[-1]]),
                     lambda k,i:'skin' if short and k==0 else 'pants')
            leg.build()
        else:
            body=rings(cut)
            leg.loft(body,top,False)
            leg.face(body[-1][::-1],'pants')
            if pressed:
                pocket=print_blocks(body)
                pocket(leg,[(u*s,v) for u,v in [(.072,.884),(.161,.875),(.158,.864),(.071,.874)]],
                       'seam',.005,True)
                pocket(leg,[(u*s,v) for u,v in [(.128,.879),(.181,.8),(.188,.814),(.14,.892)]],
                       'wash',.004)
            denim_weights(leg.build(),True)
        shin=model.part(style+' • calf',14+int(s>0))
        if short:
            hem=[(.117,.123,.016,.038,.049),(.179,.123,.013,.042,.051),
                 (.217,.122,.016,.045,.052),(.277,.121,.014,.055,.065),
                 (.288,.121,.014,.056,.066),(.301,.121,.014,.057,.069),
                 (.318,.121,.014,.058,.07),(.322,.121,.014,.052,.066),
                 (.359,.12,.013,.059,.072),(.398,.118,.006,.061,.074),
                 (.445,.117,-.009,.057,.064),knee]
        elif not pressed:
            hem=[(.127,.123,.015,.051,.056),(.158,.123,.016,.055,.057),
                 (.195,.122,.014,.058,.062),(.198,.122,.014,.067,.071),
                 (.215,.122,.015,.071,.076),(.239,.121,.013,.062,.067),
                 (.283,.121,.015,.069,.078),(.344,.12,.013,.081,.092),
                 (.4,.118,.006,.077,.086),(.458,.117,-.012,.076,.082),knee]
        else:
            rolled=style=='Chinos'
            level=.164 if rolled else .096
            hem=[(level,.123,.015,.074,.078),(level+.009,.123,.016,.075,.081),
                 (level+.027,.123,.014,.075,.081),(level+.033,.123,.016,.074,.078),
                 (.236,.121,.013,.072,.078),(.344,.12,.013,.079,.084),
                 (.402,.118,.006,.079,.086),(.458,.117,-.012,.078,.082),knee]
        def bottom(k,i):
            if short:return 'skin' if k>6 else 'band' if k==4 else 'sock'
            if pressed:return 'wash' if k==1 and style=='Chinos' else 'pants'
            if k<3:return 'seam'
            if side(i):return 'wash' if i in (2,9) else 'seam'
            return 'pants'
        if low:
            shin.loft(rings([hem[0],hem[4],hem[-3],(.519,.116,-.018,.067,.065)]),
                      lambda k,i:'sock' if short and k==0 else 'skin' if short else 'pants')
            shin.build()
        else:
            mesh=rings(hem)
            shin.loft(mesh,bottom,False)
            shin.face(mesh[0],'sock' if short else 'pants')
            denim_weights(shin.build(),False)


def footwear(model,slim,low,style):
    boot=style=='Boot'
    court=style=='Trainer'
    dress=style=='Brogue'
    profile=[(0,-.194),(.044,-.184),(.063,-.155),(.071,-.112),
             (.066,-.029),(.056,.036),(.051,.089),(.032,.108),
             (0,.112),(-.032,.109),(-.051,.087),(-.057,.039),
             (-.062,-.028),(-.073,-.113),(-.064,-.161),(-.045,-.188)]
    if low:profile=profile[::2]
    for s in (-1,1):
        p=model.part(style+' • upper, tongue and sole',34+int(s>0))
        cx=s*.123
        def ring(y,w,d,lift=0,rear=0):
            pts=[]
            for u,v in profile:
                foot=.974 if slim else 1.
                if boot:foot*=1.063
                if dress:foot*=.974
                toe=max(0,(-v-.127)/.068)
                pts.append((cx+u*w*foot,y+toe*lift,.015+v*d+rear))
            return pts
        if low:
            p.loft([ring(.026,1,1),ring(.074,1,1),ring(.128,.94,.62,0,.018),
                    ring(.216 if boot or court else .166,.79,.49,0,.011)],'shoe')
            p.build()
            continue
        floor=.082 if boot or court else .053
        p.loft([ring(.024,.963,.955,.017),ring(.036,1.035,1,.016),
                ring(floor-.011,1.047,1.007,.016),ring(floor,1.024,1,.014)],
               lambda k,i:('tread','sole','foxing')[k])
        crown=.166 if court else .17 if boot else .137
        p.loft([ring(floor-.003,1.,.988,.013),ring(floor+.015,.984,.927,.008),
                ring(.104,.958,.849,.009,.006),ring(.124,.956,.687,0,.011),
                ring(crown,.913,.539,0,.023)],
               lambda k,i:'toe' if k<=1 and (i<=2 or i>=13) else 'shoe')
        top=.222 if court else .235 if boot else .16
        p.loft([ring(crown-.012,.94,.558,0,.023),ring(top-.021,.947,.523,0,.018),
                ring(top-.017,.999,.56,0,.016),ring(top,.943,.538,0,.014),
                ring(top+.002,.788,.462,0,.013)],
               lambda k,i:'shoe' if k<2 else 'foxing' if k==2 else 'tread',False)
        if boot:
            for side in (-1,1):
                for j in range(5):
                    x=(.059-.006*abs(j-2))*side
                    p.box((cx+x,.041,-.108+j*.049),(.021,.03,.026),'tread')
            p.box((cx,.226,.096),(.023,.051,.009),'foxing')
        if court:
            for i in (-1,1):
                for u,v,w in [(-.076,.126,.025),(-.062,.112,.044)]:
                    p.face([(cx+i*.066,v,u),(cx+i*.071,v-.023,u+.012),
                            (cx+i*.063,.157,w+.009),(cx+i*.067,.164,w)],'foxing',(i,0,0))
            p.box((cx,.196,.097),(.048,.019,.011),'toe')
        if dress:
            # Perforated seams over the toe and the heel stay.
            for i in range(13):
                t=i*pi/12
                p.oval((cx+cos(t)*.055,.102+.002*sin(t),-.098-.033*sin(t)),
                       (.002,.002,.002),'tread',5,3)
            p.box((cx,.035,.078),(.096,.02,.072),'tread')
        if style!='Slip':
            count=6 if boot else 5 if court else 3
            for j in range(count):
                z=-.115+min(j,3)*.017
                y=.11+j*(.017 if count>3 else .011)
                p.pipe([(cx-.034,y,z),(cx,y+.005,z-.009),(cx+.034,y+.002,z)],.003,'lace',5)
                if boot:
                    for i in (-1,1):p.oval((cx+.035*i,y,z),(.006,.005,.004),'metal',6,3)
        else:
            p.pipe([(cx-.052,.093,-.079),(cx-.031,.122,-.082),(cx,.129,-.089),
                    (cx+.038,.124,-.083),(cx+.054,.088,-.067)],.007,'foxing',7)
            p.box((cx,.133,-.095),(.032,.009,.006),'buck')
        p.build()


def eyewear(model,slim,style):
    wire=style in ('Round','Pilot')
    frame='gold' if style=='Pilot' else 'rim'
    p=model.part(style+' • bevel and temples',32)
    width=.0274 if slim else .029
    h=.0216 if style=='Pilot' else .0225 if style=='Round' else .0192
    for s in (-1,1):
        def coord(u,v,depth=0):
            x=.036+u
            return (s*x,1.638+v,-.1397+.0135*(x/.07)**2+depth)
        def rim(angle):
            power=1 if style=='Round' else .84 if wire else .66
            def pwr(a):return abs(a)**power*(1 if a>0 else -1)
            a=pwr(sin(angle))
            b=pwr(cos(angle))
            v=h*b+(.002*a if not wire else 0)
            if style=='Pilot':
                a*=1+.145*b
                v-=.0045*max(0,a)*max(0,-b)
            return coord(a*width,v)
        glass=[rim(i*TAU/22) for i in range(22)]
        # Build a closed bevel with one shared ring at the bridge.
        rings=[]
        radius=.00165 if wire else .003
        for i,x in enumerate(glass):
            tangent=(Vector(glass[(i+1)%len(glass)])-Vector(glass[i-1])).normalized()
            u=Vector((0,0,1)).cross(tangent).normalized()
            v=u.cross(tangent)
            rings.append([Vector(x)+radius*(u*sin(TAU*k/7)-v*cos(TAU*k/7)) for k in range(7)])
        p.loft(rings+[rings[0]],frame,False)
        if style!='Round':
            center=coord(0,0,-.0018)
            for i,a in enumerate(glass):
                color='lens' if i not in (20,21,0,1) else 'enamel'
                p.face([center,a,glass[(i+1)%22]],color,(0,0,-1))
        stem=coord(width*.93,.007)
        p.pipe([stem,(s*.082,1.645,-.103),(s*.092,1.653,-.047),
                (s*.091,1.649,-.003),(s*.093,1.636,.024)],.0021 if wire else .0037,frame,7)
        p.box((stem[0]+.003*s,stem[1],stem[2]),(.006,.005,.005),'gold')
        p.oval(coord(-width,-.006,.014),(.003,.005,.012),'rim',7,4)
    p.pipe([(-.012,1.648,-.139),(0,1.65,-.144),(.012,1.648,-.139)],.0019 if wire else .0034,frame,8)
    if style=='Pilot':
        p.pipe([(-.026,1.659,-.138),(0,1.66,-.141),(.026,1.659,-.138)],.0016,'gold',6)
    p.build()
