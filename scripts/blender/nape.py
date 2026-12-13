"""Continue the chin and occipital contours down to the collar."""
from math import atan2, pi, cos, sin, exp
from mathutils import Vector
from studio import section, game
from fabric import INFLUENCE, ease
from beard import partition


THROAT=1.501
ROWS=(.156,.343,.548,.736,.882)


def base_loop():
    return section(0,THROAT,.001,.055,.054,16)


def influence(t,slim,profile=None):
    # Fit the five rings to each jaw. The narrower chin needs more
    # movement near the collar and less shear just behind the jaw.
    if t==1:return 1.
    levels=profile or ((17,51,94,116,124) if slim else (12,49,93,118,126))
    return levels[ROWS.index(t)]/128


def jaw_arc(rings,chin_lift=0):
    # A chin is lowest at its point. Lift the sides of the jaw as they
    # recede, leaving clearance for the throat when looking down.
    at_ear=rings[7][0][1]
    for k,ring in enumerate(rings[:11]):
        for j,(x,y,z) in enumerate(ring):
            slope=ease((z+.096)/.058)
            t=ease((at_ear-y)/.06)*slope
            roll=.008*slope*ease((y-1.536)/.04)*ease((1.617-y)/.044)*ease((.067-z)/.052)
            # Keep the underside clear of the neck on a long chin. Fade
            # the correction below the lower lip, before cutting stubble.
            lift=chin_lift*ease((-z-.036)/.043)*ease(1-k/4)
            ring[j]=(x+.008*t*(1 if x>0 else -1),y+max(0,at_ear-y)*.50*slope+lift,z+roll)


# Keep the entire anterior surface, including the mouth, and open a
# single border under the ears. The beard is cut before the throat.
def border(rings,side,rise):
    back=len(rings[0])-side
    return (rings[0][:side+1]+[r[side] for r in rings[1:rise]]+
            rings[rise][side:back+1]+[r[back] for r in rings[1:rise][::-1]]+
            rings[0][back:])


def join(p,lower,upper):
    """Connect the two contours without assuming identical spacing."""
    def angles(ring):
        # Index 0 is at front centre. Angles increase to the right.
        return [atan2(x,-z)%(2*pi) for x,y,z in ring]+[2*pi]
    low,high=angles(lower),angles(upper)
    assert all(b>a for ring in (low,high) for a,b in zip(ring,ring[1:]))
    i=j=0
    while i<len(lower) or j<len(upper):
        a,b=lower[i%len(lower)],upper[j%len(upper)]
        if i<len(lower) and (j==len(upper) or low[i+1]<high[j+1]):
            i+=1
            p.face([a,b,lower[i%len(lower)]],'skin')
        else:
            j+=1
            p.face([a,b,upper[j%len(upper)]],'skin')


def anatomy(p,rings,side,slim,beard=None,profile=None):
    # A fixed loop meets every high-detail garment. Each column first
    # follows the column of the neck and then flares into the jaw. The
    # underside of the chin has far less vertical travel than the nape.
    rise=7
    edge=border(rings,side,rise)
    anchor=base_loop()
    arcs=[]
    weights={}
    def store(point,weight):
        key=tuple(round(c,6) for c in Vector(point))
        weights[key]=round((weight-1)*128)/128
    for v in anchor:store(v,1/128)

    for t in ROWS:
        ring=[]
        for i,(x,y,z) in enumerate(edge):
            index=min(i,len(edge)-i)
            alpha=atan2(x,-z)
            # There are many tightly spaced samples across the lip and
            # few around the skull. Fan the columns out before bending
            # so that the lower loops do not fold on a nod and turn.
            spread=(.98*index/side if index<=side else
                    .98+.59*(index-side)/rise if index<side+rise else
                    1.57+(pi-1.57)*(index-side-rise)/(len(edge)*.5-side-rise))
            a=.38*alpha+.62*(spread if x>=0 else -spread)
            u,v=sin(a),cos(a)
            front=ease((v-.39)/.53)
            base=Vector((.055*u,THROAT,.001-.054*v))
            tip=Vector((x,y,z))
            c=Vector((.049*u,THROAT+(y-THROAT)*.377+.013*front,-.001-.043*v))
            d=Vector((.047*u,THROAT+(y-THROAT)*.77+.011*front,-.002-.046*v))
            d=d.lerp(tip,.26+.32*front)
            k=1-t
            q=k**3*base+3*k*k*t*c+3*k*t*t*d+t**3*tip
            # Paired tendons from the sternum towards the mastoid.
            ridge=exp(-((abs(a)-(.79+.90*t))/.25)**2)
            throat=exp(-(a/.36)**2)
            bulge=sin(t*pi)*(.00182*ridge+(.0004 if slim else .0027)*throat)
            q.x+=u*bulge
            q.z-=v*bulge
            ring.append(tuple(q))
            store(q,influence(t,slim,profile))
        arcs.append(ring)
    join(p,anchor,arcs[0])
    if slim or beard is False:
        p.loft([*arcs,edge],'skin',False)
    else:
        def level(t,ring):
            row=[]
            for i,q in enumerate(ring):
                index=min(i,len(ring)-i)
                angle=abs(atan2(q[0],-q[2]))
                bound=.345+.26*angle**1.28
                # The transition to stubble must end exactly on the
                # penultimate side vertex. An extra cut at the shared
                # edge would make a T junction with the rigid cheek.
                if index>=side+3:bound=1+.062*(index-side-3)
                elif index==side+2:bound=1-.052
                elif index==side+1:bound=.804
                weight=influence(t,slim,profile)
                # Merge cuts close to a ring. The 0.1 mm export should
                # never round the ends of a thin sliver onto one point.
                value=t-bound
                if abs(value)<.014:value=0.
                if abs(value-.052)<.014:value=.052
                row.append((*q,value,weight))
            return row
        def face(poly,slot):
            if len(poly)<3:return
            pts=[v[:3] for v in poly]
            for q,v in zip(pts,poly):store(q,v[4])
            p.face(pts,slot)
        levels=[level(t,r) for t,r in zip((*ROWS,1),[*arcs,edge])]
        for lo,hi in zip(levels,levels[1:]):
            for i in range(len(lo)):
                j=(i+1)%len(lo)
                strip=[lo[i],hi[i],hi[j],lo[j]]
                bare,hair=partition(strip,3,0)
                face(bare,'skin')
                if hair:
                    rim,hair=partition(hair,3,.052)
                    face(rim,'stubble')
                    face(hair,'beard')
    return weights


def collar(part,mid):
    # Same zipper as joinCollar in studio-actor.js. Both objects share
    # exactly the same weighted loop, including the first vertex.
    def angle(v):
        x,y,z=(round(c,4) for c in v)
        return atan2(x,-z)%(2*pi)
    loop=base_loop()
    join(part,sorted(mid,key=angle),loop)
    return {tuple(round(c,6) for c in Vector(q)):1/128 for q in loop}


def attach(obj,weights):
    attr=obj.data.attributes.new(INFLUENCE,type='FLOAT',domain='POINT')
    for v in obj.data.vertices:
        key=tuple(round(c,6) for c in game(v.co))
        if key in weights:attr.data[v.index].value=weights[key]
