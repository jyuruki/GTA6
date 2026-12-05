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
// The connector is fixed to the two surveyed doors. Approaching the first
// door from an angle never changes the shape of its walls or garden rails.
export function passageScene(g,base,points,kind){
 const park=kind==='zoo',marine=kind==='aquarium';
 const [a,b]=points,dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
 const at=(p,side,y)=>[p.x-base.x-side*dz/length,p.y-base.y+y,p.z-base.z+side*dx/length];
 const panel=(side,low,high,color)=>g.face([at(a,side,low),at(b,side,low),at(b,side,high),at(a,side,high)],color);
 const r=1.8,floor=[at(a,-r,0),at(b,-r,0),at(b,r,0),at(a,r,0)];
 g.face(floor,park?'#c5b18e':marine?'#526c70':'#b6ad98');
 if(!park)g.face(floor.map(([x,y,z])=>[x,y+3.48,z]),marine?'#273d49':'#d8d5c8');
 for(const side of [-r,r]){
   if(park){
     for(const y of [.50,.99])panel(side,y,y+.12,'#99805b');
   }else{
     panel(side,0,.89,marine?'#34616b':'#81998c');
     panel(side,.89,3.48,marine?'#416d79':'#b7c5b9');
     panel(side*.994,.85,.94,marine?'#a0cbd0':'#8d7863');
   }
 }
 return {...g,venueScene:true,passage:true,sky:park?'zoo':marine?'aquarium':'interior'};
}
