"""Eight head sculpts with separate eyelids and lips for speech."""
from portrait import portrait
from studio import section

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
    f.update(freckles=i in (0,3),earring=i in (0,2,3),fold=i in (1,5,6),beard=i in (5,7))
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
    portrait(model,narrow,level==1,f)
