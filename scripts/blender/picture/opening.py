"""Render or resume a short film in a separate frames directory."""
import argparse
from dataclasses import dataclass
import hashlib
from pathlib import Path
import struct
import subprocess

ROOT=Path(__file__).resolve().parents[3]


@dataclass(frozen=True)
class Film:
    name: str
    title: str
    source: str
    frames: int
    fps: int
    cuts: tuple
    samples: int


FILMS={f.name:f for f in (
    Film('sugar-glass','Sugar Glass','flex',240,24,(1,29,81,117,151,201,224),15),
    Film('breakwater','Breakwater','breakwater',360,30,(1,64,107,170,223,281,328),14),
    Film('last-light','Last Light','portraits',264,24,(1,38,85,147,214),14),
    Film('half-a-dozen','Half a Dozen','basket',264,24,(1,42,64,92,134,178,221),16),
    Film('spare-keys','Spare Keys','keys',312,24,(1,58,142,205),14),
    Film('league-night','League Night','lanes',270,30,(1,31,68,98,143,182,212,246),16),
    Film('last-possession','Last Possession','hardcourt',270,30,(1,57,102,140,182,211),12),
)}
SIZE=(1280,720)


def complete(path):
    if not path.is_file() or path.stat().st_size<68:
        return False
    with path.open('rb') as fp:
        header=fp.read(24)
        fp.seek(-8,2)
        return header[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',header[16:24])==SIZE and fp.read(4)==b'IEND'


def render(film,folder,threads,start,stop):
    import bpy
    folder.mkdir(exist_ok=True,parents=True)
    ledger=folder/'source.sha256'
    source=ROOT/('art/Bayline-'+film.source+'.blend')
    key=hashlib.sha256(source.read_bytes()).hexdigest()
    if ledger.exists() and ledger.read_text()!=key:
        raise ValueError('A different revision used this directory. Choose a new directory for this print.')
    ledger.write_text(key)
    bpy.ops.wm.open_mainfile(filepath=str(source))
    s=bpy.context.scene
    assert s.frame_end==film.frames and s.render.fps==film.fps
    assert tuple(sorted(m.frame for m in s.timeline_markers if m.camera))==film.cuts
    (folder/'mix.wav').write_bytes(s.sequence_editor.sequences[0].sound.packed_file.data)
    s.render.use_sequencer=False
    s.render.threads_mode='FIXED'
    s.render.threads=threads
    s.render.resolution_x,s.render.resolution_y=SIZE
    s.cycles.use_denoising=True
    s.cycles.denoiser='OPENIMAGEDENOISE'
    s.cycles.samples=film.samples
    if film.source=='breakwater':
        s.cycles.max_bounces=5
        s.cycles.diffuse_bounces=2
        s.cycles.glossy_bounces=2
        s.cycles.transmission_bounces=4
    if film.source=='lanes':
        s.cycles.max_bounces=4
        s.cycles.diffuse_bounces=2
        s.cycles.glossy_bounces=2
    if film.source=='hardcourt':
        s.cycles.max_bounces=3
        s.cycles.diffuse_bounces=1
        s.cycles.glossy_bounces=1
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
        print('Frame',index,'of',film.frames,s.camera.name,flush=True)


def finish(film,folder):
    for index in range(1,film.frames+1):
        path=folder/f'{index:04d}.png'
        if not complete(path):
            raise ValueError(f'Missing or truncated frame {path}')
    dest=ROOT/'cinema'/(film.name+'.mp4')
    cuts=','.join(str((frame-1)/film.fps) for frame in film.cuts)
    fade=round(.56*film.fps)
    filters='scale=1280:720:out_color_matrix=bt709,format=yuv420p,hqdn3d=.59:.58:1.74:1.55'
    filters+=f',fade=in:s=0:n=7,fade=out:s={film.frames-fade-1}:n={fade}'
    subtitle=dest.with_suffix('.vtt')
    subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y','-threads','2',
        '-framerate',str(film.fps),'-start_number','1','-i',folder/'%04d.png',
        '-i',folder/'mix.wav','-i',subtitle,
        '-map','0:v','-map','1:a','-map','2:s','-t',str(film.frames/film.fps),
        '-vf',filters,
        '-c:v','libx264','-crf','17','-preset','slow','-threads','3','-g',str(film.fps*2),
        '-force_key_frames',cuts,
        '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
        '-c:a','aac','-b:a','192k','-c:s','mov_text','-disposition:s:0','0',
        '-metadata','title='+film.title,'-metadata:s:a:0','language=eng',
        '-metadata:s:s:0','language=eng','-metadata:s:s:0','handler_name=English captions',
        '-movflags','+faststart',dest],check=True)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('frames',type=Path)
    cli.add_argument('--film',choices=FILMS,default='spare-keys')
    cli.add_argument('--threads',type=int,default=3)
    cli.add_argument('--start',type=int,default=1)
    cli.add_argument('--stop',type=int)
    cli.add_argument('--encode',action='store_true')
    args=cli.parse_args()
    film=FILMS[args.film]
    args.stop=film.frames if args.stop is None else args.stop
    if not 1<=args.start<=args.stop<=film.frames:cli.error('Invalid frame range')
    if args.encode:
        finish(film,args.frames.resolve())
    else:
        render(film,args.frames.resolve(),args.threads,args.start,args.stop)
