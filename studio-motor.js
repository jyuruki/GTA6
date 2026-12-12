import collection from './studio-motors.js';
import {studioMesh} from './studio-mesh.js';
import {tint} from './human-appearance.js';

const normals=new WeakMap();
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=v=>{const k=Math.hypot(...v)||1;return v.map(a=>a/k)};
function normal(a,b,c){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
  return unit([y*w-z*v,z*u-x*w,x*v-y*u]);
}
// Share the smoothing work between all colours and trim levels of a shell.
function shading(part){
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

export function assembleMotor(g,spec,paint,compact=false){
  const shell=collection[spec.shell],{belt,roof,mid}=shell.meta;
  const tall=spec.style==='suv'||spec.style==='van',sport=spec.style==='sport'||spec.style==='coupe';
  const half=tall?2.47:sport?2.31:2.365,w=tall?1.07:sport?1.06:1,r=tall?.43:.375;
  const colors={...shell.palette,paint,shade:tint(paint,.80),light:tint(paint,1.12)};
  if(spec.rim==='Turbine')colors.alloy='#8b99a6';
  if(spec.rim==='Split')colors.alloy='#d0c4aa';
  if(spec.trim==='wing')colors.seat='#853c39';
  const emit=(model,x=0,y=0,z=0,s=1,k=1)=>{
    const flip=([u,v,d])=>[-u,v,d];
    for(const part of studioMesh(model)){
      if(compact&&part.variants==='inside')continue;
      const vertices=part.vertices.map(([u,v,d])=>[x+s*k*u,y+k*v,z+k*d]);
      for(const {ids,slot,corners,n} of shading(part)){
        const color=colors[slot]||slot;
        for(let i=1;i+1<ids.length;i++){
          const b=s<0?i+1:i,c=s<0?i:i+1;
          const ns=[corners[0],corners[b],corners[c]];
          g.tri(vertices[ids[0]],vertices[ids[b]],vertices[ids[c]],color,part.bone,
            s<0?flip(n):n,s<0?ns.map(flip):ns);
        }
      }
    }
  };
  if(compact==='far'){emit(collection[spec.shell+'Lo']);return g}
  emit(shell);
  for(const side of [-1,1])for(const z of [-half*.59,half*.58])
    emit(collection[spec.rim],side*(w-.076),r+.022,z,side,r);
  const trim=collection[spec.trim];
  if(trim){
    if(spec.trim==='basket'||spec.trim==='rails')emit(trim,0,roof+.037,mid);
    else if(spec.trim==='rack'||spec.trim==='bed')emit(trim,0,belt+.028,.859);
    else emit(trim,0,belt+.063,half-.17);
  }
  return g;
}
