"""Finish a 744 frame 12 fps Blender print. See scripts/blender/README.md."""
import argparse
import json
from pathlib import Path
import struct
import subprocess
import tempfile

ROOT=Path(__file__).resolve().parents[3]
FPS,FRAMES=12,744
STILLS=dict(title=48,moon=76,birdie=144,bus=216,reflection=310,pot=337,
            key=508,mae=568,chair=666,end=710)
CUTS=[1,61,105,169,235,289,337,409,481,541,685]

def run(*args):
    subprocess.run(['ffmpeg','-loglevel','error','-y','-nostdin','-filter_threads','1',
                    '-filter_complex_threads','1',*args],check=True)


def verify(path):
    for i in range(1,FRAMES+1):
        name=path/f'{i:04d}.png'
        with name.open('rb') as f:
            head=f.read(24)
            f.seek(-8,2)
            if (head[:8]!=b'\x89PNG\r\n\x1a\n' or f.read(4)!=b'IEND' or
                    struct.unpack('>II',head[16:24])!=(1280,720)):
                raise ValueError(f'Incomplete or wrong-size Blender frame {name}')


def picture(path,out,master=False):
    movie=out/'supper-service.mp4'
    # The last roll has two small white changeover dots in the corner.
    # A very light temporal filter settles low-level Cycles sampling noise.
    tiny="min(hypot(X-15,Y-18),hypot(X-43,Y-18))"
    dots=f"color=white:s=60x36:r=12,format=yuva420p,geq=lum=232:cb=128:cr=128:a='clip((9-{tiny})*230,0,230)'[mark];"
    source="[0:v]scale=1280:720:out_color_matrix=bt709,format=yuv420p,hqdn3d=0.75:0.7:2.1:1.8[shot];"
    cut="[shot][mark]overlay=W-w-48:35:shortest=1:enable='between(n,663,668)',fade=in:s=0:n=6,fade=out:s=733:n=10"
    times=','.join(str((i-1)/FPS) for i in CUTS)
    run('-framerate',str(FPS),'-start_number','1','-threads','2','-i',path/'%04d.png',
        '-filter_complex',dots+source+cut,'-frames:v',str(FRAMES),'-an','-c:v','libx264',
        '-pix_fmt','yuv420p','-crf','17' if master else '21',
        '-preset','medium' if master else 'slow','-threads','2',
        '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
        '-force_key_frames',times,'-g','36','-movflags','+faststart',movie)
    if master:return movie
    for name,i in STILLS.items():
        run('-ss',str((i-1)/FPS),'-i',movie,'-vf','scale=768:-2:flags=lanczos',
            '-frames:v','1','-c:v','libwebp','-q:v','87',out/(name+'.webp'))
    return movie


def stamp(n):
    ms=round(1000*n/FPS)
    return f'00:{ms//60000:02d}:{ms//1000%60:02d},{ms%1000:03d}'


def release(movie,delivery):
    # The downloadable version includes two selectable mixes and scene
    # descriptions drawn directly from the in-game accessibility track.
    program="""import {printCue} from './first-print.js';
    console.log(JSON.stringify(Array.from({length:744},(_,i)=>printCue(i/12)[2])));"""
    text=json.loads(subprocess.check_output(['node','--input-type=module','-e',program],cwd=ROOT))
    cards=[i for i in range(FRAMES) if not i or text[i]!=text[i-1]]+[FRAMES]
    mixes=ROOT/'cinema'
    with tempfile.TemporaryDirectory() as temp:
        cc=Path(temp)/'descriptions.srt'
        cc.write_text(''.join(f'{i+1}\n{stamp(a)} --> {stamp(b)}\n{text[a]}\n\n'
                   for i,(a,b) in enumerate(zip(cards,cards[1:]))),encoding='utf-8')
        delivery.parent.mkdir(exist_ok=True,parents=True)
        run('-i',movie,'-i',mixes/'chorus.mp3','-i',mixes/'orchestra.mp3','-i',cc,
            '-map','0:v','-map','1:a','-map','2:a','-map','3:s','-c:v','copy','-c:a','aac',
            '-b:a','192k','-c:s','mov_text','-disposition:a:0','default','-disposition:a:1','0',
            '-disposition:s:0','0','-metadata','title=Supper Service',
            '-metadata:s:a:0','handler_name=Pelican Pier dock chorus',
            '-metadata:s:a:1','handler_name=Junior orchestra',
            '-metadata:s:s:0','handler_name=Scene descriptions','-metadata:s:s:0','language=eng',
            '-movflags','+faststart',delivery)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('frames',type=Path)
    parser.add_argument('--out',type=Path,default=ROOT/'cinema')
    parser.add_argument('--release',type=Path)
    args=parser.parse_args()
    verify(args.frames)
    args.out.mkdir(exist_ok=True,parents=True)
    picture(args.frames,args.out)
    if args.release:
        with tempfile.TemporaryDirectory() as directory:
            release(picture(args.frames,Path(directory),master=True),args.release)
