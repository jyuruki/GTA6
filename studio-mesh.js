// Decoder for scripts/blender/studio.py. Each part has a base joint, local
// material slots, delta-encoded positions and indexed triangles/quads.
// A garment can also include a signed weight toward a neighbouring joint.
const decoded=new WeakMap();
export function studioMesh(source){
  if(decoded.has(source))return decoded.get(source);
  const parts=source.parts.map(([bone,variants,colors,payload,ambient,weights])=>{
    const edges=payload[0]==='!';
    const data=atob(edges?payload.slice(1):payload);
    let offset=0;
    function uint(){
      // Most coordinate steps and face references occupy a single
      // byte. Handle those without a variable-length loop.
      let value=data.charCodeAt(offset++);
      if(value<128)return value;
      let n=value&127;
      for(let step=128;step<=2**28&&offset<data.length;step*=128){
        value=data.charCodeAt(offset++);
        n+=(value&127)*step;
        if(value<128)return n;
      }
      throw new Error('Invalid mesh stream');
    }
    function delta(){const v=uint();return (v&1)?-(v+1)/2:v/2}
    const count=uint();
    if(count*3>data.length-offset)throw Error('Missing vertex positions');
    const vertices=new Array(count),faces=[];
    let x=0,y=0,z=0,last=0;
    for(let i=0;i<count;i++){
      x+=delta();y+=delta();z+=delta();
      vertices[i]=[x/source.scale,y/source.scale,z/source.scale];
    }
    if(edges)readEdges(data.length,()=>offset,uint,delta,count,colors,faces);
    else while(offset<data.length){
      const kind=uint(),ids=[];
      for(let i=0;i<3+(kind&1);i++)ids.push(last+=delta());
      faces.push({ids,slot:colors[kind>>1]});
    }
    const part={bone,variants,vertices,faces};
    if(weights){
      const bytes=atob(weights);
      if(bytes.length!==count)throw Error('Invalid joint weights');
      part.weights=new Int8Array(count);
      for(let i=0;i<count;i++)part.weights[i]=bytes.charCodeAt(i);
    }
    if(!ambient)return part;
    const bytes=atob(ambient),occlusion=new Uint8Array(count);
    if(bytes.length!==Math.ceil(count/2))throw Error('Invalid vertex light data');
    for(let i=0;i<count;i++)occlusion[i]=(bytes.charCodeAt(i>>>1)>>((i&1)*4))&15;
    part.occlusion=occlusion;
    return part;
  });
  decoded.set(source,parts);
  return parts;
}

// '!' introduces a stream of exact shared indices. The low four
// bits encode the face shape. Regular bands, fans and tubes refer to
// the last edge and the first unused vertex. A fragment that cannot
// be predicted still has its full set of signed index deltas.
function readEdges(length,tell,uint,delta,count,colors,faces){
  let p=[0,0,0],next=0;
  while(tell()<length){
    const tag=uint(),mode=tag&15;
    let x=p[p.length-1],face;
    switch(mode){
      case 0:face=[x+=delta(),x+=delta(),x+delta()];break;
      case 1:face=[x+=delta(),x+=delta(),x+=delta(),x+delta()];break;
      case 2:face=[next,next+1,next+2];break;
      case 3:face=[next,next+1,next+2,next+3];break;
      case 4:case 5:face=[p[3],p[2],next,p[3]+mode-3];break;
      case 6:face=[p[3],p[2],next,next+1];break;
      case 7:face=[p[3],p[2],x+=delta(),x+delta()];break;
      case 8:face=[p[2],x+=delta(),x+delta()];break;
      case 9:face=[p[0],p[2],next];break;
      case 10:face=[next,p[0],p[2]];break;
      case 11:face=[p[2],next,next+1,x+delta()];break;
      case 12:face=[p[1],next,next+1,p[2]];break;
      case 13:face=[p[1],next,x+delta(),p[2]];break;
      case 14:face=[p[1],x+delta(),next,p[2]];break;
      case 15:face=[p[2],p[1],x+delta()];break;
    }
    const slot=colors[tag>>>4];
    for(const i of face){
      if(!(i>=0&&i<count))throw Error('Invalid shared edge');
      if(i>=next)next=i+1;
    }
    if(slot===undefined)throw Error('Invalid face paint');
    faces.push({ids:face,slot});
    p=face;
  }
}

const normals=new WeakMap();
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=v=>{const k=Math.hypot(...v)||1;return v.map(a=>a/k)};
function normal(a,b,c){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
  return unit([y*w-z*v,z*u-x*w,x*v-y*u]);
}
// Smooth neighbouring panels of a single material and preserve hard creases.
export function panelShading(part){
  if(normals.has(part))return normals.get(part);
  const around=part.vertices.map(()=>[]);
  const result=part.faces.map(({ids,slot})=>{
    const n=normal(...ids.slice(0,3).map(i=>part.vertices[i]));
    for(const i of ids)around[i].push({n,slot});
    return n;
  });
  const faces=part.faces.map(({ids,slot},j)=>{
    const n=result[j];
    const corners=ids.map(i=>{
      const sum=n.slice();
      for(const f of around[i]){
        if(f.n===n||f.slot!==slot||dot(f.n,n)<.56)continue;
        for(let k=0;k<3;k++)sum[k]+=f.n[k];
      }
      return unit(sum);
    });
    return {ids,slot,corners,n};
  });
  normals.set(part,faces);
  return faces;
}
