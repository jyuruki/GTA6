"""Two original scores and the diegetic field recordings for Supper Service.

No samples. The instrument voices below use modal synthesis, formant filters
and plucked strings. The same ticket punch and chorus are heard on the street
and on the print. Generate with Python, NumPy, SciPy and FFmpeg.
"""
from pathlib import Path
from math import pi,cos,sin
from functools import lru_cache
import subprocess
import numpy as np
from scipy import signal as dsp

ROOT=Path(__file__).resolve().parents[2]
RATE=44100
BEAT=.625
TAU=2*pi
seed=np.random.default_rng(706)
def sec(s):return round(s*RATE)
def times(s):return np.arange(sec(s),dtype='f8')/RATE
def f(note):return 440*2**((note-69)/12)
def arc(t,attack,release):
    end=t[-1]
    return (1-np.exp(-3*t/attack))*np.minimum(1,np.maximum(0,(end-t)/release))**1.72
def band(x,lo,hi):
    return dsp.sosfilt(dsp.butter(2,[lo,hi],btype='bandpass',fs=RATE,output='sos'),x)
def wind(t,lo,hi):
    h=band(seed.normal(0,1,len(t)),lo,hi)
    return h/max(1e-8,np.std(h))
def norm(x):
    return x/(1.0e-6+np.abs(x).max())
def bus(seconds=62):return np.zeros((sec(seconds),2))
def mix(target,start,sound,vol,pan=.5):
    i=sec(start)
    src=sound[max(0,-i):len(target)-i]
    ch=np.column_stack([src*cos(pan*pi/2),src*sin(pan*pi/2)]) if src.ndim==1 else src
    target[max(0,i):max(0,i)+len(src)]+=ch*vol

@lru_cache(256)
def pluck(note,dur,voice='harp'):
    # The string is plucked off-centre, with slight inharmonicity at the bridge.
    t=times(dur)
    hz=f(note)
    pos={'harp':.165,'upright':.231,'felt':.124,'uke':.279}[voice]
    y=np.zeros_like(t)
    damping={'harp':2.73,'upright':2.05,'felt':1.5,'uke':5.7}[voice]
    for h in range(1,min(27,int(8800/hz)+1)):
        phase=hz*t*TAU*h*(1+.000072*h*h)
        rate=damping+.135*h+.032*h*h
        y+=np.sin(phase+.17*h)*np.exp(-rate*t)*sin(h*pi*pos)/h**1.22
    y+=wind(t,603,2703)*.047*np.exp(-t*153)
    if voice=='upright':y+=np.sin(TAU*hz*t*2)*np.exp(-t*4.4)*.133
    if voice=='felt':y+=np.sin(TAU*hz*t*1.004)*np.exp(-t*2.21)*.15
    return norm(arc(t,.011,.055)*y)

@lru_cache(120)
def mallet(note,dur,metal=False):
    t=times(dur)
    y=np.zeros_like(t)
    parts=[(1,1,1.85),(2.756,.25,3.18),(5.410,.144,6),(8.934,.047,5.65)] if metal else [(1,1,4.27),(3.979,.295,12.8),(9.754,.058,18)]
    for factor,gain,loss in parts:
        y+=np.sin(TAU*t*f(note)*factor)*gain*np.exp(-t*loss)
    return norm(y*arc(t,.006,.049))
def bowed(note,dur,violin=False,reed=False):
    t=times(dur)
    hz=f(note)
    pitch=hz*(1+.0025*np.sin(TAU*4.78*t+1.69)*np.minimum(1,t*4.47)-.011*np.exp(-t*31))
    wave=dsp.sawtooth(TAU/RATE*np.cumsum(pitch),.47 if reed else .19)
    if reed:
        out=.8*band(wave,205,940)+.21*band(wave,1020,2432)
    else:
        out=band(wave,273 if violin else 112,1227)+.32*band(wave,1576,2600)
    out+=wind(t,1910,6266)*.02
    return norm(arc(t,.161,.175)*out*(.97+.05*np.cos(TAU*t*5.1)))
