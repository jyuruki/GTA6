import {coastalPalm} from './wilderness-plants.js';
import {actorGeometry} from './actor-model.js';
import library from './studio-aviation.js';
import {studioMesh} from './studio-mesh.js';
import {lettering} from './guide-lettering.js';

function visit(name,place,draw,{livery,joints=false,inside=true}={}){
  const source=library[name];
  for(const {bone,vertices,faces} of studioMesh(source)){
    if(bone===4&&!inside)continue;
    const v=vertices.map(p=>place(p,bone));
    for(const {ids,slot} of faces){
      const tag=joints&&bone>=1&&bone<=3?-bone:slot==='metal'?1:
        ['red','green','light'].includes(slot)?4:0;
      const col=livery&&slot==='paint'?livery:source.palette[slot]||slot;
      draw(ids.length===3?[v[ids[0]],v[ids[1]],v[ids[2]]]:[v[ids[0]],v[ids[1]],v[ids[2]],v[ids[3]]],col,tag);
    }
  }
}
function faces(g){
  return ([a,b,c,d],col,mat)=>{
    if(d&&g.quad)g.quad(a,b,c,d,col,mat);
    else{g.tri(a,b,c,col,mat);if(d)g.tri(a,c,d,col,mat)}
  };
}
// Twelve occupied seats leave the selected window positions free. Only the
// upper body is visible above the seat in exterior views. The same authored
// street rig supplies shoulders, face and hair in the cabin, with one neck
// matrix per passenger for a shared draw call with the aircraft.
const manifest=[
  [0,-.83,'#7a9a9f'],[0,.262,'#b26961'],[1,.262,'#428a91'],
  [2,.809,'#309996'],[2,-.83,'#e0cda4'],[3,.262,'#af9b9d'],
  [4,.262,'#bb8234'],[5,-.83,'#7192ac'],[6,.262,'#457c79'],
  [6,.809,'#b6cdb3'],[8,-.83,'#965e62'],[8,.262,'#bbc996']
];
let passengers;
function cabin(){
  if(passengers)return passengers;
  passengers=manifest.map(([row,x,color],i)=>{
    const mesh=actorGeometry({id:'tern-'+i,color,pose:'sit',scale:.94+i%3*.025},false);
    const vertices=mesh.vertices.map(([u,h,z])=>[x+u*.92,h+1.59,z-5.045+row]);
    const faces=[];
    for(const face of mesh.faces){
      const pts=face.ids.map(t=>vertices[t]),tag=[32,37,38].includes(face.bone)?-(i+4):0;
      if(pts.every(p=>p[1]<2.1))continue;
      if(pts.length<=4)faces.push([pts,face.color,tag]);
      else for(let j=2;j<pts.length;j++)faces.push([[pts[0],pts[j-1],pts[j]],face.color,tag]);
    }
    return faces;
  });
  return passengers;
}
export function flightMesh(g){
  const draw=faces(g);
  visit('Tern',p=>p,draw,{joints:true});
  for(const group of cabin())for(const [pts,col,mat] of group)draw(pts,col,mat);
  return g;
}
export function parkedTern(f,u,v,a,scale,livery){
  const c=Math.cos(a)*scale,s=Math.sin(a)*scale;
  visit('TernStand',([x,y,z])=>[u+c*x-s*z,.089+y*scale,v+s*x+c*z],f.face,{livery});
  f.block(u,v,Math.abs(c)*2.5+Math.abs(s)*22,Math.abs(s)*2.5+Math.abs(c)*22,3.4*scale);
}
// Both rotors use their own hubs. Compress the gear into the nacelles.
// A single uniform palette moves these parts in the shadow pass as well.
export function flightJoints({spin,gear,time=0}){
  const m=new Float32Array(240);
  for(const d of [-1,1]){
    const c=Math.cos(spin),s=Math.sin(-spin*d),x=d*3.68;
    m.set([c,s,0,0,-s,c,0,0,0,0,1,0,x*(1-c)+3*s,3*(1-c)-x*s,0,1],d<0?0:16);
  }
  m.set([1,0,0,0,0,gear,0,0,0,0,1,0,0,2.45*(1-gear),0,1],32);
  for(const [i,[row,x]] of manifest.entries()){
    const angle=Math.sin(time*.57+i*1.76)*.17+.25*Math.sin(time*.25+i*4.3),z=row-5.045;
    const c=Math.cos(angle),s=Math.sin(angle);
    m.set([c,0,s,0,0,1,0,0,-s,0,c,0,x*(1-c)+z*s,0,z*(1-c)-x*s,1],48+i*16);
  }
  return m;
}
export function flightSpace(v){
  const c=Math.cos(v.a),s=Math.sin(v.a),cb=Math.cos(v.bank),sb=Math.sin(v.bank);
  const cp=Math.cos(v.pitch),sp=Math.sin(v.pitch);
  return ([x,y,z])=>{
    const u=cb*x+sb*(y-2.53),h=cb*(y-2.53)-sb*x,d=sp*h+cp*z;
    return [v.x+c*u-s*d,v.y+2.53+cp*h-sp*z,v.z+s*u+c*d];
  };
}
export function projectFlight(v,draw,inside=false){
  const joints=flightJoints(v),world=flightSpace(v);
  visit('Tern',(p,bone)=>{
    if(!bone||bone>3)return world(p);
    const i=16*(bone-1),[x,y,z]=p;
    return world([x*joints[i]+y*joints[i+4]+joints[i+12],x*joints[i+1]+y*joints[i+5]+joints[i+13],z]);
  },draw,{inside});
  if(inside)for(const group of cabin())for(const [pts,col,tag] of group){
    const j=(-tag-1)*16;
    draw(pts.map(([x,y,z])=>tag?world([x*joints[j]+z*joints[j+8]+joints[j+12],y,
      x*joints[j+2]+z*joints[j+10]+joints[j+14]]):world([x,y,z])),col);
  }
}

