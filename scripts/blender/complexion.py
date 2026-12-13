"""Rest-space paint for Mara, Ellis, hair and fabric.

The top two squares use chin coordinates from portrait.py. Lower left
holds three different fibre patterns in the colour channels. Lower right
holds shirt and trouser folds. White balance is neutral at byte 128.
All maps are created inside Blender, in linear data space.
"""
import hashlib
import os
from pathlib import Path
import subprocess
import tempfile
import bpy
import numpy as np
from math import pi

ROOT=Path(__file__).resolve().parents[2]
N=512
seed=np.random.default_rng(395207)
a=(np.arange(N)+.5)/N
u,v=np.meshgrid(a,1-a)


def noise(freq,rows=0):
    """Interpolated value field, stationary in the undeformed mesh."""
    rows=rows or freq
    pixels=seed.normal(size=(rows+1,freq+1))
    x=u*freq
    y=v*rows
    i=x.astype(int)
    j=y.astype(int)
    x-=i
    y-=j
    x=x*x*(3-2*x)
    y=y*y*(3-2*y)
    return ((pixels[j,i]*(1-x)+pixels[j,i+1]*x)*(1-y)+
            (pixels[j+1,i]*(1-x)+pixels[j+1,i+1]*x)*y)


def spot(q,r=1):
    return np.exp(-(q/r)**2)


def edge(x,low,high):
    w=np.clip((x-low)/(high-low),0,1)
    return w*w*(3-2*w)


def skin(mara):
    x=(u-.5)*.23
    z=np.abs(x)
    y=v*.258-.008
    eyeline=.121 if mara else .119
    chin=.051
    result=np.ones((N,N,3))
    def add(mask,r,g=None,b=None):
        result[:]+=mask[:,:,None]*[r,g if g is not None else r,b if b is not None else r]
    def pool(cx,cy,w,h):
        return spot(z-cx,w)*spot(y-cy,h)

    # Hairline, ear and temples. Two broad colour zones keep the centre
    # of a forehead warm and the compressed halves at the temples cool.
    add(edge(z,.051,.096)*.83,-.106,-.122,-.097)
    add(pool(.081,.144,.021,.031),-.063,-.098,-.077)
    add(pool(.022,.158,.044,.026),.052,.037,.022)
    add(spot(y-.178-.003*np.sin(82*x),.009),-.111,-.108,-.088)
    add(pool(.090,.109,.010,.023),.121,.035,.014)
    add(pool(.095,.093,.012,.011),.105,.016,.019)
    add(pool(.065,.083,.025,.022),.061,-.042,-.013)
    add(pool(.048,.097,.021,.013),.031,-.016,-.023)
    add(pool(.046,.107,.019,.005),.028,.009,.007)
    add(pool(.036,.077,.033,.025),.033,-.008,-.004)
    add(pool(.030,.038,.024,.014),-.056,-.056,-.044)
    add(spot(y-.006,.016),-.119,-.106,-.086)

    # Follow the arch and slope of the upper lid. Small asymmetries are
    # visible on close lenses but don't change the lid or pupil geometry.
    arch=1-((z-.035)/.019)**2
    eye=edge(arch,-.43,.24)
    h=eyeline+.0101*arch+.041*(z-.033)+.00053*np.sin(x*173)
    add(pool(.034,eyeline+.006,.022,.013),-.154,-.217,-.169)
    add(eye*spot(y-h,.00125),-.147,-.169,-.134)
    add(eye*spot(y-h-.0027,.00175),.067,.035,.054)
    add(eye*spot(y-eyeline-.0047*arch,.0027),-.063,-.119,-.083)
    add(pool(.032,eyeline-.006,.019,.009),-.075,-.094,-.078)
    add(eye*spot(y-eyeline+.0092*arch+.002,.00176),-.052,-.073,-.047)
    add(eye*spot(y-eyeline+.0128*arch+.001,.00165),.033,.035,.024)
    add(pool(.056,eyeline+.001,.008,.007),-.084,-.113,-.072)
    add(pool(.036,eyeline+.019,.021,.007),-.062,-.082,-.043)
    add(pool(.015,eyeline,.006,.009),-.094,-.087,-.056)
    add(pool(.008,.093,.004,.012),-.049,-.077,-.081)

    # Bridge, wings, corners of the lips, philtrum and the chin groove.
    add(pool(.0105,.108,.0051,.019),-.139,-.132,-.10)
    add(pool(0,.108,.005,.021),.057,.048,.029)
    add(pool(.016,.082,.0053,.006),-.064,-.108,-.119)
    add(pool(.004,.086,.008,.006),.103,.033,.024)
    add(pool(.010,.0775,.009,.0023),-.154,-.188,-.158)
    add(pool(0,.074,.012,.004),-.16,-.19,-.17)
    add(pool(0,.064,.0035,.007),-.062,-.087,-.063)
    add(pool(.0048,.064,.0022,.0054),.035,.02,.011)
    add(pool(.017,chin+.003,.014,.011),.023,-.046,-.025)
    add(pool(.026,chin,.005,.004),-.121,-.145,-.131)
    add(spot(y-.037-.003*(z/.015)**2,.0036)*spot(z,.021),-.121,-.14,-.116)
    add(pool(.002,.024,.023,.010),.05,.039,.031)
    if not mara:
        chin=edge(.079+.032*edge(z,.021,.09)-y,.017,.053)
        add(chin,-.107,-.064,-.042)
        add(chin*(noise(179)+noise(308))*.033,.91,.73,.69)
    else:
        # A light scattering of colour over the nose and cheeks.
        for i in range(117):
            cx=seed.uniform(-.065,.065)
            cy=seed.normal(.100-.003*abs(cx)/.066,.0049)
            radius=seed.uniform(.00032,.00113)
            ix=int((cx/.23+.5)*N)
            iy=int((1-(cy+.008)/.258)*N)
            s=np.s_[iy-7:iy+8,ix-7:ix+8]
            result[s]-=spot(np.hypot(x[s]-cx,y[s]-cy),radius)[:,:,None]*seed.uniform(.026,.128)*[.75,1,.81]
    bloom=.8*noise(19)+.31*noise(42)
    add(bloom,.011,-.004,-.006)
    add(.0058*noise(52)+.0081*noise(143)+.016*noise(346),1,.972,.961)
    # Bleed to a neutral margin for the smallest mip levels.
    fade=edge(z,.114,.10)*edge(y,-.008,.004)*edge(y,.25,.235)
    return 1+(result-1)*fade[:,:,None]


