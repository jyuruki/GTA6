"""Check pixel stability inside a moving train and bus.

Use Playwright and a local Chromium. Lock the camera to a lit surface,
translate it with the vehicle, turn through a curve, and read the central
rectangle of the real WebGL 1 buffer. The windows, moving passengers and
changing sky must stay outside the region tested.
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

CHECK = """async () => {
  const {createRenderer}=await import('/render.js'),{buildStateWorld}=await import('/state-world.js');
  const canvas=document.createElement('canvas');
  canvas.style.cssText='width:460px;height:260px;';
  document.body.replaceChildren(canvas);
  const gl=canvas.getContext('webgl',{alpha:false,preserveDrawingBuffer:true,antialias:true});
  let time=0;
  performance.now=()=>time;
  const r=createRenderer(canvas,buildStateWorld);
  const v={x:0,z:0,a:0,kind:'rail',y:54,open:0};
  const w=370,h=180,pixels=w*h;
  function shot(index,ceiling,kind){
    const a=.654+index*.028,deck=kind==='rail'?.606:.326;
    Object.assign(v,{x:7250.1275+6.569*index,z:5637.8981-index*4.311,y:54+index*.026,a,kind});
    const y=v.y+deck+(ceiling?1.791:.464),x=v.x,z=v.z;
    const cam={x,y,z,tx:x,ty:y+(ceiling?1:-1),tz:z,fov:52,viewHeading:a,inCoach:true};
    r.draw({cam,day:.929,time:1.998,transit:[v],people:[],cars:[]});
    time+=16.66;
    if(canvas.width!==460||canvas.height!==260)throw Error("Unexpected drawing buffer size");
    const data=new Uint8Array(pixels*4);
    gl.readPixels(45,40,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
    if(gl.getError())throw Error('GPU error');
    return data;
  }
  const results=[];
  for(const ceiling of [true,false])for(const kind of ['rail','bus']){
    const base=shot(0,ceiling,kind);
    let sum=0,peak=0,above=0,samples=0,low=255,high=0;
    for(let j=0;j<base.length;j+=4){
      const luma=(base[j]+base[j+1]+base[j+2])/3;
      low=Math.min(low,luma);high=Math.max(high,luma);
    }
    if(high-low<17)throw Error('Blank or flat image for '+kind);
    for(let i=1;i<=23;i++){
      const frame=shot(i,ceiling,kind);
      for(let j=0;j<base.length;j+=4){
        const d=Math.max(Math.abs(frame[j]-base[j]),Math.abs(frame[j+1]-base[j+1]),Math.abs(frame[j+2]-base[j+2]));
        if(d>2)above++;
        sum+=d;peak=Math.max(peak,d);samples++;
      }
    }
    results.push({kind,surface:ceiling?'ceiling':'floor',peak,above,samples,mean:sum/samples});
  }
  return results;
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
                page = browser.new_page(viewport={"width": 468, "height": 270})
                page.goto(f"http://127.0.0.1:{server.server_port}/README.md")
                results = page.evaluate(CHECK)
                browser.close()
                print(json.dumps(results, indent=2))
                if any(result["peak"] > 1 for result in results):
                    raise SystemExit("Coach lighting drift exceeded one code value")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
