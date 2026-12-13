"""Nine seconds of original lounge music and a close stereo lane recording."""
import json
from pathlib import Path
import sys
import wave

import numpy as np

from supper import RATE, TAU, arc, bus, finish, mallet, mix, norm, pluck, room, seed, times, wind


def impact(hz,lo=647,hi=5713,duration=.39):
    t=times(duration)
    transient=.44*wind(t,lo,hi)*np.exp(-159*t)
    ring=np.zeros(len(t))
    for ratio,weight,decay in [(1,1,37),(2.42,.48,41),(4.315,.317,68),(6.46,.156,111)]:
        ring+=weight*np.sin(TAU*t*hz*ratio)*np.exp(-decay*t)
    return norm((ring+transient)*arc(t,.0014,.045))


def slide(length):
    t=times(length)
    y=wind(t,218,1757)*.56+wind(t,2226,5611)*.19
    return norm(y*arc(t,.041,.147)*np.exp(-t*5))


def rolling(length):
    t=times(length)
    # An interrupted low rumble. The drilled grips pass the boards a
    # little less frequently as the ball loses speed on its way down.
    phase=TAU*(13.02*t-.184*t*t)
    holes=np.maximum(0,np.cos(phase))**11
    grain=wind(t,71,312)*(.567+.203*np.sin(phase)+.273*holes)
    shell=.217*np.sin(5*phase)+.067*np.sin(11*phase)
    rattle=wind(t,513,1283)*(.065+.102*holes)
    return norm((grain+rattle+shell)*arc(t,.013,.083))


def rail():
    t=times(.861)
    rev=TAU*(.837*t+1.438*t*t)
    return norm((.344*np.sin(106*rev)+wind(t,163,804)*.48+wind(t,83,218)*.56)*
                (.51-.25*np.cos(4*rev))*arc(t,.103,.185))


def claps():
    out=bus(1.91)
    for j in range(5):
        pan=.228+.64*seed.random()
        t=times(.213)
        at=.029+.194*seed.random()
        for i in range(5):
            y=wind(t,804,2806)+.49*wind(t,1631,5657)
            mix(out,at,norm(y*np.exp(-42*t)*arc(t,.004,.046)),.055+.062*seed.random(),pan)
            at+=.209+.087*seed.random()
    return out


def floor(events,duration):
    out=bus(duration)
    cue=lambda name:next(e['tick'] for e in events if e['name']==name)/120
    for i,(frame,note) in enumerate([(63,143),(72,159),(81,139),(89,137)]):
        t=frame/30
        mix(out,t,impact(note,297,1131),.14 if i==3 else .089,.44+.1*(i%2))
        mix(out,t-.035,slide(.49 if i==3 else .184),.123 if i==3 else .04,.53)
    t=cue('roll')
    mix(out,t,impact(86,211,2172),.237,.47)
    mix(out,t+.057,impact(115),.088,.435)
    mix(out,t,rolling(cue('pins')-t+.043),.283,.49)
    for e in events:
        if e['name']!='pins':continue
        start=e['tick']/120
        for j in range(3):
            at=start+.018*j+.008*seed.random()
            hz=234+389*seed.random()
            pan=.086+.787*seed.random()
            level=.421*np.exp(-(start-cue('pins'))*2.33)
            mix(out,at,impact(hz),level*(1-.168*j),pan)
            mix(out,at+.139+.06*seed.random(),impact(hz*.612),.25*level,pan)
            mix(out,at+.271+.121*seed.random(),slide(.19),.27*level,pan)
    mix(out,cue('pins')+.061,impact(99),.386,.44)
    mix(out,cue('setter'),impact(121,535,3193),.135,.42)
    mix(out,cue('sweep'),slide(.691),.164,.28)
    mix(out,cue('lift'),impact(136),.106,.6)
    mix(out,cue('return')-.792,rail(),.116,.66)
    mix(out,cue('return'),impact(158,295,1493),.192,.57)
    mix(out,cue('return')+.108,impact(197),.096,.536)
    mix(out,cue('spot'),impact(183),.068,.41)
    mix(out,cue('collect')-.071,claps(),.74)
    t=times(duration)
    for pan in (.08,.92):
        mix(out,0,wind(t,153,1426)+.29*wind(t,2867,5215),.0037,pan)
    return out


def league_night(duration):
    out=bus(duration)
    beat=.527
    for i,(root,voicing) in enumerate([(38,[54,57,61,64]),(35,[54,57,59,62]),
                                       (40,[55,59,62,66]),(33,[55,59,61,64]),
                                       (38,[54,57,61,64])]):
        start=(0,3.48,6,8.46,12.96)[i]
        for k,note in enumerate(voicing):
            mix(out,start*beat+.012*k,pluck(note,2.21,'felt'),.059,.29+.122*k)
        for offset,octave in [(0,0),(.74,12),(1.5,7)]:
            mix(out,(start+offset)*beat,pluck(root+octave,.931,'upright'),.157 if not octave else .086,.48)
    melody=[(0,69),(.53,73),(1.49,76),(2.21,73),(2.754,71),(3.51,69),
            (4.52,66),(5.52,64),(6.52,67),(7.48,71),(8.23,73),(9,76),
            (12.96,73),(13.16,76),(13.44,78),(13.76,81),(14.62,76),(15.49,78)]
    for at,note in melody:
        mix(out,beat*at,mallet(note,1.612,True),.078,.681)
        mix(out,beat*at+.136,mallet(note,1.34),.024,.284)
    for i in range(32):
        if 19<=i<26:continue
        x=i%2
        t=times(.141)
        brush=norm(wind(t,4611,9936)*np.exp(-t*34)*arc(t,.009,.021))
        at=beat*(.5*i+.061*x)
        mix(out,at,brush,.028+.035*x,.197+.1*x)
        if i%2==0:
            y=times(.226)
            mix(out,at,np.sin(TAU*(y*66+.66*(1-np.exp(-81*y))))*np.exp(-y*21)*arc(y,.009,.079),.12)
        if i%4==3:mix(out,at,impact(804,2297,5430),.061,.715)
    return out


def render(path,take):
    seconds=take['duration']
    ambience=room(floor(take['sounds'],seconds))
    music=room(league_night(seconds))
    audio=finish(ambience+music,.126,.457)
    with wave.open(str(path),'wb') as f:
        f.setparams((2,2,RATE,len(audio),'NONE','PCM'))
        f.writeframes((audio*32767).astype('<i2').tobytes())
    print(path.name,len(audio),'stereo samples',np.abs(audio).max())


if __name__=='__main__':
    render(Path(sys.argv[1]),json.load(sys.stdin))
