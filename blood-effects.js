// The simulation stores one seed per impact. Droplets and clothing marks use the
// same geometry in both street renderers and stay attached when an actor falls.
const TAU=Math.PI*2,limit=(n,a,b)=>Math.max(a,Math.min(b,n));
const wet=['#87272d','#701c25','#9c3037','#681b26'],dried=['#58272a','#4e2428','#682d30','#472026'];
const shapes=new WeakMap(),landed=new WeakMap(),wounds=new WeakMap();
const forward=a=>[Math.sin(a),-Math.cos(a)];
function randomSequence(seed){
  let n=seed>>>0;
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
}
function seedFor(p,count){
  let n=(Math.round(p.x*64)^Math.imul(Math.round(p.z*64),2654435761)^Math.imul(count,1597334677))>>>0;
  for(const c of String(p.name||p.lead||p.role||''))n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;
  return n;
}
export const isBloodEffect=p=>p.type==='blood-impact'||p.type==='blood-pool';
function pushBounded(fx,p,max){
  let count=0,oldest=-1;
  for(let i=0;i<fx.length;i++)if(fx[i].type===p.type){if(oldest===-1)oldest=i;count++}
  if(count>=max)fx.splice(oldest,1);
  fx.push(p);
}
export function addBloodImpact(fx,actor,{kind='melee',heading=0,grounded=false,severe=false,fatal=false,zone}={}){
  if(!actor||!Number.isFinite(actor.x)||!Number.isFinite(actor.z))return;
  const projectile=kind==='shot',stomp=kind==='stomp',heavy=projectile||stomp||kind==='vehicle'||severe;
  const old=actor.blood,count=(old?.count||0)+1,seed=seedFor(actor,count),r=randomSequence(seed);
  const region=zone==='head'||zone==='torso'||zone==='leg'?zone:projectile||kind==='vehicle'?'torso':stomp?'torso':'head';
  const localAngle=heading+Math.PI-(actor.a||0)+(r()-.5)*.36;
  const level=fatal&&region==='head'?4:fatal?3:heavy?2:1;
  const mark={region,angle:localAngle,level,seed,shot:projectile};
  const marks=[...(old?.marks||[]),mark].slice(-5);
  // An exit stain faces away from an especially severe projectile impact.
  if(projectile&&severe&&marks.length<5)marks.push({...mark,angle:localAngle+Math.PI,seed:seed^13337});
  actor.blood={count,marks};
  const floorHit=!!grounded,source=floorHit?.34:region==='leg'?.62:region==='head'?1.62:1.28;
  const duration=projectile?98:heavy?79:49;
  const fxHeight=Number.isFinite(actor.y)?actor.y:0;
  const [dx,dz]=forward(heading);
  pushBounded(fx,{type:'blood-impact',x:actor.x-dx*.12,z:actor.z-dz*.12,y:source+fxHeight,heading,seed,level,life:duration,duration},20);
  if(!(fatal||heavy&&grounded))return;
  // A grounded body lies lengthwise from its root. Let the pool spread underneath
  // the torso and beyond its nearest visible edge. Successive hits feed the pool.
  const root=forward(actor.a||0),x=actor.x-root[0]*.27,z=actor.z-root[1]*.27;
  const pool=fx.find(p=>p.type==='blood-pool'&&Math.hypot(p.x-x,p.z-z)<.94);
  if(pool){
    pool.spreadAge=Math.min(4.5,(pool.spreadAge||0)+pool.duration-pool.life);
    pool.size=Math.min(1.06,pool.size+.13);pool.life=pool.duration;return;
  }
  const length=fatal?155:108;
  pushBounded(fx,{type:'blood-pool',x,z,y:0,heading,seed,level,size:fatal?.81:.52,life:length,duration:length},10);
}
export function snapshotBloodEffects(fx,player){
  return fx.filter(p=>isBloodEffect(p)&&p.life>0&&Math.hypot(p.x-player.x,p.z-player.z)<140).slice(-30).map(p=>({...p}));
}
export function restoreBloodEffects(fx,entries){
  for(let i=fx.length-1;i>=0;i--)if(isBloodEffect(fx[i]))fx.splice(i,1);
  if(!Array.isArray(entries))return;
  for(const p of entries.slice(-30)){
    if(!p||!isBloodEffect(p)||![p.x,p.z,p.y,p.heading,p.seed,p.level,p.duration,p.life].every(Number.isFinite)||p.duration<=0||p.life<=0)continue;
    if(p.type==='blood-pool'&&!Number.isFinite(p.size))continue;
    const duration=limit(p.duration,.1,180);
    const entry={type:p.type,x:p.x,z:p.z,y:limit(p.y,0,4),heading:p.heading,seed:p.seed>>>0,
      level:limit(Math.round(p.level),1,4),duration,life:Math.min(duration,p.life)};
    if(p.type==='blood-pool'){
      entry.size=limit(p.size,.22,1.06);
      if(Number.isFinite(p.spreadAge))entry.spreadAge=limit(p.spreadAge,0,4.5);
    }
    pushBounded(fx,entry,p.type==='blood-pool'?10:20);
  }
}
function effectShape(p){
  if(shapes.has(p))return shapes.get(p);
  const r=randomSequence(p.seed),drops=[],lobes=[];
  for(let i=0,n=p.level===1?7:p.level===2?14:p.level===4?36:19;i<n;i++){
    const back=i%4===0,angle=p.heading+(r()-.5)*(back?1.6:2.05)+(back?Math.PI:0);
    const speed=(.80+r()*2.52)*(p.level===1?.62:1),[dx,dz]=forward(angle),up=.52+r()*1.17;
    drops.push({vx:dx*speed,vz:dz*speed,up,r:(.021+r()*.028)*(p.level===1?.8:1.2),angle,color:i%4});
  }
  // Interpolate the pooled edge between irregular control radii. A few broad
  // lobes read as liquid soaking outward, even from the low chase camera.
  const radii=Array.from({length:10},()=>.75+r()*.37);
  for(let i=0;i<30;i++){
    const a=-TAU*i/30,k=Math.floor(i/3),t=i%3/3,blend=t*t*(3-2*t);
    const radius=radii[k]*(1-blend)+radii[(k+1)%10]*blend;
    lobes.push([Math.cos(a)*radius,Math.sin(a)*radius]);
  }
  const shape={drops,lobes};shapes.set(p,shape);return shape;
}
const pavement=.083;
// ground() samples each vertex to keep larger stains flush with sloping roads.
export function visitBloodEffect(p,ground,emit){
  const age=p.duration-p.life;
  if((p.type==='blood-pool'?age+(p.spreadAge||0)<4.5:age<1.6)||p.life<6){drawBlood(p,ground,emit);return}
  // After liquid lands, its shape and the road underneath are fixed. Reuse the
  // projected vertices until it dries, merges or starts to fade.
  let cache=landed.get(p);
  if(!cache||cache.ground!==ground||cache.size!==p.size||cache.dry!==(age>18)){
    cache={ground,size:p.size,dry:age>18,triangles:[]};
    drawBlood(p,ground,(a,b,c,color)=>cache.triangles.push([a,b,c,color]));
    landed.set(p,cache);
  }
  for(const t of cache.triangles)emit(t[0],t[1],t[2],t[3]);
}
function drawBlood(p,ground,emit){
  const age=Math.max(0,p.duration-p.life),dry=age>18,color=dry?dried:wet;
  const fade=Math.min(1,p.life/6);if(fade<.02)return;
  const shape=effectShape(p);
  function footprint(x,z,rx,rz,angle,ring,tint,elevation){
    const ss=Math.sin(angle),cc=Math.cos(angle);
    const at=(a,b)=>{const xx=x+a*rx*cc-b*rz*ss,zz=z+a*rx*ss+b*rz*cc;return [xx,ground(xx,zz)+pavement+elevation,zz]};
    const center=at(0,0),edge=ring.map(v=>at(v[0],v[1]));
    for(let i=0;i<edge.length;i++)emit(center,edge[i],edge[(i+1)%edge.length],tint);
  }
  if(p.type==='blood-pool'){
    const scale=p.size*(.22+.78*Math.min(1,Math.sqrt((age+(p.spreadAge||0))/4.5)))*fade;
    footprint(p.x,p.z,scale,scale*.65,p.heading,shape.lobes,dry?'#50292b':'#70262b',.002);
    footprint(p.x+.022,p.z-.009,scale*.78,scale*.43,p.heading,shape.lobes,dry?'#4c2729':'#66232b',.006);
    if(!dry)footprint(p.x+.07*scale,p.z+.15*scale,scale*.27,scale*.066,p.heading,shape.lobes,'#85343b',.011);
    return;
  }
  const floor=ground(p.x,p.z);
  for(const d of shape.drops){
    const t=Math.min(age,(d.up+Math.sqrt(d.up*d.up+2*9.81*Math.max(0,p.y-pavement)))/9.81);
    const x=p.x+d.vx*t,z=p.z+d.vz*t,shown=floor+p.y+d.up*t-4.905*t*t;
    const landing=ground(x,z)+pavement;
    if(t===age&&shown>landing){
      const vy=d.up-9.81*t,speed=Math.hypot(d.vx,vy,d.vz)||1;
      const vx=d.vx/speed,uy=vy/speed,vz=d.vz/speed,w=d.r*.71;
      const sx=Math.cos(d.angle),sz=Math.sin(d.angle);
      const tip=[x-vx*w*2.25,shown-uy*w*2.25,z-vz*w*2.25],nose=[x+vx*w*.85,shown+uy*w*.85,z+vz*w*.85];
      const ring=beadRing.map(([a,b])=>[x+w*(sx*a+uy*sz*b),shown+w*(vz*sx-vx*sz)*b,z+w*(sz*a-uy*sx*b)]);
      for(let i=0;i<ring.length;i++){
        const next=ring[(i+1)%ring.length];emit(tip,ring[i],next,color[d.color]);emit(nose,next,ring[i],color[d.color]);
      }
      continue;
    }
    const radius=d.r*1.47*fade;
    footprint(x,z,radius*1.46,radius*.70,d.angle-Math.PI/2,dropletRing,color[d.color],.001+d.color*.0008);
  }
}
const beadRing=Array.from({length:5},(_,i)=>[Math.cos(TAU*i/5),Math.sin(TAU*i/5)]);
const dropletRing=[[1,0],[.25,-.82],[-.73,-.57],[-1.2,.05],[-.32,.73],[.56,.76]];

