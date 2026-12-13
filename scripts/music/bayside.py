"""Three original sides for the apartment turntable and Sol's booth.
Generate using Python, NumPy, SciPy and FFmpeg. All sounds start as
oscillators, filtered noise, drum resonances or plucked-string models.
"""
from math import pi, sin, cos
from hashlib import sha256
from functools import lru_cache
from tempfile import TemporaryDirectory
from pathlib import Path
import json
import numpy as np
from scipy import signal as dsp
from supper import (RATE, TAU, ROOT, f, sec, seed, times, norm, wind, arc, bus,
                    pluck, mix, mallet, room, finish, export)


@lru_cache(128)
def suitcase(note,length):
    """Soft tines with a fast hammer overtone and a tremolo return."""
    t=times(length)
    a=TAU*f(note)*t
    hammer=.39*np.sin(2.013*a)*np.exp(-t*9.1)+.17*np.sin(6.23*a)*np.exp(-t*26)
    body=np.sin(a+hammer)+.128*np.sin(a*2.006+.71)*np.exp(-t*2.5)
    bell=.19*np.sin(a*3.994)*np.exp(-t*4.33)+.037*np.sin(a*7.03)*np.exp(-t*12.1)
    return norm((body+bell)*arc(t,.015,.183)*np.exp(-t*1.78)*(1+.108*np.sin(t*29.3)))


@lru_cache(96)
def lead(note,length,style):
    t=times(length)
    hz=f(note)
    bend=1-.008*np.exp(-t*45)+.0031*np.sin(TAU*5.016*t)*np.minimum(1,t*4)
    phase=np.cumsum(bend)*TAU*hz/RATE
    if style==0:
        # An airy reed played a little behind the beat.
        voice=.717*np.sin(phase)+.303*np.sin(3.009*phase)+.108*np.sin(5*phase)
        voice+=.062*np.sin(2*phase)+.039*wind(t,1551,4311)
        return norm(arc(t,.097,.127)*voice*(1+.051*np.sin(t*28)))
    if style==1:
        voice=np.zeros_like(t)
        for d,p in ((-.006,.815),(0,1),(.0049,.744)):
            for i in range(1,7):
                voice+=np.sin(phase*(1+d)*i)*np.exp(-t*(i-1)*2.15)*p/i**1.31
        return norm(np.tanh(voice*.72)*arc(t,.05,.124)*np.exp(-t*1.13))
    return mallet(note,length,True)


@lru_cache(18)
def drum(kind,variant=0):
    t=times(.774 if kind!='open' else .986)
    if kind=='kick':
        y=np.sin(TAU*(t*(53+variant)+.636*(1-np.exp(-t*138))+.284*(1-np.exp(-t*27))))*np.exp(-t*12.43)
        y+=.205*wind(t,911,3539)*np.exp(-t*161)
    elif kind=='snare':
        y=.807*wind(t,2175,8775)*np.exp(-t*(17+variant))
        y+=np.sin(TAU*(t*192+.104*(1-np.exp(-t*106))))*np.exp(-t*25)
        y+=.243*wind(t,681,4672)*np.exp(-t*13)
    elif kind in ('chick','open','shaker'):
        y=(wind(t,6631,14038)+.37*wind(t,4342,6281))
        y*=np.exp(-t*({'chick':44,'open':10,'shaker':25}[kind]+variant*3))
    elif kind=='snap':
        y=np.zeros_like(t)
        for at in (0,.006,.016,.025):
            y+=wind(t,782,5349)*np.where(t>at,np.exp(-(t-at)*62),0)
        y+=.62*wind(t,891,4397)*np.exp(-t*16)
    else:
        tone={'wood':973,'low':216,'high':379,'stick':1698}[kind]+variant*4
        a=TAU*t*tone
        y=(np.sin(a)+.413*np.sin(1.549*a)+.24*np.sin(1.682*a))*np.exp(-t*(37 if tone>600 else 18))
        y+=.54*wind(t,1610,5196)*np.exp(-t*81)
    return norm(y*arc(t,.011 if kind=='shaker' else .0018,.058))