def fibres():
    # Directional waves with clusters separated by deeper valleys.
    s=(u-.5)*2
    q=s*(1+.33*v)-s**3*.049+.029*np.sin(10*v+4*u)+.013*noise(9,4)
    wave=.07*np.sin(q*155+5*v)+.045*np.sin(q*367+3*v)
    ends=.164*spot(np.cos(44*q+2*v),.194)
    swept=1+wave+.022*noise(238,37)-ends+.019*noise(17)
    t=6.28*np.sin(19*u+noise(16)*.44)+5*np.cos(29*v+noise(14)*.37)
    coils=.97+.074*np.sin(t*5.13)+.059*noise(139)+.052*noise(282)
    beard=.959+.111*noise(465,182)+.026*noise(142,67)+.011*noise(17,23)
    return np.stack((swept,coils,beard),axis=-1)


def cloth():
    # The long waves give a fold a light side, a dark side and a soft
    # return. The small weave vanishes before it can form moire bands.
    x=(u-.5)*1.04
    z=np.abs(x)
    y=v*1.93-.049
    result=.998+.006*noise(24,38)+.011*noise(161,301)+.016*noise(452)
    def fold(line,w,amp,fade=1):
        t=(y-line)/w
        result[:]+=amp*fade*(.63*spot(t-.806,.916)-spot(t+.326,.693))
    for height,amp,width,slope in [(1.032,.099,.018,.028),(1.072,.135,.013,-.044),
                                  (1.12,.105,.023,-.083),(1.201,.077,.018,-.112),
                                  (1.252,.053,.013,-.086)]:
        shape=(z/.173)**1.61
        line=height+slope*shape+.012*np.sin(27*x+height*145)+x*.041
        fold(line,width,amp,spot(z-.122,.091))
    fold(1.463-.461*z,.016,.052,spot(z-.135,.089))
    for y0 in (1.087,1.127,1.169):
        fold(y0+.044*np.sin(36*x+3*y0),.017,.111,spot(z-.293,.056))
    for y0,amplitude in [(.361,.078),(.408,.121),(.491,.105),(.55,.085),(.827,.175),(.199,.102),(.248,.067)]:
        fold(y0+.021*np.sin(34*x+43*y0),.014,amplitude,spot(z-.12,.087))
    result-=.132*spot(z-.191,.041)*spot(y-1.319,.071)
    result-=.088*spot(y-.927,.015)*spot(z,.172)
    result-=.093*spot(z,.039)*spot(y-.749,.191)
    result-=.082*spot(z,.078)*spot(y-1.456,.039)
    result-=.072*spot(z-.105,.083)*spot(y-.429,.055)
    return np.repeat(result[:,:,None],3,axis=2)


def paint():
    seed.bit_generator.state=np.random.default_rng(395207).bit_generator.state
    data=np.concatenate((np.concatenate((skin(True),skin(False)),axis=1),
                         np.concatenate((fibres(),cloth()),axis=1)))
    atlas=bpy.data.images.new('Bayline • Portrait paint',width=2*N,height=2*N,alpha=False)
    atlas.colorspace_settings.name='Non-Color'
    pixels=np.ones((2*N,2*N,4),'f')
    pixels[:,:,:3]=np.clip(data*128/255,0,1)
    atlas.pixels.foreach_set(pixels[::-1].ravel())
    atlas.update()
    with tempfile.TemporaryDirectory() as temp:
        folder=Path(temp)
        atlas.filepath_raw=str(folder/'map.png')
        atlas.file_format='PNG'
        atlas.save()
        atlas.pack()
        subprocess.run(['ffmpeg','-loglevel','error','-nostdin','-i',str(folder/'map.png'),
                        '-c:v','libwebp','-quality','92','-compression_level','6',
                        '-pix_fmt','yuv420p',str(folder/'map.webp')],check=True)
        encoded=(folder/'map.webp').read_bytes()
    tag=hashlib.sha256(encoded).hexdigest()[:12]
    path=Path(os.getenv('COMPLEXION_OUT',ROOT/'art'))/('portraits-'+tag+'.webp')
    path.write_bytes(encoded)
    print('Wrote',path,len(encoded),'bytes')
    atlas.filepath_raw='//portraits.png'
    return atlas


if __name__=='__main__':
    paint()
