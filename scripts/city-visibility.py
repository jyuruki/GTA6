"""Check both WebGL paths over 60 repeatable views. Requires Playwright and Chromium."""
import argparse
import base64
import functools
import http.server
import json
import os
import pathlib
import shutil
import subprocess
import threading
from playwright.sync_api import sync_playwright

SHOTS = """
start downtown-0-e downtown-39-d-road downtown-128-n-round downtown-12-d-sky
town-337-e-back beach-57-s-road beach-98-d-edge upland-55-e gellhorn-8-d
keys-73-n airfield-30-s marsh-16-s-bridge ambrosia-39-d town-42-e
s_office-0-d s_office-8-s-road s_office-2-e-room s_office-12-s-tower s_office-15-n-door
s_office-1-s-edge s_office-8-e-back s_office-20-d-view s_office-666-e-out s_market-26-e-road
s_market-4-e-room s_market-9-e s_market-120-d-side s_market-89-e-deep s_market-528-d-corner
s_deco-1-e-road s_deco-14-n s_deco-0-s s_deco-402-d-wall s_deco-413-s-round
s_deco-441-e-car s_deco-93-d-view s_deco-129-d-door s_deco-9-s-out s_port-4-e
s_port-166-d-corner s_port-82-d-tower downtown-21-n-car beach-43-e-road spawn
s_deco-431-e-room s_deco-392-d-back s_office-616-s-door s_office-36-s-edge s_market-338-n-road
s_port-52-d-view beach-105-e-corner town-51-e-car downtown-96-e-bridge downtown-84-s-view
downtown-172-e-edge s_port-110-n-back s_deco-349-d-edge airfield-143-s-bridge town-11-s-back
""".split()