def vowel(note,dur,tone,phase):
    # Three vocal formants. Portamento and asynchronous vibrato distinguish
    # the individual lines without using a recorded singer or speech corpus.
    t=times(dur)
    shapes=[[(340,96,1),(706,95,.36),(2380,232,.097)],[(432,111,.72),(805,137,.35),(2790,177,.079)],
            [(519,145,.774),(1170,148,.232),(2410,192,.148)]][tone]
    x=np.zeros_like(t)
    for layer in [-1,1]:
        fr=f(note)*2**((layer*.087-.51*np.exp(-t*15)+.104*np.sin((4.86+layer*.36)*TAU*t+phase)*np.minimum(1,t*3.9))/12)
        u=np.cumsum(fr)*TAU/RATE+phase*layer
        glottis=dsp.sawtooth(u,.183)
        v=np.diff(glottis,prepend=0)
        v+=wind(t,1900,8230)*.005
        formants=np.zeros_like(t)
        for n,w,a in shapes:
            b,c=dsp.iirpeak(n+20*layer,n/w,fs=RATE)
            formants+=a*dsp.lfilter(b,c,v)
        x+=formants
    return norm(arc(t,.303,.24)*x)
def tap(hz,noise,decay=.035):
    t=times(.28)
    click=(np.sin(TAU*t*hz)+.384*np.sin(TAU*t*hz*1.786)+noise*wind(t,670,7270))
    return norm(click*np.exp(-t/decay)*arc(t,.002,.017))
def punch(out,t,pan):
    for off,hz,level in [(0,315,.365),(.027,421,.232),(.082,1226,.171),(.138,2081,.11)]:
        mix(out,t+off,tap(hz,.63,.016+.01*off),level,pan)
def environment(s):
    street=bus(4)
    t=times(4)
    mix(street,0,wind(t,141,807)*arc(t,.16,.24)*(.017+.018*np.cos(t*2.35)**2),.64)
    for sign in [-1,1]:
        z=times(.348)
        mix(street,.298+.153*sign,np.sin(TAU*z*(351+sign*63))*arc(z,.058,.112),.031,.79)
    for i in range(4):
        mix(street,1.68+.393*i,tap(1603+i*139,.19,.062),.22 if i%2 else .37,.316)
    mix(s,39.375,street,.683)
    click=bus(3)
    for a in [.237,.433,1.457,2.199]:punch(click,a,.467)
    mix(s,5.25,click,1)
    # Winding gears, road rumble, air brakes and the dull ping of a stop bell.
    t=times(13.99)
    speed=1+.092*np.sin(t*.45)+.009*np.sin(t*7.1)
    base=np.sin(TAU/RATE*np.cumsum(speed*66))
    y=base+.279*np.sin(2*TAU/RATE*np.cumsum(speed*66))+.38*wind(t,75,477)
    mix(s,13.55,arc(t,1.29,2.13)*y,.049,.415)
    t=times(1.097)
    mix(s,13.274,wind(t,538,3483)*arc(t,.044,.886),.027)
    for v in (0,.233):mix(s,13.5+v,mallet(84,1.518,True),.14)
    for i in range(30):
        mix(s,24+.129*i,tap(305+(i%2)*60,.41,.013),.036,.648)
    for i in range(5):
        mix(s,29.612+i*1.433,tap([1970,786,1293,2415,1602][i],.239,.067),.079,.238+.131*i)
    mix(s,57.71,tap(1260,.53,.089),.159)
    mix(s,57.812,mallet(86,.809,True),.097)
    return click,street

