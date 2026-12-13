"""Compare in-game views inside and around the terminal with the room visibility checks on and off.

The baseline still draws the same world and people with the same detail
settings. Only the room visibility tests are bypassed, through temporary
Playwright responses. No files in the game are rewritten.
"""
import argparse
import functools
import http.server
import json
import os
from pathlib import Path
import shutil
import threading

from playwright.sync_api import sync_playwright

# Section, camera XYZ, target XYZ, vertical field of view.
VIEWS = {
 'clerk':['entry',-15.29,1.58,-7.32,-14.3,1.26,-6.85,51],
 'type':['entry',-14.81,1.407,-6.843,-14.086,1.11,-6.675,34],
 'ticket':['entry',-12.57,1.53,-3.28,-12.727,1.35,-1.752,41],
 'spinner':['entry',-4.99,1.14,-4.45,-6.06,.946,-3.16,68],
 'handle':['entry',-4.77,1.164,-3.14,-5.876,.87,-3.01,39],
 'roller':['entry',-5.22,1.5,-2.07,-6.105,.816,-3.30,62],
 'employee':['concourse-b',21.99,1.568,-9.99,20.347,1.42,-9.57,47],
 'pa':['concourse-b',20.29,1.56,-6.302,20.39,2.49,-9.5,40],
 'jamb':['entry',-1.59,1.44,-10.53,-1.33,1.3,-16.4,76],
 'portal':['concourse-a',1.77,1.59,-9.4,.42,1.5,-13.9,59],
 'threshold':['entry',-1.08,1.44,-10.81,-2.64,1.56,-13.92,68],
 'arrival':['entry',-.3,1.72,8.1,-5,1.52,-6,61],
 'checkin':['entry',-12,1.65,-2.25,-12.3,1.5,-6.7,45],
 'agent':['entry',-14.29,1.65,-4.55,-14.68,1.35,-6.45,50],
 'kiosk':['entry',-10.21,1.45,7.38,-12,1.2,4.91,52],
 'belt':['entry',6.03,1.54,5.96,10.6,1.1,2.1,52],
 'beltTop':['entry',8.21,4.6,6.35,10.6,.61,2.1,53],
 'baggage':['entry',13.8,1.56,6.1,12.41,1.12,3.57,41],
 'checkpoint':['checkpoint',-7.71,1.53,5.71,-6.4,1.56,2.1,55],
 'chair':['checkpoint',9.07,1.42,-1.82,11.6,.88,-3.78,43],
 'lounge':['concourse-a',-11.3,1.51,3.99,-11.46,1.59,8.23,57],
 'hall':['concourse-b',-.21,1.59,8.37,9.28,1.43,-4.7,54],
 'coffee':['concourse-a',-13.42,1.69,2.82,-16.7,1.48,-1.14,49],
 'gate':['concourse-b',16.99,1.64,-4.15,18.53,1.59,-8.8,47],
 'side':['concourse-a',-18.93,1.83,3.85,-25,1.56,4.11,55],
 'reverse':['transfer',-.11,1.64,-4.93,.063,1.56,3.79,59],
 'passage':['transfer',-1.34,1.64,4.92,-1.34,1.51,-3.9,60],
 'bridge':['boarding',0,1.7,3.35,0,1.69,-3.87,57],
 'door':['boarding',-.25,1.7,-1.35,-.33,1.54,-4.91,57],
 'from-car':['apron',11,1.56,-4,2,3.44,15,60,10],
 'entrance':['apron',1,1.52,4,-.21,3.52,15,62,2.86],
 'closing':['apron',1,1.52,4,-.21,3.52,15,62,5.42],
 'dropoff':['apron',-16.1,1.65,11.53,-6,2.3,11.97,53],
 'curb':['apron',-12,1.69,3,-1,3.52,13.2,58,7.4,.014],
 'tractor':['apron',29.37,1.66,76.74,33.7,1.05,73.46,53],
 'coupling':['apron',29,1.61,70.82,34,1.14,70.56,66],
 'empty-cart':['apron',31,1.29,66.32,33.4,1.07,68.75,58],
 'stand':['apron',28.1,1.69,58.13,34,2,63.45,67],
 'rotunda':['apron',33.5,1.65,59.3,28.4,1.98,63.12,54],
 'tower':['apron',-21,1.58,38,-42,7.2,45,57],
 'aerial':['apron',62,26,35,33,2,68,53],
 'rear':['apron',-40,2,101,-32,1.2,104,64],
 'underwing':['apron',32,1.7,81,33.34,2.85,63.4,55]
}

