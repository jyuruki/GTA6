import {marinePanel,landingDoors} from './passage-fittings.js';
// Real metre distances along the bridges, corridors and vertical connections
// between the two doors. A saved distance reconstructs the identical world pose.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function measurePassage(points){
 const spans=[],points3=[];let length=0;
 for(const p of points){
   if(![p.x,p.y,p.z].every(Number.isFinite))throw Error('Invalid passage coordinates');
   const prev=points3.at(-1);
   if(prev){
     const dx=p.x-prev.x,dy=p.y-prev.y,dz=p.z-prev.z,horizontal=Math.hypot(dx,dz),run=Math.hypot(horizontal,dy);
     if(run<.015)continue;
     spans.push({prev,end:p,start:length,length:run,horizontal,dy,a:horizontal>.02?Math.atan2(dx,-dz):null});
     length+=run;
   }
   points3.push(p);
 }
 return {points:points3,spans,length,at(s){
   const d=clamp(s,0,length),span=spans.find(v=>d<v.start+v.length)||spans.at(-1);
   if(!span)return {...points3[0],a:0};
   const f=clamp((d-span.start)/span.length,0,1),p=span.prev,q=span.end;
   return {x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f,z:p.z+(q.z-p.z)*f,a:span.a??0,span};
 }};
}
export function passageScene(g,walk,kind,atlas){
 const base=walk.points[0],enclosed=kind!=='zoo',marine=kind==='aquarium',rail=marine?'#9bbbc0':'#9faba3';
 const col=marine?'#526c70':enclosed?'#aa9e86':'#ad9871';
 const chunks=[],doors=[];
 const vertical=span=>span&&span.horizontal<.05&&Math.abs(span.dy)>.1;
 const addChunk=(p,start)=>chunks.push({x:p.x-base.x,y:p.y-base.y,z:p.z-base.z,faces:g.faces.slice(start)});
 let prevHeading=walk.spans.find(s=>s.a!==null)?.a||0;
 for(const [j,span] of walk.spans.entries()){
   const a=span.a??prevHeading;prevHeading=a;
   const cs=Math.cos(a),sn=Math.sin(a),steps=Math.max(1,Math.ceil(span.length/8));
   if(vertical(span))continue;
   const frame=(p,heading)=>{
     const c=Math.cos(heading),s=Math.sin(heading);
     return (u,y,v)=>[p.x-base.x+u*c+v*s,p.y-base.y+y,p.z-base.z+u*s-v*c];
   };
   for(const end of [0,1]){
     const lift=walk.spans[j+(end?1:-1)];if(!vertical(lift))continue;
     const p=end?span.end:span.prev,start=g.faces.length;
     doors.push(landingDoors(g,frame(p,a+(end?Math.PI:0)),end?lift.dy>0:lift.dy<0));
     addChunk(p,start);
   }
   for(let i=0;i<steps;i++){
     const p=walk.at(span.start+span.length*i/steps),q=walk.at(span.start+span.length*(i+1)/steps);
     const at=(b,l,h)=>[b.x-base.x+l*cs,b.y-base.y+h,b.z-base.z+l*sn];
     const start=g.faces.length;
     const floor=[at(p,-1.75,0),at(q,-1.75,0),at(q,1.75,0),at(p,1.75,0)];
     g.face(floor,i%2?col:marine?'#52696b':enclosed?'#a99d89':'#a58f6b');
     if(enclosed)g.face(floor.map(([x,y,z])=>[x,y+3.5,z]),marine?'#273d49':'#d4d0bf');
     for(const side of [-1,1]){
       const k=side*1.78;
       g.face([at(p,k,.02),at(p,k,.82),at(q,k,.82),at(q,k,.02)],marine?'#32616b':'#8e968e');
       g.face([at(p,k,.82),at(p,k,.90),at(q,k,.90),at(q,k,.82)],rail);
       if(enclosed){
         g.face([at(p,k,.90),at(p,k,3.5),at(q,k,3.5),at(q,k,.90)],marine?'#406777':'#aabeb9');
         const m=at(p,k-.025*side,2.8);g.box(m[0],m[1],m[2],.27,.14,.26,'#ffe8ba',{emit:true});
       }
     }
     const mid={x:(p.x+q.x)/2,y:(p.y+q.y)/2,z:(p.z+q.z)/2};
     if(marine&&span.horizontal>=22){
       // Anchor the exhibits to the physical corridor; the return trip sees
       // the same porthole on the same wall and the artwork stays upright.
       const forward=span.prev.x<span.end.x||span.prev.x===span.end.x&&span.prev.z<span.end.z;
       const n=forward?i:steps-1-i;
       if(n%2===1){
         const k=Math.floor(n/2),salt=Math.abs(Math.floor(Math.min(p.x,q.x)/30)+Math.floor(Math.min(p.z,q.z)/37));
         marinePanel(g,frame(mid,forward?a:a+Math.PI),k%2?1:-1,(k+salt)%4,k%3===1,atlas);
       }
     }
     addChunk(mid,start);
   }
 }
 // The lift car follows the same vertical shaft measured by the world map.
 let last='';
 const scene={...g,venueScene:true,passage:true,viewDistance:69,sky:marine?'aquarium':enclosed?'interior':'zoo',bounds:[-1e4,1e4,-1e4,1e4],spawn:{x:0,z:0,a:0},gates:[],tour:[],
   animate(t,p){
     if(!p)return;
     for(const update of doors)update(p);
     const x=Math.floor(p.x/12),z=Math.floor(p.z/12),y=Math.floor((p.floorY||0)/3),key=x+','+y+','+z;
     if(key===last)return;last=key;
     const cx=x*12+6,cz=z*12+6,cy=y*3+1.5;
     scene.faces=chunks.filter(c=>Math.abs(c.y-cy)<8&&Math.hypot(c.x-cx,c.z-cz)<86).flatMap(c=>c.faces);
   }};
 return scene;
}
