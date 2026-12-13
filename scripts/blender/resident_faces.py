"""Eight head sculpts with separate eyelids and lips for speech."""
from portrait import portrait
from studio import section

# Five successive rings between the collar and jaw, in 1/128 steps.
# These preserve area across each profile's combined nod and turn.
# The printed order also determines the portrait paint cells.
NECK_FIT={
    'Adrian':(18, 53, 94, 114, 123),
    'Alma':(19, 53, 96, 117, 124),
    'Andre':(17, 51, 89, 116, 126),
    'Benji':(17, 51, 91, 113, 124),
    'Birdie':(20, 55, 99, 116, 124),
    'Cal':(14, 50, 91, 116, 126),
    'CaptainWard':(16, 50, 89, 116, 126),
    'Cleo':(17, 51, 93, 116, 124),
    'Denny':(15, 49, 89, 117, 126),
    'Dockhand':(15, 50, 90, 116, 126),
    'Emil':(15, 50, 93, 117, 126),
    'Gil':(22, 62, 96, 116, 124),
    'Inez':(17, 51, 94, 116, 124),
    'June':(19, 53, 96, 116, 124),
    'Lin':(18, 52, 92, 116, 124),
    'Nell':(18, 52, 94, 116, 124),
    'Noor':(17, 51, 95, 115, 124),
    'Nora':(17, 51, 94, 116, 124),
    'Omar':(17, 50, 89, 114, 126),
    'Paloma':(17, 51, 94, 116, 124),
    'Pearl':(18, 52, 93, 115, 124),
    'Rafe':(16, 50, 90, 114, 126),
    'Rosa':(17, 51, 94, 115, 124),
    'Sol':(17, 51, 90, 115, 126),
    'Sora':(20, 54, 95, 117, 125),
    'Tess':(17, 51, 94, 116, 124),
    'Victor':(17, 51, 90, 115, 126),
    'Yvette':(17, 51, 94, 116, 124),
}

# Jaw, cranial width and height, cheek width, chin extension, nose depth and
# width, eye spacing and inclination, brow peak, lip width and fullness.
PROFILES=[
    (.98,.958,.960,.039,.004,.016,.013,.002,.086,.148,1.12,1.18),
    (.81,.927,1.028,-.01,0,.022,.010,-.002,.032,.150,.92,.86),
    (.93,1.045,.945,.065,.002,.021,.014,.000,-.048,.142,1.04,1.10),
    (1.045,.968,.997,.003,.005,.019,.012,.002,.096,.146,.98,1.02),
    (1.11,1.074,.97,.065,.004,.020,.014,.002,-.040,.142,1.12,1.2),
    (.98,.980,1.046,-.025,.009,.025,.010,-.001,.054,.145,.92,.86),
    (1.09,1.043,1.022,.025,.003,.023,.011,.002,-.076,.141,.98,1.06),
    (.97,1.015,.963,.055,-.003,.018,.014,.003,.079,.139,1.12,1.24)]
NAMES=['Yvette','Sora','Paloma','Lin','Andre','Gil','Victor','Emil']


def profile(model,i,level):
    keys=['jaw','width','height','cheek','chin','bridge','nose','eyes','tilt','brow','mouth','lip']
    f=dict(zip(keys,PROFILES[i]))
    f.update(freckles=i in (0,3),earring=i in (0,2,3),fold=i in (1,5,6),beard=i in (5,7),chin_lift=.006 if i==5 else 0)
    sculpt(model,f,i<4,NAMES[i],level)


def sculpt(model,f,narrow,name,level):
    model.meta={'width':f['width'],'height':f['height'],'slim':narrow,'name':name}
    if level==2:
        # Keep the chin, eye line and temple silhouette at street distance.
        p=model.part('Distant profile',32)
        rows=[(.008,.050*f['jaw'],-.026,.064),(.088,.085,.004,.105),(.154,.089,.008,.109),(.226,.068,.006,.077)]
        p.loft([section(0,1.518+y*f['height'],z-.024,w*f['width'],d,7) for y,w,z,d in rows],'skin')
        p.build()
        return
    model.meta['panel']=3+list(NECK_FIT).index(name)
    if not level:
        model.meta['neck']=True
        f={**f,'influences':NECK_FIT[name]}
    portrait(model,narrow,level==1,f,neck=level==0)
