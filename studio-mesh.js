// Decoder for scripts/blender/studio.py. Each part has a base joint, local
// material slots, delta-encoded positions and indexed triangles/quads.
// A garment can also include a signed weight toward a neighbouring joint.
const decoded=new WeakMap();
export function studioMesh(source){
  if(decoded.has(source))return decoded.get(source);
  const parts=source.parts.map(([bone,variants,colors,payload,ambient,weights])=>{
    const data=atob(payload);
    let offset=0;
    function uint(){
      let n=0,step=1,value;
      do{
        if(offset>=data.length||step>2**28)throw new Error('Invalid mesh stream');
        value=data.charCodeAt(offset++);
        n+=(value&127)*step;step*=128;
      }while(value&128);
      return n;
    }
    function delta(){const v=uint();return (v&1)?-(v+1)/2:v/2}
    const count=uint(),vertices=[],faces=[];
    let x=0,y=0,z=0,last=0;
    for(let i=0;i<count;i++){
      x+=delta();y+=delta();z+=delta();
      vertices.push([x/source.scale,y/source.scale,z/source.scale]);
    }
    while(offset<data.length){
      const kind=uint(),ids=[];
      for(let i=0;i<3+(kind&1);i++)ids.push(last+=delta());
      faces.push({ids,slot:colors[kind>>1]});
    }
    const part={bone,variants,vertices,faces};
    if(weights){
      const bytes=atob(weights);
      if(bytes.length!==count)throw Error('Invalid joint weights');
      part.weights=Int8Array.from(bytes,b=>b.charCodeAt(0));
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
