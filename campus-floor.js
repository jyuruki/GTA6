import {buildCivicVenue} from './civic-venues.js';
import {venueFittings} from './venue-fittings.js';
import {campusMaterials,frame,publicSuite} from './campus-fixtures.js';
import {furnishPromenade} from './campus-wayfinding.js';
import {buildCarePlan} from './care-floors.js';

const pt=(x,z)=>({x,z});
const named=(p,name)=>({...p,name});
const ink=['#476d70','#986e58','#6f7963','#756981','#797960','#596e83'];
const stone=['#d8c5aa','#c2c9ba','#d4c4b7','#c9bead','#cccebb','#d4bcaf'];
const copper='#b89d72', pale='#e1d9c5';
export function wing(id,name,level,feature,landmark,story,rooms){
  return {id,name,level,feature,landmark,story,rooms:rooms.split('|')};
}
function assignDepth(faces){
  for(const f of faces)f.radius=Math.max(...f.pts.map(p=>Math.hypot(p[0]-f.ctr[0],p[2]-f.ctr[2])));
}
function doorway(g,texture,gate,title,vertical,compact=false){
  // The interactive threshold is on the public side, between open jambs.
  const a=gate.a,dx=-Math.round(Math.cos(a)),dz=-Math.round(Math.sin(a)),f=frame(g,texture,gate,dx,dz);
  const tone=vertical?'#526e77':'#6c7c74',w=compact?2.95:4.4,h=compact?2.75:3.4;
  for(const s of [-1,1]){
    f.box(s*w*.50,h*.5,.66,.21,h,.65,copper);
    f.box(s*w*.50,h*.58,.32,.12,h*.62,.055,'#eee9cb',{emit:true});
  }
  f.box(0,h,.66,w+.28,.51,.68,tone);f.sign(0,h,.29,w+.13,.45,title,vertical?'LIFT LOBBY':'PUBLIC PASSAGE',tone);
  f.floor(0,.33,w+.23,.91,.035,'#b59c72',{order:90});
  if(vertical){
    f.solid(0,1.71,w-.15,.18,2.85,'#889998');f.box(0,1.43,1.59,.05,2.79,.06,'#475e61');
    f.box(w*.60,1.32,1.57,.23,.45,.09,tone);f.box(w*.60,1.36,1.51,.09,.085,.02,'#e9c276',{emit:true});
  }
}
function lobby(venue,first,g,atlas){
  const scene=buildCivicVenue(venue.type,g,atlas,venue),mall=venue.type==='mall',police=venue.type==='police';
  const gate={to:first.id,x:0,z:mall?35.3:police?10.55:11.55,a:0,label:first.name};
  doorway(g,campusMaterials(atlas),gate,first.name,false,true);
  scene.gates=[gate];
  // Starting at the real public counter retains the care/report services and all eight original mall shops.
  const order=mall?[0,1,2,3,4,8,7,6,5]:[0,1,2,3];
  scene.tour=order.map(i=>scene.nodes[i]).filter(Boolean).map(n=>named(n,n.zone));
  return scene;
}
function tiledShell(k,texture,w,h,height,variant,tint){
  const {g}=k,W=w+38,H=h+38;
  // Large shell quads are split before the cell-distance cull; neighboring sections are unloaded at their doors.
  const nx=Math.ceil(W*2/18),nz=Math.ceil(H*2/18);
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const x=-W+(i+.5)*2*W/nx,z=-H+(j+.5)*2*H/nz;
    g.floor(x,z,2*W/nx+.035,2*H/nz+.035,0,(i+j)%3===0?'#c4bead':'#c9c2b0',{shell:true});
    if(Math.abs(x)>w-6||Math.abs(z)>h-6)g.floor(x,z,2*W/nx+.035,2*H/nz+.035,height,'#dfd8c8',{shell:true});
  }
  const boundaries=[[pt(-W,H),0,-1,H*2],[pt(-W,-H),1,0,W*2],[pt(W,-H),0,1,H*2],[pt(W,H),-1,0,W*2]];
  for(const [origin,dx,dz,length] of boundaries){
    const f=frame(g,texture,origin,dx,dz),n=Math.ceil(length/15),span=length/n;
    for(let i=0;i<n;i++){
      const u=(i+.5)*span;
      f.box(u,.63,0,span+.03,1.26,.19,tint,{shell:true});
      const windowed=(i+variant)%3!==0;
      if(windowed){
        f.mark(u,3.23,-.03,span-.36,3.84,k.panorama);
        for(const s of [-1,0,1])f.box(u+s*(span*.45),3.23,-.16,.11,4.05,.16,'#959d93');
      }else f.box(u,3.24,0,span,4.02,.20,pale,{shell:true});
      f.box(u,height-.49,0,span+.02,.98,.31,tint,{shell:true});
    }
  }
  return [-W+.24,W-.24,-H+.24,H-.24];
}
function bayLight(f,u,height,col){
  f.box(u,height-1.08,0,.28,.46,18.2,col);
  f.box(u,height-1.34,-.7,.16,.06,9.1,'#fff1c9',{emit:true});
  f.box(u,2.38,-8.24,.36,4.72,.41,col);f.block(u,-8.24,.4,.45);
}
function streetFurniture(f,u,tint){
  f.solid(u,-5.4,3.1,.86,.45,tint);f.box(u,.68,-5.77,3.09,.48,.13,tint);
  f.tube(u+2.59,0,-5.45,.41,.67,'#a99272',8);const plant=f.point(u+2.59,-5.45);f.g.plant(plant.x,plant.z,2.25);
}
function signature(k,tex,def,index,mall){
  const g=k.g,origin=pt(0,0),f=frame(g,tex,origin),tint=ink[index%ink.length],b='#a99170';
  // All cross-court lanes skirt these real centerpieces; the viewing point is on the north edge.
  const feature=def.feature;
  if(['pool','fountain'].includes(feature)){
    g.tube(0,0,4,5.78,.54,b,24);g.tube(0,.54,4,5.39,.05,'#87b4ab',24);
    if(feature==='fountain'){
      for(const [y,r,h] of [[.58,.61,.88],[1.43,2.34,.20],[1.62,.26,1.04],[2.63,1.15,.18]])g.tube(0,y,4,r,h,'#c8b99c',15);
      const jets=[];for(let i=0;i<7;i++){
        const a=i*2*Math.PI/7;for(let j=0;j<4;j++){
          const q=(s,side)=>{const t=s/4,d=.32+3.13*t;return [Math.sin(a)*d+side*.026,2.73+Math.sin(t*Math.PI)*1.23-2.11*t,4+Math.cos(a)*d]};
          g.face([q(j,-1),q(j+1,-1),q(j+1,1),q(j,1)],'#d0e2d4',{emit:true});jets.push(g.faces.at(-1));
        }
      }
      let previous=-1;k.anim.push((t,p)=>{if(t-previous<.17||p&&Math.hypot(p.x,p.z)>38)return;previous=t;for(let i=0;i<jets.length;i++)jets[i].col=(i+Math.floor(t*9))%4===0?'#eff1de':'#abcfc3'});
    }else for(const x of [-3,0,3])g.tube(x,.62,4,.41,.6+Math.abs(x)*.27,'#bdab8b',8);
    g.block(0,4,11.4,11.4);
  }else if(['stage','screen','gallery','workshop','market','atrium','observatory'].includes(feature)){
    k.solid(0,5.8,16,8.5,.46,b);
    for(const x of [-7.5,7.5])for(const z of [2.0,9.6])g.box(x,3.2,z,.28,6.0,.28,tint);
    if(feature==='screen'||feature==='stage'){
      g.box(0,3.23,8.8,13.2,5.37,.26,'#4c5355');f.sign(0,3.22,-8.62,12.55,4.73,def.name,'',tint,'art');
      for(const x of [-7,7]){g.box(x,1.18,4.30,.85,1.42,.79,'#465052');g.box(x,1.30,3.89,.62,.82,.035,'#566062');}
    }else if(feature==='market'||feature==='workshop'){
      for(let i=-2;i<=2;i++){
        g.box(i*3.05,4.82,5.72,3.05,.34,9.1,i%2===0?'#bc9474':'#e4cf9e');
        g.box(i*2.54,1.03,4.36,1.87,1.09,1.24,'#987958');g.tube(i*2.54,1.58,4.36,.37,.53,i%2?tint:copper,8);
      }
    }else if(feature==='atrium'||feature==='observatory'){
      for(let i=0;i<5;i++){
        const x=(i-2)*2.82,y=6.2-Math.abs(i-2)*.47,z=4.48+(i%2)*1.2;
        g.box(x,y+1.7,z,.04,3.38,.04,copper);
        if(feature==='observatory')g.tube(x,y-.19,z,.65+(i%3)*.28,.38,[copper,tint,'#b68573'][i%3],12);
        else g.face([[x-2.11,y+.67,z-.79],[x+2.42,y-.07,z-.66],[x+.85,y-.62,z+3.72]],i%2?'#d6b69a':'#e7d2ad');
      }
    }else{
      for(const x of [-5,0,5]){g.box(x,1.68,5.8,3.57,2.4,.34,tint);f.sign(x,1.68,-5.61,3.26,2.08,def.landmark+x,'',tint,'art');}
    }
  }else{
    k.solid(0,5.55,16.6,8.4,.48,'#a68767');
    for(let i=0;i<8;i++){const x=-6.08+i%4*4.08,z=3.5+Math.floor(i/4)*3.81;g.tube(x,.49,z,.61,.37,'#86765d',8);g.plant(x,z,3+(i%3)*.72);}
    if(feature==='rehab')for(const s of [-1,1])g.box(s*8.1,1.05,5.55,.11,.13,8.11,copper);
  }
  for(const x of [-15,15])for(const z of (mall?[-21,18]:[18])){
    const q=frame(g,tex,pt(x,z));q.solid(0,0,5.10,2.92,.49,'#aa9473');
    g.plant(x-1.22,z,2.93);g.plant(x+1.27,z,3.44);
    q.box(0,.53,1.78,5.48,.19,.64,woodTone(index));q.block(0,1.78,5.48,.64);
  }
  // An approach-side lectern can be read from the sightseeing and the cross-court path.
  g.box(2.65,1.48,-3.42,2.13,1.06,.15,tint);g.box(2.65,.67,-3.42,.16,1.30,.17,copper);g.block(2.65,-3.42,2.13,.24);
  const facing=frame(g,tex,pt(2.65,-3.42),-1,0);facing.sign(0,1.49,-.082,2.02,.90,def.landmark,def.name,tint);
  k.node(0,-4.1,'Read about '+def.landmark.replace(/^The /,'the '),def.story,null,def.landmark,{x:2.65,z:-3.42,y:1.46});
}
function woodTone(i){return ['#a48160','#ac8e6d','#96795c'][i%3];}
function geometrySchedule(w,h,variation){
  const s=variation===1?9:variation===3?-11:0, e=variation===2?10:variation===4?-7:0;
  // Split north and east promenades around staggered skylight courts. Each side has two independently entered suites.
  const corners=[pt(-w,h),pt(-w,-h),pt(0,-h),pt(0,-h+s),pt(w,-h+s),pt(w,0),pt(w+e,0),pt(w+e,h),pt(-w,h)];
  const counts=[2,1,0,1,1,0,1,2],sides=[];
  for(let i=0;i<counts.length;i++){
    const a=corners[i],b=corners[i+1],len=Math.hypot(b.x-a.x,b.z-a.z);
    if(len)sides.push({a,b,len,dx:(b.x-a.x)/len,dz:(b.z-a.z)/len,count:counts[i],side:i});
  }
  return sides;
}
function district(venue,def,index,sections,links,g,atlas){
  const type=venue.type,k=venueFittings(g,atlas,type),tex=campusMaterials(atlas),variation=index%5;
  const wide=[82,89,75,78,86,80][index%6],deep=[57,50,65,62,54,59][index%6];
  const colors=type==='hospital'?['#538a88','#668994','#66897d','#6c86a0']:type==='police'?['#506a80','#526878','#706e61','#536a72']:ink;
  const paving=type==='hospital'?['#cdd6ca','#cbd2c3','#d1d8cf']:type==='police'?['#c3bdab','#bdbbaf','#c4bdaa']:stone;
  const tone=colors[index%colors.length],base=paving[index%paving.length],height=(type==='hospital'?6.2:7)+(index%3)*.8;
  const bounds=tiledShell(k,tex,wide,deep,height,index,base);
  const sides=geometrySchedule(wide,deep,variation),tour=[],walkPaths=[],gates=[];
  const gate=(to,p,a,vertical)=>{
    const dest=sections.find(s=>s.id===to);
    const item={...p,to,a,label:(vertical?'Lift to ':'To ')+dest.name};gates.push(item);
    doorway(g,tex,item,dest.name,vertical);
  };
  const previous=sections[index].id,next=sections[index+2]?.id;
  gate(previous,pt(-wide-3.8,deep-5),Math.PI/2,def.level!==sections[index].floor);
  if(next)gate(next,pt(-wide+5,deep+3.8),0,def.level!==sections[index+2].floor);
  const northBend=variation===1?9:variation===3?-11:0;
  const neighbors=links.filter(l=>l.a===def.id||l.b===def.id).map(l=>l.a===def.id?l.b:l.a).filter(id=>id!==previous&&id!==next);
  // Place branch doors in the corner lobbies, distinct from the main route thresholds.
  const alternates=[[pt(-wide+5,-deep-3.8),Math.PI],[pt(wide-5,deep+3.8),0],[pt(wide-5,-deep+northBend-3.8),Math.PI],[pt(wide+4,3),-Math.PI/2]];
  neighbors.forEach((n,i)=>gate(n,alternates[i][0],alternates[i][1],sections.find(s=>s.id===n).floor!==def.level));
  const inner=type==='mall'?null:buildCarePlan(k,tex,venue,def,index,wide,deep);
  if(inner)walkPaths.push(...inner.paths);
  let roomNumber=0;
  const add=(p,name)=>tour.push(named(p,name));
  let arrival=gates[0];
  add(arrival,'Entrance to '+def.name);
  for(const side of sides){
    const f=frame(g,tex,side.a,side.dx,side.dz),spine=[side.a],span=side.len/(side.count||1);
    if(side.side===0){const approach=pt(-wide,deep-5);spine.push(approach);walkPaths.push([arrival,approach]);}
    for(let i=0;i<side.count;i++){
      const u=(i+.5)*span,center=f.point(u,0),room=frame(g,tex,center,side.dx,side.dz);
      const w=Math.min(span-12,28+(index+roomNumber)%4*2.2);
      const D=(type==='mall'?17.1:16.2)+((roomNumber+index)%4)*1.3;
      const fit=publicSuite(k,room,def.rooms[roomNumber],roomNumber,w,D,type);
      const entrance=room.point(-fit.door,0),threshold=room.point(-fit.door,9.1),aisle=room.point(-fit.door,D);
      const other=room.point(fit.door,D),exit=room.point(fit.door,9.1),back=room.point(fit.door,0);
      walkPaths.push([entrance,threshold,aisle,fit.point,other,exit,back]);
      spine.push(entrance,back);
      add(entrance,fit.name+' frontage');add(aisle,fit.name+' entrance');add(fit.point,fit.name);add(other,fit.name+' return aisle');add(back,fit.name+' concourse');
      bayLight(room,-w*.44,height,tone);streetFurniture(room,w*.39,tone);
      // Per-bay ceiling ribs, contrasting paving bands and uninterrupted shore-side shop signs.
      for(const offset of [-1,1])room.floor(0,offset*3.22,span+.08,.12,.02,tone,{order:120});
      room.floor(0,-.02,span+.10,6.15,.014,base,{order:121});
      const furnitureIndex=roomNumber++;
      if(furnitureIndex===1||furnitureIndex===5){
        const h=room.point(0,-3.89);k.actor(h.x,h.z,type==='police'?'#657c8a':furnitureIndex===1?'#a27772':'#768d81','idle',0,{dx:side.dx*4.0,dz:side.dz*4.0,rate:.115,phase:index+furnitureIndex});
      }
    }
    if(side.side===1){
      const west=pt(-4,-deep),east=pt(4,-deep+northBend),center=pt(0,-4.1),wTurn=pt(-4,-4.1),eTurn=pt(4,-4.1);
      add(west,def.landmark+' west walk');
      if(inner){tour.push(...inner.west);walkPaths.push([west,pt(-4,inner.west[0].z),pt(-4,inner.west[1].z),wTurn]);}
      add(wTurn,def.landmark+' approach');add(center,def.landmark);add(eTurn,def.landmark+' east walk');
      if(inner){tour.push(...inner.east);walkPaths.push([eTurn,pt(4,inner.east[0].z),pt(4,inner.east[1].z),east]);}
      add(east,def.name+' north promenade');
      spine.push(west);walkPaths.push([west,wTurn,center,eTurn,east]);
      // Cross-court public approaches make the feature freely accessible without following the entire circuit.
      const l=pt(-wide,-4.1),r=pt(wide,-4.1);
      walkPaths.push([l,wTurn],[eTurn,r]);walkPaths.push([pt(-wide,-deep),l,pt(-wide,deep)]);
      walkPaths.push([pt(wide,-deep+northBend),r,pt(wide,0)]);
    }
    if(side.side===3)spine.push(pt(4,-deep+northBend));
    if(side.side===7&&next){const approach=pt(-wide+5,deep);spine.push(approach);walkPaths.push([approach,gates[1]]);}
    spine.push(side.b);
    spine.sort((a,b)=>(a.x-b.x)*side.dx+(a.z-b.z)*side.dz);
    walkPaths.push(spine);
    if(side.side!==1&&side.side!==2&&side.side!==7)add(side.b,def.name+[' west rotunda',' north gallery',' stair landing',' east rotunda',' east landing',' east threshold',' south rotunda'][side.side]);
  }
  if(next)add(gates[1],gates[1].label);
  else add(pt(-wide+5,deep),def.name+' final landing');
  for(const gate of gates){
    const near=sides.flatMap(s=>[s.a,s.b]).sort((a,b)=>Math.hypot(a.x-gate.x,a.z-gate.z)-Math.hypot(b.x-gate.x,b.z-gate.z))[0];
    walkPaths.push([gate,near]);
  }
  signature(k,tex,def,index,type==='mall');
  // Two long gallery islands flank a public crosswalk through the center. They frame the broad hall
  // with seating, trees, colonnades and roof lights rather than leaving a single blank floor plate.
  for(const side of [-1,1]){
    const x=side*wide*.53;
    for(const s of (type==='mall'?[-1,1]:[1])){
      const z=s*deep*.50,half=Math.min(10.6,deep*.15);g.floor(x,z,wide*.35,half*2,.018,'#b3b198',{order:130});
      for(const off of [-1,1]){
        const q=x+off*wide*.13;g.box(q,2.8,z,.43,5.6,.43,tone);g.block(q,z,.47,.47);
        g.tube(q,0,z,.48,.26,copper,8);
      }
      g.box(x,5.70,z,wide*.31,.22,3.7,base);g.box(x,5.54,z,wide*.22,.055,.30,'#f9edc9',{emit:true});
      k.seat(x,z+2.4,5,tone);g.plant(x+4.16,z-1.88,2.83);
    }
  }
  furnishPromenade(k,tex,venue,def,sides,wide,deep,index,tone,base);
  arrival.a=.39;
  const spawn={x:arrival.x,z:arrival.z,a:arrival.a},scene=k.finish(bounds,spawn);
  Object.assign(scene,{gates,tour,walkPaths,viewDistance:55,description:def.story});
  assignDepth(scene.faces);assignDepth(scene.walls);
  return scene;
}
export function makeCampus(venue,defs,entryName,description){
  const sections=[{id:'entry',name:entryName,level:'Street level',floor:1,build:(g,atlas,v=venue)=>lobby(v,defs[0],g,atlas)}];
  const links=[];
  defs.forEach((def,i)=>{
    sections.push({id:def.id,name:def.name,level:'Level '+def.level,floor:def.level,description:def.story,
      build:(g,atlas,v=venue)=>district(v,def,i,sections,links,g,atlas)});
    links.push({a:i?defs[i-1].id:'entry',b:def.id});
  });
  // Local three-wing circuits plus a public lift core connecting the four story landings.
  for(let i=0;i<defs.length;i+=3){
    links.push({a:defs[i].id,b:defs[i+2].id});
    if(i+3<defs.length)links.push({a:defs[i].id,b:defs[i+3].id});
  }
  return {sections,links,description};
}