def rhythm(out,at,b,bar,side):
    def hit(beat,what,gain,pan=.5):
        dx=0 if what=='kick' else seed.uniform(-.007,.007)
        mix(out,at+beat*b+dx,drum(what,bar%2),gain*seed.uniform(.92,1.041),pan)
    for j in range(8):
        off=j%2
        if side==0:
            hit(j*.5+.058*off,'chick' if j!=7 else 'shaker',.113 if off else .046,.258)
        elif side==1:
            hit(j*.5,'open' if off else 'chick',.123 if off else .07,.33)
        else:
            hit(j*.5+.017*off,'shaker',.105 if off else .081,.732)
            if j%3:hit(j*.5+.251,'chick',.061,.372)
    if side==1:
        for i in range(4):hit(i,'kick',.581)
        for i in (1,3):
            hit(i,'snare',.229)
            hit(i+.013,'snap',.309,.569)
        if bar%4==3:
            for i in (2.749,3.481,3.747):hit(i,'snare',.137,.603)
    elif side==0:
        for i in (0,2.546):hit(i,'kick',.409)
        for i in (1.014,3.028):hit(i,'snare',.192)
        for i in (.552,1.772,3.561):hit(i,'wood',.107,.654)
    else:
        for i in (0,1.501,2.434,3.75):hit(i,'kick',.408)
        for i in ((0,1.5,3.0) if bar%2 else (1,2)):hit(i,'stick',.168,.414)
        for i in (.749,2.746,3.504):hit(i,'high' if i>1 else 'low',.166,.677)
        for i in (1.242,3.08):hit(i,'snap',.221,.574)

# Root in the bass register, then the upper four notes of each voicing.
progressions=[
    [(38,53,57,60,64),(43,53,57,59,62),(36,52,55,59,62),(41,52,55,57,60),
     (35,50,53,57,62),(40,50,53,56,59),(33,52,55,59,60),(45,49,55,58,62)],
    [(40,55,59,62,66),(36,55,59,62,64),(43,54,57,59,62),(38,54,57,62,64),
     (40,55,59,62,66),(36,55,59,62,64),(33,52,55,59,60),(35,51,57,59,63)],
    [(36,52,55,59,62),(38,53,57,60,64),(43,53,57,59,62),(36,52,55,57,60),
     (41,52,55,57,60),(40,50,55,59,62),(38,53,57,60,64),(43,53,57,59,62)]
]
# Phrases can cross bars. Position and duration are measured in beats.
themes=[
    [[(.531,69,.83),(1.583,72,.411),(2.029,76,1.641)],
     [(.02,74,.888),(1.545,71,.358),(2.011,69,.81),(3.067,67,1.27)],
     [(1.571,64,.431),(2.04,67,.65),(3.02,71,.91)],
     [(.05,69,2.2),(2.599,67,.563),(3.534,65,.649)],
     [(.576,62,.681),(1.61,65,.394),(2.03,69,1.464)],
     [(.07,68,1.094),(1.531,71,.431),(2.062,76,.484),(2.609,77,.389),(3,74,.985)],
     [(.048,72,.473),(.582,71,.392),(1.044,69,2.345)],
     [(1.031,67,.427),(1.61,64,.416),(2.103,61,1.351)]],
    [[(.007,71,.691),(.752,74,.404),(1.497,76,1.169),(2.998,79,.655),(3.759,78,.318)],
     [(.019,76,.916),(1.499,74,.377),(2.013,71,1.391)],
     [(.501,71,.444),(1.015,69,.449),(1.731,67,1.092),(3.01,66,.714)],
     [(.019,69,1.583),(2.475,66,.39),(3.001,62,.627)],
     [(.003,67,.682),(.744,71,.409),(1.477,74,1.006),(2.843,76,.908)],
     [(.032,79,.687),(.766,76,.694),(1.495,74,.926),(2.493,72,.456),(3,71,.962)],
     [(.501,69,.456),(1.011,67,.418),(1.502,64,1.251),(3.016,60,.677)],
     [(.01,63,.676),(.983,66,.629),(1.519,71,1.455)]],
    [[(0,72,.806),(.763,76,.677),(1.531,79,1.265),(3.02,74,.633),(3.546,72,.48)],
     [(.041,69,1.21),(1.501,72,.818),(2.514,76,.418),(2.995,77,.862)],
     [(.001,74,.81),(1.25,71,.394),(1.784,69,1.088),(3.015,67,.848)],
     [(.5,64,1.047),(1.761,67,.742),(2.524,72,1.231)],
     [(.007,77,.618),(.731,81,.721),(1.487,79,.427),(2.011,77,.81),(3.048,76,.703)],
     [(.021,74,.814),(.75,71,.579),(1.519,67,1.684)],
     [(.019,65,.569),(.772,69,.703),(1.774,72,.643),(2.541,77,1.145)],
     [(.05,76,.629),(.774,74,.686),(1.626,71,1.23),(3.51,67,.446)]]]
