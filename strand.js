import {bed,profile} from './studio-strand.js';

// X is offset from the map origin. The survey uses millimetres and
// regularly spaced cross sections. The crest and shore vary by row.
const {x:origin,z:top,n,width,step}=profile,bottom=top+step*(n-1),east=5960;
const data=Uint8Array.from(atob(bed),c=>c.charCodeAt(0));
const view=new DataView(data.buffer);
const at=(i,j)=>j*width+i;
function xAt(k){
  // Retain the two exact chart intersections. Rounding them to the
  // nearest millimetre would introduce a tiny closing face at each end.
  if(k>=width-2&&k<width)return origin+profile.caps[0];
  if(k>=n*width-2)return origin+profile.caps[1];
  return origin+(view.getUint16(k*8,true)+data[k*8+2]*65536)*.001;
}
const yAt=k=>view.getInt16(k*8+3,true)*.001;
const row=z=>Math.max(0,Math.min(n-2,Math.floor((z-top)/step)));
const lerp=(k,f)=>xAt(k)+(xAt(k+width)-xAt(k))*f;

function line(z,col){
  const j=row(z),f=Math.max(0,Math.min(1,(z-top)/step-j));
  return lerp(at(col,j),f);
}

export function waterline(z){return line(z,width-2)}
export function promenade(z){return line(z,0)}
export function shoreZone(x,z){
  return x>=origin&&x<=east&&z>=top&&z<=bottom&&x>=promenade(z);
}

export function shoreCover(x,z){
  if(shoreZone(x,z))return x<=waterline(z)?'sand':'water';
}

export function shoreHeight(x,z,sample){
  if(!shoreZone(x,z)||x>waterline(z))return;
  const j=row(z),v=(z-top)/step-j;
  let low=0,high=width-2;
  while(high-low>1){
    const mid=(low+high)>>1;
    if(x<lerp(at(mid,j),v))high=mid;else low=mid;
  }
  // Cuts are trapezoids, with the shared diagonal from the landward
  // point of the first row to the seaward point of the next row.
  const a=at(low,j),b=a+width,c=b+1,d=a+1;
  const diagonal=xAt(a)*(1-v)+xAt(c)*v;
  const height=yAt(a)*(1-v)+yAt(c)*v;
  const slope=x<diagonal?(yAt(c)-yAt(b))/(xAt(c)-xAt(b)):(yAt(d)-yAt(a))/(xAt(d)-xAt(a));
  if(sample){
    const s=x<diagonal?b:a,e=x<diagonal?c:d;
    const f=(x-diagonal)/(xAt(e)-xAt(s));
    const tint=k=>(data[a*8+k]*(1-v)+data[c*8+k]*v+f*(data[e*8+k]-data[s*8+k]))/255;
    sample.oats=tint(5);
    sample.lane=tint(7);
  }
  return height+slope*(x-diagonal);
}

// Remove the full original footprint before the chart is partitioned.
// Updating its coast samples at the same time keeps water tint and the
// live navigation chart in agreement with boats and bathers.
export function strandLayer(raster,cols,rows,x0,z0,scaleX,scaleZ){
  const ring=[];
  const add=(x,z)=>ring.push(4*(x/scaleX+310),4*(z/scaleZ+425));
  for(let j=0;j<n;j++)add(xAt(j*width),top+j*step);
  add(east,bottom);add(east,top);
  for(let j=0;j<rows;j++){
    const z=z0+(j+.5)*scaleZ*.5;
    if(z<top||z>bottom)continue;
    const left=promenade(z),right=waterline(z);
    const start=Math.max(0,Math.ceil(2*(left-x0)/scaleX-.5));
    for(let i=start;i<cols;i++){
      const x=x0+(i+.5)*scaleX*.5;
      if(x>east)break;
      raster[i+j*cols]=x>right?0:3;
    }
  }
  return {rings:[ring],strand:true,waterline,id:3};
}

function dye(ink,y){
  const [grass,warm,passage]=ink,lane=Math.max(0,2*passage-1),wet=Math.max(0,Math.min(1,-y*2.27));
  const gain=.813+.24*warm-.21*grass-.134*lane-.26*wet;
  const r=226*gain,g=194*gain,b=(147-31*grass)*gain;
  return '#'+((Math.round(r)<<16)+(Math.round(g)<<8)+Math.round(b)).toString(16).padStart(6,'0');
}

