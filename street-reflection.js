// A single local panorama covers all four sides of the car. Project
// vertical profiles straight into angular columns. Sky texels are clear
// so the sun, clouds and weather can change without rebuilding the map.
const width=512,height=128,N=width*height,full=2*Math.PI,scale=width/full;
const horizon=24,pitch=102,step=96;
const cosine=new Float64Array(width),sine=new Float64Array(width),slope=new Float64Array(height);
for(let i=0;i<width;i++){
  const a=(i+.5-width*.5)/scale;
  cosine[i]=Math.cos(a);sine[i]=Math.sin(a);
}
for(let j=0;j<height;j++){
  const h=Math.min(.999,(j+.5-horizon)/pitch);
  slope[j]=h/Math.sqrt(1-h*h);
}
const bin=(i,j)=>i+j*2048;
const pack=(r,g,b)=>0xff000000|Math.max(0,Math.min(255,r))|Math.max(0,Math.min(255,g))<<8|Math.max(0,Math.min(255,b))<<16;
function shade(c,k){return pack(k*(c&255),k*(c>>8&255),k*(c>>16&255))}
const stone=pack(214,194,169),aqua=pack(107,155,154),roof=pack(216,223,216);
const projection=(dy,d)=>horizon+pitch*dy/Math.sqrt(d*d+dy*dy);
const baseColor=[.76,.72,.66];

function facade(site){
  if(!site.root||site.fitting&&!['portal','station'].includes(site.fitting))return;
  const [x,y,z,,c,s,u,v,r,g,b,,ar,ag,ab,key]=site.root;
  const high=site.upper?.eaves||site.eaves;
  if(high<y+1.8||!Number.isFinite(high))return;
  return {x,z,y,high,c,s,w:7*u,d:6*v,radius:site.r||Math.hypot(7*u,6*v),
    paint:pack(234*r,240*g,255*b),band:pack(255*ar,255*ag,255*ab),seed:key,
    pitch:site.storey||site.upper?.storey||3.45,glazing:/Meridian|Crescent|Mariner/.test(site.design)};
}

function outline(b){
  if(b.h<2.2||!b.h||!b.w||!b.d||b.w+b.d<4.3)return;
  const {x,z,w,d,baseY:y=0,a=0}=b;
  const [r,g,blue]=Array.isArray(b.paint)?b.paint:baseColor;
  return {x,z,y,high:y+b.h,c:Math.cos(a),s:Math.sin(a),w:w/2,d:d/2,radius:.5*Math.hypot(w,d),
    paint:pack(240*r,235*g,232*blue),band:aqua,seed:Math.floor(x*.5-z*.63),pitch:3.42};
}