RUN = """async ([shots,portrait,antialias,capture,districts])=>{
  const {createRenderer}=await import('/render.js');
  const {buildStateWorld}=await import('/state-world.js');
  const [width,height]=portrait?[360,628]:[800,450];
  const c=document.createElement('canvas');
  c.style.cssText='width:'+width+'px;height:'+height+'px';
  document.body.replaceChildren(c);
  const gl=c.getContext('webgl',{alpha:false,preserveDrawingBuffer:true,antialias});
  if(!gl)throw Error('Missing WebGL 1');
  const get=gl.getExtension.bind(gl);
  if(portrait)gl.getExtension=key=>key==='ANGLE_instanced_arrays'||
    districts&&(key==='OES_element_index_uint'||key==='WEBGL_multi_draw')?null:get(key);
  let tris=0,calls=0,bytes=0;
  function count(vertices){calls++;tris+=vertices/3}
  function observe(obj,key,fn){
    if(!obj)return;
    const draw=obj[key].bind(obj);
    obj[key]=(...args)=>{fn(...args);return draw(...args)};
  }
  observe(gl,'bufferData',(target,data)=>bytes+=data.byteLength??data);
  observe(gl,'drawArrays',(_,i,n)=>count(n));
  observe(gl,'drawElements',(_,n)=>count(n));
  const inst=gl.getExtension('ANGLE_instanced_arrays');
  if(!portrait&&!inst)throw Error('This comparison needs ANGLE_instanced_arrays');
  observe(inst,'drawElementsInstancedANGLE',(_,n,type,i,amount)=>count(n*amount));
  observe(inst,'drawArraysInstancedANGLE',(_,start,n,amount)=>count(n*amount));
  observe(get('WEBGL_multi_draw'),'multiDrawElementsWEBGL',(_,n,j,type,offset,i,amount)=>{
    calls++;
    for(let k=0;k<amount;k++)tris+=n[j+k]/3;
  });
  observe(get('WEBGL_multi_draw'),'multiDrawArraysWEBGL',(_,start,i,n,j,amount)=>{
    calls++;
    for(let k=0;k<amount;k++)tris+=n[j+k]/3;
  });
  let time=0;
  performance.now=()=>time;
  const renderer=createRenderer(c,buildStateWorld),world=renderer.world;
  const initial=bytes;
  await Promise.all([renderer.landscapeReady,renderer.portraitReady]);
  const blocks=world.blocks.filter(b=>b.district),stores=world.frontageInteriors;
  function camera(shot){
    const [id,num,light,view]=shot.split('-'),shop=id.startsWith('s_');
    const h=num==null?world.spawn:shop?stores.filter(b=>b.style===id.slice(2))[num]:
      blocks.filter(b=>b.district===id)[num];
    if(!h)throw Error('Missing location '+shot);
    const alpha=h===world.spawn||shop?h.a:h.a+Math.PI*.5;
    const co=Math.cos(alpha),si=Math.sin(alpha),w=(shop?h.w:h.d)||14,d=(shop?h.d:h.w)||12;
    const y=h.baseY||0,H=(h.h||5)-(shop?0:id==='marsh'||id==='keys'?3.4:1.4);
    const point=(i,j)=>({x:h.x+i*co-j*si,z:h.z+i*si+j*co});
    const positions={
      out:[.53,1.61,-d/2+1.17,-1.09,2.24,d/2+1.77,66],
      side:[-.317,1.58,d/2-1.26,w/2,1.41,.97,71],
      road:[-19,1.56,d/2+6,3,3,d/2,61],
      door:[1.37,1.61,d/2+4.05,0,1.68,d/2,64],
      room:[.6,1.64,d/2-.42,-1,1.6,-d/2,66],
      back:[1.39,1.69,-d/2-3.184,0,1.37,-.5,72],
      edge:[w/2+1.7,2.534,d/2-2.37,0,1.53,d,71],
      corner:[w/2+4.5,2.134,d/2+8.314,-5,2.3,3,78],
      round:[-w/2-3.6,2.14,1.47,11,1.66,-.793,75],
      sky:[-47,98,-57,13,15,9,61],
      tower:[1,H+2,-2,36,H*.56,61,68],
      view:[2.34,1.728,d*.5+3.711,-1,1.58,1.6,28],
      bridge:[1,18.48,d*.5+8.931,3,17.211,-9,59],
      deep:[0,1.298,-d/2+.674,1.96,1.455,d/2+4,69],
      wall:[w/2-.29,1.644,-2.237,w/2-2,1.563,5,67],
      car:[0,2.842,d*.5+7.16,28,1.08,d*.5+5.61,72]
    };
    const fallback=h===world.spawn?[0,1.65,4,0,1.44,-7,54]:
      [w*.41,1.76,d/2+Math.min(30,Math.max(w*.86,H*.98)),0,Math.min(14,H*.48),d/2-.4,55];
    const [u,k,v,p,h0,q,fov]=positions[view]||fallback;
    const target=point(p,q);
    const cam={...point(u,v),y:y+k,tx:target.x,ty:y+h0,tz:target.z,fov,optics:view==='view'};
    return {cam,day:light==='n'?.94:light==='e'?.602:light==='s'?.696:.51,time:2.2,cars:[],people:[]};
  }
  const pixels=new Uint8Array(width*height*4),hashes=[];
  if(capture)window.captures={};
  let triangles=0,submissions=0;
  try{
    for(const name of shots){
      const frame=camera(name);
      // Advance the same scenery tiles and shadow cadence before sampling.
      for(let i=0;i<2;i++){
        tris=calls=0;
        time+=16.7;
        renderer.draw(frame);
        if(c.width!==width||c.height!==height)throw Error('Resolution changed');
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        const error=gl.getError();
        if(error)throw Error('WebGL '+error+' in '+name);
      }
      if(capture)window.captures[name]=c.toDataURL();
      hashes.push(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pixels))).join(','));
      triangles+=tris;submissions+=calls;
    }
    return {triangles,submissions,initial,bytes,hashes,antialias:gl.getContextAttributes().antialias};
  }finally{renderer.dispose();delete performance.now}
}"""


