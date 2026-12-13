"""Compare a street, crowd, trail or coastal camera across checkouts. Requires Python Playwright."""

import argparse
import base64
import functools
import http.server
import json
import pathlib
import shutil
import threading

from playwright.sync_api import sync_playwright


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


# Use a fresh page and the public renderer API. A stationary clock isolates
# camera movement from weather, traffic, and day/night transitions.
MEASURE = """async ([disableMultiDraw,stationary,view,disableInstances,capture]) => {
  const {createRenderer} = await import('/render.js');
  const {buildStateWorld} = await import('/state-world.js');
  const canvas = document.createElement('canvas');
  const crowd=view==='crowd',coast=view!=='street'&&!crowd;
  const width=coast?800:960,height=coast?450:540;
  canvas.style.cssText = 'width:'+width+'px;height:'+height+'px';
  document.body.replaceChildren(canvas);
  const gl = canvas.getContext('webgl',{alpha:false,antialias:true,preserveDrawingBuffer:true});
  if (!gl) throw Error('WebGL 1 is unavailable');
  const extension = gl.getExtension.bind(gl);
  gl.getExtension = name =>
    disableMultiDraw && name==='WEBGL_multi_draw' || disableInstances && name==='ANGLE_instanced_arrays'
       ? null : extension(name);

  let bytes=0, uploads=0, calls=0, triangles=0;
  const allocate = gl.bufferData.bind(gl);
  gl.bufferData = (target,data,...args) => {
    bytes += data.byteLength ?? data;
    if (typeof data!=="number") uploads++;
    return allocate(target,data,...args);
  };
  const copy = gl.bufferSubData.bind(gl);
  gl.bufferSubData = (...args) => {
    uploads++;
    return copy(...args);
  };
  const draw = gl.drawArrays.bind(gl);
  gl.drawArrays = (mode,start,count) => {
    calls++;
    triangles += count/3;
    draw(mode,start,count);
  };
  const drawIndexed=gl.drawElements.bind(gl);
  gl.drawElements=(mode,count,...rest)=>{
    calls++;
    triangles+=count/3;
    drawIndexed(mode,count,...rest);
  };
  const instanced=gl.getExtension('ANGLE_instanced_arrays');
  if(instanced){
    const draw=instanced.drawElementsInstancedANGLE.bind(instanced);
    instanced.drawElementsInstancedANGLE=(mode,count,type,offset,instances)=>{
      calls++;triangles+=count*instances/3;
      draw(mode,count,type,offset,instances);
    };
    const arrays=instanced.drawArraysInstancedANGLE.bind(instanced);
    instanced.drawArraysInstancedANGLE=(mode,first,count,instances)=>{
      calls++;triangles+=count*instances/3;
      arrays(mode,first,count,instances);
    };
  }
  const multi = gl.getExtension('WEBGL_multi_draw');
  if (multi) {
    const indexed = multi.multiDrawElementsWEBGL.bind(multi);
    multi.multiDrawElementsWEBGL = (mode,counts,c,type,offsets,o,n) => {
      calls++;
      for(let i=0;i<n;i++) triangles += counts[c+i]/3;
      indexed(mode,counts,c,type,offsets,o,n);
    };
    const submit = multi.multiDrawArraysWEBGL.bind(multi);
    multi.multiDrawArraysWEBGL = (mode,starts,s,counts,c,n) => {
      calls++;
      for (let i=0;i<n;i++) triangles += counts[c+i]/3;
      submit(mode,starts,s,counts,c,n);
    };
  }
  const renderer = createRenderer(canvas,buildStateWorld);
  const initialBufferBytes = bytes, initialBufferUploads = uploads;
  const {x,z,a} = renderer.world.spawn;
  const y = renderer.world.heightAt(x,z), co = Math.cos(a), si = Math.sin(a);
  let plane;
  const trail=renderer.world.trails?.find(t=>t.id===view);
  if(!trail&&!['street','crowd','wetlands','mile-zero'].includes(view))throw Error('No trail in this checkout for '+view);
  if(trail){
    const i=view==='red-bluff'?0:Math.floor(.36*trail.points.length);
    const pos=trail.points[i],next=trail.points[i+1];
    const a=Math.atan2(next.x-pos.x,pos.z-next.z),dx=Math.sin(a),dz=-Math.cos(a);
    plane={x:pos.x-3.3*dx,y:pos.y+2.16,z:pos.z-3.3*dz,tx:pos.x+dx*12,
      ty:pos.y+1.34,tz:pos.z+dz*12,fov:62};
  }
  if(view==='wetlands'){
    const {flightCamera}=await import('/flight-board.js'),{flightPath}=await import('/flight-path.js');
    plane=flightCamera({unit:flightPath(renderer.world.runways).pose(75),seat:'8C'},0);
  }
  const people=[],cars=[];
  if(crowd){
    const point=(i,j)=>({x:x+i*co-j*si,z:z+i*si+j*co,a});
    const eye=point(0,6),target=point(0,-5);
    plane={...eye,y:y+2.7,tx:target.x,ty:y+1,tz:target.z,fov:54};
    people.push({...point(-.42,0),lead:'Lucia',id:42},{...point(.43,-.12),lead:'Jason',id:3,a:a+.5});
    cars.push({...point(2,1),style:'sport',color:'#b23333',occupied:true});
    for(let i=0;i<24;i++){
      // Fixed slots make the costume and geometry budget repeatable.
      people.push({...point(-4+i%6*1.5,-1-(i/6|0)*1.9),id:'club'+i,
        color:['#5dc69b','#dcc878','#cc7782','#3d79a1'][i%4],walk:2+i,speed:2});
    }
    for(let i=0;i<5;i++)cars.push({...point(-7,-1-5*i),
      style:['sedan','van','suv','coupe','taxi'][i],color:'#497b93'});
  }
  const box=stationary||trail||crowd?[0,0,width,height]:view==='wetlands'?[167,14,323,168]:
    view==='mile-zero'?[225,174,378,89]:[380,113,200,132];
  const samples = [], pixels = new Uint8Array(box[2]*box[3]*4);
  let previous, totalChange=0, largeChanges=0, channels=0, maxChange=0;
  // Feed a steady 60 Hz clock during the hold so the diagnostic readback
  // itself cannot trip the game's automatic resolution scaling.
  const now = performance.now.bind(performance);
  let tick=0;
  if (stationary||coast||crowd) performance.now=()=>tick;
  try {
    // At two new tiles per frame the radius-four stream needs 25 frames.
    for (let i=stationary||trail||crowd?-30:0;i<12;i++) {
      const dx=stationary?0:i*(coast?.006:.002);
      tick+=1000/60;
      const cam = plane?{...plane,x:plane.x+dx,tx:plane.tx+dx}:coast?
       {x:-2960+dx,y:180,z:8520,tx:-3530+dx,ty:20,tz:7630,fov:55}:{
        x:x+dx*co-4*si,y:y+1.5,z:z+dx*si+4*co,
        tx:x+dx*co+7*si,ty:y+1,tz:z+dx*si-7*co,fov:54
      };
      calls=triangles=0;
      const start=now();
      renderer.draw({cam,time:coast?75:2.2,day:trail?.416:coast?.645:.51,people,cars,reducedMotion:coast||crowd});
      if (canvas.width!==width || canvas.height!==height) throw Error('Resolution changed');
      if (i<0) continue;
      // WebGL has its origin at bottom left. Sample the whole stationary
      // view or the same moving asphalt patch with a strip of lane paint.
      gl.readPixels(...box,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      const error=gl.getError();
      if (error) throw Error('WebGL error '+error);
      if (i>=3) samples.push(now()-start);
      if (!previous && !pixels.some((value,j)=>j%4!==3 && value!==pixels[j%4])) {
        throw Error('The first measured image is a solid colour');
      }
      if (previous) {
        for (let j=0;j<pixels.length;j++) {
          if (j%4===3) continue;
          const delta=Math.abs(pixels[j]-previous[j]);
          totalChange+=delta;
          if (delta>maxChange) maxChange=delta;
          if (delta>12) largeChanges++;
          channels++;
        }
      }
      previous=pixels.slice();
    }
    if (!calls || !triangles || (!stationary && !totalChange)) throw Error('No visible motion');
    samples.sort((a,b)=>a-b);
    return {stationary,view,initialBufferBytes, initialBufferUploads,
      bufferBytesWithScenery:bytes,fullFrame:capture?canvas.toDataURL():null,
      finalDrawCalls:calls, finalTriangles:triangles,
      meanChannelChange:totalChange/channels, fractionOver12:largeChanges/channels, maxChange,
      medianDrawAndReadbackMs:samples[4]};
  } finally {
    if (stationary||coast||crowd) delete performance.now;
    renderer.dispose();
  }
}"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkout", type=pathlib.Path, nargs="?",
                        default=pathlib.Path(__file__).resolve().parents[1])
    parser.add_argument("--view", choices=["street","crowd","wetlands","mile-zero","red-bluff","cedar-falls","grassriver-walk","keys-hammock"], default="street",
                        help="coastal views require a checkout containing the Coast Air routes")
    parser.add_argument("--capture", type=pathlib.Path, help="save the last frame as a PNG")
    parser.add_argument("--no-instancing", action="store_true")
    parser.add_argument("--no-multi-draw", action="store_true")
    parser.add_argument("--stationary", action="store_true",
                        help="compare full frames after 30 frames of scenery loading")
    parser.add_argument("--chromium", default=shutil.which("chromium"))
    args = parser.parse_args()
    handler = functools.partial(QuietHandler, directory=str(args.checkout.resolve()))
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=args.chromium,
                                             args=["--enable-unsafe-swiftshader"])
                page = browser.new_page(viewport={"width": 960, "height": 540})
                page.goto(f"http://127.0.0.1:{server.server_port}/README.md")
                options = [args.no_multi_draw, args.stationary, args.view, args.no_instancing, bool(args.capture)]
                result = page.evaluate(MEASURE, options)
                frame = result.pop("fullFrame")
                if args.capture:
                    args.capture.write_bytes(base64.b64decode(frame.split(",", 1)[1]))
                print(json.dumps(result, indent=2))
                browser.close()
                if args.stationary and result["maxChange"]:
                    raise SystemExit("Pixels changed while the scene was held still")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
