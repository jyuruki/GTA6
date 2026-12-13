"""Read a patch of ocean in Chromium while crossing the swell.

Each sequence looks below the horizon at 520 by 150 pixels. A flash is
an isolated jump of more than 22 green levels that returns to within
five levels of its starting point in the third frame. The still control
catches temporal noise. Moving waves are expected to change smoothly.
"""
import argparse
import functools
import http.server
import json
import os
import pathlib
import shutil
import threading
from playwright.sync_api import sync_playwright

CHECK = """async ([w,h,count])=>{
  const {createRenderer}=await import('/render.js'),{buildStateWorld}=await import('/state-world.js');
  const c=document.createElement('canvas');c.style.cssText='width:'+w+'px;height:'+h+'px';
  document.body.replaceChildren(c);document.body.style.margin=0;
  const gl=c.getContext('webgl',{preserveDrawingBuffer:true,alpha:false,antialias:true});
  const results=[];
  const real=performance.now.bind(performance);
  let tick=0;performance.now=()=>tick;
  const r=createRenderer(c,buildStateWorld);await r.portraitReady;
  const W=w-48,H=Math.floor(h*.47),n=H*W;
  for(const test of ['still','east','south','sunset','running']){
    let a,b=new Uint8Array(n),x=new Uint8Array(n),bytes=new Uint8Array(n*4);
    let pair=0,flashes=0,err=0,max=0,more=0,jump=0,dev=0,avg=0;
    const start=real();
    for(let i=0;i<count;i++){
      const east=test!=='sunset',day=east?.552:.736,v=test==='still'?0:1;
      const cam={x:6348.23+(test==='south'?0:.125*i*v),z:2124.6+(test==='south'?.18:0)*i,y:4.28,ty:1.52,fov:67};
      cam.tx=cam.x+(east?18:-10);cam.tz=cam.z+(east?0:-17);
      const f={cam,day,time:6.0132+(test==='running'?i/30:0),people:[],cars:[]};
      tick+=16.6667;r.draw(f);if(gl.getError())throw Error('GL error');
      gl.readPixels(24,1,W,H,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
      for(let j=0;j<n;j++){
        const v=bytes[4*j+1];x[j]=v;
        if(i>0){
          const d=Math.abs(v-b[j]);pair++;err+=d;max=Math.max(max,d);
          if(d>32)more++;
        }
        if(i>1){
          const diff=Math.abs(2*b[j]-v-a[j]);jump+=diff;
          if(Math.abs(v-a[j])<=5&&Math.abs(b[j]-a[j])>22)flashes++;
        }
        dev+=v*v;avg+=v;
      }
      [x,b,a]=[a||new Uint8Array(n),x,b];
    }
    const duration=real()-start;
    results.push({test,count,pair,duration,flashes,max,more,jump:jump/(n*(count-2)),mae:err/pair,
      sigma:Math.sqrt(dev/(n*count)-(avg/(n*count))**2)});
  }
  r.dispose();return results;
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--swiftshader", action="store_true", help="Use software Vulkan even with DISPLAY")
    args = cli.parse_args()
    desktop = bool(os.getenv("DISPLAY")) and not args.swiftshader
    root = pathlib.Path(__file__).resolve().parents[1]
    handler = functools.partial(Quiet, directory=str(root))
    options = ["--use-gl=angle", "--use-angle=gl", "--ignore-gpu-blocklist"] if desktop else ["--enable-unsafe-swiftshader"]
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=shutil.which("chromium"), headless=not desktop, args=options)
                page = browser.new_page(viewport={"width": 568, "height": 320})
                page.goto(f"http://127.0.0.1:{server.server_port}/README.md")
                results = page.evaluate(CHECK, [568, 320, 26])
                browser.close()
                print(json.dumps(results, indent=2))
                samples = 520 * 150 * 24 * 4
                flashes = sum(r["flashes"] for r in results[1:])
                print(f"{flashes} brief reversals in {samples:,} moving pixel triplets")
                if results[0]["max"] > 1:
                    raise SystemExit("Clock stopped but the ocean changed")
                if any(r["sigma"] < 2 for r in results):
                    raise SystemExit("Missing or flat water surface")
                if flashes > samples * 0.00002:
                    raise SystemExit("Look for aliasing in the wave normals")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