# Compare the same logical ranges with indexing disabled. Use the same
# partitions, merge rules, visibility tests, packed data and shader code.
ARRAYS = """import {uploadBlocks,vertexCount} from './mesh-buffer.js';
export function districtBuffers(gl,blocks,multi,bind){
  const buffer=gl.createBuffer(),mesh={buffer,packed:true};
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,blocks.reduce((n,q)=>n+vertexCount(q.v)*20,0),gl.STATIC_DRAW);
  uploadBlocks(blocks,(at,data)=>gl.bufferSubData(gl.ARRAY_BUFFER,at,data));
  function draw(shader,starts,counts,n){
    if(!n)return;
    bind(shader,mesh);
    if(multi)multi.multiDrawArraysWEBGL(gl.TRIANGLES,starts,0,counts,0,n);
    else for(let i=0;i<n;i++)gl.drawArrays(gl.TRIANGLES,starts[i],counts[i]);
  }
  return {draw,dispose(){gl.deleteBuffer(buffer)}};
}"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def measure(page, url, portrait, enabled, args):
    page.route("**/favicon.ico", lambda r: r.fulfill(status=204))
    if args.reference and not enabled:
        def previous(route):
            filename = route.request.url.rsplit("/", 1)[-1]
            route.fulfill(body=args.sources[filename], content_type="text/javascript")
        for name in args.sources:
            page.route("**/" + name, previous)
    elif args.districts and not enabled:
        page.route("**/district-buffer.js", lambda r: r.fulfill(
            body=ARRAYS, content_type="text/javascript"))
    elif not enabled:
        page.route("**/wall-visibility.js", lambda r: r.fulfill(
            body="export const wallVisibility=()=>()=>null", content_type="text/javascript"))
    page.goto(url)
    return page.evaluate(RUN, [SHOTS, portrait, not args.single_sample, bool(args.capture), args.districts])


def compare(browser, url, portrait, args):
    pages = (browser.new_page(), browser.new_page())
    try:
        before, after = [measure(page, url, portrait, flag, args)
                         for page, flag in zip(pages, (False, True))]
        diff = [k for k, a, b in zip(SHOTS, before.pop("hashes"), after.pop("hashes")) if a != b]
        print(json.dumps(dict(views=len(SHOTS), portrait=portrait, before=before,
                              after=after, changed=diff)), flush=True)
        if diff and args.capture:
            folder = args.capture / ("portrait" if portrait else "landscape")
            folder.mkdir(exist_ok=True, parents=True)
            for shot in diff:
                for page, label in zip(pages, ("before", "after")):
                    image = page.evaluate("name=>window.captures[name]", shot)
                    (folder / f"{shot}-{label}.png").write_bytes(base64.b64decode(image.split(",")[1]))
        if args.reference:
            if after != before:
                raise SystemExit("Draw counts, uploaded bytes or antialiasing changed")
        elif args.districts:
            if after["triangles"] != before["triangles"]:
                raise SystemExit("The submitted triangles changed")
            if after["initial"] >= before["initial"]:
                raise SystemExit("No static buffer savings")
        elif after["triangles"] >= before["triangles"]:
            raise SystemExit("No geometry saved")
        return len(diff)
    finally:
        for page in pages:
            page.close()


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    driver = cli.add_mutually_exclusive_group()
    driver.add_argument("--desktop", action="store_true", help="Use OpenGL through ANGLE (default with DISPLAY)")
    driver.add_argument("--swiftshader", action="store_true", help="Use software Vulkan (default without DISPLAY)")
    cli.add_argument("--single-sample", action="store_true", help="Disable multisample antialiasing")
    cli.add_argument("--districts", action="store_true",
                     help="Compare indexed city buffers with plain arrays, including short indices in portrait")
    cli.add_argument("--reference", metavar="REV",
                     help="Compare renderer output and draw counts with JavaScript from a Git revision")
    cli.add_argument("--capture", type=pathlib.Path, help="Save both PNGs for each changed view")
    args = cli.parse_args()
    if not args.desktop and not args.swiftshader:
        args.desktop = bool(os.getenv("DISPLAY"))
    root = pathlib.Path(__file__).resolve().parents[1]
    if args.reference:
        revision = subprocess.check_output(
            ["git", "rev-parse", "--verify", "--end-of-options", args.reference + "^{commit}"],
            cwd=root, text=True).strip()
        paths = subprocess.check_output(
            ["git", "diff", "--name-only", "--diff-filter=MD", revision, "--", "*.js"],
            cwd=root, text=True).splitlines()
        args.sources = {name: subprocess.check_output(["git", "show", revision + ":" + name], cwd=root)
                        for name in paths if "/" not in name}
        if not args.sources:
            cli.error("No changed top-level JavaScript sources to compare")
    handler = functools.partial(QuietHandler, directory=str(root))
    options = ["--use-gl=angle", "--use-angle=gl", "--ignore-gpu-blocklist"] if args.desktop else ["--enable-unsafe-swiftshader"]
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        url = f"http://127.0.0.1:{server.server_port}/README.md"
        threading.Thread(target=server.serve_forever, daemon=True).start()
        changes = 0
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=shutil.which("chromium"),
                                             headless=not args.desktop, args=options)
                for portrait in (False, True):
                    changes += compare(browser, url, portrait, args)
                browser.close()
        finally:
            server.shutdown()
        if changes:
            raise SystemExit(f"Inspect {changes} differing views on this backend")


if __name__ == "__main__":
    main()
