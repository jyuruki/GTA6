"""Exercise the road materials on the GPU and Canvas paths.

Run in Chromium from a checkout. Optionally pass --reference REV to compare
the exact same cameras with an earlier commit. Clips use a slow tracking
move and a fixed time so animated objects cannot masquerade as flicker.
"""
import argparse
import functools
import http.server
import shutil
import subprocess
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright


VIEW = r"""async ([canvas,count,town])=>{
  const {buildStateWorld}=await import('/state-world.js');
  const c=document.createElement('canvas');
  c.style.cssText='width:512px;height:288px';
  document.body.replaceChildren(c);
  const gl=canvas?null:c.getContext('webgl',{antialias:true,preserveDrawingBuffer:true,alpha:false});
  const create=canvas?(await import('/software.js')).createSoftwareRenderer:(await import('/render.js')).createRenderer;
  const real=performance.now.bind(performance);
  let tick=0,bytes=0;
  performance.now=()=>tick;
  if(gl){
    const put=gl.bufferData.bind(gl);
    gl.bufferData=(t,s,u)=>{
      if(t===gl.ARRAY_BUFFER&&u===gl.STATIC_DRAW)bytes=Math.max(bytes,s.byteLength??s);
      return put(t,s,u);
    };
  }
  const start=real(),renderer=create(c,buildStateWorld),world=renderer.world;
  const build=real()-start,roads=world.roads;
  if(town)await renderer.landscapeReady;
  const ctx=canvas?c.getContext('2d'):null;
  const results=[];
  // The extra low cameras cover a relief chart, shoulder seam and
  // expansion joints. Wait for all paint, including the foliage at the
  // edge of the highway, in both control and candidate captures.
  const street=town?[
    ['water',1468,.4619,1.61,3.6,.010,-1.944],
    ['local',1468,.4462,3.96,10,.016,1.6],
    ['curb',1468,.499,1.475,8,.013,5.24],
    ['gutter',1468,.475,2.05,3.8,.004,3.6]
  ]:[];
  for(const [id,index,at,height,reach,move,side] of [
    ...street,
    ['rising',164,.21,1.5,27,.011],
    ['merge',672,.79,11,25,.018],
    ['fork',180,.79,14,25,.016],
    ['hills',139,.76,7,26,.024],
    ['freeway',roads.findIndex(r=>r.roadClass==='freeway'&&r.lengthMetres>=108),.38,2.2,27,.018],
    ['bridge',roads.findIndex(r=>r.deck&&r.roadClass==='highway'&&r.lengthMetres>=130),.24,2.3,32,.018]
  ]){
    const r=roads[index],dx=(r.x2-r.x1)/r.lengthMetres,dz=(r.z2-r.z1)/r.lengthMetres;
    const o=side??(r.medianWidth/2+r.laneWidth/2-(height>4?2:0));
    function p(d){
      const u=r.lengthMetres*at+d,x=r.x1+dx*u-dz*o,z=r.z1+dz*u+dx*o;
      return {x,z,h:world.heightAt(x,z)};
    }
    const a=p(0),b=p(reach);
    function draw(step){
      const x=-dz*move*step,z=dx*move*step;
      const cam={x:a.x+x,y:a.h+height,z:a.z+z,tx:b.x+x,ty:b.h+.45,tz:b.z+z,fov:61};
      tick+=33;
      renderer.draw({cam,time:13,simTime:13,day:.424,people:[],cars:[],reducedMotion:true,forceRender:true});
    }
    for(let warm=0;warm<24;warm++)draw(0);
    function pixels(){
      const w=c.width,h=Math.floor(c.height*.53);
      if(canvas)return ctx.getImageData(0,c.height-h,w,h).data;
      const data=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
      if(gl.getError())throw Error('Road shader produced a WebGL error');
      return data;
    }
    const fixed=pixels();draw(0);
    const stable=pixels().every((v,i)=>v===fixed[i]);
    let first,second,matched=0,reversals=0,total=0,max=0,min=255,white=0,ms=0;
    for(let i=0;i<count;i++){
      const t=real();draw(i);
      const data=pixels();ms+=real()-t;
      if(i>1)for(let j=1;j<data.length;j+=4){
        const a=first[j],b=second[j],c=data[j];
        total+=Math.abs(a+c-2*b);
        // A bright-dark-bright spike is more conspicuous than a smooth edge.
        if(Math.abs(a-c)<=3&&Math.abs(a-b)>10)reversals++;
        if(c>141)white++;
        min=Math.min(min,c);max=Math.max(max,c);matched++;
      }
      first=second;second=data;
    }
    results.push({id,matched,reversals,stable,min,max,total,white,ms:ms/count});
  }
  renderer.dispose();
  return {results,bytes,build};
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def run(browser,root,port,canvas,count,ref,town=False,vehicles=None):
    page=browser.new_page()
    if ref:
        def intercept(route):
            path=route.request.url.split('?')[0].split('/')[-1]
            body=subprocess.check_output(['git','show',f'{ref}:{path}'],cwd=root)
            route.fulfill(content_type='application/javascript',body=body)
        changed=subprocess.check_output(
            ['git','diff','--name-only','--diff-filter=MD',ref,'--','*.js'],
            cwd=root,text=True)
        for name in changed.splitlines():
            if '/' not in name:
                page.route('**/'+name,intercept)
    page.goto(f'http://127.0.0.1:{port}/README.md')
    view=(root/'scripts/vehicle-stability.mjs').read_text() if vehicles else VIEW
    report=page.evaluate(view,[canvas,count,vehicles or town])
    page.close()
    print(f"{'Canvas' if canvas else 'WebGL'} {ref or 'working tree'}   "
          f"largest static buffer {report['bytes']:,} bytes, start {report['build']:.0f} ms",flush=True)
    for r in report['results']:
        print(f"{r['id']:8}  stable {r['stable']}   reversals {r['reversals']:,} / {r['matched']:,}   "
              f"mean change {r['total']/r['matched']:.3f}   draw + readback {r['ms']:.2f} ms")
        if vehicles=='wheels':
            print(f"          {'instant' if r['control'] else 'game'}   changes over 60 levels {r['changes']:,}"
                  + (f"   {r['draws']:.1f} draws   {r['triangles']:,.0f} triangles" if not canvas else ''))
        elif vehicles:
            reversals,samples=r['flips'],r['samples']
            print(f"          paint {reversals[1]:,} / {samples[1]:,}   "
                  f"through glass {reversals[2]:,} / {samples[2]:,}   panorama uploads {r['updates']}")
            if not samples[1] or not samples[2]:
                raise SystemExit('Missing panel coverage in '+r['id'])
        if vehicles and r['id']=='parked' and (r['updates'] or r['reversals']):
            raise SystemExit('Unexpected parked reflection update or flicker')
        if not r['stable'] or r['max']-r['min']<24 or not r['white']:
            raise SystemExit('Blank or unstable view at '+r['id'])
    if vehicles=='wheels':
        for control in ([True,False] if not canvas else [False]):
            samples=[r for r in report['results'] if r['control']==control]
            print(f"{'Instant' if control else 'Game'}   {sum(r['reversals'] for r in samples):,} reversals   "
                  f"{sum(r['changes'] for r in samples):,} large changes / {sum(r['matched'] for r in samples):,}")
        report['results']=[r for r in report['results'] if not r['control']]
    totals={k:sum(r[k] for r in report['results']) for k in ['matched','reversals','total','ms']}
    print(f"Combined {totals['reversals']:,} / {totals['matched']:,}   "
          f"mean change {totals['total']/totals['matched']:.3f}",flush=True)
    return totals


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--reference')
    parser.add_argument('--frames',type=int,default=20)
    parser.add_argument('--path',choices=['canvas','webgl','both'],default='both')
    parser.add_argument('--town',action='store_true',help='Wait for texture loads and exercise four local road cameras too')
    parser.add_argument('--vehicles',choices=['frozen','rolling','wheels'],
                        help='Follow a coupe with fixed or advancing time, or isolate wheel rotation on a stand')
    parser.add_argument('--desktop',action='store_true')
    args=parser.parse_args()
    root=Path(__file__).resolve().parents[1]
    handler=functools.partial(Quiet,directory=str(root))
    with http.server.ThreadingHTTPServer(('127.0.0.1',0),handler) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:
                flags=['--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl'] if args.desktop else ['--enable-unsafe-swiftshader']
                browser=pw.chromium.launch(executable_path=shutil.which('chromium'),headless=not args.desktop,args=flags)
                for canvas in [False,True]:
                    if args.path!=('canvas' if canvas else 'webgl') and args.path!='both':
                        continue
                    def sample(ref):
                        return run(browser,root,server.server_port,canvas,max(4,args.frames),ref,args.town,args.vehicles)
                    control=sample(args.reference) if args.reference else None
                    result=sample(None)
                    if control and not args.vehicles and result['reversals']>=control['reversals']:
                        raise SystemExit('Reversal count did not improve')
                browser.close()
        finally:
            server.shutdown()


if __name__=='__main__':
    main()
