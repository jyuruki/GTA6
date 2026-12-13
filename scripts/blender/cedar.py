"""Weathered cedar boards, 3.2 by 4.5 metres. Red carries value, green the
slope across the boards, blue a shift from wet grey to amber heartwood."""
import hashlib
import numpy as np
import bpy
from studio import ROOT


def cedar(n=512):
    rng=np.random.default_rng(2576911)
    x,y=np.meshgrid(*[(np.arange(n)+.5)/n]*2)
    boards=24
    rows=np.floor(y*boards).astype(int)
    u=y*boards-rows

    def random_rows(a,b):
        return rng.uniform(a,b,boards)[rows]

    def noise(a,b,x=x,y=y):
        v=rng.normal(size=(b,a))
        s,t=x*a,y*b
        i,j=np.floor(s).astype(int),np.floor(t).astype(int)
        s-=i
        t-=j
        s,t=s*s*(3-2*s),t*t*(3-2*t)
        r=v[j%b,i%a]*(1-s)+v[j%b,(i+1)%a]*s
        l=v[(j+1)%b,i%a]*(1-s)+v[(j+1)%b,(i+1)%a]*s
        return r*(1-t)+l*t

    # The grain forks around knots. Vary their position, radius and angle
    # independently on each board. No two neighbouring planks share fibres.
    saw=.024*noise(5,61)+.009*noise(16,148)
    f=u+saw
    knots=np.zeros_like(x)
    eye=np.zeros_like(x)
    split=np.zeros_like(x)
    for _ in range(3):
        gate=random_rows(0,1)>.26
        dx=(x-random_rows(.01,.99))*random_rows(14,30)
        dy=(u-random_rows(.04,.96)+.38*saw)*random_rows(.78,1.52)-dx*random_rows(-.37,.37)
        r=np.sqrt(.68*dx*dx+dy*dy)
        f+=gate*dy*np.exp(-4.1*r*r)*.63
        knots+=gate*np.exp(-18*r*r)
        eye+=gate*np.cos(57*r+.33*noise(8,29))*np.exp(-8*r*r)
        split+=gate*np.exp(-np.abs(dx)*.54)*np.exp(-np.abs(dy+.37*saw)*32)

    phase=random_rows(0,2*np.pi)+.09*noise(7,171)
    # Offset the grain in sawn stock so that long stripes occasionally
    # turn back into the arched patterns of flat-sawn cedar.
    turn=random_rows(-.33,1.1)
    fibres=np.sqrt((f-turn)**2+(x-random_rows(.05,.95))**2*1.32+.048)
    rings=np.sin(fibres*random_rows(37.,68.)+phase)
    thin=np.clip((.92-rings)*1.52,0,1)
    grain=noise(11,344,x,y+saw*.024)+.52*noise(45,459,x,y+saw*.024)
    wear=noise(5,34)*.7+noise(16,81)*.42+.26*noise(27,134)
    pith=np.clip(.23+.32*noise(8,59),0,1)
    fibre_noise=noise(78,503)+rng.normal(size=x.shape)*.41
    # Two flush fasteners at each joist. The occlusion, head and slot are
    # baked into the material, so they filter together with the timber.
    dx=np.minimum(abs(x-.057),np.minimum(abs(x-.943),abs(x-.501)))+.0006*noise(5,61)
    dy=np.minimum(abs(u-.219),abs(u-.781))
    d=np.hypot(dx*3.2,dy*.1875)
    hole=np.exp(-(d/.011)**2)
    screw=np.clip((.0084-d)*370,0,1)
    slot=np.clip((.002-abs(dy*.1875-dx*3.2))*420,0,1)*screw
    edge=np.maximum(0,np.minimum(u,1-u)+.003*noise(138,49))
    bevel=np.exp(-edge*22)
    join=np.exp(-np.maximum(0,edge-.011)*60)
    side=np.minimum(x,1-x)
    end=np.exp(-side*26)
    light=.564+random_rows(-.081,.084)+.049*wear+.038*grain+.027*fibre_noise
    light-=.081*thin*pith+.31*knots+.068*eye+.26*split
    light+=.043*end*grain-.087*end-.15*bevel-.33*join
    light=light*(1-.83*hole)+.45*screw-.25*slot
    warmth=.59+random_rows(-.21,.23)+.09*wear-.32*end+.34*knots-.35*hole
    height=.09*grain+.028*fibre_noise-.13*knots-.33*hole-.33*bevel-1.24*join
    slope=(np.roll(height,1,0)-np.roll(height,-1,0))*.5
    green=.5+.46*slope/np.sqrt(.18+slope*slope)
    return np.clip(np.dstack([light,green,warmth,np.ones_like(x)]),0,1).astype(np.float32)


def bake_wood():
    data=cedar()
    n=len(data)
    code=hashlib.sha256(np.rint(255*data).astype(np.uint8).tobytes()).hexdigest()[:12]
    image=bpy.data.images.new('Cedar • tone, tangent slope and weathering',n,n,alpha=False)
    image.colorspace_settings.name='Non-Color'
    image.pixels.foreach_set(np.ascontiguousarray(data[::-1]).ravel())
    image.update()
    output=ROOT/'art'/('cedar-'+code+'.png')
    image.filepath_raw=str(output)
    image.file_format='PNG'
    image.save()
    image.pack()
    image.filepath='//'+output.name
    return image,output.name
