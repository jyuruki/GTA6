"""Compare a 960 x 540 street view across checkouts. Requires Python Playwright."""

import argparse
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
MEASURE = """async disableMultiDraw => {
  const {createRenderer} = await import('/render.js');
  const {buildStateWorld} = await import('/state-world.js');
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'width:960px;height:540px';
  document.body.replaceChildren(canvas);
  const gl = canvas.getContext('webgl',{alpha:false,antialias:true,preserveDrawingBuffer:true});
  if (!gl) throw Error('WebGL 1 is unavailable');
  const extension = gl.getExtension.bind(gl);
  if (disableMultiDraw) gl.getExtension = name => name==='WEBGL_multi_draw' ? null : extension(name);

  let bytes=0, calls=0, triangles=0;
  const allocate = gl.bufferData.bind(gl);
  gl.bufferData = (target,data,...args) => {
    bytes += data.byteLength ?? data;
    return allocate(target,data,...args);
  };
  const draw = gl.drawArrays.bind(gl);
  gl.drawArrays = (mode,start,count) => {
    calls++;
    triangles += count/3;
    draw(mode,start,count);
  };
  const multi = gl.getExtension('WEBGL_multi_draw');
  if (multi) {
    const submit = multi.multiDrawArraysWEBGL.bind(multi);
    multi.multiDrawArraysWEBGL = (mode,starts,s,counts,c,n) => {
      calls++;
      for (let i=0;i<n;i++) triangles += counts[c+i]/3;
      submit(mode,starts,s,counts,c,n);
    };
  }
  const renderer = createRenderer(canvas,buildStateWorld);
  const initialBufferBytes = bytes;
  const {x,z,a} = renderer.world.spawn;
  const y = renderer.world.heightAt(x,z), co = Math.cos(a), si = Math.sin(a);
  const samples = [], pixels = new Uint8Array(200*132*4);
  let previous, totalChange=0, largeChanges=0, channels=0;
  try {
    for (let i=0;i<12;i++) {
      const dx=i*.002;
      const cam = {
        x:x+dx*co-4*si,y:y+1.5,z:z+dx*si+4*co,
        tx:x+dx*co+7*si,ty:y+1,tz:z+dx*si-7*co,fov:54
      };
      calls=triangles=0;
      const start=performance.now();
      renderer.draw({cam,time:2.2,day:.51,people:[],cars:[]});
      if (canvas.width!==960 || canvas.height!==540) throw Error('Resolution changed');
      // WebGL has its origin at bottom left. Sample the same asphalt patch
      // every frame, including a small part of a lane stripe.
      gl.readPixels(380,113,200,132,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      const error=gl.getError();
      if (error) throw Error('WebGL error '+error);
      if (i>=3) samples.push(performance.now()-start);
      if (previous) {
        for (let j=0;j<pixels.length;j++) {
          if (j%4===3) continue;
          const delta=Math.abs(pixels[j]-previous[j]);
          totalChange+=delta;
          if (delta>12) largeChanges++;
          channels++;
        }
      }
      previous=pixels.slice();
    }
    if (!calls || !triangles || !totalChange) throw Error('No visible motion');
    samples.sort((a,b)=>a-b);
    return {initialBufferBytes, finalDrawCalls:calls, finalTriangles:triangles,
      meanChannelChange:totalChange/channels, fractionOver12:largeChanges/channels,
      medianDrawAndReadbackMs:samples[4]};
  } finally {
    renderer.dispose();
  }
}"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkout", type=pathlib.Path, nargs="?",
                        default=pathlib.Path(__file__).resolve().parents[1])
    parser.add_argument("--no-multi-draw", action="store_true")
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
                print(json.dumps(page.evaluate(MEASURE, args.no_multi_draw), indent=2))
                browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
