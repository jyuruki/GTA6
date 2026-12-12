// The survey stays authoritative. Local +Z points toward the front door,
// and kit widths/depths refer to the original 14 by 12 metre plot.
import streets from './studio-boulevard.js';
import shops from './studio-arcade.js';
import stations from './studio-stations.js';
import {studioMesh} from './studio-mesh.js';

const blocks={...streets,...shops,...stations};
const city=['#d5be9b','#abbfc3','#c3b3a3','#d6d2c1','#cead91','#afc7ba'];
const seaside=['#f1b49e','#a7cbbb','#edd2a4','#a3bcc9','#c2b4ce','#e99fa1'];
const forest=['#987051','#ac805e','#af7752','#bca17d','#916647','#ae9270'];
const shipyard=['#b9896f','#8daaa5','#adac97','#a6a2a4','#939ea1','#b6b7a4'];
const accents=['#397c78','#ba5942','#526883','#947046','#568361','#c17739'];
const neon=['#65b8aa','#ffc17d','#dc7f76','#edd6a4','#ec9785','#73bdc3'];
const floorY=3.3,pitch=3.2;
const tint=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
const wallColors=new Map();
function rgb(hex){
  if(!wallColors.has(hex))wallColors.set(hex,tint(hex));
  return wallColors.get(hex);
}
export function townDesign({district,h,variant:i}){
  if(district==='airfield')return i%2?'Crosswind':'Zephyr';
  if(district==='gellhorn'||district==='ambrosia')return i%3===0?'Loom':'Freight';
  if(district==='keys'||district==='marsh')return 'Tern';
  if(district==='upland')return h<5.84?'Cypress':'Juniper';
  if(h<5.84)return i%2?'Olea':'Laurel';
  if(district==='downtown'&&h>13)return i%2?'Mariner':'Meridian';
  if(district==='beach'||h>14)return i%2?'Breakwater':'Crescent';
  return i%2?'Alameda':'Houseboat';
}
export function streetDesign(b){
  const j=Math.floor(b.variant/2)%2;
  if(b.tower)return j?'Mariner':'Meridian';
  if(b.style==='deco')return j?'Crescent':'Breakwater';
  if(b.style==='office')return j?'Houseboat':'Mariner';
  if(b.style==='port')return b.back?(j?'Loom':'Freight'):'Houseboat';
  return j?'Alameda':'Houseboat';
}

export function buildingAt(b,design,open=false){
  const src=blocks[design],{height,levels,fitting,width=14,depth=12}=src.meta;
  const {w,d,x,z,h,a=0,variant=0,baseY=0}=b;
  const style=b.district||b.style;
  const colorway=style==='upland'?forest:style==='airfield'||style==='port'||
    style==='gellhorn'||style==='ambrosia'?shipyard:
    ['beach','keys','marsh','deco','market'].includes(style)?seaside:city;
  const paint=b.paint||colorway[variant%colorway.length];
  const band=b.band||(colorway===seaside?neon:accents)[(variant*5+Math.floor(variant/3))%6];
  const n=levels?Math.max(1,Math.round((h-floorY)/pitch)):0;
  const storey=n?(h-floorY)/n:0;
  // Fixed bands above the cornice or below the lintel do not stretch.
  const station=fitting==='station';
  const bottom=baseY-(fitting==='portal'?1.26:station?.81:.5);
  const top=baseY+h+(design==='Meridian'?7.2:fitting&&design!=='Sidewalk'?1:3.54);
  const r=Math.hypot(w*.56,d*.71)+(design==='Sidewalk'||fitting==='plaque'?1.11:station?.68:0);
  const seed=(Math.round(x*.38+z*.63)%821+821)%821;
  const root=new Float32Array([x,baseY,z,h-height,Math.cos(a),Math.sin(a),w/width,d/depth,...rgb(paint),fitting==='portal'?-1:n,...rgb(band),seed]);
  return {design,open,root,n,storey,r,top,bottom,eaves:baseY+h,fitting,mid:(bottom+top)/2,radius:Math.hypot(r,(top-bottom)/2)};
}

export function townBuilding(b){
  const pier=b.district==='marsh'||b.district==='keys';
  // Plots were laid out with +X facing away from the road.
  return buildingAt({...b,w:b.d,d:b.w,a:b.a+Math.PI/2,h:b.h+(pier?1.6:0)},townDesign(b));
}

export function buildingLevel(site,x,y,z){
  const r=site.root;
  const d2=(x-r[0])**2+Math.max(0,r[1]-y,y-site.top)**2+(z-r[2])**2;
  if(site.fitting==='ties'){
    if(y<r[1]||d2>93**2)return 3;
    return d2<24**2?0:d2<52**2?1:2;
  }
  if(site.fitting==='stock'||site.fitting==='merch'){
    if(d2>(site.r+(site.fitting==='merch'?34:46))**2)return 3;
    return d2<(site.r+16)**2?0:d2<(site.r+27)**2?1:2;
  }
  if(site.fitting==='plaque'){
    if(d2>165*165)return 3;
    return d2<61*61?0:d2<108*108?1:2;
  }
  // A few metres of hysteresis keep rails and shutters from switching
  // repeatedly when the player idles or pans at a level boundary.
  const level=site.level;
  return site.level=d2<(site.r+(level===0?49:43))**2?0:
    d2<(site.r+(level===1?151:136))**2?1:2;
}