CAPTURE = """async ([views, cpu]) => {
  const {createRenderer}=await import('/render.js');
  const {createSoftwareRenderer}=await import('/software.js');
  const {buildStateWorld}=await import('/state-world.js');
  const {createWalkableWorld}=await import('/walkable-world.js');
  const canvas=document.createElement('canvas');
  canvas.style.cssText='width:'+innerWidth+'px;height:'+innerHeight+'px';
  document.body.style.margin=0;
  document.body.replaceChildren(canvas);
  const gl=!cpu&&canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:true,alpha:false});
  if(!gl&&!cpu)throw Error('WebGL 1 unavailable');
  let calls=0,triangles=0,stamp=0;
  if(gl)for(const name of ['drawArrays','drawElements']){
    const draw=gl[name].bind(gl);
    gl[name]=function(...args){
      if(args[0]===gl.TRIANGLES){
        calls++;
        triangles+=(name==='drawArrays'?args[2]:args[1])/3;
      }
      return draw(...args);
    };
  }
  performance.now=()=>stamp;
  const renderer=(cpu?createSoftwareRenderer:createRenderer)(canvas,buildStateWorld);
  const walk=createWalkableWorld(renderer.world);
  const site=renderer.world.venues.find(v=>v.id==='airport');
  const game={day:.46,player:null};
  const campus=await walk.open(site,game);
  const images={};
  let pixels=0;
  const apron={toWorld:({x,y,z})=>({x:site.x+x,z:site.z+site.half+z,y})};
  for(const [name,[id,x,y,z,u,v,q,fov,time=4.8,day=.46]] of Object.entries(views)){
    const place=id==='apron'?apron:campus.section(id).place;
    const p=place.toWorld({x,y,z});
    const target=place.toWorld({x:u,y:v,z:q});
    const cam={...p,y:p.y+.14,tx:target.x,ty:target.y+.14,tz:target.z,fov};
    game.player=p;game.day=day;stamp+=1000/60;
    const rooms=walk.visible(game,time);
    const people=renderer.world.indoorPeopleAt(time,p);
    if(id==='apron')people.push(...renderer.world.venuePeopleAt(time,p));
    renderer.draw({cam,player:p,rooms,people,cars:[],day:game.day,time,forceRender:true});
    const {width,height}=canvas;
    let image;
    if(gl){
      image=new Uint8Array(4*width*height);
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,image);
      if(gl.getError())throw Error('WebGL error in '+name);
    }else image=canvas.getContext('2d').getImageData(0,0,width,height).data;
    let low=255,high=0;
    for(let i=0;i<image.length;i+=4){low=Math.min(low,image[i]);high=Math.max(high,image[i])}
    if(high-low<42)throw Error('Blank view at '+name);
    const hash=await crypto.subtle.digest('SHA-256',image);
    images[name]=Array.from(new Uint8Array(hash)).join('-');
    pixels+=width*height;
  }
  return {images,calls,triangles,pixels};
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def capture(browser, root, url, cpu, reference):
    width = 720 if cpu else 960
    page = browser.new_page(viewport={"width": width, "height": int(width * .579)})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    try:
        if reference:
            patches = {
                "wall-visibility.js": [("if(rooms)for(const room", "if(false)for(const room")],
                "room-mesh.js": [
                    ("g.visible=!g.bounds||inFrustum(g.bounds,planes)", "g.visible=true"),
                    ("const batches=room.scene.batchStatic?", "const batches=false?"),
                ],
            }
            for name, edits in patches.items():
                source = (root / name).read_text()
                for old, new in edits:
                    if source.count(old) != 1:
                        raise RuntimeError(f"Update the reference for {name}")
                    source = source.replace(old, new)
                page.route("**/" + name, functools.partial(serve, source=source))
        page.goto(url)
        results = page.evaluate(CAPTURE, [VIEWS, cpu])
        if errors:
            raise RuntimeError(errors)
        return results
    finally:
        page.close()


def serve(route, source):
    route.fulfill(content_type="application/javascript", body=source)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--software", action="store_true", help="Use the canvas rasterizer")
    parser.add_argument("--swiftshader", action="store_true", help="Use software Vulkan even with DISPLAY")
    args = parser.parse_args()
    desktop = bool(os.getenv("DISPLAY")) and not (args.software or args.swiftshader)
    root = Path(__file__).resolve().parents[1]
    handler = functools.partial(Quiet, directory=str(root))
    options = ["--use-gl=angle", "--use-angle=gl", "--ignore-gpu-blocklist"] if desktop else ["--enable-unsafe-swiftshader"]
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            url = f"http://127.0.0.1:{server.server_port}/README.md"
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=shutil.which("chromium"), headless=not desktop, args=options)
                visible = capture(browser, root, url, args.software, False)
                reference = capture(browser, root, url, args.software, True)
                browser.close()
            actual, expected = visible.pop("images"), reference.pop("images")
            difference = [name for name in VIEWS if actual[name] != expected[name]]
            print(json.dumps(dict(views=len(VIEWS), visible=visible, reference=reference, changed=difference), indent=2))
            if difference or reference["pixels"] != visible["pixels"]:
                raise SystemExit("Reference output differs")
            if not args.software and reference["calls"] <= visible["calls"]:
                raise SystemExit("No draw calls saved")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
