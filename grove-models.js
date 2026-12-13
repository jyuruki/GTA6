import library from './studio-botany.js';
import {masks,samples} from './studio-foliage.js';
import {studioMesh} from './studio-mesh.js';

const names={pine:'fir',hardwood:'oak',mangrove:'mangrove',cypress:'swamp',sabal:'sabal',palm:'palm',
  oats:'oatsBed',grape:'grapeBed',vine:'vineBed',firewheel:'firewheelBed',
  grass:'grassBed',knees:'kneeBed',heath:'grassBed',reed:'reedBed',fern:'fernBed',flowers:'bloomBed',palmetto:'fanBed'};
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
// Curved leaves share one continuous UV chart. A blade that bends
// through six sections must still carry a single midrib from root to tip.
export function leafPanel(model,slot){
  const patch=model.meta.panels?.[slot];
  const [key,l,b,r,t]=patch||[slot,0,0,1,1];
  const tile=masks.indexOf(key);
  if(tile<0)return {};
  return {key,tile,uv:patch?[[l,b],[r,b],[r,t],[l,t]]:texcoords};
}

export function bladeFlex(key,y,t,bed){
  if(!key)return 0;
  const h=Math.max(0,y/(bed?2:10));
  if(key==='frond'||key==='fan')return Math.min(1,t**1.55*(bed?.78:1));
  if(key==='coast'||key==='inland')return Math.min(1,h**1.65)*.43;
  if(key==='lace')return t**1.57;
  return Math.min(1,h**1.18)*t**1.32;
}

// Use Blender's loft topology for a continuous cylinder on every branch.
// Distances are measured along the curved centreline, so a horizontal
// limb carries the grain all the way from its fork to its needles.
export function barkCharts(name,lod){
  const model=library[name];
  const sections=model.meta.bark?.[lod],data=new Map();
  if(!sections)return data;
  const {vertices,faces}=studioMesh(model)[lod];
  const tag=name==='palm'||name==='sabal'?3:name==='fir'||name==='slash'?9:6;
  for(const [start,n,...distance] of sections){
    const x=start*73%311/311,y=start*179%241/241;
    const normals=new Map(),tints=name==='kneeBed'?new Map():null;
    for(let i=0;i<distance.length-1;i++){
      const low=distance[i]/2000+y,top=distance[i+1]/2000+y;
      for(let j=0;j<n;j++){
        const face=faces[start+i*n+j],{ids}=face;
        const left=j/n+x,right=(j+1)/n+x;
        const uv=[[left,low],[left,top],[right,top],[right,low]];
        const [a,b,c,d]=ids.map(k=>vertices[k]);
        const direction=unit(cross(diff(c,a),diff(d,b)));
        const corners=ids.map(id=>{
          let v=normals.get(id);
          if(!v){v=[0,0,0];normals.set(id,v)}
          for(let k=0;k<3;k++)v[k]+=direction[k];
          return v;
        });
        let tint;
        if(tints){
          // Moss follows the irregular wet margin, spanning the shared
          // mesh rings without a hard horizontal stripe between panels.
          const rgb=parseInt(model.palette[face.slot].slice(1),16);
          tint=ids.map(id=>{
            let c=tints.get(id);
            if(!c){c=[0,0,0,0];tints.set(id,c)}
            c[0]+=rgb>>16;c[1]+=rgb>>8&255;c[2]+=rgb&255;c[3]++;
            return c;
          });
        }
        data.set(face,{tag,uv,corners,tint});
      }
    }
    for(const v of normals.values()){
      const k=1/(Math.hypot(...v)||1);
      for(let i=0;i<3;i++)v[i]*=k;
    }
  }
  return data;
}

// Shared colour and direction across adjoining petals and fruit. The
// Blender preview bakes the same faces into its Petal tint attribute.
function blossomSurface(model,vertices,faces,out){
  if(!model.meta.silk)return;
  const slots=new Set(model.meta.silk),smooth=new Map();
  for(const f of faces){
    if(!slots.has(f.slot))continue;
    const rgb=parseInt(model.palette[f.slot].slice(1),16);
    const [a,b,c,d]=f.ids.map(i=>vertices[i]);
    const n=unit(cross(diff(c,a),diff(d||c,b)));
    const points=f.ids.map(i=>{
      let corner=smooth.get(i);
      if(!corner){corner={axis:[0,0,0],tone:[0,0,0,0]};smooth.set(i,corner)}
      const {axis,tone}=corner;
      for(let k=0;k<3;k++)axis[k]+=n[k];
      tone[0]+=rgb>>16;tone[1]+=rgb>>8&255;tone[2]+=rgb&255;tone[3]++;
      return corner;
    });
    out.set(f,{tag:0,corners:points.map(c=>c.axis),tint:points.map(c=>c.tone)});
  }
  for(const {axis} of smooth.values()){
    const norm=Math.hypot(...axis);
    if(norm<.0001)axis.splice(0,3,0,1,0);
    else for(let i=0;i<3;i++)axis[i]/=norm;
  }
}

