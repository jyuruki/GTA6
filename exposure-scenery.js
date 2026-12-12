import props from './studio-supper.js';
import {studioMesh} from './studio-mesh.js';

// Portable scenery stands at the side of the marked crew member. Survey both
// ends of the stand and its feet so the board never floats across a waterfront.
export function surveyStage(world,spatial,contact){
  if(!contact?.road)return null;
  const dx=contact.road.x-contact.x,dz=contact.road.z-contact.z,len=Math.hypot(dx,dz);
  if(len<.1)return null;
  const fx=dx/len,fz=dz/len,heightAt=world.heightAt||(()=>0),ground=world.terrain||world.ground;
  for(const back of [.25,1.15,2.25])for(const slide of [3.2,-3.2,4.6,-4.6,6,-6]){
    const x=contact.x+fz*slide-fx*back,z=contact.z-fx*slide-fz*back,base=heightAt(x,z);
    let clear=true;
    for(const side of [-1.65,-.85,0,.85,1.65])for(const depth of [-.42,.42]){
      const px=x+fz*side+fx*depth,pz=z-fx*side+fz*depth;
      if(ground(px,pz)==='water'||spatial.hit({x:px,z:pz},.23)||Math.abs(heightAt(px,pz)-base)>.32)clear=false;
    }
    if(clear)return {x,z,a:Math.atan2(-fx,fz)};
  }
  return null;
}
const models=new Map();
const types={'gala-screen':'screen','palace-windows':'palace','film-projector':'projector','mae-chair':'chair'};
export const isExposureSet=item=>!!item&&Object.hasOwn(types,item.type);
export function exposureMesh(type,frame=0){
  const key=type+'/'+frame;
  if(models.has(key))return models.get(key);
  const faces=[],name=types[type],source=props[name];
  for(const {bone,vertices,faces:parts} of studioMesh(source)){
    if(bone&&((name==='palace'&&bone>frame)||(name==='screen'&&!frame)))continue;
    let points=vertices;
    if(name==='screen'&&bone===2){
      points=vertices.map(([x,y,z])=>[x-.22+(frame-1)*.048,y,z]);
    }
    if(name==='projector'&&bone){
      // Six identical spokes. An eight-frame turn reuses just one sixth of a revolution.
      const a=frame*Math.PI/24,c=Math.cos(a),s=Math.sin(a),cx=bone===1?-.23:.23;
      points=vertices.map(([x,y,z])=>[cx+(x-cx)*c-(y-1.322)*s,1.322+(y-1.322)*c+(x-cx)*s,z]);
    }
    for(const {ids,slot} of parts)faces.push({points:ids.map(i=>points[i]),color:source.palette[slot]});
  }
  models.set(key,faces);return faces;
}

// Keep the hardware off the carriageway, clear of the meeting spot and above
// the paving. On narrow parcels the fabric screen takes priority over props.
export function projectionSite(world,spatial,contact){
  const board=surveyStage(world,spatial,contact);
  if(!board)return [];
  const c=Math.cos(board.a),s=Math.sin(board.a),items=[];
  // Story contacts stand 2.1 m behind the curb. A rendered road can have
  // land as the underlying terrain, so test the actual curb line as well.
  const curb=2.1+(board.x-contact.x)*s-(board.z-contact.z)*c;
  const floor=(x,z)=>world.heightAt?.(x,z)||0;
  const height=(x,z)=>(world.walkHeightAt?.(x,z)??floor(x,z))-floor(x,z);
  items.push({...board,type:'gala-screen',y:height(board.x,board.z)});
  function place(type,width,depths,shifts){
    for(const along of depths)for(const across of shifts){
      if(along+width+.08>curb)continue;
      const x=board.x+across*c-along*s,z=board.z+across*s+along*c;
      const g=world.ground(x,z);
      if(g==='water'||g==='road'||spatial.hit({x,z},width))continue;
      if(Math.hypot(contact.x-x,contact.z-z)<1.16)continue;
      if(items.some(p=>Math.hypot(p.x-x,p.z-z)<1.13))continue;
      if([0,1,2,3].some(i=>{
        const px=x+width*Math.cos(i*Math.PI/2),pz=z+width*Math.sin(i*Math.PI/2);
        return Math.abs(floor(px,pz)+height(px,pz)-floor(x,z)-height(x,z))>.13;
      }))continue;
      const a=Math.atan2(board.z-z,board.x-x)+(type==='mae-chair'?Math.PI/2:0);
      items.push({x,z,a,type,y:height(x,z)});return;
    }
  }
  place('film-projector',.55,[2.81,2.23,1.62,1.29],[0,-.71,.71,-1.3,1.3]);
  place('mae-chair',.34,[1.53,1.15,2.03,2.76],[-.77,.77,-1.4,1.4,0]);
  return items;
}
