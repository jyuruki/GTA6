"""Render or resume the four-camera print in a separate frames directory."""
import argparse
import hashlib
from pathlib import Path
import struct
import subprocess

ROOT=Path(__file__).resolve().parents[3]
SOURCE=ROOT/'art/Bayline-keys.blend'
FRAMES=312
FPS=24
SIZE=(1280,720)


def complete(path):
    if not path.is_file() or path.stat().st_size<68:
        return False
    with path.open('rb') as fp:
        header=fp.read(24)
        fp.seek(-8,2)
        return header[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',header[16:24])==SIZE and fp.read(4)==b'IEND'


def render(folder,threads,start,stop):
    import bpy
    folder.mkdir(exist_ok=True,parents=True)
    ledger=folder/'source.sha256'
    key=hashlib.sha256(SOURCE.read_bytes()).hexdigest()
    if ledger.exists() and ledger.read_text()!=key:
        raise ValueError('A different revision used this directory. Choose a new directory for this print.')
    ledger.write_text(key)
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE))
    s=bpy.context.scene
    assert s.frame_end==FRAMES and s.render.fps==FPS
    (folder/'mix.wav').write_bytes(s.sequence_editor.sequences[0].sound.packed_file.data)
    s.render.use_sequencer=False
    s.render.threads_mode='FIXED'
    s.render.threads=threads
    s.render.resolution_x,s.render.resolution_y=SIZE
    s.cycles.use_denoising=True
    s.cycles.denoiser='OPENIMAGEDENOISE'
    s.cycles.samples=14
    s.cycles.use_animated_seed=False
    s.render.use_persistent_data=True
    for index in range(start,stop+1):
        path=folder/f'{index:04d}.png'
        if complete(path):
            continue
        s.frame_set(index)
        s.render.filepath=str(path)
        bpy.ops.render.render(write_still=True)
        assert complete(path)
        print('Frame',index,'of',FRAMES,s.camera.name,flush=True)


def finish(folder):
    for index in range(1,FRAMES+1):
        path=folder/f'{index:04d}.png'
        if not complete(path):
            raise ValueError(f'Missing or truncated frame {path}')
    dest=ROOT/'cinema/spare-keys.mp4'
    subtitle=dest.with_suffix('.vtt')
    subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y','-threads','2',
        '-framerate',str(FPS),'-start_number','1','-i',folder/'%04d.png',
        '-i',folder/'mix.wav','-i',subtitle,
        '-map','0:v','-map','1:a','-map','2:s','-t','13',
        '-vf','scale=1280:720:out_color_matrix=bt709,format=yuv420p,hqdn3d=.59:.58:1.74:1.55,fade=in:s=0:n=7,fade=out:s=298:n=13',
        '-c:v','libx264','-crf','17','-preset','slow','-threads','3','-g','48',
        '-force_key_frames','0,2.375,5.875,8.5',
        '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
        '-c:a','aac','-b:a','192k','-c:s','mov_text','-disposition:s:0','0',
        '-metadata','title=Spare Keys','-metadata:s:a:0','language=eng',
        '-metadata:s:s:0','language=eng','-metadata:s:s:0','handler_name=English captions',
        '-movflags','+faststart',dest],check=True)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('frames',type=Path)
    cli.add_argument('--threads',type=int,default=3)
    cli.add_argument('--start',type=int,default=1)
    cli.add_argument('--stop',type=int,default=FRAMES)
    cli.add_argument('--encode',action='store_true')
    args=cli.parse_args()
    if args.encode:
        finish(args.frames.resolve())
    else:
        render(args.frames.resolve(),args.threads,args.start,args.stop)
