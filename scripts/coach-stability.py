"""Check pixel stability in vehicles and on moving character close-ups.

Use Playwright and a local Chromium. Lock the camera to a lit surface,
translate it with the vehicle, turn through a curve, and read the central
region of the real WebGL 1 buffer. The windows, moving passengers and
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

CHECK = """async ([road,face,costume,sun]) => {
  const {createRenderer}=await import('/render.js'),{buildStateWorld}=await import('/state-world.js');
  const canvas=document.createElement('canvas');
  const [width,height,x0,y0,w,h]=face?[482,380,151,103,180,174]:
    road?[736,414,260,0,330,166]:[460,260,45,40,370,180];
  canvas.style.cssText='width:'+width+'px;height:'+height+'px;';
  document.body.replaceChildren(canvas);
  const gl=canvas.getContext('webgl',{alpha:false,preserveDrawingBuffer:true,antialias:true});
  let time=0;
  performance.now=()=>time;
  const {driverCamera}=await import('/vehicle-cabin.js');
  const {motorCatalog}=await import('/motor-catalog.js');
  // Keep the road plane level so all chassis motion in the crop is known.
  const roof=36;
  const r=createRenderer(canvas,road||face?stage=>{
    const world=buildStateWorld(stage);
    // Last exposure under a canopy. The lens cannot see the canopy,
    // but the sun must cast a shadow across the otherwise identical crop.
    if(sun)stage.box(7250.1275+6.569*roof,3.2,5637.8981-4.311*roof,12,.24,12,'#333333');
    return {...world,heightAt:()=>0,walkHeightAt:()=>0};
  }:buildStateWorld);
  if(face&&!await r.portraitReady)throw Error('The portrait atlas was unavailable');
  const cases=face?['Lucia','Jason']:road?['Fiore','Mesa']:['rail','bus'];
  const v={x:0,z:0,a:0,kind:'rail',y:54,open:0};
  const pixels=w*h;
  function shot(index,variant,kind){
    const x=7250.1275+6.569*index,z=5637.8981-index*4.311;
    Object.assign(v,{x,z,y:sun?.025:54+index*.026});
    if(face){
      // A talking head, under two skies. A short lens distance keeps all
      // the background out of the central crop. The fixed time is important
      // because the brow and the head keep moving even with the jaw at rest.
      const y=v.y;
      Object.assign(v,{a:0,lead:kind,pose:'talk',lips:.76,lipRound:.44,emphasis:.71,
        eyeContact:{yaw:.016,pitch:0,distance:1.18}});
      let cam={x,y:y+1.634,z:z-.524,tx:x,ty:y+1.634,tz:z,optics:true,fov:23};
      if(costume){
        // Aim into the crown from behind and at the collar from an
        // angle. Both crops include very thin layers on a curved surface.
        v.pose='watch';v.smile=.64;
        cam=variant?
          {x:x-.061,y:y+1.875,z:z+.404,tx:x,ty:y+1.68,tz:z+.031,fov:19}:
          {x:x+.112,y:y+1.392,z:z-.593,tx:x,ty:y+1.411,tz:z-.036,fov:28};
      }
      r.draw({cam,day:sun?variant?.591:.46:costume?.536:variant?.735:.21,weather:{cloud:sun?0:1},time:1.994,people:[v],cars:[]});
    }else if(road){
      const model=motorCatalog.find(m=>m.shell===kind);
      Object.assign(v,{a:.781,fuel:.59,speed:28,occupied:true,crewLead:'Lucia',color:'#278184',
        style:model.style,model:model.name,roll:variant?.027:0,bodyPitch:variant?.031:0});
      const cam=driverCamera(v,r.world,{},0,16/9);
      r.draw({cam,day:.929,time:1.998,people:[],cars:[v]});
    }else{
      const a=.654+index*.028,deck=kind==='rail'?.606:.326;
      Object.assign(v,{a,kind});
      const y=v.y+deck+(variant?1.791:.464);
      const cam={x,y,z,tx:x,ty:y+(variant?1:-1),tz:z,fov:52,viewHeading:a,inCoach:true};
      r.draw({cam,day:.929,time:1.998,transit:[v],people:[],cars:[]});
    }
    // A camera cut invalidates the shadow cache without triggering a
    // drop in resolution. Use an independent sun map for each reading.
    time+=sun?2100:16.66;
    if(face&&!r.portraitPainted)throw Error('Portrait texture upload failed');
    if(canvas.width!==width||canvas.height!==height)throw Error("Unexpected drawing buffer size");
    const data=new Uint8Array(pixels*4);
    gl.readPixels(x0,y0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
    if(gl.getError())throw Error('GPU error');
    return data;
  }
  const results=[];
  for(const variant of [true,false])for(const kind of cases){
    const base=shot(0,variant,kind);
    let sum=0,peak=0,above=0,samples=0,low=255,high=0;
    for(let j=0;j<base.length;j+=4){
      const luma=(base[j]+base[j+1]+base[j+2])/3;
      low=Math.min(low,luma);high=Math.max(high,luma);
    }
    if(high-low<(road?100:17))throw Error('Blank or flat image for '+kind);
    for(let i=1;i<=23;i++){
      const frame=shot(i,variant,kind);
      for(let j=0;j<base.length;j+=4){
        const d=Math.max(Math.abs(frame[j]-base[j]),Math.abs(frame[j+1]-base[j+1]),Math.abs(frame[j+2]-base[j+2]));
        if(d>2)above++;
        sum+=d;peak=Math.max(peak,d);samples++;
      }
    }
    const surface=costume?(variant?'hair':'collar'):face?(variant?'dusk':'night'):road?(variant?'tilted':'level'):(variant?'ceiling':'floor');
    let shade;
    if(sun){
      const covered=shot(roof,variant,kind);
      let drop=0;
      for(let j=0;j<base.length;j+=4)drop+=base[j]+base[j+1]+base[j+2]-covered[j]-covered[j+1]-covered[j+2];
      shade=drop/(pixels*3);
      if(shade<1)throw Error('Missing canopy shadow on '+kind+' '+surface+': '+shade);
    }
    results.push({kind,surface,peak,above,samples,mean:sum/samples,shade});
  }
  return results;
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--swiftshader", action="store_true", help="Use software Vulkan even with DISPLAY")
    cli.add_argument("--sun", action="store_true", help="Test cast sunlight, including a move under a canopy")
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument("--portraits", action="store_true", help="Move both lead portraits and a fixed lens across the map")
    mode.add_argument("--costumes", action="store_true", help="Track both crowns and fitted collars in daylight")
    mode.add_argument("--dashboard", action="store_true", help="Track the wheel, hands and gauges on two chassis")
    args = cli.parse_args()
    if args.sun and not (args.portraits or args.costumes):
        cli.error("--sun needs --costumes or --portraits")
    desktop = bool(os.getenv("DISPLAY")) and not args.swiftshader
    root = pathlib.Path(__file__).resolve().parents[1]
    handler = functools.partial(Quiet, directory=str(root))
    options = ["--use-gl=angle", "--use-angle=gl", "--ignore-gpu-blocklist"] if desktop else ["--enable-unsafe-swiftshader"]
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=shutil.which("chromium"), headless=not desktop, args=options)
                page = browser.new_page(viewport={"width": 744, "height": 422})
                page.goto(f"http://127.0.0.1:{server.server_port}/README.md")
                results = page.evaluate(CHECK, [args.dashboard, args.portraits or args.costumes, args.costumes, args.sun])
                browser.close()
                print(json.dumps(results, indent=2))
                if any(result["peak"] > 1 for result in results):
                    raise SystemExit("Surface colour drift exceeded one code value")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
