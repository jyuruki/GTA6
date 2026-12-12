"""Check rendered cues from the MP3 itself. Optionally transcribe each cut."""
import argparse
from difflib import SequenceMatcher
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess

import numpy as np

ROOT=Path(__file__).resolve().parents[2]
RATE=16000


def clean(text):
    return re.sub('[^a-z0-9]','',text.lower())


def audit(plan,manifest,asr):
    lines=0
    seconds=0
    size=0
    scores=[]
    if set(plan)!=set(manifest):
        raise ValueError('Script and audio contain different banks')
    for name,script in plan.items():
        record=manifest[name]
        clip=record['clip']
        if not re.fullmatch('[a-z0-9-]+',clip):
            raise ValueError(clip)
        path=ROOT/'audio'/(clip+'.mp3')
        data=path.read_bytes()
        if clip!=name+'-'+sha256(data).hexdigest()[:10]:
            raise ValueError('Content hash mismatch for '+name)
        size+=len(data)
        pcm=np.frombuffer(subprocess.check_output([
            'ffmpeg','-v','error','-i',str(path),'-ac','1','-ar',str(RATE),
            '-f','f32le','-']),np.float32)
        seconds+=len(pcm)/RATE
        if len(record['takes'])!=len(script['lines']):
            raise ValueError('Different cue count for '+name)
        end=0
        for key,text,*_ in script['lines']:
            start,duration=record['takes'][key]
            a=round(start*RATE)
            b=round((start+duration)*RATE)
            if a<end or b>len(pcm) or duration<.4:
                raise ValueError('Invalid timecode for '+text)
            end=b
            samples=pcm[a:b]
            if max(np.abs(samples[:1120]).max(),np.abs(samples[-1120:]).max())>.005:
                raise ValueError('Speech on a cut for '+text)
            if not .03<np.sqrt((samples**2).mean())<.3:
                raise ValueError('Check levels for '+text)
            lines+=1
            if asr:
                segments,_=asr.transcribe(samples,language='en',temperature=0,beam_size=2,
                                          condition_on_previous_text=False)
                words=' '.join(segment.text.strip() for segment in segments)
                score=SequenceMatcher(None,clean(text),clean(words)).ratio()
                scores.append(score)
                if score<.9:
                    print(f'Review {clip} {key} · {text}  /  {words}',flush=True)
        if len(pcm)-end>.04*RATE:
            raise ValueError('Missing tail timecode for '+name)
        print('Checked',clip,len(script['lines']),'cues',flush=True)
    print(f'{lines} cues, {len(plan)} files, {size} bytes, {seconds:.2f} seconds')
    if scores:
        print(f'Mean normalized character similarity {np.mean(scores):.4f}, lowest {min(scores):.4f}')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('plan',type=Path)
    parser.add_argument('manifest',type=Path)
    parser.add_argument('--whisper',type=Path,help='Local faster-whisper English model directory')
    args=parser.parse_args()
    model=None
    if args.whisper:
        from faster_whisper import WhisperModel
        model=WhisperModel(str(args.whisper.resolve()),device='cpu',compute_type='int8',cpu_threads=2)
    script=json.loads(subprocess.check_output(['node',str(args.plan.resolve())],cwd=ROOT))
    rendered=json.loads(args.manifest.read_text().split('export default ',1)[1].rstrip(';\n'))
    audit(script,rendered,model)