export function installAirports(g,w){
  const stop=w.places.find(p=>p.id==='milezeroapron'),intl=w.venues.find(v=>v.id==='airport');
  if(!stop||!intl||!w.runways[3])return;
  // Open east toward the existing access road in grid K3.
  const at=(u,h,d)=>[stop.x-19+d,h,stop.z+27-u];
  visit('MileZero',p=>at(...p),faces(g));
  // Paved approach, windbreaks and a clear path to the existing road.
  const apron=(l,r,back,front,h,col)=>{
    g.quad(at(l,h,back),at(l,h,front),at(r,h,front),at(r,h,back),col);
  };
  apron(-6.75,6.75,-4.85,5.61,.013,'#b2aa9c');
  apron(-2.43,2.43,5.61,12.40,.013,'#b2aa9c');
  for(const side of [-1,1]){
    for(const d of [-6.2,4.33]){
      const [x,,z]=at(side*(d<0?6.14:7.5),0,d);
      coastalPalm(g,x,z,(d<0?8.64:5.3)+side*.62,d*side);
      w.solids.push({x,z,r:.26,h:6.4});
    }
    const u=side*6.47;
    for(let i=0;i<6;i++){
      const point=(h,d)=>at(u,h,d);
      g.box(...point(.415,-4+i*1.83),.17,.83,.17,'#8e7762');
    }
    g.box(...at(u,.31,.39),9.48,.115,.121,'#b69067');
    g.box(...at(u,.73,.39),9.48,.115,.121,'#b69067');
  }
  function sign(l,b,r,t){
    const pts=[at(l,b,2.76),at(r,b,2.76),at(r,t,2.76),at(l,t,2.76)];
    faces(g)(pts,'#ffedcd',4);
  }
  lettering(sign,'MILE ZERO   COAST AIR',-3.49,3.015,.064);
  function solid(u,d,width,depth,h){
    const [x,,z]=at(u,0,d);
    w.solids.push({x,z,w:depth,d:width,h,a:0});
  }
  for(const d of [-1,1])solid(6.47*d,.39,.18,9.5,.86);
  solid(-.64,.875,3.22,1.04,1.2);solid(0,-2.43,9.2,.18,3);
  for(const x of [-3.47,2.98])solid(x,-.18,2.14,.84,1.1);
  for(const d of [-1,1]){
    solid(4.1*d,1.64,.85,.85,1.33);
    for(const t of [-1,1])solid(4.61*d,2.44*t,.24,.24,3.49);
  }
  const [x,,z]=at(-.67,0,3.28);
  w.siteLights.push({x:x-1.21,y:2.7,z});
  const otherPeople=w.venuePeopleAt;
  w.venuePeopleAt=(t,p)=>{
    const list=otherPeople(t,p);
    if(p&&Math.hypot(p.x-x,p.z-z)<68){
      for(const [u,d,id,pose,color] of [[-.8,-.086,'agent','talk','#2e6968'],[-3.78,-.174,'traveler','sit','#cf704e'],[3.26,.94,'guest','luggage','#527991']]){
        const [x,,z]=at(u,0,d);
        list.push({id:'mile-zero-'+id,role:id==='agent'?'gateAgent':'guest',x,z,a:id==='guest'?-1.39:1.571,pose,color,
          name:id==='agent'?'Paloma':id==='guest'?'Darcy':'Ken',walk:0,seatFloor:pose==='sit'?.156:.075});
      }
    }
    return list;
  };
  const door=intl.door;
  w.airports={
    international:{id:'airport',name:intl.name,x:door.x-Math.sin(door.a)*4,
      z:door.z+Math.cos(door.a)*4,a:door.a,road:intl.road},
    keys:{id:stop.id,name:'Mile Zero',x,z,a:-Math.PI/2,road:stop}
  };
}
