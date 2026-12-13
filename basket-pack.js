// Pack in metres in the basket's local frame. A column only starts on
// the floor or on a larger item. The same plan is used for every LOD.
import {products,basketLimit} from './kitchen.js';
import {boundsOf} from './room-visibility.js';
import {studioMesh} from './studio-mesh.js';
import groceries from './studio-market.js';

export function packedPoint(item,point){
  let [x,y,z]=point;
  if(item.side)[x,y,z]=[y,x,-z];
  if(item.flat)[y,z]=[z,-y];
  if(item.turn)[x,z]=[-z,x];
  if(item.spin){x=-x;z=-z}
  return [item.x+x*item.scale,item.y+y*item.scale,item.z+z*item.scale];
}

const hold=new Map(),dimensions=new Map(),orders=new WeakMap();
const width=.502,depth=.316,ceiling=.341,base=.0226;
function size(model){
  if(!dimensions.has(model)){
    const bounds=boundsOf(studioMesh(groceries[model]).flatMap(layer=>layer.vertices));
    const [l,b,n,r,t,s]=bounds;
    dimensions.set(model,{model,w:r-l,d:s-n,h:t-b,origin:[.5*(r+l),b,.5*(n+s)]});
  }
  return dimensions.get(model);
}

// Spread loose produce across the flat base. Stacking a second lime
// on a first one looked balanced only from above. Turn alternate items
// so the stems and leaves point in different directions.
const loose=new Set(['avocado','orange','lime','tomato','onion','pepper','garlic']);
function layer(pack){
  const {model,w,d,origin:[ox,oy,oz]}=pack[0];
  if(!loose.has(model)||pack.some(item=>item.model!==model))return;
  const a=w+.006,b=d+.006;
  const first=Math.ceil(pack.length/Math.floor(depth/b));
  const last=Math.min(pack.length,Math.floor(width/a));
  let cols=0,rows,cost=Infinity;
  for(let i=first;i<=last;i++){
    const j=Math.ceil(pack.length/i),q=Math.abs(a*i-1.46*b*j)+.023*(i*j-pack.length);
    if(q<cost){cost=q;cols=i;rows=j}
  }
  if(!cols)return;
  return pack.map((_,i)=>{
    const row=Math.floor(i/cols),n=Math.min(cols,pack.length-row*cols);
    const x=a*(i%cols-.5*(n-1)),z=b*(row-.5*(rows-1));
    const sign=i%2?-1:1;
    return {model,turn:0,side:false,spin:sign<0,scale:1,x:x-sign*ox,y:base-oy,z:z-sign*oz};
  });
}

function fit(pack,scale,style){
  const pads=[{x:0,z:0,w:width,d:depth,top:base}],items=[];
  for(const item of pack){
    const h=item.h*scale;
    let best=null,score=Infinity;
    for(const pad of pads){
      if(pad.top+h>ceiling)continue;
      for(const turn of [0,1]){
        const w=(turn?item.d:item.w)*scale+.003,d=(turn?item.w:item.d)*scale+.003;
        const a=pad.w-w,b=pad.d-d;
        if(a<0||b<0)continue;
        // Prefer short offcuts and avoid putting the entire order on one side.
        const cost=pad.top*(style?2:.18)+Math.min(a,b)*1.14+Math.max(a,b)*.11+
          (turn?.0001:0);
        if(cost<score){score=cost;best={pad,w,d,turn}}
      }
    }
    if(!best)return null;
    const {pad,w,d,turn}=best;
    const {x,z,top:y}=pad;
    // Keep full-length strips on both axes. Clear every rectangle at
    // this height that overlaps a new packet, including narrow slivers
    // from the previous packing pass. Each upper shelf has one support.
    for(let k=pads.length-1;k>=0;k--){
      const q=pads[k];
      if(q.top!==y)continue;
      const b=q.z+q.d,r=q.x+q.w;
      if(r<=x+1e-9||q.x>=x+w-1e-9||b<=z+1e-9||q.z>=z+d-1e-9)continue;
      pads.splice(k,1);
      if(x-q.x>.04)pads.push({...q,w:x-q.x});
      if(z-q.z>.04)pads.push({...q,d:z-q.z});
      if(r-x-w>.04)pads.push({...q,x:x+w,w:r-x-w});
      if(b-z-d>.04)pads.push({...q,z:z+d,d:b-z-d});
    }
    for(let k=pads.length-1;k>=0;k--){
      const q=pads[k];
      if(q.top===y&&pads.some(p=>p!==q&&p.top===y&&p.x<=q.x&&p.z<=q.z&&
        p.x+p.w>=q.x+q.w-1e-9&&p.z+p.d>=q.z+q.d-1e-9))pads.splice(k,1);
    }
    const cx=x+w*.5,cz=z+d*.5;
    if(y+h+.041<ceiling&&!loose.has(item.model))pads.push({x,z,w,d,top:y+h+.0004});
    items.push({...item,turn,cx,cz,y,box:[x,y,z,x+w,y+h,z+d]});
  }
  // Centre a small shop so the load hangs directly below the raised grip.
  const mid=i=>(Math.min(...items.map(p=>p.box[i]))+Math.max(...items.map(p=>p.box[i+3])))/2;
  const x0=mid(0),z0=mid(2);
  return items.map(({model,origin:[u,v,w],cx,cz,y,turn,side=false,flat=false})=>({
    model,turn,side,flat,scale,x:cx-x0-scale*(turn?-w:u),y:y-scale*v,z:cz-z0-scale*(turn?u:w)
  }));
}