// Shared material IDs for the dedicated facade shader. A tint is applied
// before lighting so that glass, painted rails and roof tile stay independent.
const types={paint:1,render:1,mirror:2,glass:2,glaze:3,shop:4,porch:5,dusk:6,neon:6,
  grate:7,siding:8,zinc:9,tile:10,slate:11,stone:12,brick:13,wood:14,darkwood:14,lightwood:14,oak:14,inside:15,terrazzo:16,pressed:17};
const pigment={paint:1,render:1,shadow:1,siding:1,zinc:1,band:2,accent:2,cap:2};
const multiply={render:.92,shadow:.68,accent:.58,zinc:.87};
const templates=new Map();
function compile(site,lod,tier){
  const src=blocks[site.design],{height,start}=src.meta,faces=[];
  const bottom=tier?floorY:start,span=tier?pitch:height-bottom;
  for(const part of studioMesh(src)){
    if(part.bone<lod||tier!==(part.variants==='tier')||part.variants==='lobby'&&site.open)continue;
    const points=part.vertices.map(([x,y,z])=>[x,y,z,Math.max(0,Math.min(1,(y-bottom)/span))]);
    for(const {ids,slot} of part.faces){
      const v=ids.map(i=>points[i]);
      const [p,q,r]=v;
      const a=q[0]-p[0],b=q[1]-p[1],c=q[2]-p[2],x=r[0]-p[0],y=r[1]-p[1],z=r[2]-p[2];
      const nx=b*z-c*y,ny=c*x-a*z,nz=a*y-b*x,len=Math.hypot(nx,ny,nz);
      if(len<1e-7)continue;
      const type=types[slot]||0,ink=pigment[slot]||0,k=multiply[slot]||1;
      const color=ink?[k,k,k]:rgb(src.palette[slot]);
      const normal=[nx/len,ny/len,nz/len];
      let uv;
      if(type>=2&&type<=5){
        const u=v.map(t=>(t[0]*nz-t[2]*nx)/len),alt=v.map(t=>t[1]);
        const left=Math.min(...u),foot=Math.min(...alt),width=Math.max(...u)-left,h=Math.max(...alt)-foot;
        // Horizontal and end caps do not carry a window grid.
        if(width>.01&&h>.01){
          const bays=Math.max(1,Math.round(width/(type===3?2.61:type===5?2.4:1.84)));
          uv=v.map((_,i)=>[(u[i]-left)*bays/width,(alt[i]-foot)/h]);
        }
      }
      faces.push({v,normal,ink,color,type,uv});
    }
  }
  return faces;
}
export function buildingMesh(site,lod,tier=false){
  const id=site.design+':'+lod+(tier?'T':site.open?'U':'B');
  if(!templates.has(id))templates.set(id,compile(site,lod,tier));
  return templates.get(id);
}

// Fixed end pieces preserve the 24 cm wall and the 2.10 m opening.
// Only the span between the door jamb and the corner post changes width.
export function portalAxis(u,scale,extent=7,start=1.3,end=6.66){
  const f=Math.min(1,Math.max(0,(Math.abs(u)-start)/(end-start)));
  return u+Math.sign(u)*f*extent*(scale-1);
}

// Canvas and WebGL use the same fitted elevations. The fallback samples
// coarser glass bays independently and lets the normal street lights operate.
export function drawBuildingMesh(g,site,lod){
  const root=site.root;
  const [x,y,z,dh,c,s,sx,sz]=root;
  function emit(faces,by,stretch){
    for(const f of faces){
      const {v,ink,color,type}=f;
      const points=v.map(([u,h,w,t])=>{
        const dx=site.fitting==='portal'?portalAxis(u,sx,7,1.3,6.66):u*sx;
        const dz=site.fitting==='portal'?portalAxis(w,sz,6,0,4.5):w*sz;
        return [x+dx*c-dz*s,by+h+t*stretch,z+dx*s+dz*c];
      });
      const col=ink?color.map((q,i)=>q*root[(ink===1?8:12)+i]):color;
      const id=col.map(v=>Math.round(255*v).toString(16).padStart(2,'0')).join('');
      const mat=type===6?15:type>=2&&type<=5?14:0;
      if(mat===14&&lod<2&&f.uv&&points.length===4){
        const bottom=points.findIndex((p,i)=>f.uv[i][0]===0&&f.uv[i][1]===0);
        const across=points.findIndex((p,i)=>f.uv[i][0]>0&&f.uv[i][1]===0);
        const up=points.findIndex((p,i)=>f.uv[i][0]===0&&f.uv[i][1]>0);
        if(bottom>=0&&across>=0&&up>=0){
          const p=points[bottom],q=points[across],r=points[up];
          const n=Math.max(1,Math.round(f.uv[across][0])),m=type<4?Math.max(1,site.n):1;
          const at=(i,j)=>[p[0]+(q[0]-p[0])*i/n,p[1]+(r[1]-p[1])*j/m,p[2]+(q[2]-p[2])*i/n];
          for(let i=0;i<n;i++)for(let j=0;j<m;j++){
            g.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),'#'+id,mat);
          }
          continue;
        }
      }
      if(points.length===3)g.tri(...points,'#'+id,mat);
      else g.quad(...points,'#'+id,mat);
    }
  }
  emit(buildingMesh(site,lod),y,dh);
  if(lod<2&&site.n){
    const floor=buildingMesh(site,lod,true);
    for(let j=0;j<site.n;j++)emit(floor,y+j*site.storey,site.storey-pitch);
  }
}
