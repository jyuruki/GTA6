"""Render original script banks with Kokoro. Model weights stay outside the game."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess

import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro

ROOT=Path(__file__).resolve().parents[2]
RATE=24000
# Mix stock style embeddings. No recordings, voice cloning or external APIs.
STYLES={
    'sol':('am_puck','am_echo',.51,1.01),
    'cleo':('af_sarah','af_river',.31,1.03),
    'rafe':('am_eric','am_puck',.35,1.05),
    'ward':('bm_george','bm_lewis',.21,.96),
    'alma':('af_heart','af_kore',.31,1.00),
    'inez':('af_nova','af_sky',.37,1.04),
    'june':('bf_lily','bf_isabella',.53,.98),
    'nell':('bf_emma','bf_lily',.35,1.01),
    'rosa':('af_bella','af_jessica',.62,1.00),
    'birdie':('af_sarah','af_jessica',.32,.94),
    'tess':('af_heart','af_jessica',.39,1.025),
    'omar':('am_echo','am_onyx',.23,1.016),
    'noor':('bf_alice','bf_lily',.31,.996),
    'pearl':('af_river','af_jessica',.42,.935),
    'nora':('af_sky','af_nova',.32,1.04),
    'adrian':('am_liam','am_fenrir',.45,1.02),
    'cal':('am_echo','am_michael',.5,1.02),
    'denny':('am_puck','am_liam',.53,1.05),
    'benji':('am_onyx','am_michael',.46,.98),
    'mara':('af_kore','af_bella',.43,1.06),
    'ellis':('am_michael','am_fenrir',.42,1.03),
    'f0':('af_heart','af_nova',.36,1.04),
    'f1':('af_bella','af_sarah',.30,.99),
    'f2':('bf_emma','bf_alice',.35,1.04),
    'm0':('am_michael','am_eric',.35,1.06),
    'm1':('am_fenrir','am_echo',.36,1.01),
    'm2':('bm_george','bm_daniel',.26,1.02)
}
WEIGHTS={
    'kokoro-v1.0.onnx':'7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5',
    'voices-v1.0.bin':'bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d'
}


def samples(synth,voice,text,cache):
    a,b,weight,speed=STYLES[voice]
    key=sha256(json.dumps([a,b,weight,speed,text],ensure_ascii=False).encode()).hexdigest()
    file=cache/(key+'.npy')
    if file.is_file():
        return np.load(file,allow_pickle=False)
    style=synth.get_voice_style(a)*(1-weight)+synth.get_voice_style(b)*weight
    audio,rate=synth.create(text.replace('’',"'"),style,speed,'en-gb' if a[0]=='b' else 'en-us')
    if rate!=RATE or len(audio)<.38*RATE or not np.isfinite(audio).all():
        raise ValueError(text)
    # Set the level from active speech and limit peaks with a soft knee.
    voiced=audio[np.abs(audio)>.016]
    if voiced.size<600:
        raise ValueError('Nearly silent line: '+text)
    audio=.94*np.tanh(audio*(.154/np.sqrt((voiced**2).mean())))
    ramp=np.linspace(0,1,192,dtype='f')
    audio[:192]*=ramp
    audio[-192:]*=ramp[::-1]
    np.save(file,audio)
    return audio


def render(synth,bank,script,cache,folder):
    voice=script['voice']
    reel=[]
    marks={}
    print('Rendering',bank,len(script['lines']),flush=True)
    lead=np.zeros(int(.10*RATE),dtype='f')
    tail=np.zeros(int(.19*RATE),dtype='f')
    cursor=0
    for key,text,*overrides in script['lines']:
        clip=samples(synth,voice,overrides[0] if overrides else text,cache)
        marks[key]=[round(cursor/RATE,5),round((len(clip)+len(lead)+len(tail)-480)/RATE,5)]
        reel.extend((lead,clip,tail))
        cursor+=len(clip)+len(lead)+len(tail)
    raw=np.concatenate(reel).astype('<f')
    args=['ffmpeg','-v','error','-f','f32le','-ar',str(RATE),'-ac','1','-i','-',
          '-codec:a','libmp3lame','-b:a','64k','-map_metadata','-1','-f','mp3']
    # Seekable output writes Xing gapless metadata so Web Audio offsets are
    # on the original 24 kHz sample timeline, even for the last line.
    temp=cache/(bank+'.mp3')
    subprocess.run(args+['-y',str(temp)],input=raw.tobytes(),check=True)
    data=temp.read_bytes()
    name=bank+'-'+sha256(data).hexdigest()[:10]
    (folder/(name+'.mp3')).write_bytes(data)
    print('Saved',name,round(len(raw)/RATE,2),'seconds',len(data),'bytes',flush=True)
    return {'clip':name,'takes':marks}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('plan',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--models',type=Path,required=True)
    parser.add_argument('--cache',type=Path,required=True)
    parser.add_argument('--threads',type=int,default=2)
    args=parser.parse_args()
    for name,digest in WEIGHTS.items():
        if sha256((args.models/name).read_bytes()).hexdigest()!=digest:
            raise ValueError('Unexpected weights: '+name)
    options=ort.SessionOptions()
    options.intra_op_num_threads=args.threads
    options.inter_op_num_threads=1
    options.add_session_config_entry('session.intra_op.allow_spinning','0')
    session=ort.InferenceSession(str(args.models/'kokoro-v1.0.onnx'),sess_options=options,providers=['CPUExecutionProvider'])
    synth=Kokoro.from_session(session,str(args.models/'voices-v1.0.bin'))
    plan=json.loads(subprocess.check_output(['node',str(args.plan.resolve())],cwd=ROOT))
    args.cache.mkdir(parents=True,exist_ok=True)
    data={}
    for bank,script in plan.items():
        data[bank]=render(synth,bank,script,args.cache,ROOT/'audio')
        (args.cache/(bank+'.json')).write_text(json.dumps({'script':script,**data[bank]},ensure_ascii=False))
    args.output.write_text('// Generated by scripts/speech/render.py\nexport default '+
                           json.dumps(data,separators=(',',':'))+';\n')


if __name__=='__main__':
    main()
