// Shared between the shopfront and the delivery truck. Keep the
// stained-glass meshes out of the opening drive on smaller devices.
import {frontagePoint} from './frontage-interior.js';
import {studioMesh,panelShading} from './studio-mesh.js';

let pending;
export let glassKit;
export function loadGlass(){
  return pending??(pending=import('./studio-glazier.js').then(({default:kit})=>{
    glassKit=kit;return true;
  }).catch(()=>false));
}
if(typeof document==='undefined'&&!await loadGlass())throw Error('Missing glazier library');

// The pane, supports and lashings are clamped together. A damaged
// bumper must never bend the glass independently of its lead seams.
export const RIGID_LOAD=211;
export const glassTruck=v=>v?.style==='van'&&(v.livery==='sunrise'||v.livery==='glazier');
export function glassVersion(v){
  if(!glassTruck(v)||glassKit)return '';
  void loadGlass();
  return '/loading';
}

// Rotate the pane and its faceted normals by the same two angles used
// by the Blender rack. Place it only once per detail level.
const fitted=new WeakMap();
export function onRack(source){
  if(fitted.has(source))return fitted.get(source);
  const {heading,tilt,base,center}=glassKit.Carrier.meta,h=source.meta.height;
  const a=Math.cos(heading),b=Math.sin(heading),c=Math.cos(tilt),s=Math.sin(tilt);
  const parts=studioMesh(source).map(p=>({...p,vertices:p.vertices.map(([x,y,z])=>{
    const u=c*z+s*(y-h*.5);
    return [a*x-b*u,base+c*y-s*z,center+b*x+a*u];
  })}));
  fitted.set(source,parts);
  return parts;
}

export function carryGlass(g,loaded,far){
  const suffix=far?'Lo':'';
  function emit(model,parts){
    for(const part of parts){
      if(part.variants==='transit'&&!loaded)continue;
      const p=part.vertices;
      for(const {ids,slot,n,corners} of panelShading(part)){
        for(let i=2;i<ids.length;i++)
          g.tri(p[ids[0]],p[ids[i-1]],p[ids[i]],model.palette[slot],RIGID_LOAD,n,[corners[0],corners[i-1],corners[i]]);
      }
    }
  }
  const rack=glassKit['Carrier'+suffix],window=glassKit['Sunrise'+suffix];
  emit(rack,studioMesh(rack));
  if(loaded)emit(window,onRack(window));
}

// For the centre of the street portal use the actual width of the
// corresponding 14 m Blender template. Avoid the side with a planter.
export function ambrosiaWindow(world,district,roadAt){
  let b,nearest=128**2;
  if(world.kind==='state')for(const room of world.frontageInteriors||[]){
    if(room.style!=='market'||room.w<10.1)continue;
    const d=(room.x-district.x)**2+(room.z-district.z)**2;
    if(d<nearest){b=room;nearest=d}
  }
  let point;
  if(b){
    const side=b.variant%5===0&&b.variant%2===0?-1:1;
    const u=side*4.025*b.w/14,v=b.d*.5+.107*b.d/12+.046;
    point={...frontagePoint(b,u,v),y:b.baseY+.697,a:b.a+Math.PI,shop:b.id};
  }else if(world.kind==='campaign'){
    // Right-hand display, Allied Crystal mill on the compact map.
    point={x:-162.27,y:.682,z:-186.86,a:Math.PI};
  }else point={x:district.x,y:.68,z:district.z,a:Math.PI};
  point.name='Rosa’s sunrise window';
  point.road={...roadAt(point),name:'Ambrosia · '+point.name};
  return point;
}

// A mounted window has a second face inside the shop. Its cames are
// the same solid backing as the front, with a 13 mm inset from the
// rearmost surface of the glass into the bronze frame.
export function mountedGlass(g,far=false){
  const model=far?glassKit.SunriseLo:glassKit.Sunrise;
  const [frame,tiles]=studioMesh(model);
  for(const part of [frame,tiles]){
    const p=part.vertices;
    const back=part===tiles?p.map(([x,y,z])=>[x,y,.015-z]):null;
    for(const {ids,slot,n} of panelShading(part)){
      const paint=model.palette[slot];
      const light=part===tiles&&n[2]<-.99;
      for(let i=2;i<ids.length;i++){
        const a=ids[0],b=ids[i-1],c=ids[i];
        g.tri(p[a],p[b],p[c],paint,light?15:0,n);
        if(light)g.tri(back[c],back[b],back[a],paint,15,[0,0,1]);
      }
    }
  }
  return g;
}

// The two thresholds stop the glass changing detail with every slight
// camera movement. Leave the library unloaded on a distant saved game.
const small=new WeakSet();
export function windowDetail(site,eye){
  const d2=(site.x-eye[0])**2+(site.y+.984-eye[1])**2+(site.z-eye[2])**2;
  if(d2>156**2)return 0;
  if(!glassKit){void loadGlass();return 0}
  if(d2>(small.has(site)?31:39)**2){small.add(site);return 1}
  small.delete(site);
  return 2;
}

const installed=new WeakMap();
export function projectWindow(site,level,emit){
  let pieces=installed.get(site);
  if(!pieces){pieces=[];installed.set(site,pieces)}
  if(!pieces[level]){
    const c=Math.cos(site.a),s=Math.sin(site.a),faces=[];
    const world=([x,y,z])=>[site.x+c*x-s*z,site.y+y,site.z+s*x+c*z];
    mountedGlass({tri(a,b,c,col,mat){
      faces.push([[world(a),world(b),world(c)],col,mat]);
    }},level===1);
    pieces[level]=faces;
  }
  for(const [pts,col,mat] of pieces[level])emit(pts,col,mat);
}
