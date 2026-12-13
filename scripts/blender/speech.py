"""Curved lip margins and a deforming mouth aperture, in chin coordinates."""
from fabric import INFLUENCE
from mathutils import Vector


def mouth(model,skin,head,surface,traits):
    # This mesh stays with the jaw. The top of the opening and both
    # corners move progressively less, so the mouth can close cleanly.
    lips=model.part('Lower lip and speech',38)
    weights={}
    def vertex(x,y,lift,movement):
        x*=traits.get('mouth',1)
        y=.050+(y-.050)*traits.get('lip',1)
        pt=head(x,y,surface(x,y)-lift)
        weights[tuple(round(a,6) for a in Vector(pt))]=movement-1
        return pt

    def rail(t):
        # The Cupid's bow peaks either side of the central groove.
        x=abs(t)
        v=.050-.0017*(1-x*x)
        peak=.0092*(1-x*x)*(1-.22*max(0,1-x/.23))
        width=.0286
        full=1-x*x
        opening=(1-x**1.8)*.00078
        move=1-x*x
        h=.0022+.0038*full
        def pos(y,z,m):
            return vertex(width*t,y,z,m)
        return [
            pos(v+peak,.0017+.0008*full,0),
            pos(v+peak*.40,h+.0004,0),
            pos(v,h,0),
            pos(v-.00018*full,h-.0004,.285*move),
            pos(v-opening,h-.0002,move),
            pos(v-.0041*full,h+.0009,move),
            pos(v-.0078*full,.0018+.001*full,move*.83)]
    rails=[rail(t) for t in (-1,-.81,-.57,-.358,-.218,0,.218,.358,.57,.81,1)]
    for k,(a,b) in enumerate(zip(rails,rails[1:])):
        tooth='sclera' if 2<=k<=7 else 'nostril'
        for j,color in enumerate(['lip','lip',tooth,'nostril','rose','rose']):
            part=skin if j<2 else lips
            part.face([a[j],b[j],b[j+1],a[j+1]],color,(0,0,-1))
    # Add a softer highlight at the centre of the lower lip.
    gloss=[vertex(x,y,d,move) for x,y,d,move in [
        (-.008,.0444,.0078,.89),(0,.0451,.0081,1),
        (.008,.0444,.0078,.89),(0,.0434,.0081,.96)]]
    lips.face(gloss,'blush',(0,0,-1))
    obj=lips.build()
    data=obj.data.attributes.new(INFLUENCE,type='FLOAT',domain='POINT')
    for key,i in lips.indices.items():
        data.data[i].value=max(-127,round(weights[key]*128))/128
