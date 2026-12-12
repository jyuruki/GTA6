"""Mix the Ocean Beach replay from the physics event times, in seconds."""
import json
from pathlib import Path
import sys
import wave
import numpy as np

from supper import RATE, TAU, arc, bus, finish, mallet, mix, norm, pluck, room, seed, times, wind


def dribble(hz):
    # A short contact with concrete excites the air column and the shell.
    t=times(.42)
    air=np.sin(TAU*(t*hz+.461*(1-np.exp(-t*105))))*np.exp(-t*21)
    rubber=.28*np.sin(TAU*t*hz*2.346)*np.exp(-t*34)
    palm=.46*wind(t,254,1675)*np.exp(-t*113)+.19*wind(t,1900,4622)*np.exp(-t*176)
    return norm((air+rubber+palm)*arc(t,.002,.06))


def cut(hz):
    t=times(.249)
    bristles=wind(t,33,237)
    pitch=hz*(1+.12*np.sin(21*t)+.07*np.sin(55*t)+.03*bristles)
    phase=np.cumsum(pitch)*TAU/RATE
    sole=np.sin(phase)+.29*np.sin(phase*2.03)+.121*wind(t,640,3048)
    friction=arc(t,.063,.104)*np.maximum(0,1+.63*np.sin(t*56)+.286*bristles)
    return norm(sole*friction)


def pocket():
    t=times(.498)
    # Offset the rasp of cotton and the lower slap at the end of the weave.
    fall=.45*np.exp(-((t-.096)/.067)**2)+np.exp(-((t-.169)/.059)**2)
    thread=wind(t,1763,7283)*fall
    catch=wind(t,426,2577)*np.exp(-((t-.147)/.033)**2)
    for start in (.192,.234,.285):
        thread+=.25*wind(t,810,4247)*np.exp(-((t-start)/.017)**2)
    return norm(arc(t,.013,.106)*(thread+.86*catch))


def floor(events,duration):
    track=bus(duration)
    t=times(duration)
    for channel in range(2):
        track[:,channel]+=.004*wind(t,68,562)+.0032*wind(t,490,3740)*(1+.37*np.cos(2*t))
    aims=iter([(.613,119),(.724,108),(.331,98)])
    for event in events:
        at=event['tick']/60
        if event['name']=='bounce':
            pan,hz=next(aims)
            mix(track,at,dribble(hz),.42,pan)
        if event['name']=='shoe':mix(track,at-.054,cut(931),.144,.692)
        if event['name']=='swish-air':
            s=times(.48)
            mix(track,at-.109,norm(wind(s,344,3144)*arc(s,.196,.362)),.136,.637)
        if event['name']=='net':mix(track,at-.02,pocket(),.38,.505)
    for at,pan,hz,gain in [(.171,.314,837,.083),(.675,.605,1077,.108),
                           (1.653,.291,761,.143),(3.448,.414,942,.078),
                           (4.261,.351,773,.153),(4.594,.683,848,.147)]:
        s=times(.24)
        scuff=wind(s,118,781)*np.exp(-s*32)+.33*wind(s,1202,5055)*np.exp(-s*82)
        mix(track,at,norm(arc(s,.008,.045)*scuff),gain*1.13,pan)
        mix(track,at+.024,cut(hz),gain*.68,pan)
    # Individual claps from the bleachers, with slight differences in tempo.
    for pan in (.093,.764,.448,.857):
        at=6.713+.151*seed.random()
        while at<8.816:
            s=times(.17)
            hands=(wind(s,759,1957)+wind(s,2511,5105)*.48)*np.exp(-s*43)
            mix(track,at,norm(arc(s,.004,.057)*hands),.069+.043*seed.random(),pan)
            at+=.22+.134*seed.random()
    return track


def halftime(duration):
    # A waltz pulse. Leave space around the net before the final chord.
    out=bus(duration)
    b=.65
    for beat,chord in [(0,[38,57,60,65,69]),(3,[34,53,57,62,65]),
                       (6,[36,55,58,62,64]),(8,[33,52,55,61,65]),
                       (10.34,[38,53,57,60,64,69])]:
        at=beat*b
        for k,note in enumerate(chord):
            mix(out,at+.019*k,pluck(note,2.56,'felt' if k else 'upright'),
                .072 if k else .205,.41+k*.054)
    for beat,n in [(0,74),(.5,72),(1.5,69),(2,65),(3,69),(4.5,65),
                   (5,62),(5.48,60),(6,65),(7,64),(7.5,62),(8.28,61),
                   (10.48,62),(11,65),(11.48,69),(12,74)]:
        mix(out,b*beat,mallet(n,1.65,True),.064,.64)
        mix(out,b*beat+.146,mallet(n,1.65,True),.017,.3)
    for beat in (0,2.48,3,4.77,6,7.5,8,10.34,11.76,12):
        t=times(.34)
        phase=TAU*(t*56+.957*(1-np.exp(-t*74)))
        mix(out,b*beat,np.sin(phase)*np.exp(-t*14)*arc(t,.012,.051),.206)
    for i in range(51):
        if 32<=i<=40:continue
        t=times(.132)
        brush=wind(t,4542,10433)*np.exp(-t*57)*arc(t,.006,.076)
        mix(out,b*(i/4+.028*(i%2)),norm(brush),.029+.013*(i%3),.3+i%2*.42)
    return out


def render(path,take):
    duration=take['duration']
    score=room(halftime(duration))
    sound=room(floor(take['sounds'],duration))
    audio=finish(score+sound,.129,.38)
    with wave.open(str(path),'wb') as out:
        out.setparams((2,2,RATE,len(audio),'NONE','PCM'))
        out.writeframes((audio*32767).astype('<i2').tobytes())
    print(path.name,'samples',len(audio),'RMS',round(np.sqrt(np.mean(audio**2)),4),
          'peak',round(np.max(np.abs(audio)),4))


if __name__=='__main__':
    render(Path(sys.argv[1]),json.load(sys.stdin))
