"""Build a seamless 5.6 m square of wind combs, salt and shell fragments."""
import hashlib
import bpy
import numpy as np

from studio import ROOT


def drift(n=512):
    rng=np.random.default_rng(73623217)
    x,z=np.meshgrid(*[(np.arange(n)+.5)/n]*2)

    def field(a,b):
        noise=rng.normal(size=(b,a))
        u,v=x*a,z*b
        i,j=np.floor(u).astype(int),np.floor(v).astype(int)
        u-=i
        v-=j
        u=u*u*(3-2*u)
        v=v*v*(3-2*v)
        p=noise[j%b,i%a]*(1-u)+noise[j%b,(i+1)%a]*u
        q=noise[(j+1)%b,i%a]*(1-u)+noise[(j+1)%b,(i+1)%a]*u
        return p*(1-v)+q*v

    # Interrupt the windward crest where two trains of ripples merge.
    tau=np.pi*2
    fold=.67*field(4,4)+.32*field(13,7)+.14*field(27,18)
    trough=tau*(21*x-7*z+fold)
    cross=tau*(23*x-5*z+fold*.76+.22*field(5,3))
    fade=np.clip(.5+.64*field(5,4),0,1)
    flow=np.sin(trough)*fade+np.sin(cross)*(1-fade)
    edge=np.sin(2*trough-.72)*fade+np.sin(2*cross-.72)*(1-fade)
    wind=np.clip(.52+.43*field(5,4)+.18*field(14,14),0,1)
    ridges=wind*(.83*flow+.21*edge)
    fines=.54*field(173,161)+.46*field(293,301)+.4*rng.normal(size=x.shape)
    wave=.66*field(29,41)+.31*field(64,87)+.21*field(131,156)
    salt=.27*field(8,8)+.44*field(14,16)+.28*field(42,35)
    depth=.31*ridges+.086*fines+.079*wave+.031*salt
    light=.52+.043*ridges+.097*fines+.041*wave+.158*salt
    # Ordinary beach grit with a few larger fan-shaped shells. Wrap
    # fragments over the border before differentiating the relief.
    for _ in range(712):
        i,j=rng.integers(0,n,2)
        if salt[j,i]<-.17 and rng.random()<.77:
            continue
        r=.84+rng.pareto(2.1)*.81
        r=min(5.2,r)
        m=int(2.1*r)+2
        u,v=np.meshgrid(*[np.arange(-m,m+1)]*2)
        ix,iz=(u+i)%n,(v+j)%n
        a=rng.uniform(0,tau)
        du=(u*np.cos(a)-v*np.sin(a))/r
        dv=(v*np.cos(a)+u*np.sin(a))/r
        shell=r>2.41 and rng.random()<.56
        ribs=np.cos(12*np.arctan2(du,dv+1.55))
        if shell:
            length=np.hypot(du/(.82+.32*dv+.033*ribs),dv)
            weight=.89+.21*ribs
        else:
            length=np.hypot(du*rng.uniform(.86,2.9),dv)
            weight=.84
        shape=np.clip((1.-length)*2.7,0,1)
        pigment=rng.uniform(.13,.4) if shell else rng.uniform(-.27,.35)
        depth[iz,ix]+=.56*weight*shape
        light[iz,ix]+=pigment*weight*shape
    def grad(index):
        slope=np.roll(depth,1,index)-np.roll(depth,-1,index)
        return .5+.475*slope/np.sqrt(.71+slope*slope)
    # Put the edge distance of an irregular bubble film in alpha. Two
    # scales come from the same wrapped channel in the surf shader.
    rings=58
    shiftx=.133*field(13,14)+.057*field(38,36)
    shiftz=.133*field(11,12)+.057*field(42,38)
    u=x*rings+shiftx
    v=z*rings+shiftz
    dx,dz=rng.uniform(.07,.93,(2,rings,rings))
    left,top=np.floor(u).astype(int),np.floor(v).astype(int)
    f,g=np.full_like(x,4.),np.full_like(x,4.)
    for a in range(-1,2):
        for b in range(-1,2):
            i=left+a
            j=top+b
            rx=u-i-dx[j%rings,i%rings]
            rz=v-j-dz[j%rings,i%rings]
            r=rx*rx+rz*rz
            g=np.minimum(g,np.maximum(f,r))
            f=np.minimum(f,r)
    thickness=np.sqrt(g)-np.sqrt(f)
    film=.211+.779*np.exp(-4.2*thickness)
    return np.clip(np.dstack([light,grad(1),grad(0),film]),0,1).astype(np.float32)


def bake_drift():
    data=drift()
    n=len(data)
    code=hashlib.sha256(np.rint(255*data).astype(np.uint8).tobytes()).hexdigest()[:12]
    image=bpy.data.images.new('Windrows • sand, slopes and bubble film',n,n,alpha=True)
    image.alpha_mode='CHANNEL_PACKED'
    image.colorspace_settings.name='Non-Color'
    image.pixels.foreach_set(np.ascontiguousarray(data[::-1]).ravel())
    image.update()
    output=ROOT/'art'/('strand-'+code+'.png')
    image.filepath_raw=str(output)
    image.file_format='PNG'
    image.save()
    image.pack()
    image.filepath='//'+output.name
    return image,output.name