export function packBasket(order){
  if(!order||typeof order!=='object')return null;
  const previous=orders.get(order);
  if(previous&&products.every(({id},i)=>previous.counts[i]===(order[id]||0)))return previous.load;
  const remember=load=>{
    orders.set(order,{counts:products.map(({id})=>order[id]||0),load});
    return load;
  };
  const pack=[];
  for(const {id} of products){
    const count=Math.min(order[id]||0,basketLimit-pack.length);
    for(let j=0;j<count;j++)pack.push(size(id));
  }
  if(!pack.length)return remember(null);
  const key=pack.map(p=>p.model).join('.');
  if(hold.has(key))return remember(hold.get(key));
  const footprint=(a,b)=>b.w*b.d-a.w*a.d||b.h-a.h;
  const height=(a,b)=>b.h-a.h||footprint(a,b);
  const sorted=pack.slice().sort(footprint),tall=pack.slice().sort(height);
  const volume=pack.slice().sort((a,b)=>b.w*b.d*b.h-a.w*a.d*a.h);
  // Stand a long loaf on its heel or stack sealed packets flat before
  // reducing portion sizes in an unusually bulky order.
  const turnOnEnd=v=>({...v,h:v.w,w:v.h,origin:[v.origin[1]+v.h/2,v.origin[0]-v.w/2,-v.origin[2]],side:true});
  const vertical=pack.map(v=>v.model==='bread'?turnOnEnd(v):v).sort(height);
  const mixed=pack.map(v=>['rice','pasta'].includes(v.model)?turnOnEnd(v):v).sort(footprint);
  const laid=pack.map(v=>!['rice','pasta','milk'].includes(v.model)?v:{
    ...v,h:v.d,d:v.h,flat:true,origin:[v.origin[0],v.origin[2]-v.d/2,-v.origin[1]-v.h/2]
  }).sort(footprint);
  const last=pack.slice().sort((a,b)=>Number(loose.has(a.model))-Number(loose.has(b.model))||footprint(a,b));
  const floor=layer(pack);
  const heel=vertical.slice().sort(footprint);
  function place(scale){
    return fit(sorted,scale,true)||fit(tall,scale,true)||fit(sorted,scale,false)||
      fit(last,scale,true)||fit(volume,scale,false)||fit(vertical,scale,true)||fit(mixed,scale,false)||
      fit(laid,scale,false)||fit(laid,scale,true)||fit(last,scale,false)||fit(tall,scale,false)||
      fit(mixed,scale,true)||fit(heel,scale,false);
  }
  for(let i=0;i<16;i++){
    const scale=.96**i;
    let items=floor||place(scale);
    if(!items)continue;
    // Only the few orders that need scaling incur this refinement.
    // Keep the largest successful layout to the nearest quarter percent.
    if(i){
      let low=scale,high=scale/.96;
      for(let j=0;j<4;j++){
        const mid=(low+high)*.5,plan=place(mid);
        if(plan){items=plan;low=mid}
        else high=mid;
      }
    }
    const load={items,key,count:items.length};
    if(hold.size>=12)hold.delete(hold.keys().next().value);
    hold.set(key,load);
    return remember(load);
  }
  throw Error('Could not pack grocery order');
}