export function streetReflection(world,permanent=[]){
  const data=new Uint8Array(N*4),pixels=new Uint32Array(data.buffer),depth=new Float32Array(N);
  const fixed=new Map(),tiles=new WeakMap(),previous=[];
  let revision=0,serial=0,ready=false,x=0,y=0,z=0;
  function insert(b){
    if(!b)return;
    const l=Math.floor((b.x-b.radius)/step),r=Math.floor((b.x+b.radius)/step);
    const t=Math.floor((b.z-b.radius)/step),f=Math.floor((b.z+b.radius)/step);
    for(let i=l;i<=r;i++)for(let j=t;j<=f;j++){
      const k=bin(i,j);
      if(!fixed.has(k))fixed.set(k,[]);
      fixed.get(k).push(b);
    }
  }
  for(const b of permanent)insert(facade(b));
  for(const b of world.blocks||[])insert(outline(b));
  if(world.oceanHotel?.threshold){
    const q=world.oceanHotel.threshold,a=q.a+Math.PI/2,c=Math.cos(a),s=Math.sin(a);
    insert({x:q.x-9.46*c,z:q.z-9.46*s,y:0,high:18.47,c,s,w:9.36,d:9.22,radius:14,
      pitch:3.56,paint:stone,band:aqua,seed:61,glazing:true});
  }
  function face(b,nx,nz,d,u,w){
    if(d<1.28||d>164)return;
    const az=width*.5+Math.atan2(nz,nx)*scale;
    const left=Math.ceil(az+Math.atan2(u-w,d)*scale-.5);
    const right=Math.ceil(az+Math.atan2(u+w,d)*scale-.5);
    const sun=.77+Math.max(0,nx*.23+nz*.78)*.27;
    const wall=shade(b.paint,sun),trim=shade(b.band,sun);
    const sill=shade(roof,sun*.94),recess=shade(wall,.57);
    const shadeA=pack(45*sun,75*sun,93*sun),shadeB=pack(68*sun,108*sun,126*sun);
    const shadeC=pack(90*sun,126*sun,143*sun),shop=pack(30,52,62);
    const floor=b.y-y,top=b.high-y;
    const bays=Math.max(1,Math.round(2*w/(b.glazing?1.77:2.73)));
    for(let k=left;k<right;k++){
      const col=k&511,c=cosine[col],s=sine[col];
      const range=d/(c*nx+s*nz);
      if(range>164||range<1.28)continue;
      const across=range*(nx*s-nz*c)-u;
      const t=(across+w)*bays/(w*2),i=Math.floor(t),p=t-i;
      const glass=b.glazing?p>.037&&p<.953:p>.143&&p<.872;
      const mullion=Math.min(p,1-p)<.033;
      const lo=Math.max(7,Math.floor(projection(floor-.31,range)));
      const hi=Math.min(126,Math.ceil(projection(top+.18,range)));
      for(let j=lo;j<hi;j++){
        const id=j*width+col;
        if(range>=depth[id])continue;
        const v=slope[j]*range;
        const tier=(v-floor)/b.pitch,level=Math.floor(tier),h=tier-level;
        const pattern=(i*19+level*29+b.seed*17)&15;
        let color=wall;
        if(v>top-.29)color=sill;
        else if(v>top-.68||level===1&&h<.17)color=trim;
        else if(v<floor+.24)color=recess;
        else if(h<.052)color=sill;
        else if(h<.142)color=recess;
        else if(!level)color=mullion?wall:h<.849?shop:trim;
        else if(glass&&h>(b.glazing?.169:.26)&&h<.916){
          color=pattern<2?pack(242,189,117):pattern<8?shadeA:pattern<12?shadeB:shadeC;
        }
        depth[id]=range;
        pixels[id]=color;
      }
    }
  }
  function building(b){
    if(!b)return;
    const dx=b.x-x,dz=b.z-z;
    if(dx*dx+dz*dz>(164+b.radius)**2)return;
    const u=b.c*dx+b.s*dz,v=b.c*dz-b.s*dx;
    const us=u<0?-1:1,vs=v<0?-1:1;
    face(b,us*b.c,us*b.s,Math.abs(u)-b.w,v*us,b.d);
    face(b,-vs*b.s,vs*b.c,Math.abs(v)-b.d,-u*vs,b.w);
  }

  // Reflections use a few strokes from each tree's actual root, scale,
  // species and phase. Bed plantings stay below the reflecting horizon.
  function column(i,l,h,d,color){
    const lo=Math.max(7,Math.round(l)),hi=Math.min(126,Math.round(h));
    for(let j=lo;j<hi;j++){
      const id=j*width+(i&511);
      if(depth[id]>=d){depth[id]=d;pixels[id]=color}
    }
  }
  function tree(t){
    if(t.bed)return;
    const [u,v,w,k,c,s]=t.root,dx=u-x,dz=w-z;
    const d2=dx*dx+dz*dz;
    if(d2>105*105||d2<3.61)return;
    const d=Math.sqrt(d2),base=v-y,palm=t.name==='sabal'||t.name==='palm';
    const az=(Math.atan2(dz,dx)+Math.PI)*scale,r=scale*k/d;
    const trunk=pack(92,75,63),leaves=pack(47,73,54),olive=pack(68,104,58);
    const h=base+k*(palm?8.119:6.3),top=projection(h,d);
    const bw=Math.min(12,Math.max(.65,r*(palm?.204:.32)));
    for(let i=Math.floor(az-bw);i<=az+bw;i++)column(i,projection(base,d),top+1,d,trunk);
    if(palm){
      const radius=Math.min(85,r*3.66);
      for(let j=0;j<10;j++){
        const a=j*2.4,swing=c*Math.cos(a)-s*Math.sin(a);
        const span=Math.max(.7,radius*Math.abs(swing)),reach=projection(h+k*2.54,d)-top;
        const count=Math.ceil(span),dir=swing>0?1:-1;
        for(let i=0;i<count;i++){
          const q=i/count,m=(j%4)*.23-.462;
          const crown=top+reach*(q*(2.52+m)-q*q*(j%2?3.54:1.91));
          const thick=Math.max(.74,reach*(.048+.31*(1-q)))*(i%4===2?.56:1);
          column(Math.floor(az+i*dir),crown-thick,crown+.54*thick,d,j%3?leaves:olive);
        }
      }
    }else{
      const radius=Math.max(1,Math.min(72,r*3.72)),pine=t.name==='fir'||t.name==='slash';
      for(let i=Math.floor(-radius);i<radius;i++){
        const q=i/radius,reach=pine?1-Math.abs(q):Math.sqrt(Math.max(0,1-q*q));
        const group=Math.sin(13.1*q+2*s)+.73*Math.cos(7.2*q+c);
        const edge=.34*group+.32*Math.sin(i*3.325+s);
        const hi=projection(h+k*(reach*4.1+edge),d);
        const lo=projection(h-k*(reach*(pine?4.1:2.81)-edge),d);
        const stratum=lo+(hi-lo)*(.581-.099*group);
        column(Math.floor(az)+i,lo,stratum,d,leaves);
        column(Math.floor(az)+i,stratum,hi,d,shade(olive,.88+.081*group));
      }
    }
  }
  function post(item){
    const {x:u,z:w,y:v=0,a=0,model}=item;
    const dx=u-x,dz=w-z,d2=dx*dx+dz*dz;
    if(d2>66*66||d2<2)return;
    const bulb=model.model?.meta?.light;
    const [side,height,span]=bulb||[0,5.8,0];
    const d=Math.sqrt(d2),angle=Math.atan2(dz,dx),az=(angle+Math.PI)*scale;
    const h=projection(v-y+height,d),metal=pack(45,60,69);
    column(Math.floor(az),projection(v-y,d),h,d,metal);
    if(!bulb)return;
    const c=Math.cos(a),s=Math.sin(a);
    const qx=dx+c*side-s*span,qz=dz+s*side+c*span;
    const end=Math.atan2(qz*dx-qx*dz,qx*dx+qz*dz)*scale;
    const length=Math.ceil(Math.abs(end)),reach=Math.sqrt(qx*qx+qz*qz);
    const top=projection(v-y+height,reach);
    for(let i=0;i<length;i++){
      const t=i/length,b=(1-t)*h+t*top;
      column(Math.floor(az+end*t),b-.5,b+.5,d+(reach-d)*t,metal);
    }
    column(Math.floor(az+end),top-.88,top+.60,reach,pack(249,198,127));
  }

  // Tiles are immutable for their lifetime. A moved street prop replaces
  // its tile. Keep only the identity numbers of tiles used in the last
  // projection, never the whole scene or a sum with ambiguous collisions.
  function describe(tile){
    const area={id:++serial,west:Infinity,east:-Infinity,north:Infinity,south:-Infinity,
      facades:[],trees:[],lamps:[]};
    const cover=(x,z,d)=>{
      area.west=Math.min(area.west,x-d);area.east=Math.max(area.east,x+d);
      area.north=Math.min(area.north,z-d);area.south=Math.max(area.south,z+d);
    };
    const add=site=>{
      const b=facade(site);
      if(b){area.facades.push(b);cover(b.x,b.z,164+b.radius)}
    };
    for(const b of tile.buildings||[])add(b);
    // Canvas stores building instances in its smaller visibility cells.
    tile.cells?.forEach(cell=>cell.buildings?.forEach(add));
    for(const t of tile.trees||[])if(!t.bed&&t.root){
      area.trees.push(t);cover(t.root[0],t.root[2],105);
    }
    for(const lamp of tile.street||[])if(lamp.model?.model?.meta?.light||lamp.model?.name==='SignalColumn'){
      area.lamps.push(lamp);cover(lamp.x,lamp.z,66);
    }
    tiles.set(tile,area);
    return area;
  }
  function collect(u,v,w,stream){
    const near=[];
    stream?.forEach(tile=>{
      const area=tiles.get(tile)||describe(tile);
      if(u>=area.west&&u<=area.east&&w>=area.north&&w<=area.south)near.push(area);
    });
    if(ready&&(x-u)**2+(y-v)**2+(z-w)**2<.36**2&&
       previous.length===near.length&&near.every((b,i)=>b.id===previous[i]))return false;
    previous.length=near.length;
    for(let i=0;i<near.length;i++)previous[i]=near[i].id;
    revision++;ready=true;
    x=u;y=v;z=w;
    depth.fill(1000);pixels.fill(0);
    const a=Math.floor(x/step),b=Math.floor(z/step);
    for(let i=a-2;i<=a+2;i++)for(let j=b-2;j<=b+2;j++){
      const list=fixed.get(bin(i,j));if(!list)continue;
      for(const entry of list){
        if(entry.visited===revision)continue;
        entry.visited=revision;
        building(entry);
      }
    }
    for(const tile of near){
      for(const b of tile.facades)building(b);
      for(const t of tile.trees)tree(t);
      for(const lamp of tile.lamps)post(lamp);
    }
    // Reserve four rows for inverse range in the lobby, first storey
    // and upper floors. A curved panel can correct the ray at the actual
    // point of reflection even as it moves away from the map centre.
    const distance=(i,j)=>Math.round(255*Math.min(1,3.71/depth[j*width+i]));
    for(let i=0;i<width;i++){
      const value=pack(distance(i,24),distance(i,37),distance(i,61));
      pixels[i]=pixels[width+i]=pixels[2*width+i]=pixels[3*width+i]=value;
    }
    return true;
  }
  return {data,width,height,collect,get x(){return x},get y(){return y},get z(){return z}};
}
