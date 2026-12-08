import {lettering} from './guide-lettering.js';

// Offsets are metres from the existing town survey, before selecting a level roadside parcel.
const parcels = [
  ['cadencedrivein','Cadence Drive-In','gellhorn',-180,140,'screen','CADENCE','Delia Moss','#bd6859','First feature I ever ran here, I had to stand on a milk crate.'],
  ['splicelibrary','Splice House Film Library','gellhorn',315,-250,'reels','SPLICE HOUSE','June Bell','#778aa1','The blue cans are trailers. Rust red is what folks came to see.'],
  ['tinearradio','Tin Ear Radio Repair','gellhornquay',-125,-100,'radio','TIN EAR','Sal Mercer','#a78648','Your amplifier is on the bench. Its hum is older than you are.'],
  ['highwateroffice','High Water Field Office','marsh',-135,180,'office','HIGH WATER','Imani Vale','#548b80','Two stations, one sheet. Only a steady float gives a clean reading.'],
  ['reedfloat','Reed Cut Gauge House','marsh',390,-155,'gauge','REED CUT','Clay Santos','#71935e','Look for the white staff with the black inch marks.'],
  ['houndweir','Hound Creek Spillway','watson',190,-85,'weir','HOUND CREEK','Jo Rios','#ad7b4f','You can hear this gate hum all the way from the old road.'],
  ['splittime','Split Time Motor Club','redlandexchange',-215,230,'clock','SPLIT TIME','Kit Avery','#b36044','Round here, a perfect time beats a fast one.'],
  ['citrusarch','Citrus Queen Stand','redlandexchange',290,-215,'fruit','CITRUS QUEEN','Nell Finch','#ba8a40','Listen for the timing bell as you pass my stand.'],
  ['claykiln','Redland Community Kiln','packinghouse',-170,235,'kiln','REDLAND KILN','Eli Polk','#697fa0','I keep time between firings. Both jobs take patience.']
];

function selectParcel(anchor,dx,dz,world) {
  const x=anchor.x+dx,z=anchor.z+dz,candidates=[];
  for(const r of world.roads){
    const len=r.lengthMetres||Math.hypot(r.x2-r.x1,r.z2-r.z1);
    if(r.deck||r.type==='causeway'||r.roadClass==='freeway'||r.roadClass==='ramp'||len<24)continue;
    const ux=(r.x2-r.x1)/len,uz=(r.z2-r.z1)/len;
    const mid=Math.max(10,Math.min(len-10,(x-r.x1)*ux+(z-r.z1)*uz));
    for(const along of new Set([mid,len*.25,len*.75])){
      const rx=r.x1+ux*along,rz=r.z1+uz*along;
      const cost=(x-rx)**2+(z-rz)**2;
      if(cost>950**2)continue;
      for(const side of [1,-1]){
        const depth=r.w/2+18;
        candidates.push({cost,x:rx-uz*side*depth,z:rz+ux*side*depth,
          a:Math.atan2(uz*side,ux*side),road:{x:rx,z:rz,a:Math.atan2(ux,-uz)}});
      }
    }
  }
  for(const c of candidates.sort((a,b)=>a.cost-b.cost)){
    if(!world.clearSite(c.x,c.z,14)||world.terrain(c.road.x,c.road.z)==='water')continue;
    const y=world.landHeightAt(c.x,c.z);
    if([[-12,-12],[-12,12],[12,-12],[12,12]].some(([u,v])=>
      Math.abs(world.landHeightAt(c.x+u,c.z+v)-y)>.14))continue;
    const span=Math.hypot(c.x-c.road.x,c.z-c.road.z);
    let obstructed=false;
    for(let d=0;d<span;d+=2){
      const k=d/span,px=c.road.x+(c.x-c.road.x)*k,pz=c.road.z+(c.z-c.road.z)*k;
      if(world.terrain(px,pz)==='water'||world.obstacles.some(b=>
        Math.abs(b.x-px)<(b.r||Math.hypot(b.w,b.d)/2)+1&&
        Math.hypot(b.x-px,b.z-pz)<(b.r||Math.hypot(b.w,b.d)/2)+1)){obstructed=true;break}
    }
    if(!obstructed)return c;
  }
  return null;
}

