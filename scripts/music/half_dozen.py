"""Half a Dozen. Dialogue, room tone, register, footsteps and pizzicato."""
import json
from pathlib import Path
import subprocess
import sys
import wave
import numpy as np
from supper import RATE, ROOT, TAU, arc, bus, finish, mallet, mix, norm, pluck, room, sec, tap, times, wind


def shop(duration):
    sound=bus(duration)
    t=times(duration)
    for s in (0,1):
        # Compressor and cold cabinet fans, with the street behind the glass.
        sound[:,s]=.0028*wind(t,86,262)+.0019*wind(t,244,3580)
        sound[:,s]+=.0018*np.sin(TAU*119.87*t+s*.671)+.00127*np.sin(TAU*60*t+s*.11)
        sound[:,s]+=.0066*wind(t,127,629)*np.exp(-.63*(t-6.24+.176*s)**2)
    for at,pan,gain in [(.126,.15,.061),(.579,.238,.087),(.756,.79,.058),(1.256,.707,.044)]:
        foot=times(.323)
        y=(wind(foot,113,399)*np.exp(-foot*26)+.37*wind(foot,1183,4372)*np.exp(-foot*22))
        mix(sound,at,norm(y*arc(foot,.008,.061)),gain,pan)
    # The handle shifts as Ellis turns. A drawer shuts at the far till.
    for at,hz in [(.56,492),(.592,698),(1.282,444),(1.341,676)]:
        mix(sound,at,tap(hz,.79,.031),.033,.69)
    for at in [3.933,7.744]:
        b=times(.095)
        y=np.sin(TAU*1344*b)+.29*np.sin(TAU*2688*b)
        mix(sound,at,y*arc(b,.006,.028),.0062,.935)
    for at,hz in [(10.256,183),(10.297,629),(10.327,274)]:
        mix(sound,at,tap(hz,1.11,.056),.028,.861)
    return room(sound)


def score(duration):
    bed=bus(duration)
    for at,bass,chord in [(.022,41,[57,60,64,67]),(2.79,43,[55,58,62,65]),
                          (5.636,36,[52,58,62,65]),(8.104,38,[53,57,60,64]),
                          (9.874,41,[53,57,60,67])]:
        mix(bed,at,pluck(bass,1.24,'upright'),.089,.474)
        for n,key in enumerate(chord):
            mix(bed,at+.117+n*.029,pluck(key,1.56,'felt'),.036,.664-n*.102)
    for at,key in [(.149,81),(.394,77),(.817,74),(3.81,70),(5.78,74),
                   (7.76,76),(8.057,77),(9.94,77),(10.102,81),(10.35,84)]:
        mix(bed,at,mallet(key,.639,True),.047,.37)
        mix(bed,at+.082,pluck(key-12,.39),.057,.69)
    return room(bed)


def dialogue(lines,duration):
    out=bus(duration)
    for line in lines:
        src=ROOT/'audio'/(line['clip']+'.mp3')
        raw=subprocess.check_output(['ffmpeg','-nostdin','-loglevel','error',
            '-ss',str(line['offset']),'-t',str(line['duration']),'-i',str(src),
            '-ac','1','-ar',str(RATE),'-f','f32le','-'])
        y=np.frombuffer(raw,dtype='<f4').astype('f8')
        assert abs(len(y)-sec(line['duration']))<50
        y*=.162/np.sqrt(np.mean(y*y))
        mix(out,line['start'],y,.94,.432 if line['speaker']=='Mara' else .573)
    return .41*out+.59*room(out)


def mixdown(path,script):
    duration=script['total']/script['fps']
    lead=dialogue(script['lines'],duration)
    backing=score(duration)+shop(duration)
    result=finish(lead+backing,.107,.29)
    print('Dialogue over backing',round(10*np.log10(np.mean(lead**2)/np.mean(backing**2)),1),'dB')
    print('PCM peak',round(np.max(abs(result)),3))
    with wave.open(str(path),'wb') as f:
        f.setparams((2,2,RATE,len(result),'NONE','PCM'))
        f.writeframes((32767*result).astype('<i2').tobytes())


if __name__=='__main__':
    mixdown(Path(sys.argv[1]),json.load(sys.stdin))
