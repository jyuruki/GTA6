import {ferryPoint,ferryPose} from './harbor-motion.js';
import library from './studio-quays.js';
import lantern from './studio-lantern.js';
import {studioMesh} from './studio-mesh.js';
const material={metal:1,wire:1,brass:1,brasswork:1,main:1,gold:1,
  gilt:1,polished:1,rim:1,bronze:1,enamel:1,silver:1,iris:2,core:2,blueglass:2,shadeglass:2,
  glass:2,haze:2,sky:2,foam:4,white:4,aqua:4,lens:4,prism:4,
  copper:1,oxidized:1,sand:10,flax:10,coquina:10,sage:9,lime:9,grass:9,brush:9};
const display={
  LanternKey:[103,1941],BeaconHouse:[26,1869],FirstOrder:[3,741],KeepersCottage:[10.47,938],LensStand:[2.04,168],
  IslandHall:[17,553],DuneShelter:[4.8,256],TimberWalk:[6.9,349],
  QuayClock:[4.7,336],RingStation:[1.71,135],DeckChair:[1.63,112],
  TicketMachine:[2.31,169],PierBridge:[1.23,117],SeaLamp:[4.37,247]
};
const bay=[9.79,454];

export function visitQuays(world,frame,eye,visible,draw,mode='colour'){
  const quays=world.quays;
  if(!quays)return;
  const [x,y,z]=eye,software=mode==='canvas',mirror=mode==='mirror';
  // At 161 m the reflection has faded out. A ray between two points
  // inland of the same beach never crosses the water plane.
  const zoom=mode==='colour'||software?frame.cam?.spyglass||1:1;
  const max=software?Math.min(1030,244*zoom):mirror?161:1941;
  if(x<quays.x0-max||x>quays.x1+max||z<quays.z0-max||z>quays.z1+max)return;
  for(const {port,first,end,x0,x1,island} of quays.groups){
    const reach=island?max:Math.min(max,554*zoom);
    if(x<x0-reach||x>x1+reach||Math.abs(z-port.edge.z)>reach+(island?106:35))continue;
    const edge=port.edge.x-port.length+10;
    const dry=mirror&&!port.offshore&&x<edge&&Math.abs(z-port.edge.z)<44;
    for(let k=first;k<end;k++){
      const item=quays.sites[k],{name}=item;
      if(name==='LensStand'&&frame.cam?.spyglass)continue;
      const flat=name==='TimberWalk';
      if(flat&&(mirror||mode==='sun')||mirror&&name==='FirstOrder')continue;
      const [r,reach]=display[name]||bay;
      if(dry&&item.x+r<=edge)continue;
      let u=item.x,w=item.z;
      if(item.slide){
        const ship=frame.ferries?.find(v=>v.waiting&&v.here===port);
        const slide=library.PierBridge.meta.travel*(1-(ship?.bridge||0));
        u+=port.dx*slide;w+=port.dz*slide;
      }
      const d2=(x-u)**2+(y-item.y-1)**2+(z-w)**2;
      if(d2>Math.min(max,reach*zoom)**2)continue;
      const projected=d2/(zoom*zoom);
      if(!visible(u,mirror?-1.24-item.y:item.y,w,r))continue;
      let level=mode==='sun'||mirror?0:
        projected<(software?13:24)**2?2:projected<(software?33:82)**2?1:0;
      if(name==='LensStand'&&d2>(software?5:11)**2)level=0;
      const far=name==='BeaconHouse'&&d2>(software?34:mirror?0:173)**2;
      if(name==='BeaconHouse'&&!mirror&&d2<43**2)level=Math.max(1,level);
      const a=name==='FirstOrder'?lampRotation(frame):item.a;
      draw(far?'DistantLight':name,level,u,item.y,w,a,d2);
    }
  }
}
export function lampRotation(frame){
  return frame.reducedMotion?0:(frame.simTime??frame.time??0)*Math.PI*2/lantern.FirstOrder.meta.period;
}
export function quayMesh(g,name,level,transform=null){
  const model=library[name]||lantern[name];
  if(level===0&&name==='TimberWalk'){
    const corners=[[-6,0,-2.445],[-6,0,2.445],[6,0,2.445],[6,0,-2.445]];
    g.quad(...(transform?corners.map(transform):corners),'#be8862');return g;
  }
  for(const part of studioMesh(model)){
    if(part.bone>level)continue;
    const vs=transform?part.vertices.map(transform):part.vertices;
    for(const {slot,ids} of part.faces){
      const color=model.palette[slot],tag=material[slot]||0;
      if(ids.length===4)g.quad(vs[ids[0]],vs[ids[1]],vs[ids[2]],vs[ids[3]],color,tag);
      else g.tri(vs[ids[0]],vs[ids[1]],vs[ids[2]],color,tag);
    }
  }
  return g;
}
export function projectQuays(world,frame,eye,visible,draw){
  const g={tri:(a,b,c,col,t)=>draw([a,b,c],col,t),quad:(a,b,c,d,col,t)=>draw([a,b,c,d],col,t)};
  visitQuays(world,frame,eye,visible,(name,level,x,y,z,a)=>{
    const c=Math.cos(a),s=Math.sin(a);
    quayMesh(g,name,level,([u,h,v])=>[x+c*u-s*v,y+h,z+s*u+c*v]);
  },'canvas');
}

