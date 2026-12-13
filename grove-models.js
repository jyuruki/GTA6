import library from './studio-botany.js';
import {masks,samples} from './studio-foliage.js';
import {studioMesh} from './studio-mesh.js';

const names={pine:'fir',hardwood:'oak',mangrove:'mangrove',cypress:'swamp',sabal:'sabal',palm:'palm',
  grass:'grassBed',heath:'grassBed',reed:'reedBed',fern:'fernBed',flowers:'bloomBed',palmetto:'fanBed'};
export const groveSpecies=Object.keys(library);
export function groveName(t){
  return t.kind==='pine'&&t.variant===1?'slash':names[t.kind];
}

// Each nibble selects a leaf or bark tone. Keep the two channels
// premultiplied for bilinear lookup between a leaf and the clear gutter.
export function leafAtlas(){
  const bytes=atob(samples),data=new Uint8Array(512*512*4);
  let offset=0;
  function pair(b){
    for(let j=4;j>=0;j-=4){
      const val=(b>>j)&15;
      if(val){
        data[offset]=Math.round(((val-1)%7+1)*255/7);
        data[offset+1]=val>=8?255:0;
        data[offset+2]=val>=8?(val-8)*36:0;
        data[offset+3]=255;
      }
      offset+=4;
    }
  }
  for(let k=0;k<bytes.length;){
    const flag=bytes.charCodeAt(k++),length=(flag&127)+1;
    if(flag>=128){
      const value=bytes.charCodeAt(k++);
      for(let i=0;i<length;i++)pair(value);
    }else for(let i=0;i<length;i++)pair(bytes.charCodeAt(k++));
  }
  if(offset!==data.length)throw Error('Invalid canopy texture');
  return data;
}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const unit=p=>{const m=Math.hypot(...p)||1;return p.map(n=>n/m)};
export const plantStride=24;
const texcoords=[[0,0],[1,0],[1,1],[0,1]];
export function plantMesh(name,lod){
  const model=library[name],plant=model.meta.height===2;
  const group=studioMesh(model).find(p=>p.bone===lod);
  if(!group)return null;
  const {faces,vertices}=group;
  let corners=0,count=0;
  for(const {ids} of faces){corners+=ids.length;count+=3*(ids.length-2)}
  const data=new ArrayBuffer(corners*plantStride),indices=new Uint16Array(count);
  const bytes=new Uint8Array(data),normal=new Int8Array(data),uv=new Uint16Array(data),pos=new Float32Array(data);
  let n=0,i=0;
  for(const face of faces){
    const {ids,slot}=face;
    const [a,b,c]=ids.map(k=>vertices[k]),index=masks.indexOf(slot),leaf=index>=0;
    const rgb=parseInt(model.palette[slot].slice(1),16);
    // The cards represent a volume of leaves with many orientations.
    // Wrap sunlight around that volume instead of lighting the flat quad.
    const flat=leaf?null:unit(cross(diff(b,a),diff(c,a)));
    const start=n;
    for(let j=0;j<ids.length;j++){
      const [x,y,z]=vertices[ids[j]],h=y/model.meta.height;
      const o=n*plantStride;
      const v=flat||unit([x,plant?1.8:lod===2?9:1.22+h*.9,z]);
      pos.set([x,y,z],o/4);
      for(let k=0;k<3;k++){
        normal[o+12+k]=Math.round(v[k]*127);
        bytes[o+16+k]=(rgb>>(16-k*8))&255;
      }
      normal[o+15]=leaf?Math.round(127*Math.min(1,Math.max(0,h)**1.35)):0;
      bytes[o+19]=!leaf?0:slot==='bloom'?92:lod===2?174:255;
      if(leaf){
        const [u,v]=texcoords[j];
        uv[o/2+10]=Math.round((index%4+u)*65535/4);
        uv[o/2+11]=Math.round(((index>>2)+v)*65535/4);
      }
      n++;
    }
    indices.set([start,start+1,start+2],i);i+=3;
    if(ids.length===4){indices.set([start,start+2,start+3],i);i+=3}
  }
  return {vertices:new Uint8Array(data),indices};
}

// Keep the same world-space root through every representation. Hysteresis
// at both model switches avoids toggling while the camera idles on a seam.
export function plantInstance(t){
  const name=groveName(t);
  if(!name)return null;
  const bed=t.h===undefined;
  const angle=bed?t.a:t.phase,co=Math.cos(angle),si=Math.sin(angle);
  const scale=bed?t.size*.47:t.h/10;
  const breadth=bed?1:.94+.115*Math.sin(angle*5);
  const light=.974+.09*Math.cos((t.variant||0)*1.205+angle*3.96);
  const root=new Float32Array([t.x,(bed?t.y:t.baseY)-(t.buried||0),t.z,scale,co,si,breadth,light]);
  return {root,name,bed,radius:scale*(bed?2.6:8.6),level:-1};
}
export function plantLevel(q,d){
  let level=q.level;
  // Ground-cover triangles disappear well before the last canopy proxy.
  if(q.bed){
    if(d>(level===1?104:92))level=2;
    else level=d<(level===0?39:32)?0:1;
  }else{
    const factor=Math.min(1.33,Math.max(.69,q.root[3]*.66));
    if(d<(level===0?59:51)*factor)level=0;
    else if(d<(level===1?204:179)*factor)level=1;
    else level=2;
  }
  q.level=level;
  return level;
}

// WebGL 1 may lack instancing. Expand visible copies only into a reusable
// buffer, keeping indexed data and identical shader inputs on that path.
export function foliageStream(capacity=16384){
  const vertices=new Uint8Array(capacity*plantStride),indices=new Uint16Array(capacity*3);
  const placements=new Float32Array(capacity*8);
  function write(groups,submit){
    let n=0,p=0;
    function flush(){
      if(p)submit(vertices.subarray(0,n*plantStride),indices.subarray(0,p),placements.subarray(0,n*8));
      n=0;p=0;
    }
    for(const group of groups){
      const {mesh}=group;
      const count=mesh.vertices.length/plantStride;
      if(count>capacity)throw Error('Plant exceeds batch capacity');
      for(const root of group.placements){
        if(n+count>capacity||p+mesh.indices.length>indices.length)flush();
        vertices.set(mesh.vertices,n*plantStride);
        for(let i=0;i<count;i++)placements.set(root,(n+i)*8);
        for(let i=0;i<mesh.indices.length;i++)indices[p++]=mesh.indices[i]+n;
        n+=count;
      }
    }
    flush();
  }
  return {write,vertices,placements,indices};
}
