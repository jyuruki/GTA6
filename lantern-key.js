// Land, path, steps and optics share the same metre scale and axis.
// No road node on the island. Passengers, walkers and swimmers can
// reach the gallery without changing scenes.
import library from './studio-lantern.js';
import {studioMesh} from './studio-mesh.js';
import {walkwayIndex} from './walk-surfaces.js';

const TAU=Math.PI*2;
const stair=library.BeaconHouse.meta;
const {first,top,last,rim,base,inside,outside,rise,pitch,count}=stair;
const middle=(inside+outside)*.5;
const angle=(u,v)=>first+((Math.atan2(v,u)-first+2*TAU)%TAU);

function curve(points){
  const out=[];
  for(let i=1;i<points.length;i++){
    const p=points[i-1],q=points[i],a=points[i-2]||p,b=points[i+1]||q;
    const n=Math.ceil(Math.hypot(p[0]-q[0],p[1]-q[1])/1.512);
    for(let k=0;k<n;k++){
      const t=k/n,u=t*t,v=u*t;
      out.push(p.map((x,j)=>x+(q[j]-x)*(3*u-2*v)+
        .5*((q[j]-a[j])*(t-2*u+v)+(b[j]-x)*(v-u))));
    }
  }
  return [...out,points.at(-1)];
}

function surface(cx,cz){
  const mesh=walkwayIndex();
  const [land]=studioMesh(library.LanternKey);
  for(const {ids} of land.faces){
    mesh.triangle(...ids.map(i=>{
      const [x,y,z]=land.vertices[i];return [cx+x,y,cz+z];
    }));
  }
  return (x,z)=>mesh.height(x,z,-Infinity);
}

function promenade(g,height,cx,cz,points){
  const path=curve(points),middle=[],surface=walkwayIndex();
  let edge;
  const colors=['#d1af7f','#cda976','#d8b786','#d7b379','#d6b582'];
  for(const [i,[x,z]] of path.entries()){
    const a=path[i-1]||path[i],b=path[i+1]||path[i],dx=b[0]-a[0],dz=b[1]-a[1];
    const len=Math.hypot(dx,dz),vx=-dz/len,vz=dx/len;
    function at(v,h){
      const u=cx+x+vx*v,w=cz+z+vz*v;
      return [u,height(u,w)+h,w];
    }
    const offset=i===0?.03:i===path.length-1?.018:.092;
    const run=[at(-1.357,-.097),at(-1.287,offset),at(1.287,offset),at(1.357,-.097)];
    if(edge){
      for(let k=0;k<3;k++){
        const corners=[edge[k],edge[k+1],run[k+1],run[k]];
        g.quad(...corners,k===1?colors[i%5]:'#9f825f');
        if(k===1){
          surface.triangle(...corners.slice(0,3));surface.triangle(corners[0],corners[2],corners[3]);
        }
      }
    }
    middle.push({x:x+cx,z:z+cz});
    edge=run;
  }
  return {path:middle,height:surface.height};
}