function drawSite(g,site,blocks,solids) {
  const {at,a,baseY:y,kind,sign,color}=site;
  function box(u,v,w,h,d,tint,mid=h/2){
    const p=at(u,v);g.box(p.x,y+mid,p.z,w,h,d,tint,a);
  }
  function body(u,v,w,h,d,tint){
    box(u,v,w,h,d,tint);blocks.push({...at(u,v),w,h,d,a,baseY:y});
  }
  function post(u,v,r,h,tint){
    const p=at(u,v);g.cyl(p.x,y+h/2,p.z,r,r,h,tint,8);solids.push({...p,r,h,baseY:y});
  }
  function drum(u,v,mid,r,top,h,tint){
    const p=at(u,v);g.cyl(p.x,y+mid,p.z,r,top,h,tint,12);
  }
  function board(u,v,mid,w,h,label,bg){
    box(u,v,w,h,.16,bg,mid);
    const px=Math.min((w-.22)/(label.length*6),(h-.18)/7);
    const x0=u-label.length*6*px/2;
    lettering((l,b,r,t,ink)=>{
      const vertex=(x,vertical)=>{const p=at(x,v-.084);return [p.x,y+vertical,p.z]};
      const pts=[vertex(l,b),vertex(l,t),vertex(r,t),vertex(r,b)];
      if(g.quad)g.quad(...pts,ink);
      else{g.tri(pts[0],pts[1],pts[2],ink);g.tri(pts[0],pts[2],pts[3],ink)}
    },label,x0,mid+3.5*px,px,'#fbefc5');
  }
  function shed(w,d,wall,roof){
    body(0,4,w,3.5,d,wall);
    box(0,4,w+.7,.23,d+.7,roof,3.6);
    box(-w*.28,4-d/2-.08,w*.29,1.0,.12,'#53777a',1.85);
    box(w*.28,4-d/2-.08,1.1,2.25,.12,'#4c6565',1.13);
  }
  box(0,0,18,.07,16,'#b6a68a',.015);
  if(kind==='screen'){
    for(const u of [-6,0,6])post(u,4,.26,6.4,'#6c7a75');
    box(0,4,14.2,6.25,.32,'#48545a',6.1);box(0,3.8,13.6,5.68,.12,'#e8e5cb',6.1);
    for(const u of [-5,-2,2,5]){post(u,-.3,.09,1.23,'#54645f');box(u,-.3,.42,.35,.24,'#283e41',1.18)}
    body(-4,-4,2,1.12,1.3,'#8f5745');box(-4,-4,1.42,.62,.67,'#3c5053',1.42);
  }else if(kind==='reels'){
    shed(12,4.5,'#a9b5ad','#625856');
    for(const [u,tint] of [[-3.8,'#bf553f'],[3.8,'#5386a2']]){
      body(u,-1.8,2.2,.86,1.25,'#745748');
      for(let i=0;i<3;i++)drum(u,-1.8,.93+i*.16,.52,.52,.13,tint);
    }
  }else if(kind==='radio'){
    shed(10,4,'#dcbb8b','#53847b');post(-6,3,.15,7.7,'#777f75');
    for(let n=0;n<4;n++)box(-6,3,2.9-n*.45,.10,.12,'#b2bcaa',6+n*.43);
    body(-3,-1.8,3.3,.88,1.18,'#745646');box(-3,-1.8,1.55,.84,.63,'#393b3a',1.35);
    box(-3,-2.14,1.28,.57,.05,'#c3a774',1.35);
  }else if(kind==='office'){
    shed(10,5,'#8ea99c','#405f57');
    for(const u of [-6.4,6.4]){post(u,1,.12,3.2,'#b7c8ac');box(u,1,.88,.10,.88,'#dee2c6',3.2)}
    body(0,-2,2.9,1.05,1.2,'#a47852');box(0,-2.1,1.1,.06,.78,'#d8dab7',1.09);
  }else if(kind==='gauge'||kind==='weir'){
    if(kind==='gauge')shed(5,3,'#c6c7ad','#6e9181');
    else{
      for(const u of [-5,0,5])body(u,4,1.1,3.4,3.8,'#999e8f');
      for(const u of [-2.5,2.5]){body(u,4,3.9,2.0,.52,'#637c79');post(u,4,.12,4.3,'#b18052');box(u,4,1.65,.14,.48,'#a56744',4.3)}
    }
    post(-2,-1,.18,3.15,'#6b7f7d');box(-2,-1.2,.46,2.8,.12,'#e3e5cb',1.55);
    for(let i=0;i<14;i++)box(-2.08,-1.28,i%2?.14:.27,.065,.03,'#374a49',.31+i*.19);
    drum(-2,-1.58,1.08,.38,.29,.18,'#d9744d');
  }else if(kind==='clock'){
    shed(10,4.5,'#b1a891','#4d6a64');post(-5,-1,.21,4.4,'#645f55');
    board(-5,-1,3.5,3.2,1.28,'START','#40584f');
    for(let i=0;i<7;i++)box(-3+i,-3,.99,.03,1.05,i%2?'#494b49':'#dbdbc7',.064);
  }else if(kind==='fruit'){
    body(0,2,9,1.2,2.8,'#a96c46');
    for(const u of [-4,4])post(u,2,.17,3.7,'#936b50');
    for(let i=0;i<9;i++)box(-4+i,2,1.0,.19,4.3,i%2?'#d78245':'#eee2af',3.7);
    for(let i=0;i<11;i++)drum(-3.5+i*.7,1.8,1.35,.31,.16,.28,'#da8939');
  }else{
    for(const u of [-3,3]){
      drum(u,3,1.55,2,2,3.1,'#b17858');drum(u,3,3.55,2,.84,1,'#a3684a');
      drum(u,3,4.8,.53,.49,1.5,'#805743');solids.push({...at(u,3),r:2,h:4,baseY:y});
      box(u,.94,1.2,1.36,.16,'#423f38',.71);
    }
    body(0,-1.4,2.8,.92,1.2,'#9d846d');
  }
  for(const u of [-2.1,2.1])post(u,-7.35,.105,2.8,'#6e7364');
  board(0,-7.35,2.38,5.55,1.00,sign,color);
}

