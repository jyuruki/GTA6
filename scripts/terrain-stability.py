"""Check the foliage, hillside, talus, beach and boardwalk renderers in Chromium.

Render the same view twice with the simulation clock held still. For a motion
control, substitute the original point sampling with a valid texture binding.
On WebGL compare the same scene with the camera-motion filter disabled.
Track in 3.7 cm steps or jog over grass in 9.6 cm steps.
"""
import argparse
import functools
import http.server
from pathlib import Path
import shutil
import threading
from playwright.sync_api import sync_playwright

VIEW = """async ([count,gpu,wood,talus,beach,bank,meadow,foliage])=>{
  let stamp=0;performance.now=()=>stamp;
  const {createSoftwareRenderer}=await import('/software.js');
  const {buildStateWorld}=await import('/state-world.js');
  const c=document.createElement('canvas');
  c.style.cssText='width:421px;height:240px';document.body.replaceChildren(c);
  const gl=gpu?c.getContext('webgl',{preserveDrawingBuffer:true,antialias:true,alpha:false}):null;
  // Choose the readback path up front. Switching Chromium's gradient
  // rasterizer on the first pixel capture can change a sky channel by one.
  const context=gpu?null:c.getContext('2d',{alpha:false,willReadFrequently:true});
  const create=gpu?(await import('/render.js')).createRenderer:createSoftwareRenderer;
  const engine=create(c,buildStateWorld),w=engine.world;
  if(!await engine.landscapeReady)throw Error('Missing stone texture');
  const results=[];
  // Walk across rather than toward each branch. Both captures use
  // identical geometry, lighting, masks and depth settings.
  const watch=wood==='watch',landing=wood==='landing'||watch;
  function approach(i,label,u,v,h,tx,tz,ty,fov){
    const {x,y,z,c,s}=w.watch.stations[i];
    return [label,0,x+u*c-v*s,z+u*s+v*c,[tx*c-tz*s,tz*c+tx*s,y+h,y+ty,fov],.037];
  }
  const views=watch?[
      approach(0,'north ramp',9.59,.092,.498,-3.7,-.096,-.615,45),
      approach(1,'queue',5.441,-.147,1.15,-3.784,.215,-.117,51),
      approach(1,'inside rail',2.088,-.409,1.626,3.862,.064,-.52,44),
      approach(2,'counter',1.564,1.315,1.417,.127,-3.8,-.449,49)]:landing?[
      ['wet treads',0,5860.112,496.63,[-5.7,-6.12,.78,-.758,32],.037],
      ['shelter',0,5856.386,493.703,[-4.81,-.784,1.51,-.33,36],.037],
      ['pier approach',0,5841.731,488.571,[5.05,.31,1.62,-.48,37],.037],
      ['upper pier',0,5873.31,488.494,[3.62,-.17,2.315,-.03,41],.037]]:
      foliage==='dunes'?[
      ['sea grape',0,5705.07489,126.63251,[-3.39081,-1.8294,2.3327,2.00434,47],.037],
      ['railroad vine',0,5701.16739,645.39052,[-1.57131,-1.35373,2.24062,1.26101,47],.021],
      ['blanketflower',0,5669.71594,744.50571,[-.85817,1.90215,1.92685,1.69581,47],.024],
      ['sea oats',0,5699.54585,623.86142,[-.53191,2.26452,2.15536,1.89782,47],.023],
      ['high crest',0,5668.296,656,[5,-8,1.90333,1.19833,56],.064],
      ['facing the sea',0,5671.296,656,[18,9,2.30333,1.62,52],.068]]:
              foliage?[
      ['mountain pine',0,532.1374,-5878.0716,[-17.2538,-15.4719,43.2164,44.4919,49],.057],
      ['live oak',0,758.7305,-5568.2948,[-2.2105,-5.8941,41.7061,42.3795,51],.039],
      ['coconut palm',0,5637.1424,578.0859,[-1.3467,-3.591,6.9925,7.4028,51],.036],
      ['palmetto',0,-453.9961,3048.9055,[-1.374,-2.3623,.7329,.5763,49],.019],
      ['cattails',0,-761.9432,2935.914,[-2.4098,-4.1433,1.2855,1.0108,49],.032],
      ['fern bed',0,557.5328,-6058.8788,[-1.697,-2.9178,4.8432,4.6498,49],.026]]:
              meadow?[['Cedar Crown',0,-626.331,-7455.308],['lake meadow',0,296.502,-6513.317],
                       ['Sawtooth',0,1670.491,-6514.304],['south grove',0,751.222,-5817.991]]:
              bank?[['ocean join',0,5930.326,-116,0,1],['east turn',0,5861.742,792,.02128,.99977],
                    ['north canal',0,-4090,-3807.913,-1,0],['clay bank',0,5930.326,-241,0,1]]:
              beach?[['windrows',0,110,132],['walk-through',0,52,403],
                     ['strandline',0,-7.84,276],['breaking wave',0,-2.55,601]]:
              talus?[['kalaga-summit',.87,-671.323,-5886.706],
                    ['sawtooth-ridge',.51,1297.606,-6589.261],
                    ['cedar-falls',.73,-214.292,-7185.631],
                    ['red-bluff',.72,2431.762,-5300.061]]:
              wood?[['entry ramp',.007,0,0],['inside bend',.454,0,0],
                    ['open water',.575,0,0],['lookout',.988,0,0]]:
                              [['kalaga-summit',.867,0,1],['sawtooth-ridge',.51,1,0],
                               ['cedar-falls',.73,-1,0],['red-bluff',.72,0,-1]];
  for(const [id,s,dx,dz,alongX,alongZ] of views){
    const trail=foliage||meadow||beach||bank?w.trails[0]:w.trails.find(q=>q.id===(wood?'grassriver-walk':id)),i=Math.floor(s*trail.points.length);
    const origin=trail.points[i],next=trail.points[i+1]||origin;
    const k=1/Math.max(.01,next.s-origin.s);
    const ux=(next.x-origin.x)*k,uz=(next.z-origin.z)*k;
    let stone;
    if(talus){
      const check=p=>{if(Math.hypot(p.x-dx,p.z-dz)<.01)stone=p};
      const mesh={tri(){},quad(){},box(){},cyl(){},material(){},water(){},street(){},
                  talus:check,plant:p=>p.kind!=='rock'};
      const size=w.sceneryTileSize;
      w.drawSceneryTile(mesh,Math.floor(dx/size),Math.floor(dz/size),0);
      if(!stone)throw Error('Missing rock near '+id);
    }
    function draw(step,point){
      const x=origin.x+step*dz*.037,z=origin.z-step*dx*.037,y=origin.y+3.7;
      const cam={x,y,z,tx:x+dx*8,ty:origin.y-3.5,tz:z+dz*8,fov:49};
      if(wood){
        const f=step*.037;
        cam.x=origin.x+ux*f;cam.z=origin.z+uz*f;cam.y=origin.y+1.58;
        cam.tx=cam.x+ux*4.24;cam.tz=cam.z+uz*4.24;cam.ty=cam.y-1.37;cam.fov=61;
      }
      if(stone){
        const p=stone,delta=.037*(step-.5*count),r=p.size;
        cam.x=p.x+delta;cam.y=p.y+.595*r;cam.z=p.z+r*1.327;
        cam.tx=p.x+delta;cam.ty=p.y+.307*r;cam.tz=p.z;cam.fov=41;
      }
      if(beach){
        const x=(dx<0?w.strand.waterline(dz):w.strand.promenade(dz))+dx;
        cam.x=x;cam.z=dz+(step-.5*count)*.037;cam.y=w.heightAt(x,dz)+1.56;
        cam.tx=x+2.17;cam.ty=cam.y-1.81;cam.tz=cam.z;cam.fov=48;
      }
      if(bank){
        const f=.037*(step-.5*count);
        cam.tx=dx+alongX*f;cam.ty=-.307;cam.tz=dz+alongZ*f;
        cam.x=cam.tx+alongZ*1.12;cam.y=-.032;cam.z=cam.tz-alongX*1.12;cam.fov=28;
      }
      if(meadow){
        const f=.096*(step-.5*count),y=w.heightAt(dx,dz);
        cam.x=dx+f;cam.y=y+1.47;cam.z=dz+1.34;
        cam.tx=dx+f;cam.ty=y-.58;cam.tz=dz-.31;cam.fov=53;
      }
      if(foliage||landing){
        const [tx,tz,y,ty,fov]=alongX;
        const travel=alongZ*(step-.5*count)/Math.hypot(tx,tz);
        const along=landing&&id!=='wet treads';
        cam.x=dx+(along?tx:tz)*travel;cam.z=dz+(along?tz:-tx)*travel;cam.y=y;
        cam.tx=cam.x+tx;cam.tz=cam.z+tz;cam.ty=ty;cam.fov=fov;
      }
      window.point=point;
      stamp+=33;
      engine.draw({cam,time:7,simTime:point?35:7,day:landing?.398:.467,cars:[],people:[],reducedMotion:true,forceRender:true});
    }
    function pixels(){
      if(!gpu)return context.getImageData(0,0,c.width,c.height).data;
      const out=new Uint8Array(c.width*c.height*4);
      gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,out);
      if(!engine.ridgePainted||gl.getError())throw Error('No mineral pass');
      return out;
    }
    for(let n=0;n<24;n++)draw(0,false);
    if(wood&&!engine.cedarPainted)throw Error('Missing boardwalk texture');
    if(beach&&!engine.driftPainted)throw Error('Missing sand texture');
    if(foliage&&!engine.grovePainted)throw Error('Missing bark or canopy texture');
    const fixed=pixels();
    draw(0,false);
    const stable=pixels().every((v,i)=>v===fixed[i]);
    let matched=0,control=0,filtered=0,severe=0,reference=0;
    let a,b,u,v,min=255,max=0;
    const source=[];
    for(let j=0;j<count;j++){draw(j,true);source.push(pixels())}
    draw(0,false);
    for(let j=0;j<count;j++){
      const raw=source[j];
      draw(j,false);const image=pixels();
      for(let k=1;k<raw.length;k+=4){
        const val=image[k];
        min=Math.min(min,val);max=Math.max(max,val);
        if(j<2)continue;
        // A second difference suppresses steady gradients and responds
        // to the isolated bright-dark-bright jump of a shivering texel.
        const ref=Math.abs(a[k]+raw[k]-2*b[k]);
        const err=Math.abs(u[k]+image[k]-2*v[k]);
        matched++;control+=ref;filtered+=err;
        if(Math.abs(raw[k]-a[k])<=3&&Math.abs(b[k]-a[k])>8)reference++;
        if(Math.abs(val-u[k])<=3&&Math.abs(v[k]-u[k])>8)severe++;
      }
      a=b;b=raw;u=v;v=image;
    }
    results.push({id,stable,min,max,matched,control,filtered,severe,reference});
  }
  engine.dispose();
  return results;
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(browser,root,port,gpu,wood,talus,beach,bank,meadow,foliage,legacy):
    page=browser.new_page()
    if legacy:
        page.add_init_script('''const get=WebGLRenderingContext.prototype.getExtension;
          WebGLRenderingContext.prototype.getExtension=function(id){
            return id==='OES_standard_derivatives'?null:get.call(this,id);
          }''')
    # A broken variable in the historical renderer threw before it could
    # draw slopes. Supply a working nearest-neighbour read as the control.
    file='terrain-sampler.js'
    source=(root/file).read_text()
    probe='  return {sampleTile,reliefTone,filtered};'
    control="""  const point=(x,z,k)=>data[((Math.floor(z)&mask)*size+(Math.floor(x)&mask))*4+k];
  return {sampleTile,filtered,reliefTone:(x,z,d,span)=>window.point?
    mineral?1+((point(x*19.1,z*23.1,0)-128)*0.00191+(point(x*4.24,z*6.39,1)-128)*0.00231)*Math.min(1,Math.max(0,(140-d)/65)):
    1+(point(x*7,z*7,0)-128)*.0011*Math.max(0,1-d/100)+(point(x*.9,z*.9,1)-128)*.0008:
    reliefTone(x,z,d,span)};"""
    if gpu and wood in ('landing','watch'):
        # Keep identical cedar, lighting and cameras. Disable motion
        # filtering and restore the hard shadow cut for the control.
        file='render.js'
        source=(root/file).read_text()
        probe='shadow(geometric,dock||bank||'
        control='shadow(geometric,(dock&&uSignalTime<18.)||bank||'
        cedar=(root/'cedar-light.js').read_text()
        target='float grain=dot(move,wing?u:v),pitch=dot(move,along);'
        if cedar.count(target)!=1:
            raise SystemExit('Update the dock control')
        page.route('**/cedar-light.js',lambda r:r.fulfill(content_type='application/javascript',
            body=cedar.replace(target,'if(uSignalTime>18.)move=vec3(0.);'+target)))
    elif gpu and foliage:
        file='grove-render.js'
        source=(root/file).read_text()
        probe='gl.uniform2f(u.uPixels,gl.drawingBufferWidth*.5,gl.drawingBufferHeight*.5);'
        control='if(window.point)gl.uniform2f(u.uPixels,0,0);else '+probe
    elif foliage:
        file='software.js'
        source=(root/file).read_text()
        probe='const leafyView={cam,flow,'
        control='const leafyView={cam,flow:window.point?null:flow,'
    elif gpu and meadow:
        file='render.js'
        source=(root/file).read_text()
        # Restore the previous normal-based shadow test as well as
        # disabling the ground motion filter in the control frames.
        test='shadow(geometric,dock||bank||(vMat<-.5&&vMat> -31.5),vMat>35.5&&vMat<37.5)'
        if source.count(test)!=1:
            raise SystemExit('Update the hillside shadow probe')
        source=source.replace(test,test.replace(',vMat>35.5',',uSignalTime<18.&&vMat>35.5'))
        probe='vec2 stride=uTread.xz+dist*uSweep.xz;'
        control=probe+'if(uSignalTime>18.)stride=vec2(0.);'
    elif meadow:
        file='canvas-meadow.js'
        source=(root/file).read_text()
        probe='const t=field(x,z,d,Math.max(span,travel));'
        control=probe.replace('span,travel','span,window.point?0:travel')
    elif gpu and bank:
        file='bank-light.js'
        source=(root/file).read_text()
        probe='vec2 slip=uTread.xz+dist*uSweep.xz;'
        control=probe+'if(uSignalTime>18.)slip=vec2(0.);'
    elif gpu:
        file='strand-light.js' if beach else 'cedar-light.js' if wood else 'talus-light.js' if talus else 'strata-light.js'
        source=(root/file).read_text()
        probe='vec3 move=uTread.xyz+dist*uSweep;'
        if wood:
            probe+='\n float pitch=dot(move,along);'
            control=probe.replace('float pitch=', 'if(uSignalTime>18.)move=vec3(0.);float pitch=')
        else:
            control=probe+'if(uSignalTime>18.)move=vec3(0.);'
    elif beach:
        file='canvas-strand.js'
        source=(root/file).read_text()
        probe='return (x,z,channel,span)=>filtered'
        control="""return (x,z,channel,span)=>window.point?
    pixels[4*((Math.floor(z*size)&(size-1))*size+(Math.floor(x*size)&(size-1)))+channel]/255:
    filtered"""
    elif bank:
        file='bank-light.js'
        source=(root/file).read_text()
        probe='const stride=travel?'
        control='const stride=!window.point&&travel?'
    elif wood:
        file='canvas-cedar.js'
        source=(root/file).read_text()
        motion='const step=travel?'
        if source.count(motion)!=1:
            raise SystemExit('Update the cedar motion probe')
        source=source.replace(motion,'const step=!window.point&&travel?')
        probe='const tone=filtered(x*size-.5,z*size-.5,0,width)/255;'
        control="""const tone=window.point?
          pixels[((Math.floor(z*size)&(size-1))*size+(Math.floor(x*size)&(size-1)))*4]/255:
          filtered(x*size-.5,z*size-.5,0,width)/255;"""
    if source.count(probe)!=1:
        raise SystemExit('Update the material test probe in '+file)
    page.route('**/'+file,lambda route:route.fulfill(
        content_type='application/javascript',body=source.replace(probe,control)))
    page.goto(f'http://127.0.0.1:{port}/README.md')
    results=page.evaluate(VIEW,[18,gpu,wood,talus,beach,bank,meadow,foliage])
    for row in results:
        n=row['matched']
        print(f"{row['id']:18} fixed {row['stable']}   "
              f"mean error {row['control']/n:.3f} -> {row['filtered']/n:.3f}   "
              f"reversals {row['reference']:,} -> {row['severe']:,}")
        if not row['stable'] or row['max']-row['min']<12:
            raise SystemExit('Unstable or blank control at '+row['id'])
    total=lambda key:sum(r[key] for r in results)
    print(f"{total('matched'):,} pixel triplets per method. "
          f"{total('reference'):,} -> {total('severe'):,} reversals.")
    if total('control')<=total('filtered') or total('reference')<=total('severe'):
        raise SystemExit('No improvement with the relief filter')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--webgl',action='store_true')
    parser.add_argument('--desktop',action='store_true')
    parser.add_argument('--no-derivatives',action='store_true',help='Test WebGL without fragment derivatives')
    route=parser.add_mutually_exclusive_group()
    route.add_argument('--dunes',action='store_true',help='Walk past four dune plants and two crests')
    route.add_argument('--foliage',action='store_true',help='Cross six moving views of trees and ground cover')
    route.add_argument('--meadow',action='store_true',help='Jog across a lake shore and three foothills')
    route.add_argument('--bank',action='store_true',help='Track along exposed shore and canal banks')
    route.add_argument('--beach',action='store_true',help='Cross dry and wet sand at Ocean Beach')
    route.add_argument('--talus',action='store_true',help='Pass four individual boulders up close')
    route.add_argument('--watch',action='store_true',help='Walk the three Ocean Beach watch ramps')
    route.add_argument('--landing',action='store_true',help='Walk over the Palm Court stairs and pier')
    route.add_argument('--boardwalk',action='store_true',help='Track forward over four cedar spans')
    args=parser.parse_args()
    root=Path(__file__).resolve().parents[1]
    handler=functools.partial(Quiet,directory=str(root))
    with http.server.ThreadingHTTPServer(('127.0.0.1',0),handler) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:
                flags=['--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl'] if args.desktop else ['--enable-unsafe-swiftshader']
                browser=pw.chromium.launch(executable_path=shutil.which('chromium'),headless=not args.desktop,args=flags)
                wood='watch' if args.watch else 'landing' if args.landing else args.boardwalk
                foliage='dunes' if args.dunes else args.foliage
                check(browser,root,server.server_port,args.webgl,wood,args.talus,args.beach,
                      args.bank,args.meadow,foliage,args.no_derivatives)
                browser.close()
        finally:
            server.shutdown()


if __name__=='__main__':
    main()
