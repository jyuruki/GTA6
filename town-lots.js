// Streetsides are fitted after all shops, transit stops and parking bays
// have claimed their sites. A plot can never move the road or a doorway.
import activityPaths from './encounter-spots.js';
import {vegetationDetail} from './wilderness-plants.js';

const width=192;
const cell=(x,z)=>Math.floor(x/width)+','+Math.floor(z/width);
export function installTownLots(world,plots,{pave,nearbyRoad,clearSite,markSite,streetTree}){
  const tiles=new Map(),paths=new Map();
  // Keep the approach clear of active shop entrances and other buildings.
  const occupied=new Map();
  for(const b of [...world.blocks,...world.frontageInteriors,...world.parkingBays,...world.solids]){
    if(b.frontage||b.frontageFurniture)continue;
    const r=b.r||Math.hypot(b.w||4,b.d||8)/2+(b.interior?4:0);
    const item={b,c:Math.cos(b.a||0),s:Math.sin(b.a||0),room:!!b.interior};
    for(let i=Math.floor((b.x-r-3)/32);i<=Math.floor((b.x+r+3)/32);i++){
      for(let j=Math.floor((b.z-r-3)/32);j<=Math.floor((b.z+r+3)/32);j++){
        const id=i*2048+j;
        if(!occupied.has(id))occupied.set(id,[]);
        occupied.get(id).push(item);
      }
    }
  }
  function walkingRoute(x,z){
    for(const q of activityPaths){
      const dx=x-q.x,dz=z-q.z;
      if(Math.abs(dx)>22||Math.abs(dz)>22)continue;
      const u=dx*q.dx+dz*q.dz;
      if(u>=-3.9&&u<=20.7&&Math.abs(dz*q.dx-dx*q.dz)<2.62)return true;
    }
    return false;
  }
  function blocked(x,z,source,margin){
    for(const {b,c,s} of occupied.get(Math.floor(x/32)*2048+Math.floor(z/32))||[]){
      if(b.x===source.x&&b.z===source.z)continue;
      const dx=x-b.x,dz=z-b.z;
      if(b.r?dx*dx+dz*dz<(b.r+margin)**2:
        Math.abs(dx*c+dz*s)<(b.w||4)*.5+margin&&Math.abs(dz*c-dx*s)<(b.d||8)*.5+margin)return true;
    }
    return false;
  }
  function nearby(index,px,pz,r,fn){
    for(let i=Math.floor((px-r)/32);i<=Math.floor((px+r)/32);i++){
      for(let j=Math.floor((pz-r)/32);j<=Math.floor((pz+r)/32);j++){
        const k=i*2048+j;
        if(fn(index.get(k),k))return true;
      }
    }
    return false;
  }
  function free(panel){
    const {x,z,c,s,w,d,r}=panel;
    function intersects(q){
      const u=x-q.x,v=z-q.z;
      const a=Math.abs(q.c*c+q.s*s),h=Math.abs(q.s*c-q.c*s);
      return Math.abs(u*c+v*s)<w+q.w*a+q.d*h&&Math.abs(v*c-u*s)<d+q.d*a+q.w*h&&
        Math.abs(u*q.c+v*q.s)<q.w+w*a+d*h&&Math.abs(v*q.c-u*q.s)<q.d+d*a+w*h;
    }
    const room=nearby(occupied,x,z,r,items=>items?.some(entry=>{
      if(!entry.room)return false;
      const {b,c,s}=entry;
      // Include the shop's own front step and sidewalk.
      return intersects({x:b.x-s*1.91,z:b.z+c*1.91,w:b.w*.5+.33,d:b.d*.5+1.97,c,s});
    }));
    if(room||nearby(paths,x,z,r,items=>items?.some(q=>q.plot!==panel.plot&&intersects(q))))return false;
    nearby(paths,x,z,r,(list,k)=>{
      if(!list)paths.set(k,list=[]);
      list.push(panel);
    });
    return true;
  }
  const tile=(x,z)=>{
    const k=cell(x,z);
    if(!tiles.has(k))tiles.set(k,{paving:[],beds:[]});
    return tiles.get(k);
  };
  for(const b of plots){
    const {x,z,district,curb,variant}=b,a=b.a+Math.PI*.5,c=Math.cos(a),s=Math.sin(a);
    const half=b.d*.5,front=b.w*.5,lot=tile(x,z);
    const works=district==='airfield'||district==='gellhorn'||district==='ambrosia';
    const urban=district==='downtown'||district==='town'||district==='beach';
    const villa=urban&&b.h<5.84,highrise=urban&&!villa;
    const access=works?half*.91:highrise?Math.min(3.27,half*.67):1.26;
    function at(u,v){
      const px=x+u*c-v*s,pz=z+u*s+v*c;
      return [px,world.heightAt(px,pz)+.096,pz];
    }
    function fits([px,y,pz],gap=.52){
      return !nearbyRoad(px,pz,gap)&&world.ground(px,pz)==='land'&&Math.abs(y-b.baseY)<.87;
    }
    function lay(w,v,end,col){
      if(end-v<1.101)return false;
      const p=[at(-w,v),at(-w,end),at(w,end),at(w,v)];
      if(!p.every(q=>fits(q)))return false;
      const [u,y,t]=at(0,end);
      if(blocked(u,t,b,Math.min(1.2,w*.52)))return false;
      const mid=at(0,(v+end)*.5)[1];
      if(Math.abs(mid-(p[0][1]+p[2][1])*.5)>.065)return false;
      const [cx,,cz]=at(0,(v+end)*.5),d=(end-v)*.5;
      if(!free({x:cx,z:cz,w,d,c,s,r:Math.hypot(w,d),plot:b}))return false;
      lot.paving.push({p,col});
      pave(...p);
      return true;
    }
    const top=Math.min(curb-1.2,front+(highrise?2.86:works?3.27:.62));
    const pad=works?'#918c83':highrise?'#c6bfb1':'#bab2a3';
    const apron=(works||highrise)&&lay(half+(works?1.05:1.28),-front-1.14,top,pad);
    // Narrow links end on the inside edge of the raised public sidewalk.
    let v=apron?top:front-.23,end=curb-1.16;
    const length=end-v;
    if(b.access&&length>.42){
      const count=Math.ceil(length/4.4),step=length/count;
      for(let k=0;k<count;k++){
        const t=v+(k+1)*step;
        const [px,,pz]=at(0,t-step*.5);
        if(blocked(px,pz,b,Math.min(1.13,access))||nearbyRoad(px,pz,.57))break;
        if(!lay(access,v+k*step,t,works?'#858481':highrise?'#b4b3ac':'#c9b99e'))break;
      }
    }
    if(works)continue;
    for(const side of [-1,1]){
      const verge=highrise?front+3.92:front+2.04;
      const run=curb-verge-2.86;
      if(run<-.43)continue;
      // Small understory does not occupy the center path. A visible tree,
      // unlike the ground cover, also gets a solid trunk in the simulation.
      const u=side*Math.max(access+1.75,half*.81);
      for(let j=0;j<3;j++){
        const [px,,pz]=at(u+j*.67*side,verge+.42*Math.sin(j*4.1+variant));
        if(walkingRoute(px,pz)||nearbyRoad(px,pz,2.58)||blocked(px,pz,b,.65)||world.ground(px,pz)!=='land')continue;
        const y=world.landHeightAt(px,pz),kind=j===1?'palmetto':j===0?'flowers':'fern';
        lot.beds.push({x:px,y,z:pz,a:variant+side*j*2.17,size:1.08+j*.18,kind});
      }
      if(run<.94||variant%4===0&&side===1)continue;
      const [tx,,tz]=at(side*(half+.63),verge+run*.52);
      if(walkingRoute(tx,tz)||!clearSite(tx,tz,1.2)||nearbyRoad(tx,tz,3.13)||blocked(tx,tz,b,2.25))continue;
      markSite(tx,tz,.68);
      const palm=district==='beach'||district==='keys'||highrise&&variant%3!==0;
      const kind=palm?'palm':district==='upland'?'pine':'hardwood';
      streetTree(tx,tz,palm?8.6+variant*.33:6.78+variant*.32,kind,variant+side*3.9,.29);
    }
  }
  const draw=world.drawSceneryTile;
  world.drawSceneryTile=(mesh,i,j,lod)=>{
    draw(mesh,i,j,lod);
    const lot=tiles.get(i+','+j);
    if(!lot)return;
    for(const {p,col} of lot.paving)mesh.quad(...p,col,32);
    if(!lod)for(const bed of lot.beds)vegetationDetail(mesh,bed,0);
  };
  const surface=world.surface;
  world.surface=(x,z)=>{
    const items=paths.get(Math.floor(x/32)*2048+Math.floor(z/32));
    if(items)for(const q of items){
      const dx=x-q.x,dz=z-q.z;
      if(Math.abs(dx*q.c+dz*q.s)<=q.w&&Math.abs(dz*q.c-dx*q.s)<=q.d)return 'paved';
    }
    return surface(x,z);
  };
}
