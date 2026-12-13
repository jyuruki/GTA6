"""Ocean Watch. Three portraits, fitted rescue gear and the open-water club."""
from pathlib import Path
import os
import sys
from math import cos, sin, pi

sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import Model,clear,section,export,TAU
from residents import base,collection,SUFFIX
from resident_faces import sculpt
from contact import bake
from fabric import print_blocks,denim_weights
from hands import hand
from swimwear import sleeve,reef_boot
from tailor import extra

# jaw, skull width and height, cheek, chin, nose bridge and span, eye
# spacing, lid inclination, brow height, lip breadth and fullness
faces={
    'Tess':(.895,1.013,.959,.055,-.001,.017,.013,.003,-.034,.152,1.125,1.20),
    'Omar':(1.115,1.052,1.033,.016,.009,.024,.014,-.002,.038,.138,1.078,1.05),
    'Noor':(.978,.945,1.068,-.003,.006,.027,.011,.002,.053,.147,1.01,1.127)
}

swatches=dict({**base,**extra},cord='#2d4147',brass='#eeb252',rubber='#283244',glass='#6299aa',
              echo='#d5ebe4',inset='#e7b550',pocket='#ab3f2b',web='#193747',capline='#355157')


def head(model,who,lod):
    keys='jaw width height cheek chin bridge nose eyes tilt brow mouth lip'.split()
    f=dict(zip(keys,faces[who]))
    f.update(freckles=who in ('Tess','Omar'),earring=who=='Tess',
             fold=who!='Tess',beard=who=='Omar',mature=who=='Noor')
    sculpt(model,f,who!='Omar',who,lod)


def top(model,slim,lod):
    p=model.part('Relay • sun shirt and side panels',33)
    scale=.936 if slim else 1.043
    bust=.211 if slim else .222
    rows=[
        (.937,.191,.143,.147,.004),(.959,.194,.145,.141,.004),(.966,.199,.151,.144,.005),
        (.982,.198,.151,.145,.005),(1.012,.191,.149,.139,.005),
        (1.036,.196,.15,.137,.004),(1.056,.184,.146,.14,.005),
        (1.127,.168 if slim else .184,.132,.134,.003),
        (1.186,.173 if slim else .188,.135,.135,.001),
        (1.236,.189,.141,.134,0),(1.281,bust*.967,.15,.138,-.002),
        (1.329,bust,.155,.137,-.003),(1.38,bust,.14,.133,.002),
        (1.422,bust,.119,.122,.006),(1.442,bust*.87,.102,.112,.008),
        (1.453,bust*.69,.091,.104,.009),(1.467,.109,.077,.082,.008),
        (1.48,.084/scale,.072,.077,.006),(1.489,.076/scale,.069,.069,.004),
        (1.501,.06/scale,.057,.057,.004)]
    def ring(j,n):
        y,w,f,b,z=rows[j]
        curve=[.0,.0,.0,.002,.004,.011,.006,.016,.033,.037,.022,.007,.0,.0,.0,.0,.0,.0,.0,.0][j]
        q=section(0,y,z,scale*w,f,n,b,.912)
        return [(x,h+curve*(abs(sin(i*TAU/n))**1.74-.31),d) for i,(x,h,d) in enumerate(q)]
    def colour(j,i):
        k=cuts[j]
        edge=abs(cos(TAU*(i+.5)/n))
        if k<2 or k==17:return 'hem'
        if k in (2,15) or k==10 and edge<.624:return 'stripe'
        if k==16 or k==18:return 'tee'
        if edge<.339:return 'panel' if k>10 else 'hem'
        if edge<.49 and k<12:return 'stripe'
        if k in (4,6) and edge<.85:return 'panel'
        if k>=13:return 'panel'
        return 'coat'
    cuts=[range(20),[0,2,3,6,7,9,11,12,13,15,17,19],[0,3,7,10,13,15,19]][lod]
    n=[28,16,9][lod]
    rings=[ring(j,n) for j in cuts]
    p.loft(rings,colour)
    neck=[(1.456,.008,.066,.06),(1.491,.004,.061,.056),
          (1.511,0,.054,.053),(1.556,-.006,.051,.052),(1.587,-.008,.054,.057)]
    p.loft([section(0,y,z,w,d,(14,10,6)[lod]) for y,z,w,d in neck],'shade',False)
    p.build()
    if lod==2:return
    p=model.part('Relay • broken sun and two wave crests',33)
    patch=print_blocks(rings)
    def badge(x,y,r,back):
        def print_at(coords,ink):
            patch(p,[(x+a*r,y+b*r) for a,b in coords],ink,.0044,back)
        steps=12 if not lod else 6
        print_at([(cos(pi*k/steps),sin(pi*k/steps)) for k in range(steps+1)],'stripe')
        for h in (0,-.412):
            print_at([(-1.46,h-.161),(-.48,h-.161),(-.74,h-.382),(-1.19,h-.382)],'tee')
            print_at([(-.423,h-.382),(-.193,h-.161),(1.42,h-.161),(1.117,h-.382)],'tee')
    badge(.086,1.334,.023,False)
    badge(0,1.268,.075,True)
    p.build()
    p=model.part('Relay • timing whistle and braided cord',33,'watch')
    for s in [-1,1]:
        cord=[(s*.061,1.478,.013),(s*.082,1.481,-.034),(s*.067,1.454,-.087),
              (s*.053,1.421,-.121),(s*.041,1.38,-.153),(s*.028,1.338,-.167),
              (s*.015,1.293,-.164),(0,1.248,-.153)]
        p.pipe(cord,.0034,'cord',6)
    p.pipe([(0,1.264,-.155),(0,1.241,-.157)],.0074,'brass',8)
    p.pipe([(0,1.243,-.157),(.005,1.207,-.156)],[(.006,.005),(.011,.007)],'rubber',8)
    p.pipe([(-.008,1.206,-.156),(.017,1.206,-.156)],.011,'brass',10,axis=(0,1,0))
    p.box((.004,1.218,-.163),(.012,.007,.004),'echo')
    p.build()


