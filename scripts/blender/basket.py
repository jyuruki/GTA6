"""Palm Grove hand baskets in metres. Handle centre is the left hand socket."""
from math import pi, sin, cos
from pathlib import Path
import os, sys
import bpy
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import xyz, clear, export
from bayside import kit, rect, slab, plate, print_on, tube, surface, bake
from mercado import badge

GRIP=(0,.449,0)


def basket(simple=False):
    m=kit('TrugLo' if simple else 'Trug')
    p,q,t=m.layers
    m.meta={'grip':GRIP,'floor':.022,'inside':[.502,.316,.319]}
    n=1 if simple else 3
    # The bottom has a continuous sealing lip. The slats flare out
    # slightly so packed trays clear the narrowest part at the floor.
    def ring(w,d,y,r=.018):
        return [(x,y,z) for x,z in rect(0,0,w,d,r,n)]
    p.loft([ring(.514,.327,.001),ring(.536,.348,.012),ring(.536,.348,.022)],
           lambda j,i:'spruce' if not j else 'jade')
    if simple:
        p.loft([ring(.528,.339,.018),ring(.555,.361,.241)],'lagoon',False)
        p.loft([ring(.554,.361,.228),ring(.571,.376,.234),ring(.571,.376,.258),
                ring(.536,.344,.258),ring(.536,.344,.232)],'pool',False)
    else:
        for s in (-1,1):
            def strut(x,z,side=False):
                loops=[]
                for h,w,delta in ((.016,.014,0),(.245,.024,.012)):
                    u=.009 if side else w
                    v=w if side else .009
                    loops.append([(xx,h,zz) for xx,zz in rect(x+delta*s*side,z+delta*s*(not side),u,v)])
                q.loft(loops,'jade' if side else 'palm',False)
            for i in range(13):strut((i-6)*.0394,s*.169)
            for i in range(7):strut(s*.263,(i-3)*.046,True)
            for v in (-1,1):
                p.loft([
                    [(x,.016,z) for x,z in rect(s*.26,v*.163,.016,.019,.004)],
                    [(x,.239,z) for x,z in rect(s*.269,v*.174,.027,.029,.005)]],
                    'lagoon',False)
        p.loft([ring(w,d,y,r) for w,d,y,r in [
            (.556,.364,.217,.028),(.573,.378,.227,.032),(.574,.379,.256,.032),
            (.564,.369,.262,.03),(.539,.347,.262,.027),(.535,.344,.25,.026),
            (.537,.345,.222,.026),(.556,.364,.217,.028)]],
            lambda i,j:('spruce','jade','pool','mint','jade','lagoon','spruce')[i],False)
        for y in (.051,.163):
            q.loft([ring(.543,.356,y),ring(.56,.368,y+.013)],'lagoon',False)
        for s in (-1,1):
            plate(q,0,.121,s*.18,.146,.124,.019,'spruce',.026,2)
            if s>0:
                badge(t,0,.114,.19,.043)
            else:
                plate(t,0,.122,-.191,.105,.056,.006,'mint',.015,2)
    path=[(-.282,.232,0),(-.272,.347,0),(-.237,.416,0),(-.209,.439,0),
          (-.178,.449,0),(.178,.449,0),(.209,.439,0),(.237,.416,0),
          (.272,.347,0),(.282,.232,0)]
    if simple:path=[path[i] for i in (0,1,2,4,5,7,8,9)]
    tube(p,path,.0085,'graphite',5 if simple else 9,(0,0,1))
    if not simple:
        tube(q,[(-.091,.449,0),(-.078,.449,0),(.078,.449,0),(.091,.449,0)],
             [.009,.0105,.0105,.009],'ink',10,(0,1,0))
        for s in (-1,1):
            tube(t,[(s*.259,.237,0),(s*.291,.237,0)],.022,'spruce',11,(0,1,0))
            tube(t,[(s*.29,.237,0),(s*.295,.237,0)],.013,'brass',10,(0,1,0))
            tube(t,[(s*.079,.449,0),(s*.086,.449,0)],.012,'brass',10,(0,1,0))
    return m.finish()


def small_goods():
    """Keep paint and silhouette on the compact version used in the distance."""
    import market
    market.models.clear()
    for fn in (market.produce,market.pantry,market.chiller,market.counter):fn()
    for item in market.models:
        for ob in item.objects:
            bpy.context.view_layer.objects.active=ob
            before=[list(v.co) for v in ob.data.vertices]
            triangles=sum(len(f.vertices)-2 for f in ob.data.polygons)
            mod=ob.modifiers.new('Aisle distance','DECIMATE')
            mod.ratio=min(.754,72/triangles)
            bpy.ops.object.modifier_apply(modifier=mod.name)
            # Match the box on all axes so small cartons and trays still
            # rest on one another after simplification.
            for axis in range(3):
                lo=min(p[axis] for p in before)
                hi=max(p[axis] for p in before)
                left=min(v.co[axis] for v in ob.data.vertices)
                right=max(v.co[axis] for v in ob.data.vertices)
                if right>left:
                    for v in ob.data.vertices:v.co[axis]=lo+(hi-lo)*(v.co[axis]-left)/(right-left)
            ob.data.validate()
            ob.data.update()
            for poly in ob.data.polygons:poly.use_smooth=False
    return market.models


def build():
    clear()
    trugs=[basket(),basket(True)]
    for item in trugs:
        surface(item)
        bake(item)
    goods=small_goods()
    export(trugs+goods,'studio-trug.js',20000)


if __name__=='__main__':
    build()
