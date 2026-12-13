import {shoreModels} from './shore-team.js';
import {earWidth} from './handset.js';
import {actorFinish} from './actor-light.js';
import {skinTag,fitBlend,parents,jointIndex} from './actor-skin.js';
import company from './studio-company.js';
import residents from './studio-residents.js';
import grips from './studio-grips.js';
import cast from './studio-actors.js';
import closeups from './studio-portraits.js';
import {studioMesh} from './studio-mesh.js';

export {castKey} from './crew-names.js';
import {drawingOutfit,patternLibrary} from './clothes.js';
export {outfits,outfitFor} from './clothes.js';
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const normal=a=>{const r=Math.hypot(...a)||1;return a.map(v=>v/r)};

// Offline skinning into the game's bind pose, once per cached garment/pose.
// Stretch only along the limb when the actor reaches a prop socket.
export function limb(a,b,lo,hi){
  const rest=sub(b,a),posed=sub(hi,lo),from=normal(rest),to=normal(posed),axis=cross(from,to);
  const c=dot(from,to),stretch=Math.hypot(...posed)/Math.hypot(...rest)-1;
  const flip=c<-.99999?normal(cross(from,Math.abs(from[0])<.85?[1,0,0]:[0,1,0])):null;
  const rotate=p=>{
    if(flip)return flip.map((v,i)=>2*dot(p,flip)*v-p[i]);
    const r=cross(axis,p),s=cross(axis,r);
    return p.map((v,i)=>v+r[i]+s[i]/(1+c));
  };
  const basis=[[1,0,0],[0,1,0],[0,0,1]].map(rotate);
  const cols=basis.map((p,i)=>p.map((v,j)=>v+from[i]*stretch*to[j]));
  const transform=v=>{
    const x=v[0]-a[0],y=v[1]-a[1],z=v[2]-a[2];
    return lo.map((p,i)=>p+cols[0][i]*x+cols[1][i]*y+cols[2][i]*z);
  };
  transform.rotation=[...basis[0],0,...basis[1],0,...basis[2],0];
  return transform;
}
// Join the collar edge of any top to the portrait. A jacket, a rash
// guard and the club shirt have different edge counts. Use every point
// exactly once around the contour, keeping shared normals and weights.
function joinCollar(neck,collar,faces,color){
  const sort=points=>Array.from(points,([id,[x,y,z]])=>({id,a:(Math.atan2(x,-z)+2*Math.PI)%(2*Math.PI)}))
    .sort((p,q)=>p.a-q.a);
  const lo=sort(collar),hi=sort(neck);
  if(!lo.length||!hi.length)return;
  let i=0,j=0;
  const emit=ids=>faces.push({ids,color,bone:33,finish:1});
  while(i<lo.length||j<hi.length){
    const a=lo[i%lo.length].id,b=hi[j%hi.length].id;
    if(i<lo.length&&(j===hi.length||(lo[i+1]?.a??7)<(hi[j+1]?.a??7)))
      emit([a,b,lo[++i%lo.length].id]);
    else emit([a,b,hi[++j%hi.length].id]);
  }
}

const texturedCurls=new Set(['Coils','Puff','Twists','Braids','Fade']);
// Use the fractional part for the fibre channel. No extra vertex
// attribute or texture unit is required, even for a mixed crowd.
export function portraitPanel(costume){
  if(!costume)return 0;
  const {face,cut}=costume;
  const panel=(company[face]||residents[face]||shoreModels?.[face])?.meta?.panel;
  return panel?panel+(texturedCurls.has(cut)?.5:0):0;
}

const bootPoint=([x,y,z],ankle)=>[x,y,z+ankle-.015];
const patterns=new WeakMap();
export function shoePattern(body){
  const source=residents[body]||shoreModels?.[body];
  let soles=patterns.get(source);
  if(soles)return soles;
  soles=[];
  for(const {bone,vertices} of studioMesh(source)){
    if(bone!==34&&bone!==35)continue;
    for(const point of vertices){
      if(point[1]<.041)soles.push([...bootPoint(point,.015),bone]);
    }
  }
  patterns.set(source,soles);
  return soles;
}

