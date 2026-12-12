"""Verify that terrain visibility leaves every rendered pixel unchanged."""
import functools
import http.server
import pathlib
import shutil
import threading

from playwright.sync_api import sync_playwright


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


CHECK = """async () => {
  const {createRenderer}=await import('/render.js');
  const {buildStateWorld}=await import('/state-world.js');
  const width=416,height=234;
  let tick=0;
  performance.now=()=>tick;
  function make(enabled){
    const c=document.createElement('canvas');
    c.style.cssText='width:'+width+'px;height:'+height+'px';
    document.body.append(c);
    const gl=c.getContext('webgl',{preserveDrawingBuffer:true,antialias:true,alpha:false});
    const r=createRenderer(c,buildStateWorld),fn=r.world.hiddenFrom;
    if(!fn)throw Error('No terrain visibility function');
    let skipped=0;
    r.world.hiddenFrom=enabled?cam=>{
      const hidden=fn(cam);
      return hidden&&((...bounds)=>{
        if(!hidden(...bounds))return false;
        skipped++;
        return true;
      });
    }:null;
    const px=new Uint8Array(width*height*4);
    return {world:r.world,dispose:r.dispose,count:()=>skipped,
      paint(cam){
        r.draw({cam,time:12.5,day:.42,people:[],cars:[],reducedMotion:true});
        if(c.width!==width||c.height!==height)throw Error('Resolution changed');
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,px);
        const error=gl.getError();
        if(error)throw Error('WebGL error '+error);
        return px;
      }};
  }
  document.body.replaceChildren();
  const a=make(false),b=make(true);
  let views=0,changes=0;
  function check(cam,label){
    tick+=1000/60;
    const left=a.paint(cam),right=b.paint(cam);
    let diff=0;
    for(let i=0;i<left.length;i+=4){
      if(left[i]!==right[i]||left[i+1]!==right[i+1]||left[i+2]!==right[i+2])diff++;
    }
    views++;
    changes+=diff;
    if(diff)console.log(label+' changed '+diff+' pixels');
  }
  try {
    for(const t of a.world.trails){
      for(const [j,k] of [.0,.17,.45,.72,.95].entries()){
        const i=Math.floor(t.points.length*k);
        const {x,y,z}=t.points[i],q=t.points[i+1];
        const angle=Math.atan2(q.x-x,z-q.z);
        for(const dir of [angle,angle+Math.PI]){
          check({x,y:y+1.89,z,tx:x+Math.sin(dir)*18,ty:y+2.4,tz:z-18*Math.cos(dir),fov:71},t.id+' section '+j);
        }
      }
      const {x,y,z}=t.lookout;
      check({x:x-315,y:y+266,z:z-70,tx:x,ty:y,tz:z,fov:55},t.id+' aerial');
      check({x,y:y+1.6,z,tx:x+20,ty:y-3,tz:z+72,fov:62},t.id+' summit');
    }
    if(!b.count())throw Error('The test did not cull any geometry');
    return {views,comparedPixels:views*width*height,changes,hiddenBounds:b.count()};
  } finally {
    a.dispose();b.dispose();delete performance.now;
  }
}"""


def main():
    root = pathlib.Path(__file__).resolve().parents[1]
    handler = functools.partial(QuietHandler, directory=str(root))
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=shutil.which("chromium"),
                                             args=["--enable-unsafe-swiftshader"])
                page = browser.new_page(viewport={"width": 880, "height": 270})
                page.route("**/favicon.ico", lambda route: route.fulfill(status=204))
                page.on("console", lambda m: print(m.text, flush=True) if m.type in ("error", "log") else None)
                page.goto(f"http://127.0.0.1:{server.server_port}/README.md")
                result = page.evaluate(CHECK)
                print(result)
                browser.close()
                if result["changes"]:
                    raise SystemExit("Visibility altered one or more pixels")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
