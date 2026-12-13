"""Compare one-draw-per-placement and grouped Island Line scenery in Chromium.

All non-quay render features, including foliage instancing, stay enabled
for both runs. Compare the bytes from WebGL itself before compositing.
"""
import argparse
import functools
import http.server
import os
from pathlib import Path
import shutil
import threading
from playwright.sync_api import sync_playwright


# Name, packet clock, day, camera (ride view or vector plus angle), telescope.
VIEWS = [
    ['once',-8,0.391,0,0],
    ['stern',2.75,0.31,0,0],
    ['mast',9,0.371,2,0],
    ['line',19,0.419,3,0],
    ['sail',42,0.56,0,0],
    ['entrance',119,0.515,1,0],
    ['arch',131,0.39,0,0],
    ['light',359.9,0.822,0,0],
    ['pier',355,0.287,[5862.7,2.25,920.45,5883.1,3.7,920.49,52],0],
    ['hall',98,0.49,[5645,3.31,919,5586,2.64,908,64],0],
    ['walk',130,0.743,[5699,1.7,920.41,5735,2.55,920.15,62],0],
    ['ward',370,0.56,[6409.606,16.197,696.42,5874.29,1.86,926.65,2.39],1],
    ['hotel',461,0.58,[6409.606,16.197,696.42,5615,19.5,438,10],1],
    ['cottage',435,0.44,[6409.606,16.197,696.42,6388.6,4.1,706.64,24],1],
    ['sunset',412,0.733,[6409.606,16.197,696.42,5874.29,1.86,926.65,4],1],
    ['palm',430,0.6,[6409.606,16.197,696.42,5890,3,488.49,4],1],
    ['overview',426,0.657,[6409.606,16.197,696.42,5592,10,652,24],1],
    ['station',67,0.311,[5883.5,1.768,35.1,5873.3,2.451,34,45],0],
    ['swim lane',314,0.41,[5904.51,.441,315.34,5855.418,1.238,314.37,33],0],
    ['club ramp',44,0.44,[5862.367,1.523,317.65,5855.663,2.27,315.09,47],0],
    ['sundown',318,0.87,[5849.281,1.798,602,5837.68,2.379,602,42],0],
    ['canopies',61,0.505,[5877.1,4.3,318.1,5861.29,1.22,361.83,54],0]
]

CHECK = """async views=>{
  const {createRenderer}=await import('/render.js'),{buildStateWorld}=await import('/state-world.js');
  const {createTransit}=await import('/transit.js'),{rideCamera}=await import('/transit-board.js');
  const {transitDisplays}=await import('/transit-signs.js');
  const c=document.createElement('canvas');c.style.cssText='width:803px;height:451px';
  document.body.replaceChildren(c);document.body.style.margin=0;
  const gl=c.getContext('webgl',{preserveDrawingBuffer:true,alpha:false,antialias:true});
  const ext=gl.getExtension('ANGLE_instanced_arrays');
  if(!ext)throw Error('This comparison needs ANGLE_instanced_arrays');
  let calls=0,triangles=0,tick=0;
  function count(obj,method,size){
    if(!obj?.[method])return;
    const original=obj[method].bind(obj);
    obj[method]=function(...args){
      calls++;
      if(args[0]===gl.TRIANGLES)triangles+=size(args)/3;
      return original(...args);
    };
  }
  count(gl,'drawArrays',a=>a[2]);count(gl,'drawElements',a=>a[1]);
  count(ext,'drawElementsInstancedANGLE',a=>a[1]*a[4]);
  count(ext,'drawArraysInstancedANGLE',a=>a[2]*a[3]);
  count(gl.getExtension('WEBGL_multi_draw'),'multiDrawArraysWEBGL',
    a=>a[3].slice(a[4],a[4]+a[5]).reduce((s,t)=>s+t,0));
  count(gl.getExtension('WEBGL_multi_draw'),'multiDrawElementsWEBGL',
    a=>a[1].slice(a[2],a[2]+a[6]).reduce((s,t)=>s+t,0));
  performance.now=()=>tick;
  const r=createRenderer(c,buildStateWorld);
  await (await import('/clothes.js')).fitPatterns();await r.portraitReady;
  const world=r.world,l=world.islandLine;
  const game={status:'play',day:0,cash:99,player:{...l.ports[0]}};
  const noop=()=>{};
  const transit=createTransit({...world,transitSites:[]},null,game,
    {available:()=>true,free:true,save:noop,board:noop,arrive:noop});
  const results=[];
  const pixels=new Uint8Array(803*451*4);
  for(const [name,minute,day,view,zoom] of views){
    const unit=l.vessel(minute);
    const cam=Array.isArray(view)?Object.fromEntries(
      ['x','y','z','tx','ty','tz','fov'].map((key,i)=>[key,view[i]])):rideCamera({unit},view);
    game.day=((minute%1440+1440)%1440)/1440;
    const time=minute*1060/1440;
    const frame={forceRender:true,cam,time,simTime:time,day,people:transit.riders(cam,[],null),
      ferries:l.nearby(cam,minute),cars:[],departures:transitDisplays(transit,cam,[])};
    if(zoom){
      // Give the renderer the same unzoomed view immediately before each close-up.
      tick+=16.666;r.draw(frame);
      cam.optics=true;cam.spyglass=Math.min(22,54/cam.fov);
    }
    tick+=16.666;calls=0;triangles=0;r.draw(frame);
    gl.readPixels(0,0,803,451,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    if(gl.getError()||c.width!==803||c.height!==451)throw Error('Invalid buffer at '+name);
    if(!pixels.some((v,i)=>i%4===0&&Math.abs(v-pixels[0])>20))throw Error('Flat view at '+name);
    const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',pixels));
    results.push({name,calls,triangles,hash:Array.from(bytes)});
  }
  r.dispose();
  return results;
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def compare(browser, root, port):
    source = (root / "quay-batch.js").read_text()
    probe = "world.quays&&gl.getExtension('ANGLE_instanced_arrays')"
    if source.count(probe) != 1:
        raise SystemExit("Update the extension check in the comparison")
    runs = []
    for single in [True, False]:
        page = browser.new_page(viewport={"width": 803, "height": 451})
        if single:
            page.route("**/quay-batch.js", lambda r: r.fulfill(
                content_type="application/javascript", body=source.replace(probe, "null")))
        page.goto(f"http://127.0.0.1:{port}/README.md")
        runs.append(page.evaluate(CHECK, VIEWS))
        page.close()
    for a, b in zip(*runs, strict=True):
        print(f"{a['name']:12} {a['calls']:4} -> {b['calls']:4} calls    {b['triangles']:7} triangles")
        if a['hash'] != b['hash'] or a['triangles'] != b['triangles']:
            raise SystemExit(f"Different frame at {a['name']}")
    calls = [sum(frame['calls'] for frame in run) for run in runs]
    if calls[1] >= calls[0]:
        raise SystemExit("No reduction in draw calls")
    print(f"{803*451*len(VIEWS):,} matching pixels. {calls[0]} -> {calls[1]} draws.")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--swiftshader", action="store_true", help="Use software Vulkan even with DISPLAY")
    args = cli.parse_args()
    desktop = bool(os.getenv("DISPLAY")) and not args.swiftshader
    root = Path(__file__).resolve().parents[1]
    handler = functools.partial(Quiet, directory=str(root))
    options = ["--use-gl=angle", "--use-angle=gl", "--ignore-gpu-blocklist"] if desktop else ["--enable-unsafe-swiftshader"]
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=shutil.which("chromium"), headless=not desktop, args=options)
                compare(browser, root, server.server_port)
                browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