export function buildFieldSites(g,world) {
  const sites=[];
  for(const [id,name,anchorId,dx,dz,kind,sign,contact,color,greeting] of parcels){
    const compact=world.compact;
    if(compact&&!compact[id])continue;
    const [reference,offsetX,offsetZ]=compact?.[id]||[anchorId,dx,dz];
    const anchor=world.places.find(p=>p.id===reference);
    const parcel=anchor&&selectParcel(anchor,offsetX,offsetZ,world);
    if(!parcel)continue;
    const {x,z,a,road}=parcel,c=Math.cos(a),s=Math.sin(a);
    const at=(u,v)=>({x:x+u*c-v*s,z:z+u*s+v*c});
    const site={id,name,kind,sign,contact,color,greeting,x,z,a,at,type:'field',door:at(0,-4.8),baseY:world.landHeightAt(x,z),
      road:{...road,id,name,grid:world.grid?.(road.x,road.z),northCounty:anchor.northCounty},
      point:{...at(0,-4.8),name},actor:at(1.2,-4.3),task:{...at(-2,-3.3),name},
      red:{...at(-3.8,-3.4),name:'Rust-red feature can'},blue:{...at(3.8,-3.4),name:'Blue trailer can'}};
    world.markSite(x,z,14);world.places.push({...site.road,fieldSite:true});
    drawSite(g,site,world.blocks,world.solids);sites.push(site);
  }
  function peopleAt(time,player){
    if(!player)return [];
    const people=[];
    for(const s of sites){
      if(Math.hypot(player.x-s.x,player.z-s.z)>90)continue;
      people.push({...s.actor,id:s.id+'-host',name:s.contact,greeting:s.greeting,role:'worker',color:s.color,walk:0,a:s.a,pose:'talk'});
      const t=time%24,along=t<12?t:24-t;
      people.push({...s.at(-5.5+along*.28,-6.3),a:s.a+(t<12?Math.PI/2:-Math.PI/2),
        id:s.id+'-neighbor',role:'guest',color:'#8e99a3',walk:time*3.7});
    }
    return people;
  }
  const reserved=(x,z,r=0)=>sites.some(s=>Math.abs(s.x-x)<15+r&&Math.abs(s.z-z)<15+r&&Math.hypot(x-s.x,z-s.z)<15+r);
  return {sites,peopleAt,reserved};
}
