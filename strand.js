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

export function shoreHeight(x,z){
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
