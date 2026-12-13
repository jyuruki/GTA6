"""Keep street silhouettes, common bodies and the exact rotation axes together."""
from studio import export,game


def cradle(model,head):
    # Match earWidth on the exported 0.1 mm grid. Different head
    # heights can put a different lock of hair under the earpiece.
    points=set()
    for ob in model.objects:
        if ob['joint']!=32:continue
        for v in ob.data.vertices:
            x,y,z=(round(t*10000) for t in game(v.co))
            if x>0 and 14500<=y<=16700 and -1620<=z<=240:
                points.add((x,y/10000-1.518,z/10000+.067))
    points=sorted(points,reverse=True)
    result=[]
    for h in ([1000] if head else range(900,1101)):
        top=0
        for x,y,z in points:
            k=y*(h/1000)-.039
            if abs(-.849*k+.529*z)<.039 and abs(.529*k+.849*z)<.078:
                top=x
                break
        if not result or top!=result[-1]:result.extend((h,top))
    return result


def publish(models,name):
    coarse=[]
    detail=[]
    for key,model in models.items():
        if key.endswith(('Lo','Md')) or key in ('Classic','Slim'):
            coarse.append(model)
        else:
            detail.append(model)
            if hasattr(model,'meta') and 'iris' in model.meta:
                # A distant passenger must look round the same pivot even
                # before the close head is available over the network.
                models[key+'Md'].meta['iris']=model.meta['iris']
                models[key+'Md'].meta['receiver']=cradle(model,True)
            elif key not in ('Sun','Round'):
                models[key+'Md'].meta={'receiver':cradle(model,False)}
    assert len(coarse)+len(detail)==len(models)
    export(coarse,'studio-'+name+'-street.js')
    export(detail,'studio-'+name+'-close.js')