export function appendCast({p,key,costume,detail,pose,base,depth,pivots,hands,vertices,faces,occlusion}){
  const narrow=key?key==='Mara':costume.slim;
  const look=key?drawingOutfit(p.outfit):costume;
  const wheel=pose==='roadGrip'&&detail&&(key||detail!=='mid');
  const fingers=pose==='driverGrip'||pose==='roadGrip'||!detail&&pose==='fists'||pose==='armed'?'closed':'open';
  const change={
    0:([x,y,z])=>[x,y+base,z],
    33:([x,y,z])=>[x,y+base,z+depth*Math.min(1,Math.max(0,(y-.96)/.47))],
    32:([x,y,z])=>[x,y+base,z+depth]
  };
  change[37]=change[38]=change[47]=change[48]=change[49]=change[32];
  // Use the full portrait for the pivot at every distance. A change of
  // detail should never change the axes of the underlying motion.
  const portrait=key?cast[key]:company[costume.face]||residents[costume.face]||shoreModels?.[costume.face];
  let ear;
  if(pose==='phone'){
    const cut=costume&&residents[costume.cut];
    const {width,height}=portrait.meta||{};
    const widthAtEar=Math.max(earWidth(portrait),cut?earWidth(cut,width,height):0);
    ear=Math.max(.096,widthAtEar+.0058);
  }
  const [ex,ey,ez]=portrait.meta?.iris||[.031,1.638,-.107];
  pivots[47]=change[32]([-ex,ey,ez]);
  pivots[48]=change[32]([ex,ey,ez]);
  pivots[49]=change[32]([0,1.659,-.121]);
  for(let j=0;j<2;j++){
    const s=j?1:-1;
    const hip=[s*.105,.88,0],knee=[s*.116,.49,-.020],ankle=[s*.123,.122,.015];
    const shoulder=[s*(narrow?.204*.96:.227*1.08)*.86,1.414,.003];
    const elbow=[s*(narrow?.246:.271),1.158,.013],wrist=[s*(narrow?.235:.26),.916,-.032];
    change[10+j]=limb(hip,knee,pivots[10+j],pivots[14+j]);
    change[14+j]=limb(knee,ankle,pivots[14+j],pivots[34+j]);
    change[34+j]=v=>bootPoint(v,pivots[34+j][2]);
    change[12+j]=limb(shoulder,elbow,pivots[12+j],pivots[16+j]);
    const socket=hands[j?'right':'left'],forearm=change[16+j]=limb(elbow,wrist,pivots[16+j],socket);
    // A prop may stretch the forearm in a fitted pose. The hand itself
    // follows the same rotation but keeps its authored size.
    const r=forearm.rotation;
    const hand=point=>{
      const [x,y,z]=sub(point,wrist);
      return socket.map((v,i)=>v+x*r[i]+y*r[4+i]+z*r[8+i]);
    };
    hand.rotation=r;
    for(let id=39+j;id<=46;id+=2)change[id]=hand;
    const marker=(x,y,z)=>hand([wrist[0]+s*x,wrist[1]-y,wrist[2]+z]);
    pivots[39+j]=marker(0,0,0);
    pivots[41+j]=marker(.004,.075,-.008);
    pivots[43+j]=marker(.004,.109,-.008);
    pivots[45+j]=marker(-.006,.027,-.019);
  }
  const fitNeck=detail===true&&(key||portrait?.meta?.neck)&&!p.headDestroyed;
  const throatTone=fitNeck&&(key?cast[key].palette.skin:costume.colors.skin);
  const neck=fitNeck&&new Map(),collar=fitNeck&&new Map();
  const bends={},seams=new Map();
  function skin(part,i){
    const source=part.vertices[i],w=part.weights[i],id=part.bone;
    if(!w)return [...change[id](source),id];
    const child=w<0?id:id===16||id===17?id+23:id===41||id===42?id+2:id+4;
    const parent=parents[jointIndex[child]];
    const t=w<0?128+w:w,tag=skinTag(parent,child,t);
    const transform=bends[child]??(bends[child]=fitBlend(change[parent],change[child]));
    return [...transform(source,t/128),id,tag];
  }
  function apply(model,fit=null,hand=false,extra=false,zone=null){
    // The club uniform comes from a full figure. Use the lead’s own
    // palette on exposed skin and keep their articulated hands.
    const tone=zone?{skin:cast[key].palette.skin,shade:cast[key].palette.shade}:null;
    const top={...model.palette,...tone,...look.colors};
    const bottom=key?{...model.palette,...tone,...look.trousers}:top;
    if(zone)bottom.inset=bottom.wash;
    const shoes=key?{...model.palette,...look.footwear}:top;
    for(const part of studioMesh(model)){
      const {bone,variants:style}=part;
      if(key&&detail===true&&!extra&&!hand&&bone===32)continue;
      const leg=bone===0||bone===10||bone===11||bone===14||bone===15;
      const foot=bone===34||bone===35;
      if(zone&&(style!=='all'||foot||bone>=39||leg!==(zone==='Board')))continue;
      if(key&&!extra&&!hand){
        if(leg&&look.bottom||foot&&look.shoe||bone===33&&look.top)continue;
        if(look.top&&bone>=12&&bone<=17&&!leg){
          // A camp shirt uses the existing rolled shoulder. The jersey
          // supplies a bare shoulder. Keep the fitted forearm and hands
          // under the three long sleeves, but leave off the watch.
          if((bone===12||bone===13)&&style==='all'&&look.top!=='Camp')continue;
          // The surf cuff owns the complete run from the elbow to
          // the shared palm loop. Do not pull bare skin through it.
          if(look.top==='Relay'&&!detail&&(bone===16||bone===17))continue;
          if((look.top==='Rash'||look.top==='Relay')&&style==='all'&&part.faces[0].slot==='skin'&&
              (detail||part.vertices.some(v=>v[1]>1)))continue;
          const short=look.top==='Hoops'||look.top==='Camp';
          if(!short&&part.faces[0].slot==='watch')continue;
          if(style!=='all'&&style!==fingers&&!(short&&style==='tee'))continue;
        }else if(style!=='all'&&style!==fingers&&style!==look.layer)continue;
      }else if(extra){
        if(style==='waist'&&look.top==='Blazer')continue;
      }else if(style!=='all'&&style!==fingers&&!(key?style===look.layer:costume.layers.includes(style)))continue;
      const colors=leg?bottom:foot?shoes:top;
      if(wheel&&!hand&&bone>=39&&bone<=46)continue;
      if(p.headDestroyed&&(bone===32||bone===37||bone===38||bone>=47))continue;
      if(part.weights){
        // Weld the two exported halves along their shared weighted ring.
        // Their normals then see both sides of the fold in the rest pose.
        const slots=part.vertices.map((point,i)=>{
          const v=skin(part,i);
          const mark=Math.abs(part.weights[i])===64?v[4]+'/'+point.join(','):null;
          if(mark&&seams.has(mark))return seams.get(mark);
          const id=vertices.push(v)-1;
          if(mark)seams.set(mark,id);
          if(fitNeck&&bone===32&&part.weights[i]===-127)neck.set(id,point);
          if(part.occlusion)occlusion[id]=part.occlusion[i];
          return id;
        });
        for(const {slot,ids} of part.faces)faces.push({ids:ids.map(i=>slots[i]),color:colors[slot]||slot,bone,finish:actorFinish(slot)});
        continue;
      }
      const start=vertices.length,transform=change[bone];
      if(part.occlusion)for(let i=0;i<part.vertices.length;i++)occlusion[start+i]=part.occlusion[i];
      for(const v of part.vertices)vertices.push([...transform(fit?fit(v):v),bone]);
      for(const {slot,ids} of part.faces){
        const throat=fitNeck&&bone===33&&slot==='shade';
        if(throat&&ids.some(i=>part.vertices[i][1]>1.50)){
          for(const i of ids)if(part.vertices[i][1]<1.50)collar.set(start+i,part.vertices[i]);
          continue;
        }
        const color=throat?throatTone:colors[slot]||slot;
        faces.push({ids:ids.map(i=>start+i),color,bone,finish:actorFinish(slot)});
      }
    }
  }
  const suffix=detail==='mid'?'Md':detail?'':'Lo';
  apply(key?cast[key+(detail?'':'Lo')]:residents[costume.body+suffix]||shoreModels?.[costume.body+suffix]);
  if(key&&detail===true)apply(closeups[key],null,false,true);
  if(wheel)apply(grips[narrow?'Mara':'Ellis'],null,true);
  if(key){
    if(look.patterns){
      for(const cut of [look.top,look.bottom,look.shoe,detail&&look.eyes]){
        if(cut==='Relay'||cut==='Board'){
          apply(shoreModels['Relay'+(narrow?'Slim':'Wide')+(detail?'':'Lo')],null,false,true,cut);
        }else if(cut)apply(patternLibrary[key+cut+(detail?'':'Lo')],null,false,true);
      }
    }
    if(fitNeck)joinCollar(neck,collar,faces,cast[key].palette.skin);
    return ear;
  }
  const head=company[costume.face+suffix]||residents[costume.face+suffix]||shoreModels?.[costume.face+suffix];
  apply(head);
  if(fitNeck)joinCollar(neck,collar,faces,throatTone);
  // Fit every cut and spectacle frame to the corresponding sculpt. All
  // take the head transform, including when the rider is leaning forward.
  const {width,height}=head.meta;
  const fit=([x,y,z])=>[x*width,1.518+(y-1.518)*height,z];
  apply(residents[costume.cut+suffix]||shoreModels?.[costume.cut+suffix],fit);
  if(detail&&costume.frame)apply(residents[costume.frame+suffix],fit);
  return ear;
}
