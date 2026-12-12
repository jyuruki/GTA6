"""Measure cockpit-relative drift at cruising altitude.

The actual game projects the complete aircraft, seats, passengers and cards.
The two temporary Playwright overrides turn off illumination and clear the
background, so histogram changes measure projected surfaces and not the sun or
landscape. The repository files are read only. Run from the project root.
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

CAPTURE = """async cpu=>{
  const {createRenderer}=await import('/render.js'),{createSoftwareRenderer}=await import('/software.js');
  const {buildStateWorld}=await import('/state-world.js');
  const {setFlightFrame}=await import('/flight-art.js'),{flightCamera}=await import('/flight-board.js');
  const canvas=document.createElement('canvas');
  canvas.style.cssText='width:'+innerWidth+'px;height:'+innerHeight+'px';
  document.body.style.margin=0;document.body.replaceChildren(canvas);
  const gl=!cpu&&canvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:true,alpha:false});
  if(!gl&&!cpu)throw Error('WebGL unavailable');
  let stamp=0;
  performance.now=()=>stamp;
  const renderer=(cpu?createSoftwareRenderer:createRenderer)(canvas,buildStateWorld);
  const records=[];
  for(const [seat,id,lead,time] of [['5A',2,'Lucia',10],['2C',1,'Jason',24],['5C',4,'Lucia',3.8],['8A',4,'Jason',95]]){
    let reference;
    for(const [x,z,a,bank,pitch] of [[0,0,0,0,0],[5098.235,7637.894,0,0,0],
        [3268.71,-6625.258,.487,.635,.152],[-3688.68,6555.76,-1.245,-.635,-.106],
        [-647.71,-10547.06,2.397,.017,0],[1049.23,3338.77,.81,-.029,.02]]){
      const unit={x,z,y:450,a,bank,pitch,gear:0,spin:1.16,time,phase:'Cruise'};
      const j={unit,elapsed:time,seat},cam=flightCamera(j,id,innerWidth/innerHeight);
      const frame={cam,time,simTime:time,day:.52,forceRender:true,cars:[]};
      setFlightFrame(frame,j,lead,0);
      stamp+=16.666;
      renderer.draw(frame);
      const {width:w,height:h}=canvas;
      let image;
      if(gl){
        image=new Uint8Array(4*w*h);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,image);
        if(gl.getError())throw Error('WebGL failure');
      }else image=canvas.getContext('2d').getImageData(0,0,w,h).data;
      if(!reference){
        let low=255,high=0;
        for(let i=0;i<image.length;i+=4){low=Math.min(low,image[i]);high=Math.max(high,image[i])}
        if(high-low<55)throw Error('Blank rendering');
        reference=image;continue;
      }
      if(reference.length!==image.length)throw Error('Unexpected resolution change');
      let diff=0,strong=0,sum=0;
      for(let i=0;i<image.length;i+=4){
        const delta=Math.max(Math.abs(image[i]-reference[i]),Math.abs(image[i+1]-reference[i+1]),Math.abs(image[i+2]-reference[i+2]));
        if(delta)diff++;if(delta>22)strong++;
        sum+=delta;
      }
      records.push({seat,id,bank,pixels:w*h,diff,strong,sum});
    }
  }
  return records;
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def capture(browser, root, url, cpu, portrait):
    w, h = (356, 625) if portrait else (768, 432)
    page = browser.new_page(viewport={"width":w,"height":h})
    scripts = {
        "render.js": [
            ("    background();","    if(!f.flight)background();"),
            ("    if(f.flight){", """    if(f.flight){
      if(markers){gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}"""),
            ("gl_FragColor=vec4(c,alpha);", "gl_FragColor=vec4(vColor,1.);")],
        "software.js": [
            ("   if(blastLight[3]||blastLight[7])color=warmBlast(color,middle", """   if(!coach?.tern)return;
   color=px(materials[id]);
   if(blastLight[3]||blastLight[7])color=warmBlast(color,middle"""),
            ("  objectCtx.putImageData(objectImage,0,0);", """  ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);
  objectCtx.putImageData(objectImage,0,0);""")]
    }
    name = "software.js" if cpu else "render.js"
    script = (root/name).read_text()
    for old, new in scripts[name]:
        if script.count(old) != 1:
            raise RuntimeError("Update projection test for "+name)
        script = script.replace(old,new)
    try:
        page.route("**/"+name,lambda route:route.fulfill(content_type="application/javascript",body=script))
        page.goto(url)
        return page.evaluate(CAPTURE,cpu)
    finally:
        page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--software", action="store_true", help="Use the canvas rasterizer")
    parser.add_argument("--swiftshader", action="store_true", help="Use software Vulkan even with DISPLAY")
    parser.add_argument("--portrait", action="store_true")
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
                trials = capture(browser,root,url,args.software,args.portrait)
                browser.close()
            output = {k:sum(t[k] for t in trials) for k in ('pixels','diff','strong','sum')}
            if os.getenv('DETAILS'): print(json.dumps(trials))
            peak = max(trials,key=lambda t:t['strong'])
            output.update(comparisons=len(trials), worst=peak)
            print(json.dumps(output))
            if output['diff']:
                raise SystemExit("Projection changed with the camera fixed in the cabin")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