export function buildKey(port,g,quays,blocks,solids,coast,bounds){
  const moor=port.edge,shape=library.LanternKey.meta;
  const cx=moor.x+shape.origin[0],cz=moor.z+shape.origin[1];
  const ground=surface(cx,cz);
  const near=(x,z)=>Math.abs(x-cx)<86&&Math.abs(z-cz)<103;
  const local=(u,v)=>({x:cx+u,z:cz+v});
  const polar=(t,r=middle)=>local(r*Math.cos(t),r*Math.sin(t));
  const coastLine=shape.shore.map(p=>local(...p));
  function elevation(x,z,smooth=false){
    const u=x-cx,v=z-cz,r2=u*u+v*v;
    if(r2<inside*inside||r2>outside*outside)return 0;
    const a=angle(u,v);
    if(a>last)return 0;
    if(a>=top)return rim;
    const f=(a-first)/pitch;
    return base+rise*(smooth?Math.min(count,f+.5):Math.floor(f)+1);
  }
  function groundCover(x,z){
    const y=ground(x,z);
    return y<0?'water':y<.545?'sand':'grass';
  }
  // Mirror the same footprint into the low-resolution marine distance
  // field. Exact contact with the beach still uses triangle heights.
  const dx=(bounds.maxX-bounds.minX)/coast.width,dz=(bounds.maxZ-bounds.minZ)/coast.height;
  for(let i=Math.floor((cx-82-bounds.minX)/dx);i<=Math.ceil((cx+82-bounds.minX)/dx);i++){
    for(let j=Math.floor((cz-98-bounds.minZ)/dz);j<=Math.ceil((cz+98-bounds.minZ)/dz);j++){
      if(ground(bounds.minX+(i+.5)*dx,bounds.minZ+(j+.5)*dz)>=0)coast.data[j*coast.width+i]=1;
    }
  }
  const stepIn=polar(first);
  const walk=promenade(g,ground,cx,cz,[
    [-60,4.5],[-56,4.5],[-49,6],[-42,11],[-35,20.5],[-29.5,23.7],[-22.2,24],
    [-15.65,20.87],[-10.6,13.75],[-9.74,6.39],[-8.433,2.72],[-6.592,.275],
    [stepIn.x-cx,stepIn.z-cz]
  ]);
  const lamp=(p,y)=>quays.lights.push({...p,y});
  const firstPiece=quays.sites.length;
  function piece(name,p,y,a=0){
    const item={name,...p,y,a};
    quays.sites.push(item);
    return item;
  }
  const centre=local(0,0),house=local(-25.7,15.64),floor=ground(house.x,house.z)+.375;
  piece('LanternKey',centre,0);
  piece('BeaconHouse',centre,0);
  piece('FirstOrder',centre,library.FirstOrder.meta.axis);
  piece('KeepersCottage',house,floor);
  blocks.push({...house,w:11.44,d:10.87,a:0,baseY:0,h:floor+5.68});
  lamp({...house,z:house.z+4.518},floor+2.92);
  const lookout=polar(last-.186,7.171);
  const viewer=polar(last-.186,6.16);
  const scope=piece('LensStand',lookout,rim,last-.186+Math.PI/2);
  scope.axis=library.LensStand.meta.axis;
  solids.push({...lookout,r:.246,h:1.79,baseY:rim,cameraBase:rim});
  const path=walk.path.slice();
  // Keep the lens drum clear of the player at the base. The outer
  // railing closes the ring except for the street-level entrance.
  solids.push({...centre,r:5.218,baseY:0,h:23.827});
  for(let i=0;i<count+16;i++){
    const a=i<count?first+i*pitch:top+(i-count)*.06;
    const t=a+(i<count?pitch:.06),b=(t+a)*.5;
    const h=i<count?base+rise*(i+1):rim;
    const p=polar(b,outside-.044);
    blocks.push({...p,a:b,w:.113,d:outside*(t-a)+.016,h:h+1.08,baseY:0,cameraBase:h-.42});
    if(i%9===0)lamp(p,h+1.2);
    if(i<count+12)path.push(polar(b,i>count+8?6.21:middle));
  }
  blocks.push({...polar(last),a:last,w:outside-inside,d:.114,h:rim+1.19,baseY:0,cameraBase:rim-.42});
  path.push(viewer);
  function height(x,z,smooth=false){
    const steps=elevation(x,z,smooth);
    return steps||walk.height(x,z,Math.max(0,ground(x,z)));
  }
  // The camera boom can reach across the spiral to another turn.
  // Follow the walker through that turn without jumping to its floor.
  function cameraFloor(p,alt,x,z){
    const h=height(x,z,true);
    if(elevation(p.x,p.z))return alt;
    return Math.max(alt-.45,Math.min(h,alt+.46));
  }
  function onStairs(p){
    const h=elevation(p.x,p.z);
    return h>0&&h<rim;
  }
  const ornaments=[];
  for(const [u,v] of [[-51,7.86],[-38.63,12.2],[-33.72,24.178],[-20.76,26.487],[-12.58,20.622],[-7.961,10.154]]){
    const p=local(u,v),y=height(p.x,p.z);
    piece('SeaLamp',p,y);
    lamp(p,y+3.36);
    solids.push({...p,r:.164,h:4.013,baseY:y});
    ornaments.push(p);
  }
  for(const [u,v,a] of [[-50.413,3.54,-.337],[-26.133,26.68,Math.PI],[-6.978,13.518,1.85]]){
    const p=local(u,v),y=height(p.x,p.z);
    piece('DeckChair',p,y,a);blocks.push({...p,w:2.011,d:.73,a,h:1.013,baseY:y});
    ornaments.push(p);
  }
  const grove=[];
  for(let i=0;i<182&&grove.length<62;i++){
    const t=i*TAU*.6180339887,r=.278+.598*((i*173)%231)/231;
    const p=local(59*r*Math.cos(t),66*r*Math.sin(t)),h=ground(p.x,p.z);
    const close=(q,r)=>(p.x-q.x)**2+(p.z-q.z)**2<r*r;
    if(h<.178||close(centre,13)||close(house,9.55)||walk.path.some(q=>close(q,4.02))||
       ornaments.some(q=>close(q,2.696))||grove.some(q=>close(q,5.218)))continue;
    const kind=i%5===0?'hardwood':'palm',size=kind==='palm'?6.61+(i%7)*.846:4.314+(i%4);
    g.plant({...p,kind,h:size,r:.197,baseY:h-.064,phase:t,variant:i%4});
    solids.push({...p,r:.245,h:size,baseY:h});grove.push(p);
  }
  quays.groups.push({port,first:firstPiece,end:quays.sites.length,x0:cx-85,x1:cx+85,island:true});
  quays.x1=cx+86;quays.z0=Math.min(quays.z0,cz-97);quays.z1=Math.max(quays.z1,cz+97);
  return {...centre,port,name:'Lantern Key',path,house,lookout,viewer,scope,coastLine,
    stair,stepIn,grove,ground,cameraFloor,onStairs,groundCover,near,height,elevation,polar};
}