# A 24-bar tune in F. The horn hands off to the voices or the youth strings
# after the crossing, leaving a missing bar for the sound of Little Cuba.
F=[41,57,60,64,67]
Dm=[38,53,57,60,64]
Bb=[34,53,57,62,65]
C=[36,52,55,58,62]
Gm=[31,53,58,62,65]
Am=[33,52,55,60,64]
A7=[33,52,55,61,64]
Eb=[39,55,58,62,65]
harmony=[F,Bb,F,C,Am,Dm,Gm,C,F,Eb,Bb,C,Dm,Am,Bb,C,None,Dm,Gm,C,F,Bb,C,F]
themes=[
 (0,69,1.26),(1.5,72,.32),(2.24,74,.6),(3,76,.81),
 (4,77,.96),(5.25,74,.44),(6,72,1.39),(7.666,69,.25),
 (8,67,.93),(9.5,69,.48),(10,72,1.06),(11.5,67,.38),
 (12,64,1.5),(14,62,.81),(15,64,.77)]
reply=[
 (0,69,1.16),(1.33,65,.42),(2,64,.89),(3,60,.81),
 (4,62,1.36),(5.5,64,.44),(6,65,1.65),
 (8,67,1.17),(9.66,69,.34),(10,70,.64),(11,72,.778),
 (12,67,1.131),(13.5,64,.411),(14,62,.8),(15,64,.7)]
def music():
    s=bus()
    click,street=environment(s)
    for i,chord in enumerate(harmony):
        if chord is None:continue
        root,*tones=chord
        start=i*BEAT*4
        if i>=2:
            mix(s,start,pluck(root,1.977,'upright'),.248)
            if i not in [15,22,23]:mix(s,start+2.54*BEAT,pluck(root+7,1.156,'upright'),.108)
        for j,pitch in enumerate(tones):
            mix(s,start+.018*j,pluck(pitch,2.616,'felt'),.097 if i<22 else .12,.288+j*.089)
        for k in range(5):
            off=[.75,1.53,2,2.75,3.47][k]
            if i==23 and k>1 or i==15 and k>1:continue
            n=tones[[1,3,0,2,1][k]]
            mix(s,start+BEAT*off+.014*seed.uniform(-1,1),pluck(n+(12 if i%3==1 else 0),1.218,'uke'),.074,.71)
        if i in range(5,15) or i in range(17,22):
            for j in range(8):
                k=start+BEAT*j*.5+.016*(j%2)+.01*seed.uniform(-1,1)
                t=times(.123)
                # Brushes
                mix(s,k,wind(t,5200,11963)*np.exp(-t*36)*arc(t,.007,.015),.012 if j%2 else .023,.613)
            for b in [1,3.48]:mix(s,start+b*BEAT,tap(547,.632,.022),.056,.343)
            mix(s,start,tap(87,.032,.069),.089)
    for i,phrase in enumerate([themes,reply,themes,reply,reply,themes]):
        for offset,note,beats in phrase:
            t=(i*16+offset)*BEAT
            if 39.61<t<42.5 or t>=57.41:continue
            length=beats*BEAT
            if i in [0,1,5]:
                mix(s,t,mallet(note,1.627,i!=1),.094,.388)
                mix(s,t+.011,pluck(note,1.743,'harp'),.126,.489)
            elif i==2:
                mix(s,t,bowed(note-12,.1+length,reed=True),.116,.278)
            else:mix(s,t,pluck(note,.937+length,'harp'),.062,.632)
    for j,n in enumerate([53,57,60,65,72,77,81]):
        mix(s,57.53+.083*j,mallet(n,3.31,True),.136/(1+j*.16),.353+.047*j)
    return s,click,street