def lower(model,slim,lod):
    waist=model.part('Signal • trunks and drawstring',0)
    fit=.184 if slim else .199
    n=[20,12,8][lod]
    seat=[(.792,.68,.097),(.835,.961,.131),(.886,1.045,.146),
          (.919,1.053,.152),(.935,1.039,.15),(.959,1.014,.142),(.998,.974,.126)]
    if lod:seat=[seat[i] for i in (0,2,4,6)]
    waist.loft([section(0,y,.008,w*fit,d,n,power=.9) for y,w,d in seat],
               lambda j,i:'web' if j==3 else 'pants')
    if lod==0:
        for s in [-1,1]:
            waist.pipe([(s*.011,.918,-.146),(s*.008,.903,-.151),(s*.024,.855+s*.008,-.149)],
                       .0031,'tee',6)
            waist.pipe([(s*.024,.855+s*.008,-.149),(s*.026,.846+s*.008,-.147)],.0035,'brass',6)
    waist.build()
    n=[16,10,6][lod]
    width=.985 if slim else 1.055
    knee=(.49,.116,-.018,.063,.07)
    thigh=[knee,(.518,.115,-.013,.066,.074),(.546,.114,-.008,.07,.08),
           (.578,.114,-.004,.076,.086),(.61,.111,0,.081,.096),
           (.615,.111,0,.098,.115),(.626,.111,.001,.099,.116),
           (.637,.11,.002,.098,.115),(.654,.11,.003,.1,.114),(.707,.108,.008,.101,.117),
           (.756,.106,.013,.105,.122),(.811,.105,.012,.107,.123),(.852,.102,.012,.105,.132),
           (.889,.102,.014,.098,.129),(.929,.099,.011,.088,.119)]
    calf=[(.11,.123,.014,.035,.042),(.16,.123,.014,.038,.047),
          (.184,.123,.013,.04,.05),(.26,.121,.018,.052,.062),
          (.312,.121,.019,.06,.072),(.354,.12,.012,.063,.072),
          (.405,.118,.002,.06,.071),(.439,.117,-.009,.059,.068),
          (.467,.116,-.014,.061,.068),knee]
    for j,s in enumerate((-1,1)):
        for upper,rows in [(True,thigh),(False,calf)]:
            leg=model.part('Signal • side gusset' if upper else 'Shins and calves',(10 if upper else 14)+j)
            cuts=([range(15),[0,2,4,5,7,8,10,12,14],[0,4,5,8,11,14]] if upper else
                  [range(10),[0,2,4,6,8,9],[0,2,5,9]])[lod]
            rings=[]
            for i in cuts:
                y,x,z,w,d=rows[i]
                if lod==2 and y==knee[0]:y+=-.036 if upper else .039
                loop=section(s*x,y,z,w*width,d,n)
                slope=(.016 if upper and i in range(4,9) else 0)
                rings.append([(u,h+slope*sin(TAU*k/n)*s,v) for k,(u,h,v) in enumerate(loop)])
            def paint(k,i):
                if not upper or cuts[k]<5:return 'skin'
                rim=s*sin(TAU*(i+.5)/n)
                if cuts[k]==5:return 'band'
                if rim>.86:return 'wash'
                if rim>.714:return 'seam'
                if cuts[k]==7:return 'inset'
                return 'pants'
            leg.loft(rings,paint,lod==2)
            if lod!=2:
                if upper:leg.face(rings[-1][::-1],'pants')
                else:leg.face(rings[0],'skin')
            ob=leg.build()
            if lod!=2:denim_weights(ob,upper)
        if not lod:
            patch=print_blocks([section(s*x,y,z,w*width,d,n) for y,x,z,w,d in thigh[8:13]])
            tab=model.part('Signal • outer pocket',10+j,'watch')
            patch(tab,[(s*u,v) for u,v in [(.119,.707),(.15,.693),(.177,.696),
                  (.191,.782),(.12,.778)]],'pocket',.005)
            patch(tab,[(s*u,v) for u,v in [(.12,.784),(.191,.788),
                  (.189,.802),(.12,.798)]],'band',.0055)
            tab.build()


