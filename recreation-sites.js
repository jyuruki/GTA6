import {lettering} from './guide-lettering.js';
// Courts use vacant, level roadside parcels. Angling markers are attached to real
// supported piers, so a cast cannot originate in a road or a landlocked plaza.
function parcel(world,anchor,used){
  const choices=[];
  for(const r of world.roads){
    if(r.deck||r.roadClass==='freeway'||r.roadClass==='ramp'||r.type==='causeway')continue;
    const len=Math.hypot(r.x2-r.x1,r.z2-r.z1);if(len<42)continue;
    const ux=(r.x2-r.x1)/len,uz=(r.z2-r.z1)/len;
    for(const k of [.25,.5,.75])for(const side of [-1,1]){
      const road={x:r.x1+ux*len*k,z:r.z1+uz*len*k},off=r.w/2+24;
      const p={x:road.x-uz*side*off,z:road.z+ux*side*off,road,a:Math.atan2(uz*side,ux*side)};
      p.cost=Math.hypot(p.x-anchor.x,p.z-anchor.z);if(p.cost<1100)choices.push(p);
    }
  }
  for(const p of choices.sort((a,b)=>a.cost-b.cost)){
    if(used.some(s=>Math.hypot(s.x-p.x,s.z-p.z)<55)||!world.clearSite(p.x,p.z,20))continue;
    const y=world.landHeightAt(p.x,p.z);
    if([[-18,-18],[-18,18],[18,-18],[18,18]].some(([x,z])=>world.terrain(p.x+x,p.z+z)==='water'||Math.abs(world.landHeightAt(p.x+x,p.z+z)-y)>.15))continue;
    let blocked=false;
    for(let k=0;k<=16;k++){const t=k/16,x=p.road.x+(p.x-p.road.x)*t,z=p.road.z+(p.z-p.road.z)*t;
      if(world.terrain(x,z)==='water'||world.obstacles.some(b=>Math.hypot(x-b.x,z-b.z)<(b.r||Math.hypot(b.w,b.d)/2)+.5)){blocked=true;break}}
    if(!blocked)return {...p,baseY:y};
  }
  return null;
}
function drawCourt(g,site,solids){
  const c=Math.cos(site.a),s=Math.sin(site.a),at=(x,y,z)=>[site.x+x*c-z*s,site.baseY+y,site.z+x*s+z*c];
  const box=(x,y,z,w,h,d,col)=>g.box(...at(x,y,z),w,h,d,col,site.a);
  const quad=(a,b,c,d,col)=>{if(g.quad)g.quad(a,b,c,d,col);else{g.tri(a,b,c,col);g.tri(a,c,d,col)}};
  const line=(x,z,w,d)=>box(x,.035,z,w,.012,d,'#eadfbe');
  box(0,.006,0,19,.045,32,'#5c8f88');box(0,.025,0,15,.01,28,'#be745c');
  for(const side of [-1,1]){line(side*7.5,0,.09,28);line(0,side*14,15,.09);line(side*2.45,side*10.9,.08,6.2);line(0,side*7.8,4.9,.08)}
  line(0,0,15,.09);
  for(let i=0;i<40;i++){const a=i*Math.PI/20,b=(i+1)*Math.PI/20,r=1.8;quad(at(Math.cos(a)*r,.047,Math.sin(a)*r),at(Math.cos(b)*r,.047,Math.sin(b)*r),at(Math.cos(b)*(r+.075),.047,Math.sin(b)*(r+.075)),at(Math.cos(a)*(r+.075),.047,Math.sin(a)*(r+.075)),'#eadfbe')}
  for(const side of [-1,1]){
    box(0,1.8,side*14.9,.16,3.6,.16,'#566f71');box(0,3.42,side*14,1.83,1.07,.10,'#e9e1cb');box(0,3.23,side*13.94,.62,.46,.025,'#bd6548');box(0,3.23,side*13.91,.48,.33,.025,'#efe8d1');
    const [x,,z]=at(0,0,side*14.9);solids.push({x,z,r:.16,h:3.6,baseY:site.baseY});
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,b=(i+1)*Math.PI/8,r=.23,cx=0,cz=side*13.56;
      quad(at(cx+Math.cos(a)*r,3.05,cz+Math.sin(a)*r),at(cx+Math.cos(b)*r,3.05,cz+Math.sin(b)*r),at(cx+Math.cos(b)*(r+.035),3.08,cz+Math.sin(b)*(r+.035)),at(cx+Math.cos(a)*(r+.035),3.08,cz+Math.sin(a)*(r+.035)),'#e87943');
      if(i%2===0)quad(at(Math.cos(a)*r,3.04,cz+Math.sin(a)*r),at(Math.cos(a)*.13,2.66,cz+Math.sin(a)*.13),at(Math.cos(a+.05)*.13,2.66,cz+Math.sin(a+.05)*.13),at(Math.cos(a+.05)*r,3.04,cz+Math.sin(a+.05)*r),'#e8e2cf');
    }
  }
  // Benches and a pull-up station sit outside the court's run-off.
  for(const z of [-8,8]){box(-8.6,.47,z,.6,.12,2.8,'#d3ba91');box(-8.9,.82,z,.12,.62,2.8,'#c7a880')}
  for(const x of [10.2,12.6]){box(x,1.25,5,.12,2.5,.12,'#697776');const [xx,,zz]=at(x,0,5);solids.push({x:xx,z:zz,r:.1,h:2.5,baseY:site.baseY})}
  box(11.4,2.47,5,2.5,.1,.1,'#abb8ad');box(11.4,.012,3,4,.04,5,'#a59578');
  box(8.7,1.8,-12,.12,3.6,.12,'#718483');box(8.7,2.7,-12,3.1,.85,.12,'#405d63');
  lettering((l,b,r,t,col)=>quad(at(l,b,-12.07),at(r,b,-12.07),at(r,t,-12.07),at(l,t,-12.07)),'COURTS',7.55,2.94,.063,'#f8e4b5');
  return (u,v)=>{const [x,,z]=at(u,0,v);return {x,z}};
}
export function buildRecreationSites(g,world){
  const sites=[],courts=[];
  for(const [anchorId,label] of [['beach','Ocean Beach'],['bayside','Bayside'],['gellhorn','Gellhorn']]){
    const anchor=world.places.find(p=>p.id===anchorId);if(!anchor)continue;
    const p=parcel(world,anchor,courts);if(!p)continue;
    const id=anchorId+'-court',name=label+' Community Court';world.markSite(p.x,p.z,22);
    const at=drawCourt(g,p,world.solids),site={...p,id,name,kind:'basketball',point:at(0,8),hoop:at(0,13.56)};
    courts.push(site);sites.push(site,{...p,id:anchorId+'-fitness',name:label+' Fitness Station',kind:'workout',point:at(11.4,3)});
    world.places.push({...p.road,id,name,recreation:true});
  }
  for(const d of world.docks||[]){
    if(!['eastbasin','juniperpier','marina','waningwater'].includes(d.id))continue;
    const point={x:d.x+d.fx*(d.len-2),z:d.z+d.fz*(d.len-2)},water={x:d.x+d.fx*(d.len+7),z:d.z+d.fz*(d.len+7)};
    if(world.terrain(water.x,water.z)!=='water')continue;
    const original=world.places.find(p=>p.id===d.id),id=d.id+'-angling',name=(original?.name||'Coastal pier')+' Fishing';
    const site={id,name,kind:'fishing',point,water,road:original||{x:d.x,z:d.z},baseY:d.y};sites.push(site);
    world.places.push({...site.road,id,name,recreation:true});
    // A tackle box and resting rod mark the casting spot without obstructing it.
    const x=point.x+d.rx*.85,z=point.z+d.rz*.85;
    g.box(x,d.y+.18,z,.40,.36,.30,'#657c70');g.cyl(x,d.y+1.15,z,.018,.012,2,'#b7b6a0',5);
  }
  if(!world.docks?.length){
    const marina=world.places.find(p=>p.id==='marina');
    if(marina)sites.push({id:'key-lento-angling',name:'Key Lento Shore Fishing',kind:'fishing',point:{x:-70,z:314},water:{x:-81,z:310},road:marina,baseY:0});
  }
  const reserved=(x,z,r=0)=>courts.some(s=>Math.hypot(x-s.x,z-s.z)<23+r);
  return {sites,reserved};
}