def ensemble(choir):
    group=bus()
    for bar in [10,11,12,13,14,15,17,18,19,20,21,22,23]:
        root,a,b,c,d=harmony[bar]
        where=4*bar*BEAT
        # A breathing space between phrases. The lower line in the second
        # statement belongs to the grandchild Ward mentions at Pelican Pier.
        length=2.35 if bar!=23 else 3.67
        if bar in (15,22):length-=.28
        amount=.8 if bar==10 else (1.125 if 18<=bar<=21 else 1)
        if choir:
            for i,note in enumerate([root+12,a,b]):
                voice=vowel(note,length,0 if i==0 else (1+(bar+i)%2),.68*bar+.31*i)
                mix(group,where+.015+seed.uniform(0,.044),voice,amount*[.103,.09,.064][i],[.58,.23,.75][i])
        else:
            for i,note in enumerate([root+12,a,b]):
                voice=bowed(note+12 if i==2 else note,length,violin=i==2)
                mix(group,where+.032*seed.random(),voice,amount*[.048,.048,.035][i],[.74,.44,.239][i])
            if bar<22:
                for k in range(2):
                    mix(group,where+(.49+k*2)*BEAT,pluck(c+12,1.03),.08,.88)
    # Sing across the end of the bridge, fall quiet for the street,
    # then resolve the tune onto the key as Mae finds her chair.
    score=[(40,65,1.57),(42,62,.94),(43,60,.82),(44,62,1.28),(46,64,1.68)]
    for at,line in [(48,reply),(64,reply),(80,themes)]:
        for off,p,dur in line:
            if at==64 and off<4 or at+off>=92:continue
            score.append((at+off,p,dur))
    score.extend([(92,65,5.27)])
    for j,(beat,note,dur) in enumerate(score):
        t=beat*BEAT+.013*seed.uniform(-1,1)
        length=dur*BEAT
        if choir:
            mix(group,t,vowel(note-12,length+.15,1+(j%3==1),j*1.478),.151,.46)
        else:
            mix(group,t,bowed(note,length+.105,violin=True),.092,.361)
            if dur>.8:mix(group,t+.036,mallet(note+12,1.652,True),.057,.66)
    return group


def room(x):
    # A short irregular, decorrelated impulse with early bounces to locate the
    # players in the same room. Keep the low bass mostly dry.
    t=times(1.83)
    out=x.copy()
    for ch in (0,1):
        dry=x[:,ch]*.67+x[:,1-ch]*.33
        h=wind(t,258,6205)*np.exp(-t*5.1)
        h[:sec(.041)]=0
        h*=.127/np.linalg.norm(h)
        for p,g in [(.019,.089),(.033,.067),(.048,.04),(.061,.033)]:
            h[sec(p+.003*seed.random())]+=g
        out[:,ch]+=dsp.fftconvolve(dry,h)[:len(dry)]
    return out


def finish(x,level,fade):
    x=dsp.sosfilt(dsp.butter(2,38,btype='highpass',fs=RATE,output='sos'),x,axis=0)
    x[:sec(.009)]*=np.linspace(0,1,sec(.009))[:,None]
    x[-sec(fade):]*=np.linspace(1,0,sec(fade))[:,None]**2
    x*=level/np.sqrt(np.mean(x*x))
    return .86*np.tanh(x/.86)


def export(path,data):
    path.parent.mkdir(exist_ok=True)
    print(path.name,'peak',round(np.max(np.abs(data)),3),'RMS',round(np.sqrt(np.mean(data*data)),3),flush=True)
    subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y','-f','f32le','-ar',str(RATE),
        '-ac','2','-i','pipe:0','-codec:a','libmp3lame','-b:a','128k','-write_xing','1',str(path)],
        input=data.astype('<f4').tobytes(),check=True)


def print_score():
    base,ticket,street=music()
    live=bus(18)
    mix(live,0,finish(ticket,.055,.063),1)
    mix(live,13.9,finish(street,.069,.12),1)
    for choir in (True,False):
        part=ensemble(choir)
        side='chorus' if choir else 'orchestra'
        first=sec(55)
        take=room(part[first:first+sec(5)])
        mix(live,3.3 if choir else 8.6,finish(take,.112,.23),1)
        film=room(base+part)
        export(ROOT/'cinema'/(side+'.mp3'),finish(film,.115,1.21))
    export(ROOT/'audio'/'supper-live.mp3',live)


if __name__=='__main__':
    print_score()
