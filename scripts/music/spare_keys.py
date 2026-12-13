"""Mix the two original dialogue takes with street sound and a short theme."""
from pathlib import Path
import json
import subprocess
import sys
import wave
import numpy as np
from supper import TAU, RATE, ROOT, sec, bus, times, wind, arc, norm, mix, mallet, pluck, room, finish


def pass_by(street,at,hz):
    # Time the receding pitch and stereo position to the passing vehicles.
    t=times(6.5)
    d=t-3.25
    p=.48-.285*np.tanh(d*1.38)
    arrival=1/np.sqrt(1+(1.21*d)**2)
    phase=np.cumsum(hz*(1-.028*np.tanh(1.28*d)))*TAU/RATE
    motor=.47*np.sin(phase)+.22*np.sin(phase*2)+.137*np.sin(phase*3)
    tyres=.23*wind(t,149,741)+.061*wind(t,1026,3847)
    y=arc(t,.63,.72)*arrival*(motor+tyres)
    mix(street,at-3.25,np.column_stack((np.sqrt(1-p)*y,np.sqrt(p)*y)),.075)


def street_sound(duration):
    street=bus(duration)
    t=times(duration)
    for side in (0,1):
        street[:,side]+=.0047*wind(t,67,401)+.0027*wind(t,284,2808)*(.61+.37*np.sin(t*1.76+side)**2)
    for at,hz in [(1.22,81),(11.164,63)]:
        pass_by(street,at,hz)
    # Two shoe contacts as Mara reaches the passenger side of the car.
    for at in (.492,1.11):
        t=times(.39)
        sound=wind(t,134,403)*np.exp(-t*25)+.29*wind(t,1260,4560)*np.exp(-t*20)
        mix(street,at,norm(sound*arc(t,.008,.075)),.095,.674)
    # Distant gulls. Each call bends up and away over the traffic bed.
    for i,(at,hz) in enumerate([(.39,1490),(.937,1426),(11.64,1621)]):
        t=times(.546)
        phase=TAU/RATE*np.cumsum(hz*(.76+.18*np.sin(7.026*t)+.014*np.cos(43*t)))
        call=(np.sin(phase)+.38*np.sin(phase*2)+.237*wind(t,1000,1680))*arc(t,.186,.37)
        mix(street,at,call,.016 if i==0 else .012,.878 if i==2 else .14)
    return street


def music(duration):
    theme=bus(duration)
    for i,(at,notes) in enumerate([
            (.05,[38,53,57,60,64]),(3.18,[34,53,57,60,62]),
            (6.3,[41,52,57,60,65]),(9.43,[36,52,55,60,62]),
            (11.02,[41,52,57,60,67])]):
        for k,note in enumerate(notes):
            mix(theme,at+.022*k,pluck(note,2.22,'felt' if k else 'upright'),
                (.048 if k else .084)*(.67 if 0<i<4 else 1),.29+.092*k)
    for at,note in [(.094,74),(.567,77),(.963,76),(5.436,69),(5.775,72),
                    (8.22,67),(10.82,72),(11.272,76),(11.73,77),(12.122,81)]:
        mix(theme,at,mallet(note,1.15,True),.045,.71)
        mix(theme,at+.168,mallet(note-12,1.3,True),.013,.28)
    return room(theme)


def dialogue(lines,duration):
    result=bus(duration)
    for i,line in enumerate(lines):
        src=ROOT/'audio'/(line['clip']+'.mp3')
        raw=subprocess.check_output(['ffmpeg','-loglevel','error','-nostdin',
            '-ss',str(line['offset']),'-t',str(line['duration']),'-i',str(src),
            '-ac','1','-ar',str(RATE),'-f','f32le','-'])
        signal=np.frombuffer(raw,dtype='<f4').astype('f8')
        assert abs(len(signal)-sec(line['duration']))<50
        signal*=.174/np.sqrt(np.mean(signal**2))
        mix(result,line['start'],signal,.92,.584 if i==0 else .418)
    reflections=room(result)
    return result*.36+reflections*.64


def render(folder):
    source=ROOT/'scripts'/'blender'/'spare_keys.mjs'
    info=json.loads(subprocess.check_output(['node',str(source)]))
    duration=info['total']/info['fps']
    music_track=music(duration)
    stage=street_sound(duration)
    lead=dialogue(info['lines'],duration)
    theme=music_track+stage
    mixdown=finish(lead+theme,.102,.358)
    path=folder/'Spare Keys.wav'
    with wave.open(str(path),'wb') as out:
        out.setparams((2,2,RATE,len(mixdown),'NONE','PCM'))
        out.writeframes(np.clip(mixdown*32767,-32768,32767).astype('<i2').tobytes())
    print(path,round(duration,3),'s | RMS',round(np.sqrt(np.mean(mixdown**2)),4),
          '| peak',round(np.abs(mixdown).max(),4))
    print('Dialogue to background',round(10*np.log10(np.mean(lead**2)/np.mean(theme**2)),1),'dB')


if __name__=='__main__':
    render(Path(sys.argv[1]))
