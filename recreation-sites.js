import {equipment} from './sport-art.js';
import {bowlingAlley} from './bowling-alley.js';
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
function drawCourt(g,site,solids,lights){
  const c=Math.cos(site.a),s=Math.sin(site.a),at=(x,y,z)=>[site.x+x*c-z*s,site.baseY+y,site.z+x*s+z*c];
  const box=(x,y,z,w,h,d,col,tag=0)=>g.box(...at(x,y,z),w,h,d,col,site.a,tag);
  const quad=(a,b,c,d,col)=>{if(g.quad)g.quad(a,b,c,d,col);else{g.tri(a,b,c,col);g.tri(a,c,d,col)}};
  // Paint single faces with a small depth gap. Avoid nearly coincident
  // box tops and keep narrow stripes visible in the fallback renderer.
  const paint=(x,z,w,d,y,col)=>{
    const l=x-w*.5,r=x+w*.5,t=z-d*.5,b=z+d*.5;
    quad(at(l,y,t),at(l,y,b),at(r,y,b),at(r,y,t),col);
  };
  const line=(x,z,w,d)=>paint(x,z,w,d,.057,'#f2e6ca');
  box(0,.004,0,19,.045,32,'#418587');
  paint(0,0,15,28,.036,'#bc7055');
  g.pave?.(at(-9.5,.036,-16),at(-9.5,.036,16),at(9.5,.036,16),at(9.5,.036,-16));
  for(const side of [-1,1]){
    paint(0,side*10.9,4.9,6.2,.045,'#35767e');
    line(side*7.5,0,.09,28);line(0,side*14,15,.09);line(side*2.45,side*10.9,.08,6.2);line(0,side*7.8,4.9,.08);
    for(let i=0;i<4;i++)for(const s of [-1,1])line(s*2.61,side*(8.61+i*.94),.23,.074);
  }
  line(0,0,15,.09);
  for(let i=0;i<40;i++){const a=i*Math.PI/20,b=(i+1)*Math.PI/20,r=1.8;quad(at(Math.cos(a)*r,.059,Math.sin(a)*r),at(Math.cos(b)*r,.059,Math.sin(b)*r),at(Math.cos(b)*(r+.075),.059,Math.sin(b)*(r+.075)),at(Math.cos(a)*(r+.075),.059,Math.sin(a)*(r+.075)),'#eadfbe')}
  for(const side of [-1,1]){
    equipment(g,'Hoop',([u,y,v])=>at(side*u,y,side*(13.56+v)));
    const [x,,z]=at(0,0,side*14.9);solids.push({x,z,r:.196,h:3.6,baseY:site.baseY});
    const arc=(x,z,r,t0,t1,col)=>{
      for(let i=0;i<40;i++){
        const a=t0+i*(t1-t0)/40,b=t0+(i+1)*(t1-t0)/40;
        const p=(t,d)=>at(x+d*Math.sin(t),.063,side*(z-d*Math.cos(t)));
        quad(p(a,r),p(a,r+.071),p(b,r+.071),p(b,r),col);
      }
    };
    arc(0,13.56,6.75,-1.36,1.36,'#ffe1ab');
    arc(0,7.8,1.8,-Math.PI/2,Math.PI/2,'#f3d8ae');
    arc(0,13.56,1.25,-Math.PI/2,Math.PI/2,'#ffd094');
    for(const edge of [-1,1])line(edge*6.639,side*13.08,.075,1.89);
  }
  // Hand-painted seaside mural on the rebound wall with a low sun and
  // three receding waves. Each layer stands clear of the previous one.
  for(const side of [-1,1]){
    const face=(x,y,d)=>at(side*x,y,side*(16.68-d));
    box(0,1.41,side*16.82,16.6,2.82,.28,'#25405c');
    box(0,2.845,side*16.82,16.82,.079,.33,'#da925d');
    const [wx,,wz]=at(0,0,side*16.82);
    solids.push({x:wx,z:wz,w:16.6,d:.28,h:2.88,a:site.a,baseY:site.baseY});
    for(let i=0;i<26;i++){
      const point=t=>face(4.3+.96*Math.sin(t),1.628+.96*Math.cos(t),.017);
      g.tri(face(4.3,1.628,.017),point(i*.241661),point((i+1)*.241661),'#ffaa60');
    }
    for(const [n,color] of ['#49758d','#2a999e','#186669'].entries()){
      const h=x=>1.44+.31*Math.sin(x*.86+n*1.64)+.145*Math.sin(x*1.51+.74+n)-n*.426;
      const d=.034+.014*n;
      for(let j=0;j<38;j++){
        const a=(j/19-1)*8.28,b=((j+1)/19-1)*8.28;
        quad(face(a,0,d),face(a,h(a),d),face(b,h(b),d),face(b,0,d),color);
      }
    }
    lettering((l,b,r,t,col)=>quad(face(-l,b,.094),face(-r,b,.094),face(-r,t,.094),face(-l,t,.094),col),
      'BAYLINE',2.22,2.45,.102,'#ffe4a7');
    for(const j of [-1,1]){
      const u=j*8.73,v=side*16;
      box(u,3.332,v,.16,6.664,.16,'#3b4d5b');
      box(u,6.57,v,1.37,.53,.264,'#182941');
      for(let i=-1;i<=1;i++)box(u+.413*i,6.57,v-side*.147,.358,.369,.062,'#ffedbc',4);
      const [x,,z]=at(u,0,v);
      solids.push({x,z,r:.16,h:6.68,baseY:site.baseY});
      lights?.push({x,z,y:6.57+site.baseY});
    }
  }
  // Benches and a pull-up station sit outside the court's run-off.
  for(const z of [-8,8]){
    equipment(g,'Seats',([u,y,v])=>at(-8.6-v,.048+y,z+u));
    const [x,,w]=at(-8.6,0,z);
    solids.push({x,z:w,w:.78,d:2.02,h:.93,a:site.a,baseY:site.baseY});
  }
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
    const at=drawCourt(g,p,world.solids,world.lights),site={...p,id,name,kind:'basketball',point:at(0,8),hoop:at(0,13.56)};
    courts.push(site);sites.push(site,{...p,id:anchorId+'-fitness',name:label+' Fitness Station',kind:'workout',point:at(11.4,3)});
    world.places.push({...p.road,id,name,recreation:true});
  }
  const alleys=[];
  if(world.lights)for(const [anchorId,district] of [['beach','Ocean Beach'],['bayside','Bayside'],['gellhorn','Gellhorn']]){
    const anchor=world.places.find(p=>p.id===anchorId);
    if(!anchor)continue;
    const p=parcel(world,anchor,courts.concat(alleys));
    if(!p)continue;
    world.markSite(p.x,p.z,20);
    const id=anchorId+'-lanes',name='Palm Lanes · '+district;
    const site={...p,id,name,kind:'bowling',point:bowlingAlley(g,p,world)};
    sites.push(site);alleys.push(site);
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
  const parcels=courts.concat(alleys);
  const reserved=(x,z,r=0)=>parcels.some(s=>Math.hypot(x-s.x,z-s.z)<23+r);
  return {sites,reserved};
}
