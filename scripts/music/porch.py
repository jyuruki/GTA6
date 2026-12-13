"""Pearl's 45. Two short bells on the left and one sustained note
on the right. The same three pitches return in the middle eight and
in the lead-out groove. Run this file on its own to reset the seed.
"""
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from supper import (ROOT,TAU,f,arc,times,sec,bus,mix,norm,wind,room,
                    finish,export,pluck,mallet)
from bayside import drum,suitcase,lead

BPM=88
beat=60/BPM
changes=[
    (41,53,57,60,64), (40,55,58,60,67), (38,53,57,60,64), (36,52,55,58,62),
    (34,50,53,57,60), (33,49,55,58,64), (38,53,57,60,65), (43,53,57,58,62),
    (46,53,57,62,65), (39,49,55,60,65), (41,52,57,60,64), (38,53,57,62,65),
    (43,53,57,58,62), (36,52,55,58,62), (41,53,57,60,64), (41,55,57,60,62)
]
phrases=[
    [(1.13,69,1.89)],
    [(.061,67,.6),(.792,64,.475),(1.58,62,.51),(2.24,60,1.36)],
    [(0,62,.267),(.58,65,.358),(1.11,69,1.33),(3.41,72,.36)],
    [(.06,70,.96),(1.14,67,.86),(2.56,64,1.23)],
    [(.01,65,.24),(.64,69,.31),(1.112,72,1.39),(3.61,69,.34)],
    [(.024,67,.54),(.72,64,.45),(1.57,61,.91),(3.11,57,.82)],
    [(.014,62,1.74),(2.15,65,.79),(3.56,69,.369)],
    [(.07,67,1.755),(2.38,62,.581),(3.21,65,.826)],
    [(.07,69,.82),(1.54,65,.49),(2.14,62,.44),(2.67,60,.84),(3.72,62,.28)],
    [(.04,63,.82),(1.52,67,.49),(2.11,72,1.51)],
    [(.02,69,.42),(.58,67,.355),(1.17,64,1.62),(3.42,60,.655)],
    [(.01,62,1.07),(1.54,65,.42),(2.1,69,1.185),(3.5,72,.45)],
    [(.034,74,1.38),(1.66,72,.36),(2.1,70,1.82)],
    [(.14,67,.6),(.75,64,.41),(1.28,62,.51),(2.16,60,1.68)],
    [(.14,65,.34),(.66,67,.31),(1.24,69,1.725),(3.21,67,.81)],
    [(.02,65,3.52)]
]


def chime(note,boat=False):
    t=times(1.85 if boat else 1.16)
    a=TAU*f(note)*t
    # Measured in partials of the strike tone. The close doublet
    # makes the tail of the large bronze bell beat against itself.
    parts=[(1,.92,2.7),(1.009,.31,3.1),(1.194,.127,5),(2.41,.18,5),(3.69,.1,4.1)] if boat else [
        (1,.69,4.1),(2.122,.224,5.9),(4.366,.11,8.4),(6.4,.061,14)]
    wave=sum(np.sin(a*r)*v*np.exp(-t*k) for r,v,k in parts)
    wave+=.15*wind(t,922,5415)*np.exp(-t*141)
    return norm(wave*arc(t,.002,.063))


def score():
    start=1.295
    end=start+64*beat
    duration=round(end+4.16,3)
    music,deck=bus(duration),bus(duration)
    rng=np.random.default_rng(577)
    for i in range(2):
        t=times(duration)
        deck[:,i]+=.00142*wind(t,100,8404)+.002*wind(t,240,2601)*(.6+.39*np.sin(1.515*t))
    for dt in [.135,.162,.57,duration-.583]:
        t=times(.073)
        mix(deck,dt,norm(wind(t,318,5012)*np.exp(-t*216)),.086,.461)
    # Three bowls under the gutter anticipate the rhythm section.
    for at,note in [(0,77),(.33,81),(.63,84)]:
        mix(music,.383+at,chime(note),.143,.272+at*.65)
    for i,((root,*color),melody) in enumerate(zip(changes,phrases)):
        at=start+4*beat*i
        def time(pos):
            return at+beat*pos+rng.uniform(-.007,.008)
        if i in (0,4,8,14):
            for pos,n in [(0,65),(.554,67)]:
                mix(music,time(pos),chime(n,True),.33 if not i else .21,.244)
        if i:
            for pos,rate in ((.06,1.215),(1.652,.76),(2.62,.977)):
                if pos>1 and i in (1,15):continue
                for j,n in enumerate(color):
                    mix(music,time(pos)+j*.015,suitcase(n,1.238),.108*rate,.565+.054*j)
        if i>=2:
            mix(music,time(0),pluck(root,.902,'upright'),.416)
            if i<15:
                mix(music,time(2.55),pluck(root+7,.456,'upright'),.238)
                if i%2:mix(music,time(3.56),pluck(changes[i+1][0]-1,.268,'upright'),.152)
                for k,n in enumerate(color):
                    mix(music,time(.56+k*.912),pluck(n+12,.67,'uke'),.114,.228)
        for j,(pos,note,length) in enumerate(melody):
            t=time(pos)
            mix(music,t,pluck(note,round(length*beat+.55,3),'felt'),.331,.754)
            if 4<=i<=13:
                mix(music,t+.051,lead(note,round(length*beat,3),0),.123,.404)
            if i>1 and not j:
                mix(music,t+.027,mallet(note+12,.648),.109,.353)
        if 2<=i<15:
            for k in range(8):
                mix(deck,time(k//2+(.569 if k%2 else 0)),drum('shaker',k%3),.045 if k%2 else .025,.733)
            for t in (0,2.568):mix(deck,time(t),drum('kick',i%3),.252)
            for t in (1.08,3.035):mix(deck,time(t),drum('stick',i%2),.116,.364)
            for k in (1.63,2.14,3.594):
                mix(deck,time(k),drum('high' if k<2 else 'low',i%3),.097,.29)
    mix(music,end,chime(65,True),.21,.232)
    mix(music,end+.555*beat,chime(67,True),.20,.232)
    mix(music,end+beat,pluck(69,2.942,'felt'),.304,.754)
    for j,n in enumerate([41,53,60,65]):
        mix(music,end+beat+j*.022,suitcase(n,2.742),.107,.7)
    return finish(room(music)+deck,.131,.345),duration


if __name__=='__main__':
    data,duration=score()
    with TemporaryDirectory() as directory:
        path=Path(directory)/'porch.mp3'
        export(path,data)
        sound=path.read_bytes()
    clip='record-4-'+sha256(sound).hexdigest()[:10]
    (ROOT/'audio'/(clip+'.mp3')).write_bytes(sound)
    meta=dict(name='Two Short, One Long',artist='Alvie James Quartet',bpm=BPM,duration=duration,clip=clip)
    (ROOT/'keeper-side.js').write_text('// Generated by scripts/music/porch.py\nexport default '+
                                       json.dumps(meta,indent=2)+';\n')
    print(meta)