songs=[('Night Ferry','Cal Ríos Trio',86),('After Hours','Biscayne Electric',114),('Coastal FM','Las Brisas',103)]


def side(side_number):
    s=side_number
    name,artist,bpm=songs[s]
    b=60/bpm
    first=.639
    outro=first+16*4*b
    duration=round(outro+4*b+.663,3)
    rhythm_bus=bus(duration)
    chords=bus(duration)
    melodic=bus(duration)
    for bar in range(16):
        start=first+bar*4*b
        root,*voicing=progressions[s][bar%8]
        if bar or s!=0:rhythm(rhythm_bus,start,b,bar,s)
        bass=((0,0),(1.56,7),(2.037,12),(3.55,7)) if s==0 else (
            ((.5,0),(1.252,12),(1.502,0),(2.507,0),(3.29,7),(3.748,12)) if s==1
            else ((0,0),(.738,7),(1.51,12),(2.26,7),(3.017,0)))
        for k,(at,step) in enumerate(bass):
            voice=pluck(root+step,.62 if k else .824,'upright')
            mix(rhythm_bus,start+at*b,voice,.342 if not k else .232,.482)
        strokes=[(0,2.088),(2.55,.906)] if s==0 else (
            [(.506,.44),(1.532,.46),(2.513,.396),(3.51,.415)] if s==1 else [(0,1.233),(1.455,.709),(2.722,.743)])
        for j,(at,length) in enumerate(strokes):
            for i,note in enumerate(voicing):
                when=start+at*b+.009*i
                vol=.13 if not j else .092
                mix(chords,when,suitcase(note,round(length*b,2)),vol,.286+i*.105)
                if s==2:
                    mix(chords,when+.026,pluck(note,.359,'uke'),.08,.737)
        if bar>=8 or s==1:
            for j in range(8):
                if j%3==0 or j==7:continue
                note=voicing[(j+bar)%4]+12
                mix(chords,start+b*(j*.5+.22),pluck(note,.452,'felt' if s==1 else 'harp'),.082,.74)
        if bar>1 or s==2:
            for k,(when,note,length) in enumerate(themes[s][bar%8]):
                at=start+when*b+(.031 if s==0 else .008)
                volume=[.155,.181,.294][s]
                if s==2 and k%2:volume*=.72
                mix(melodic,at,lead(note,round(length*b,3),s),volume,.453)
                if bar>8 and k==0:
                    mix(melodic,at+.047,mallet(note-12,length*b),volume*.63,.676)
    root,*notes=progressions[s][0]
    mix(chords,outro,pluck(root,1.77,'upright'),.415)
    for j,note in enumerate(notes):mix(chords,outro+j*.027,suitcase(note,2.467),.152,.27+.113*j)
    mix(melodic,outro,lead([69,71,72][s],1.425,s),.202)
    for k in range(2):
        tap=sec(b*(.729+k*.71))
        chords[tap:]+=melodic[:-tap,::-1]*[.21,.093][k]
    stereo=room(chords+melodic)+rhythm_bus
    # Needle settling into the lead-in groove, followed by a quiet runout.
    t=times(duration)
    for i in range(2):
        stereo[:,i]+=.0017*wind(t,181,7322)
    hit=times(.124)
    for at in (.066,.124,.329,duration-.347):
        mix(stereo,at,norm(wind(hit,147,2751)*np.exp(-hit*90)),.101,.41)
    return finish(stereo,.131,.278),dict(name=name,artist=artist,bpm=bpm,duration=duration)


def build():
    rows=[]
    with TemporaryDirectory() as directory:
        for i in range(len(songs)):
            score,row=side(i)
            path=Path(directory)/'side.mp3'
            export(path,score)
            raw=path.read_bytes()
            clip='record-'+str(i+1)+'-'+sha256(raw).hexdigest()[:10]
            (ROOT/'audio'/(clip+'.mp3')).write_bytes(raw)
            rows.append(dict(**row,clip=clip))
            print(rows[-1],flush=True)
    target=ROOT/'record-sides.js'
    target.write_text('// Original instrumental sides. See scripts/music/bayside.py.\nexport default '+
                      json.dumps(rows,ensure_ascii=False,indent=2)+';\n')


if __name__=='__main__':build()
