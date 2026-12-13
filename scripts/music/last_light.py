"""A closing ferry whistle in E flat, cedar planks and two voices on the pier."""
import json
from pathlib import Path
import subprocess
import sys
import wave
import numpy as np
from spare_keys import dialogue
from supper import RATE, ROOT, TAU, arc, bus, f, finish, mallet, mix, norm, pluck, room, sec, times, wind


def harbor(duration):
    bed=bus(duration)
    t=times(duration)
    for channel in (0,1):
        # The water under the dock travels from the open end to shore.
        crest=(1+np.sin(t*2.415+channel*.31+.61*np.sin(t*1.04)))*.49
        bed[:,channel]=.0047*wind(t,80,339)+.0021*wind(t,757,4370)
        bed[:,channel]+=crest**2*(.0031*wind(t,145,1303)+.0023*wind(t,1750,7370))
        bed[:,channel]+=.00143*np.sin(TAU*t*67.18+channel*.29)*(.83+.17*crest)
    # Wake hitting the piles. The second sound is the splash returning
    # from the board above, followed by a soft drain through the gaps.
    for i,at in enumerate([.172,1.173,2.58,4.62,5.825,7.525,9.38,10.235]):
        u=times(.762)
        splat=wind(u,154,1096)*np.exp(-u*12)+.376*wind(u,1196,5361)*np.exp(-u*5)
        pan=.21+.561*(i%2)
        mix(bed,at,norm(splat*arc(u,.072,.18)),.047,pan)
        mix(bed,at+.072,norm(splat*arc(u,.17,.18)),.016,.5)
    for i,at in enumerate((.474,1.096)):
        u=times(.398)
        step=.12*wind(u,1766,4802)*np.exp(-42*u)+.74*wind(u,134,509)*np.exp(-24*u)
        for j,hz in enumerate((97,197.4,339,537.5)):
            step+=np.sin(TAU*hz*u)*np.exp(-(19+j*3)*u)/(1+j)
        mix(bed,at,norm(step*arc(u,.012,.06)),.118,.841-i*.103)
    for at,tail,gain in [(-.162,1.17,.093),(9.253,1.725,.083)]:
        u=times(tail)
        bend=TAU/RATE*np.cumsum(1-.026*np.exp(-u*28)-.013*u+.0024*np.sin(19*u))
        whistle=np.zeros_like(u)
        for j,(note,level) in enumerate([(39,1),(46,.693),(51,.52),(55,.38),(58,.168)]):
            phase=f(note)*bend*(1+j*.00174)
            whistle+=level*(np.sin(phase)+.179*np.sin(2*phase)+.128*np.sin(3*phase))
        whistle=norm(whistle*arc(u,.337,tail*.49))
        mix(bed,at,whistle,gain,.172)
        mix(bed,at+.238,whistle,gain*.236,.783)
    return bed


def score(duration):
    song=bus(duration)
    for i,(start,chord) in enumerate([
        (.04,[39,55,58,62,65]),(2.796,[32,51,55,60,62]),
        (5.445,[36,51,55,58,62]),(8.03,[34,53,56,62,65]),
        (9.379,[39,51,58,63,67])]):
        gain=.064 if i in (0,4) else .046
        for j,note in enumerate(chord):
            sound=pluck(note,2.76,'felt' if j else 'upright')
            mix(song,start+.029*j,sound,gain*(1.38 if j==0 else 1),.295+.097*j)
    for at,note in [(.24,70),(.634,74),(.958,77),(3.24,72),(3.908,70),
                    (5.769,67),(6.091,72),(6.375,74),(8.154,68),
                    (8.815,65),(9.573,70),(9.928,75),(10.231,79)]:
        gain=.058 if at<1 or at>9.5 else .038
        mix(song,at,mallet(note,1.26,True),gain,.637)
        mix(song,at+.163,pluck(note-12,1.72),gain*.298,.302)
    return room(song)


def render(folder):
    source=ROOT/'scripts'/'blender'/'last_light.mjs'
    info=json.loads(subprocess.check_output(['node',str(source)]))
    duration=info['total']/info['fps']
    voice=dialogue(info['lines'],duration)
    bed=score(duration)+harbor(duration)
    sound=finish(voice+bed,.103,.405)
    path=folder/'Last Light.wav'
    with wave.open(str(path),'wb') as out:
        out.setparams((2,2,RATE,sec(duration),'NONE','PCM'))
        out.writeframes(np.clip(sound*32767,-32768,32767).astype('<i2').tobytes())
    print(path,duration,'s | Dialogue to background',round(10*np.log10(np.mean(voice**2)/np.mean(bed**2)),1),'dB')


if __name__=='__main__':
    render(Path(sys.argv[1]))