export function plantMesh(name,lod){
  const model=library[name],plant=model.meta.height===2;
  const group=studioMesh(model).find(p=>p.bone===lod);
  if(!group)return null;
  const {faces,vertices}=group,grain=barkCharts(name,lod);
  blossomSurface(model,vertices,faces,grain);
  let corners=0,count=0;
  for(const {ids} of faces){corners+=ids.length;count+=3*(ids.length-2)}
  const data=new ArrayBuffer(corners*plantStride),indices=new Uint16Array(count);
  const bytes=new Uint8Array(data),normal=new Int8Array(data),uv=new Uint16Array(data),pos=new Float32Array(data);
  const words=new Uint32Array(data),last=new Int32Array(vertices.length).fill(-1);
  let n=0,i=0,tail=count;
  for(const face of faces){
    const {ids,slot}=face;
    const [a,b,c]=ids.map(k=>vertices[k]);
    const {tile:index,uv:chart,key}=leafPanel(model,slot),leaf=!!key;
    const rgb=parseInt(model.palette[slot].slice(1),16);
    // Six low bits locate the chart on an eight by eight grid. Two
    // high bits distinguish ordinary foliage, distant trees and flowers.
    let surface=0;
    if(leaf){
      const far=lod===2,accent=key==='bloom'||key==='oats';
      const col=index%4*2+(far?2*chart[0][0]:0);
      const row=(index>>2)*2+(far?2*chart[0][1]:0);
      surface=(accent?64:far?128:192)+row*8+col;
    }
    // The cards represent a volume of leaves with many orientations.
    // Wrap sunlight around that volume instead of lighting the flat quad.
    const wood=grain.get(face);
    const flat=leaf||wood?null:unit(cross(diff(b,a),diff(c,a)));
    const quad=[];
    for(let j=0;j<ids.length;j++){
      const id=ids[j],[x,y,z]=vertices[id],h=y/model.meta.height;
      const o=n*plantStride;
      const v=flat||wood?.corners[j]||unit([x,plant?1.8:lod===2?9:1.22+h*.9,z]);
      const tint=wood?.tint?.[j];
      const light=leaf&&lod!==2?.778+.26*chart[j][1]:
        wood?.tag===3?.75+.25*Math.min(1,Math.max(0,y*1.81)):1;
      pos.set([x,y,z],o/4);
      for(let k=0;k<3;k++){
        normal[o+12+k]=Math.round(v[k]*127);
        const channel=tint?tint[k]/tint[3]:rgb>>(16-k*8)&255;
        bytes[o+16+k]=Math.min(255,Math.round(channel*light));
      }
      normal[o+15]=leaf?Math.round(127*bladeFlex(key,y,chart[j][1],plant)):0;
      bytes[o+19]=leaf?surface:(wood?.tag||0);
      uv[o/2+10]=uv[o/2+11]=0;
      if(leaf){
        const [u,v]=chart[j];
        uv[o/2+10]=Math.round((index%4+u)*65535/4);
        uv[o/2+11]=Math.round(((index>>2)+v)*65535/4);
      }else if(wood?.tag){
        // The trunk fits one turn in U and up to eight repeats in V.
        const [u,v]=wood.uv[j];
        uv[o/2+10]=Math.round(u*65535/2);
        uv[o/2+11]=Math.round(v*65535/8);
      }
      // Reuse a corner only when the normal, wind, colour and UV agree.
      // UV seams and hard cuts remain distinct on coincident positions.
      const k=last[id],start=o/4+3,back=k*6+3;
      if(k>=0&&words[start]===words[back]&&words[start+1]===words[back+1]&&words[start+2]===words[back+2]){
        quad.push(k);
      }else{
        last[id]=n;quad.push(n++);
      }
    }
    const size=ids.length===4?6:3;
    const start=leaf?tail-=size:i;
    if(!leaf)i+=size;
    indices.set([quad[0],quad[1],quad[2]],start);
    if(size===6)indices.set([quad[0],quad[2],quad[3]],start+3);
  }
  // Keep leaf order consistent with Blender when drawing translucent tips.
  for(let a=i,b=count-3;a<b;a+=3,b-=3){
    for(let c=0;c<3;c++){
      const k=indices[a+c];indices[a+c]=indices[b+c];indices[b+c]=k;
    }
  }
  return {vertices:bytes.slice(0,n*plantStride),indices,solid:i};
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
  // Dune plants use the two spare fields for a local ground plane.
  // The negative marker preserves the 32-byte instancing format.
  let detail=0;
  if(bed&&t.dx!=null&&t.dz!=null){
    root[6]=t.dx-2;root[7]=t.dz;
    detail=name==='oatsBed'?17:name==='grapeBed'?14:9;
  }
  return {root,name,bed,detail,radius:scale*(bed?2.6:8.6),level:-1};
}
export function plantLevel(q,d){
  let level=q.level;
  // Ground-cover triangles disappear well before the last canopy proxy.
  if(q.bed){
    if(d>(level===1?104:92))level=2;
    else if(q.detail)level=d<q.detail*(level===0?1.24:1)?0:1;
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
  function write(groups,submit,range=0){
    let n=0,p=0;
    function flush(){
      if(p)submit(vertices.subarray(0,n*plantStride),indices.subarray(0,p),placements.subarray(0,n*8));
      n=0;p=0;
    }
    for(const group of groups){
      const {mesh}=group;
      const count=mesh.vertices.length/plantStride;
      const start=range===2?mesh.solid:0;
      const end=range===1&&group.lod?mesh.solid:mesh.indices.length;
      if(start===end)continue;
      if(count>capacity)throw Error('Plant exceeds batch capacity');
      for(const root of group.placements){
        if(n+count>capacity||p+end-start>indices.length)flush();
        vertices.set(mesh.vertices,n*plantStride);
        for(let i=0;i<count;i++)placements.set(root,(n+i)*8);
        for(let i=start;i<end;i++)indices[p++]=mesh.indices[i]+n;
        n+=count;
      }
    }
    flush();
  }
  return {write,vertices,placements,indices};
}