def kit(model,slim,lod):
    model.meta={'slim':slim}
    top(model,slim,lod)
    lower(model,slim,lod)
    for j,s in enumerate((-1,1)):
        if lod==2:
            arm=model.part('Range • sleeve',12+j)
            arm.pipe([(s*(.16 if slim else .204),1.434,0),
                      (s*(.198 if slim else .222),1.325,.006),
                      (s*(.25 if slim else .272),1.12,.011)], [.05,.067,.049],
                     lambda k,i:'panel' if k==0 else 'coat',5)
            arm.build()
            arm=model.part('Range • cuff and fingers',16+j)
            end=s*(.235 if slim else .26)
            arm.pipe([(s*(.24 if slim else .272),1.188,.013),(end,.944,-.029),
                      (end,.908,-.033),(end,.76,-.044)], [.053,.033,.033,.021],
                     lambda k,i:('coat','hem','skin')[k],5)
            arm.build()
            leg=model.part('Range • boot',34+j)
            leg.loft([section(s*.123,y,z,w,d,6) for y,z,w,d in
                      [(.025,-.041,.066,.149),(.15,.015,.061,.081)]],'shoe')
            leg.build()
            continue
        sleeve(model,slim,lod>0,s)
        wrist=(s*(.235 if slim else .26),.916,-.032)
        fit=.866 if slim else 1.01
        if not lod:
            loop=section(*wrist,.025*fit,.03*fit,10)
            hand(model,wrist,s,fit,loop)
        else:
            x,y,z=wrist
            palm=model.part('Stroke • palm and thumb',39+j)
            palm.loft([section(x+s*d,y+h,z-.007,w*fit,b*fit,6) for h,d,w,b in
                      [(-.151,-.007,.012,.024),(-.098,.003,.019,.043),
                       (-.045,0,.024,.041),(.014,0,.024,.031)]],'skin')
            if lod==1:
                palm.pipe([(x,y-.044,z-.028),(x-.021*s,y-.086,z-.061)],[.017,.009],'skin',6)
            palm.build()
    if lod!=2:reef_boot(model,slim,lod>0)

