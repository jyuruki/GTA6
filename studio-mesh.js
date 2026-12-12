// Decoder for scripts/blender/studio.py. Each part has one joint, local
// material slots, delta-encoded positions and indexed triangles/quads.
const decoded=new WeakMap();
export function studioMesh(source){
  if(decoded.has(source))return decoded.get(source);
  const parts=source.parts.map(([bone,variants,colors,payload,ambient])=>{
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
    if(!ambient)return {bone,variants,vertices,faces};
    const bytes=atob(ambient),occlusion=new Uint8Array(count);
    if(bytes.length!==Math.ceil(count/2))throw Error('Invalid vertex light data');
    for(let i=0;i<count;i++)occlusion[i]=(bytes.charCodeAt(i>>>1)>>((i&1)*4))&15;
    return {bone,variants,vertices,faces,occlusion};
  });
  decoded.set(source,parts);
  return parts;
}