export function drawStrand(g){
  const points=[],colour=[],ink=[],normals=[];
  for(let i=0;i<n*width;i++){
    const height=yAt(i);
    points.push([xAt(i),height,top+step*Math.floor(i/width)]);
    const k=i*8;
    const pigment=[data[k+5]/255,data[k+6]/255,data[k+7]/255];
    ink.push(pigment);
    colour.push(dye(pigment,height));
  }
  for(let i=0;i<points.length;i++){
    if(i%width===width-1){normals.push([1,0,0]);continue}
    const a=points[i%width?i-1:i],b=points[i%width<width-2?i+1:i];
    const c=points[i>=width?i-width:i],d=points[i+width<points.length?i+width:i];
    const u=(b[1]-a[1])/(b[0]-a[0]),v=(d[1]-c[1]-u*(d[0]-c[0]))/(d[2]-c[2]),length=Math.hypot(u,v,1);
    normals.push([-u/length,1/length,-v/length]);
  }
  function face(a,b,c){
    const na=normals[a],nb=normals[b],nc=normals[c];
    const up=[(na[0]+nb[0]+nc[0])/3,(na[1]+nb[1]+nc[1])/3,(na[2]+nb[2]+nc[2])/3];
    g.tri(points[a],points[b],points[c],colour[b],202,up,[na,nb,nc],null,null,[ink[a],ink[b],ink[c]]);
  }
  for(let j=1;j<n;j++)for(let i=1;i<width;i++){
    const k=at(i,j);
    if(i===width-1){
      // A narrow vertical lip closes the old grass bank where the
      // intertidal slope runs out. The rest is fully under the sea.
      if(Math.max(yAt(k-1),yAt(k-width-1))>-.62){
        g.tri(points[k-width-1],points[k-1],points[k],'#91755a',203);
        g.tri(points[k-width-1],points[k],points[k-width],'#91755a',203);
      }
      continue;
    }
    face(k-width-1,k-1,k);
    face(k-width-1,k,k-width);
  }
}

// Route centre in metres from the boulevard-side edge of the sand.
export function crossing(index,u){
  const [a,grade]=profile.walks[index];
  const z=a+grade*u+(grade===0?0:3.45*Math.sin(.065*u+a*.67));
  const x=promenade(z)+u;
  return {x,z,y:shoreHeight(x,z)};
}

export const strand={top,bottom,texture:new URL('./art/'+profile.texture,import.meta.url).href,
  crossings:profile.walks,crossing,waterline,promenade,height:shoreHeight,contains:shoreZone};

// Follow the sea oats layer painted on the Blender sand mesh. A colony
// can spill across the seam, but only the tile holding a root draws it.
const tau=2*Math.PI;
function seed(n,m){
  let z=Math.imul(n+11937,0x1f123bb5)^Math.imul(m-4029,0x6c8e9cf5);
  return ()=>{
    z=z+0x6d2b79f5|0;
    let t=Math.imul(z^z>>>15,1|z);
    t^=t+Math.imul(t^t>>>7,61|t);
    return ((t^t>>>14)>>>0)/4294967296;
  };
}

function ground(x,z,u,site,rand,kind){
  const y=shoreHeight(x,z,site);
  if(y==null||y<.127||site.oats<.131||site.lane>.652)return;
  const size=kind==='grape'?1.44+rand()*1.233:kind==='vine'?1.03+rand()*.875:
             kind==='oats'?1.143+rand()*.954:1.05+rand()*.846;
  const reach=size*(kind==='vine'?.923:.43);
  // Keep the whole spread clear, including both bends of the walking lane.
  for(let i=0;i<profile.walks.length;i++){
    const [side,slope]=profile.walks[i];
    if(Math.abs(side-z)>35)continue;
    const limit=slope===0?9.985:6.027;
    if(Math.abs(z-crossing(i,u).z)<limit+size*1.32)return;
  }
  const a=rand()*tau;
  // Fit the tangent across the entire root plate. A slope taken from just
  // one triangle can lift the outer stems well clear of the next triangle.
  const x0=shoreHeight(x-reach,z),x1=shoreHeight(x+reach,z);
  const z0=shoreHeight(x,z-reach),z1=shoreHeight(x,z+reach);
  const dx=(x1-x0)/(.00001+2*reach),dz=(z1-z0)/(.00001+2*reach);
  const spread=Math.max(Math.abs(x0+x1-2*y),Math.abs(z0+z1-2*y));
  if(spread>size*(kind==='vine'?.04:.118))return;
  const buried=.006+Math.max(0,2*y-x0-x1,2*y-z0-z1)*.45;
  return {x,z,y,size,a,kind,dx,dz,buried};
}