const warm=[1,.814,.462],lens=[1,.921,.707],red=[1,.144,.038],seaGreen=[.127,1,.548];
export function waterfrontLights(world,frame,right,up,day,effect,canvas=false){
  if(!world.quays)return;
  const key=world.lantern,eye=frame.cam;
  const power=Math.min(1,1-day+.42*(frame.weather?.rain||0));
  if(power<.016||eye.x<world.quays.x0-340||Math.abs(eye.z-key.z)>1120)return;
  const range=(x,z)=>Math.hypot(eye.x-x,eye.z-z);
  function glow(x,y,z,r,color,s){
    effect(x,y,z,r*right[0],r*right[1],r*right[2],r*up[0],r*up[1],r*up[2],color,s*power,2);
  }
  for(const v of frame.ferries||[]){
    const d=range(v.x,v.z);
    if(d>232)continue;
    const q=ferryPose(v,frame);
    for(const side of [-1,0,1]){
      const pos=side?ferryPoint(v,q,1.361*side,5.376,-3.884):ferryPoint(v,q,0,6.773,-3.802);
      const col=side<0?red:side>0?seaGreen:lens;
      const r=.43+d*.005;
      glow(...pos,r,col,.51);glow(...pos,r*.38,col,.81);
    }
    if(d<48)for(const side of [-1,1])for(const z of [-3.717,-1.496,.796,2.918]){
      glow(...ferryPoint(v,q,2.061*side,2.626,z),.467,warm,.251);
    }
  }
  for(const {x,y,z} of world.quays.lights){
    const d=range(x,z);
    if(d<147)glow(x,y,z,.63+d*.009,warm,.418*(1-d/152));
  }
  const d=range(key.x,key.z);
  if(d>982)return;
  const spin=lampRotation(frame),{reach,axis}=lantern.FirstOrder.meta;
  const sight=(eye.x-key.x)*Math.sin(spin)-(eye.z-key.z)*Math.cos(spin);
  for(const side of [-1,1]){
    const dx=Math.sin(spin)*side,dz=-Math.cos(spin)*side;
    const x=key.x+dx*reach,z=key.z+dz*reach;
    const aim=Math.max(0,sight*side/Math.max(.001,d)),catchLight=aim**54;
    const f=(1-Math.min(1,d/982))*.97;
    const strength=(.251+.749*catchLight)*f;
    glow(x,axis,z,3.7+d*.006,warm,strength);
    glow(x,axis,z,1.327+d*.004,lens,Math.min(1,strength+.29));
    // Construct a plane through the actual optical axis. Its transverse
    // axis remains perpendicular to both the view ray and the light.
    if(!canvas&&d<740){
      const tilt=-.026,ux=eye.x-x,uy=eye.y-axis,uz=eye.z-z;
      const h=tilt*uz-dz*uy,k=dz*ux-dx*uz,m=dx*uy-tilt*ux;
      const scale=8.88/Math.max(.01,Math.hypot(h,k,m));
      const half=133;
      effect(x+dx*half,axis+tilt*half,z+dz*half,dx*half,tilt*half,dz*half,
        h*scale,k*scale,m*scale,lens,power*(.178+.384*catchLight)*Math.min(1,(740-d)/140),-2);
    }
  }
}
