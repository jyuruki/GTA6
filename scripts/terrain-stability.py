"""Check the Canvas hillside renderer in Chromium.

Render the same view twice with the simulation clock held still. For a motion
control, substitute the original point sampling with a valid texture binding.
Only the two ground texture reads change. Report full-frame temporal error
for a small sideways tracking move across each walking surface.
"""
import functools
import http.server
from pathlib import Path
import shutil
import threading
from playwright.sync_api import sync_playwright

VIEW = """async count=>{
  let stamp=0;performance.now=()=>stamp;
  const {createSoftwareRenderer}=await import('/software.js');
  const {buildStateWorld}=await import('/state-world.js');
  const c=document.createElement('canvas');
  c.style.cssText='width:421px;height:240px';document.body.replaceChildren(c);
  const engine=createSoftwareRenderer(c,buildStateWorld),w=engine.world;
  const context=c.getContext('2d'),results=[];
  for(const [id,s,dx,dz] of [['kalaga-summit',.867,0,1],['sawtooth-ridge',.51,1,0],
                               ['cedar-falls',.73,-1,0],['red-bluff',.72,0,-1]]){
    const trail=w.trails.find(q=>q.id===id),i=Math.floor(s*trail.points.length);
    const origin=trail.points[i];
    function draw(step,point){
      const x=origin.x+step*dz*.037,z=origin.z-step*dx*.037,y=origin.y+3.7;
      const cam={x,y,z,tx:x+dx*8,ty:origin.y-3.5,tz:z+dz*8,fov:49};
      window.point=point;
      stamp+=33;
      engine.draw({cam,time:7,day:.467,cars:[],people:[],reducedMotion:true,forceRender:true});
    }
    function pixels(){return context.getImageData(0,0,c.width,c.height).data}
    for(let n=0;n<16;n++)draw(0,false);
    const fixed=pixels();
    draw(0,false);
    const stable=pixels().every((v,i)=>v===fixed[i]);
    let matched=0,control=0,filtered=0,severe=0,reference=0;
    let a,b,u,v,min=255,max=0;
    for(let j=0;j<count;j++){
      draw(j,true);const raw=pixels();
      draw(j,false);const image=pixels();
      for(let k=1;k<raw.length;k+=4){
        const val=image[k];
        min=Math.min(min,val);max=Math.max(max,val);
        if(j<2)continue;
        // A second difference suppresses steady gradients and responds
        // to the isolated bright-dark-bright jump of a shivering texel.
        const ref=Math.abs(a[k]+raw[k]-2*b[k]);
        const err=Math.abs(u[k]+image[k]-2*v[k]);
        matched++;control+=ref;filtered+=err;
        if(Math.abs(raw[k]-a[k])<=3&&Math.abs(b[k]-a[k])>8)reference++;
        if(Math.abs(val-u[k])<=3&&Math.abs(v[k]-u[k])>8)severe++;
      }
      a=b;b=raw;u=v;v=image;
    }
    results.push({id,stable,min,max,matched,control,filtered,severe,reference});
  }
  engine.dispose();
  return results;
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(browser,root,port):
    page=browser.new_page()
    # A broken variable in the historical renderer threw before it could
    # draw slopes. Supply a working nearest-neighbour read as the control.
    path=root/'terrain-sampler.js'
    source=path.read_text()
    probe='  return {sampleTile,reliefTone};'
    if source.count(probe)!=1:
        raise SystemExit('Update the Canvas relief sampler probe')
    control="""  const point=(x,z,k)=>data[((Math.floor(z)&127)*128+(Math.floor(x)&127))*4+k];
  return {sampleTile,reliefTone:(x,z,d,span)=>window.point?
    1+(point(x*7,z*7,0)-128)*.0011*Math.max(0,1-d/100)+(point(x*.9,z*.9,1)-128)*.0008:
    reliefTone(x,z,d,span)};"""
    page.route('**/terrain-sampler.js',lambda route:route.fulfill(
        content_type='application/javascript',body=source.replace(probe,control)))
    page.goto(f'http://127.0.0.1:{port}/README.md')
    results=page.evaluate(VIEW,18)
    for row in results:
        n=row['matched']
        print(f"{row['id']:18} fixed {row['stable']}   "
              f"mean error {row['control']/n:.3f} -> {row['filtered']/n:.3f}   "
              f"reversals {row['reference']:,} -> {row['severe']:,}")
        if not row['stable'] or row['max']-row['min']<12:
            raise SystemExit('Unstable or blank control at '+row['id'])
    total=lambda key:sum(r[key] for r in results)
    print(f"{total('matched'):,} pixel triplets per method. "
          f"{total('reference'):,} -> {total('severe'):,} reversals.")
    if total('control')<=total('filtered') or total('reference')<=total('severe'):
        raise SystemExit('No improvement with the relief filter')


def main():
    root=Path(__file__).resolve().parents[1]
    handler=functools.partial(Quiet,directory=str(root))
    with http.server.ThreadingHTTPServer(('127.0.0.1',0),handler) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser=pw.chromium.launch(executable_path=shutil.which('chromium'),headless=True)
                check(browser,root,server.server_port)
                browser.close()
        finally:
            server.shutdown()


if __name__=='__main__':
    main()