let dunePlants;
function colonies(){
  if(dunePlants)return dunePlants;
  const plants=[],site={},buckets=new Map();
  // One shared spacing grid for the whole shore, independent of which
  // camera or tile requested it first. Reject coincident seed heads.
  function accept(p){
    const x=Math.floor(p.x),z=Math.floor(p.z);
    for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
      const other=buckets.get(i*2048+j);
      if(!other)continue;
      for(const q of other){
        const gap=.164*(q.size+p.size);
        if((p.x-q.x)**2+(p.z-q.z)**2<gap*gap)return;
      }
    }
    const key=x*2048+z;
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(p);plants.push(p);
  }
  const step=7.7;
  for(let row=1;row<=116;row++){
    for(let col=1;col<=9;col++){
      const rand=seed(row,col);
      const base=top+(row+rand())*step,dist=(col+rand())*step;
      const mid=promenade(base)+dist;
      if(!shoreHeight(mid,base,site)||site.oats<.238||rand()>site.oats*1.117+.09)continue;
      const type=rand(),dune=dist<47;
      const main=type<(dune?.214:.042)?'grape':type<.298?'vine':type<.421?'firewheel':'oats';
      const a=rand()*tau,count=3+Math.floor(site.oats*5.09+rand()*2);
      for(let k=0;k<count;k++){
        const t=a+k*2.4+rand()*.47,r=k===0?0:Math.sqrt(k)*(.968+rand()*.838);
        const x=mid+r*Math.cos(t),z=base+1.39*r*Math.sin(t);
        const u=x-promenade(z),h=rand();
        const kind=k===0||h<.614?main:h<.793?'oats':h<.892?'vine':'firewheel';
        const sub=seed(row*41+k,614-col);
        if(u<14.2||u>79)continue;
        const plant=ground(x,z,u,site,sub,kind);
        if(plant)accept(plant);
      }
    }
  }
  return dunePlants=plants;
}

export function duneTile(i,j,size){
  const x0=i*size,x1=x0+size,z0=j*size,z1=z0+size;
  if(x1<origin+45||x0>origin+174||z1<top||z0>bottom)return [];
  return colonies().filter(t=>t.x>=x0&&t.x<x1&&t.z>=z0&&t.z<z1);
}

// Ground contact belongs to the sand, so it follows the same moving
// camera and depth as the slope. One byte per texel covers the full run.
let full;
export function duneField(scale=2){
  if(scale===2&&full)return full;
  const width=128*scale,height=1024*scale,map=new Uint8Array(width*height);
  for(const p of colonies()){
    const x=(p.x-5640)*scale-.5,z=(p.z+128)*scale-.5;
    const spread=p.kind==='grape'?1.118:p.kind==='vine'?.907:p.kind==='oats'?.882:.664;
    const weight=p.kind==='vine'?.569:p.kind==='grape'?1.:.838;
    const radius=Math.max(1.6,p.size*spread*scale),rr=1/(radius*radius);
    for(let j=Math.ceil(z-radius);j<=z+radius;j++){
      for(let i=Math.ceil(x-radius);i<=x+radius;i++){
        const falloff=1-((x-i)**2+(z-j)**2)*rr;
        if(falloff<=0)continue;
        const k=j*width+i;
        map[k]+=Math.round((255-map[k])*weight*falloff**2.63);
      }
    }
  }
  const field={map,width,height};
  if(scale===2)full=field;
  return field;
}

export function duneShade(x,z){
  if(x<5641||x>5767||z<top||z>bottom)return 0;
  const {map,width}=full||duneField();
  const u=2*(x-5640)-.5,v=2*(z+128)-.5;
  const i=u|0,j=v|0,h=u-i,k=i+j*width,b=k+width;
  const a0=map[k]+h*(map[k+1]-map[k]),a1=map[b]+h*(map[b+1]-map[b]);
  return (a0+(a1-a0)*(v-j))/255;
}
