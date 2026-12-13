"""Check for visible seams when the street light grid recenters.

Run from the repository root with Playwright and Chromium. The camera,
weather, animation clock and geometry stay fixed. Only the position used
to select a lighting grid varies, by 1 cm each side of a real boundary.
"""
import argparse
import functools
import http.server
import os
from pathlib import Path
import shutil
import threading

from playwright.sync_api import sync_playwright


# Name, axis on a 64 m recenter boundary, camera, target, field of view, rain
VIEWS = [
    ["beach", "x", 5600, 2.4, 412, 5626.376, .61, 421.26, 53, 0],
    ["hotel", "x", 5600, 2.1, 399.4, 5597.711, 2.25, 414.34, 57, .12],
    ["wet road", "z", 5624.43, 1.417, 416, 5627.299, 1.32, 350.454, 54, .9],
    ["palms", "z", 5625.856, 1.45, 416, 5627.356, 2.3, 421.67, 54, 0],
    ["display", "z", 5554.219, 1.56, 160, 5559.18, 1.26, 156.43, 57, .02],
    ["shelter", "z", 5562.588, 1.96, 160, 5557.364, 1.48, 158.208, 48, 0],
    ["shop", "z", 5547.483, 1.38, 160, 5561.444, 1.81, 175.412, 60, .78],
    ["pier", "x", 5664, 2.4, 596, 5618.676, .61, 649.65, 53, .6],
    ["shore", "x", 6368, 3.673, 716, 6393.536, 2.458, 717.482, 53, 0],
    ["light", "z", 6396, 4.389, 672, 6410.472, 15.154, 697.851, 53, 0],
    ["junction", "x", 2976, 2.4, -556, 3056.547, .61, -551.412, 53, .52],
]

CHECK = """async ([views,mode])=>{
  const {buildStateWorld}=await import('/state-world.js');
  const {createRenderer}=await import('/render.js');
  const cpu=mode==='canvas';
  const w=608,h=342,c=document.createElement('canvas');
  c.style.cssText='width:'+w+'px;height:'+h+'px';
  document.body.replaceChildren(c);document.body.style.margin='0';
  const gl=cpu?null:c.getContext('webgl',{preserveDrawingBuffer:true,alpha:false,antialias:true});
  if(!cpu&&!gl)throw Error('WebGL 1 unavailable');
  if(mode==='bytes'){
    const get=gl.getExtension.bind(gl);
    gl.getExtension=n=>n==='OES_texture_float'?null:get(n);
  }
  let tick=0;
  performance.now=()=>tick;
  const r=cpu?(await import('/software.js')).createSoftwareRenderer(c,buildStateWorld):
    createRenderer(c,buildStateWorld);
  const roads=r.world.roadside,lighting=roads.lighting;
  await r.portraitReady;
  const stats={};
  async function snapshot(f){
    // Let the browser present the Canvas surface between readbacks. A long
    // burst of draws inside one JS task can cause Chromium to change how
    // it filters the cloud layer when switching to a readback surface.
    if(cpu)await new Promise(requestAnimationFrame);
    tick+=16;r.draw(f);
    const pixels=cpu?c.getContext('2d').getImageData(0,0,c.width,c.height).data:
       new Uint8Array(w*h*4);
    if(gl){
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      if(gl.getError()||c.width!==w||c.height!==h)throw Error('Invalid frame');
    }
    if(!pixels.some((v,i)=>i%4===0&&Math.abs(v-pixels[0])>25))throw Error('Blank image');
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',pixels));
    return [pixels.length/4,Array.from(hash).join('.')];
  }
  for(const [name,axis,x,y,z,tx,ty,tz,fov,rain] of views){
    const cam={x,y,z,tx,ty,tz,fov};
    const f={cam,time:8.477,simTime:8.477,forceRender:true,day:.86,people:[],cars:[],
      weather:{wetness:rain ? .93 : 0,cloud:rain,wind:.28,rain}};
    const a=axis==='x' ? .01 : 0,b=axis==='z' ? .01 : 0;
    const left=lighting(x-a,z-b)[axis],right=lighting(x+a,z+b)[axis];
    if(right-left!==64)throw Error('Not on a grid boundary at '+name);
    roads.lighting=()=>lighting(x-a,z-b);
    // Allow the stream to finish replacing all temporary terrain tiles.
    for(let i=0;i<29;i++){tick+=16;r.draw(f)}
    if(cpu)for(let i=0;i<3;i++)await snapshot(f);
    const [count,before]=await snapshot(f);
    roads.lighting=()=>lighting(x+a,z+b);
    const [,after]=await snapshot(f);
    if(before!==after)throw Error('Lighting changed across '+name+' boundary in '+mode);
    stats[name]=[count,before];
  }
  r.dispose?.();delete performance.now;
  return stats;
}"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--swiftshader", action="store_true", help="Use software Vulkan")
    parser.add_argument("--canvas", action="store_true", help="Check only the Canvas fallback")
    args = parser.parse_args()
    desktop = os.getenv("DISPLAY") and not args.swiftshader
    options = (["--use-gl=angle", "--use-angle=gl", "--ignore-gpu-blocklist"]
               if desktop else ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    root = Path(__file__).resolve().parents[1]
    handler = functools.partial(QuietHandler, directory=str(root))
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=shutil.which("chromium"),
                                             headless=not desktop, args=options)
                reference = None
                for mode in (['canvas'] if args.canvas else ['automatic', 'bytes']):
                    page = browser.new_page(viewport={"width": 608, "height": 342})
                    page.goto(f"http://127.0.0.1:{server.server_port}/README.md")
                    result = page.evaluate(CHECK, [VIEWS, mode])
                    if reference is not None and reference != result:
                        raise SystemExit("Lighting formats differ in " +
                                         ", ".join(k for k in result if reference[k] != result[k]))
                    reference = result
                    print(mode, len(result), "views,", sum(q[0] for q in result.values()),
                          "pixels stable", flush=True)
                    page.close()
                browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