// Ray-project the wound boundary onto the outermost garment or skin surface on
// the struck bone. The same wound conforms to shirts, jackets and both mesh LODs.
function injuryMesh(mesh,mark){
  let byMark=wounds.get(mesh);
  if(!byMark){byMark=new WeakMap();wounds.set(mesh,byMark)}
  if(byMark.has(mark))return byMark.get(mark);
  const r=randomSequence(mark.seed),head=mark.region==='head',leg=mark.region==='leg';
  const bone=head?32:leg?(r()>.5?10:11):33,origin=mesh.pivots[bone],points=[],tris=[];
  const x0=origin[0],z0=origin[2]+(head?-.015:0),height=origin[1]+(head?.09:leg?-.17:.32)+(r()-.5)*(head?.036:.095);
  const radius=(head?.052:leg?.070:.095)*(mark.level===1?.72:mark.level===3?1.24:1);
  const [nx,nz]=forward(mark.angle),tx=-nz,tz=nx;
  const vertices=mesh.vertices.map(([x,y,z])=>[(x-x0)*tx+(z-z0)*tz,y-height,(x-x0)*nx+(z-z0)*nz]);
  const candidates=[];
  for(const f of mesh.faces){
    if(f.bone!==bone)continue;
    const v=f.ids.map(id=>vertices[id]);
    if(v.every(q=>q[1]<-radius*2.6)||v.every(q=>q[1]>radius*1.4)||v.every(q=>q[0]>radius*1.5)||v.every(q=>q[0]<-radius*1.5))continue;
    for(let i=1;i<v.length-1;i++)candidates.push([v[0],v[i],v[i+1]]);
  }
  function onSurface(u,h,layer){
    let out=-Infinity;
    for(const [a,b,c] of candidates){
      const bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1],den=bx*cy-by*cx;
      if(Math.abs(den)<1e-9)continue;
      const k=((u-a[0])*cy-(h-a[1])*cx)/den,l=(bx*(h-a[1])-by*(u-a[0]))/den;
      if(k>=-.0001&&l>=-.0001&&k+l<=1.0001)out=Math.max(out,a[2]+k*(b[2]-a[2])+l*(c[2]-a[2]));
    }
    if(out===-Infinity)return -1;
    out+=.005+layer*.0026;
    points.push([x0+u*tx+out*nx,height+h,z0+u*tz+out*nz,bone]);return points.length-1;
  }
  function blot(u,h,w,l,layer,col,ragged){
    const center=onSurface(u,h,layer),edge=[];
    for(let i=0;i<9;i++){
      const a=TAU*i/9,k=1+(r()-.5)*ragged;
      edge.push(onSurface(u+w*Math.cos(a)*k,h+l*Math.sin(a)*k,layer));
    }
    for(let i=0;i<edge.length;i++){
      const a=edge[i],b=edge[(i+1)%edge.length];
      if(center>=0&&a>=0&&b>=0)tris.push({ids:[center,b,a],color:col});
    }
  }
  blot(0,0,radius,radius*(head?.67:.88),0,mark.level===1?'#743b42':'#813037',.53);
  if(mark.level>1){
    blot(radius*.12,-radius*.73,radius*.16,radius*.86,1,'#77252d',.35);
    blot(-radius*.66,radius*.63,radius*.19,radius*.24,1,'#96333c',.50);
    blot(-radius*.06,radius*.08,radius*.55,radius*.37,1,'#902b34',.62);
    if(mark.shot)blot(-radius*.07,radius*.08,radius*.22,radius*.15,2,'#501d24',.45);
  }
  const result={points,tris};byMark.set(mark,result);return result;
}
export function visitActorInjuries(actor,mesh,toWorld,emit){
  if(!Array.isArray(actor.blood?.marks))return;
  for(const mark of actor.blood.marks.slice(-5)){
    if(!mark||!Number.isFinite(mark.angle)||!Number.isFinite(mark.seed))continue;
    const geometry=injuryMesh(mesh,mark),points=geometry.points.map(toWorld);
    for(const t of geometry.tris)emit(points[t.ids[0]],points[t.ids[1]],points[t.ids[2]],t.color);
  }
}
