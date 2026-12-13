"""Sugar Glass. A glass harp, muted bass and two close voices in a workshop."""
import json
from pathlib import Path
import subprocess
import sys
import wave
import numpy as np
from spare_keys import dialogue
from supper import RATE, ROOT, TAU, arc, bus, f, finish, mix, norm, pluck, room, sec, times, wind


def crystal(note,stroke=False):
    # Two axes of the rim flex at slightly different frequencies.
    t=times(1.81 if stroke else 1.334)
    phase=TAU*f(note)*t
    out=np.zeros_like(t)
    for i,(ratio,volume) in enumerate(((1.,1.),(2.737,.275),(5.11,.106),(7.816,.051))):
        r=phase*ratio
        modes=.57*np.sin(r)+.43*np.sin(r*1.00213)
        if stroke:
            modes*=1+.074*np.sin(35*t)
            envelope=arc(t,.498,.896)
        else:
            envelope=arc(t,.0061,.219)*np.exp(-t*(2.74+4.2*i))
        out+=volume*envelope*modes
    noise=wind(t,837,3654)
    if stroke:
        out+=.008*noise*arc(t,.42,.831)
    else:
        out+=.054*noise*np.exp(-t*124)
    return norm(out)


def shop(duration):
    bed=bus(duration)
    for ch in range(2):
        t=times(duration)
        air=.0032*wind(t,85,473)+.001*wind(t,669,6446)
        bed[:,ch]+=air+.0013*np.sin(TAU*t*120.+ch*.37)
    for i,at in enumerate((.474,1.096)):
        t=times(.45)
        fall=.74*wind(t,134,520)*np.exp(-24*t)+.246*wind(t,1492,5731)*np.exp(-46*t)
        fall+=np.sin(TAU*(91+7*i)*t)*np.exp(-28*t)
        mix(bed,at,norm(fall*arc(t,.011,.07)),.134,.796-i*.058)
    for j,at in enumerate((-.104,.214,2.796,5.314,7.57,9.077)):
        # The rasp changes pitch when the cloth reverses direction.
        t=times(.57)
        rasp=(.39*wind(t,930,2685)+.113*wind(t,4617,6871))
        rasp+=.04*np.sin(TAU*945*t+36*np.sin(16*t))
        mix(bed,at,norm(rasp*arc(t,.239,.337)),.018,.23+.202*(j%2))
    return bed


def score(duration):
    out=bus(duration)
    for at,notes in ((.02,[38,53,57,60,64]),(2.273,[34,53,57,62,65]),
                     (4.577,[31,50,53,57,62]),(6.851,[33,52,55,58,61]),
                     (8.913,[38,50,57,64,66])):
        for i,n in enumerate(notes):
            vol=.065 if i==0 else (.035 if 1<at<8 else .047)
            mix(out,at+i*.022,pluck(n,2.625,'felt' if i else 'upright'),vol,.299+.09*i)
    for i,(at,n) in enumerate(((.043,76),(.23,81),(.494,84),(2.935,79),
                                 (3.397,81),(5.551,74),(5.861,77),(6.06,81),
                                 (7.85,76),(8.973,74),(9.159,78),(9.354,81))):
        mix(out,at,crystal(n),.057 if at<.6 or at>8.9 else .029,.246+.169*(i%4))
    for at,n in [(1.87,69),(3.726,65),(6.225,67),(8.351,69)]:
        mix(out,at,crystal(n,True),.015,.647)
    return room(out)


def render(folder):
    source=ROOT/'scripts'/'blender'/'flex.mjs'
    info=json.loads(subprocess.check_output(['node',str(source)]))
    duration=info['total']/info['fps']
    voice=dialogue(info['lines'],duration)
    bed=shop(duration)+score(duration)
    sound=finish(voice+bed,.102,.32)
    path=folder/'Sugar Glass.wav'
    with wave.open(str(path),'wb') as wav:
        wav.setparams((2,2,RATE,sec(duration),'NONE','PCM'))
        wav.writeframes(np.clip(sound*32767,-32768,32767).astype('<i2').tobytes())
    print(path,duration,'s | Dialogue to background',round(10*np.log10(np.mean(voice**2)/np.mean(bed**2)),1),'dB')


if __name__=='__main__':
    render(Path(sys.argv[1]))