def cap(model,lod):
    """Tailored silicone cap, two inset lenses and a split strap."""
    p=model.part('Break • panelled swim cap',32)
    n=[32,16,10][lod]
    rows=[(1.704,.104,.12,.127),(1.709,.11,.123,.131),(1.723,.111,.122,.133),
          (1.749,.103,.115,.122),(1.767,.089,.098,.108),
          (1.784,.066,.076,.077),(1.793,.043,.048,.05),(1.8,.017,.019,.02)]
    cuts=[range(8),[0,2,3,5,7],[0,3,5,7]][lod]
    rings=[]
    for k in cuts:
        y,w,f,b=rows[k]
        ring=section(0,y,-.016,w,f,n,b)
        rings.append([(x,h-max(0,1-k/5)**1.3*(1-cos(TAU*i/n))*.059,z)
                      for i,(x,h,z) in enumerate(ring)])
    def colour(j,i):
        a=abs(cos((i+.5)*TAU/n))
        if cuts[j]==0:return 'capline'
        if .415<a<.592:return 'tee'
        if a<.414:return 'panel'
        return 'cap'
    p.loft(rings,colour,False);p.face(rings[-1][::-1],'cap')
    p.build()
    if lod==2:return
    p=model.part('Break • smoked goggles',32)
    p.pipe([(-.023,1.647,-.139),(0,1.651,-.148),(.023,1.647,-.139)],.0056,'rubber',6)
    for s in (-1,1):
        # The seal touches the orbit below the brow. The convex outer
        # hull sits clear of the lashes at either end of the blink.
        steps=10 if lod else 20
        def lens(w,h,d):
            return [(s*(.039+w*sin(i*TAU/steps)),1.638+h*cos(i*TAU/steps)+.002*sin(i*TAU/steps),
                     d+.013*sin(i*TAU/steps)) for i in range(steps)]
        frame=[(.028,.021,-.104),(.036,.026,-.118),(.035,.026,-.129),(.031,.022,-.139),
               (.028,.019,-.14),(.023,.015,-.145),(.011,.005,-.149)]
        p.loft([lens(*f) for f in frame],lambda k,i:
               'rubber' if k<2 else 'capline' if k==2 else 'echo' if k==3 else 'glass')
        for dy in (-1,1):
            path=[(.065,1.642,-.116),(.085,1.65,-.092),(.105,1.661,-.056),
                  (.111,1.67,.003),(.097,1.684,.052),(.063,1.706,.09),(.001,1.716,.106)]
            p.pipe([(s*x,y+dy*(.002+i*.00194),z) for i,(x,y,z) in enumerate(path)],
                   (.004,.003),'rubber',4,axis=(0,1,0))
        if not lod:
            p.oval((s*.032,1.645,-.15),(.012,.0018,.0015),'echo',8,3,.29*s)
    p.build()


def build():
    clear()
    store=collection('Profiles and equipment • three distances')
    models={}
    for lod,suffix in enumerate(SUFFIX):
        for key in [*faces,'RelaySlim','RelayWide','BreakCap']:
            model=Model(key+suffix,(0,0,0),swatches,store)
            if key in faces:head(model,key,lod)
            elif key=='BreakCap':cap(model,lod)
            else:kit(model,key=='RelaySlim',lod)
            slots={mat.name.split(' / ',1)[1] for obj in model.objects for mat in obj.data.materials}
            model.palette={k:swatches[k] for k in sorted(slots)}
            bake(model)
            models[model.key]=model
    export(models.values(),'studio-shore-team.js')
    if os.getenv('KIT_ONLY'):return
    from shore_show import publish
    publish(models,store)


if __name__=='__main__':
    build()
