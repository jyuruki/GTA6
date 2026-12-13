import {placementBatch} from './placement-batch.js';
import library from './studio-talus.js';
import {studioMesh} from './studio-mesh.js';

const models=Object.keys(library),tau=2*Math.PI;
const dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const m=Math.hypot(...a)||1;return a.map(x=>x/m)};
const cache=new Map();

function rockMesh(name,level){
  const key=name+level;
  if(cache.has(key))return cache.get(key);
  const source=library[name],part=studioMesh(source).find(q=>q.bone===level);
  const {vertices,occlusion}=part,around=vertices.map(()=>[]);
  const colors={};
  for(const [k,hex] of Object.entries(source.palette)){
    colors[k]=[1,3,5].map(i=>Number.parseInt(hex.slice(i,i+2),16)/255);
  }
  const faces=part.faces.map(({ids,slot})=>{
    const [a,b,c]=ids.map(i=>vertices[i]);
    const n=unit(cross(sub(b,a),sub(c,a)));
    const face={ids,n,color:colors[slot]};
    for(const i of ids)around[i].push(face);
    return face;
  });
  // Blend mineral colours at shared corners. Preserve the fold at a break
  // in the rock even where both halves happen to be the same colour.
  const dye=around.map((ring,i)=>{
    const v=[0,0,0],gain=(1-(occlusion?.[i]||0)/37.5)/ring.length;
    for(const f of ring)for(let k=0;k<3;k++)v[k]+=gain*f.color[k];
    return v;
  });
  for(const face of faces){
    face.corners=face.ids.map(i=>{
      const v=face.n.map(x=>x*.68);
      for(const f of around[i]){
        if(dot(face.n,f.n)<.585)continue;
        for(let k=0;k<3;k++)v[k]+=f.n[k];
      }
      return unit(v);
    });
    face.ink=face.ids.map(i=>dye[i]);
  }
  const result={vertices,faces};
  cache.set(key,result);
  return result;
}

export function talusMesh(g,name,level){
  const {vertices,faces}=rockMesh(name,level);
  for(const {ids:[i,j,k],n,corners,ink} of faces)
    g.tri(vertices[i],vertices[j],vertices[k],'#908b7d',200,n,corners,null,null,ink);
  return g;
}

// The instanced renderer has one float after XYZ. Store integer size in
// 1/128 m units, slope in tenths and a 10-bit turn. One sign marks red
// sandstone. The entire word fits exactly in a float32 significand.
export function placeTalus(p){
  const size=Math.max(1,Math.min(1023,Math.round(p.size*128)));
  const fall=Math.min(15,Math.ceil(10*(p.fall||0)));
  const turn=Math.round(p.a*1024/tau)&1023;
  const code=size*16384+fall*1024+turn;
  const n=Math.imul(Math.round(p.x*16),0x7137e) ^ Math.imul(Math.round(p.z*16),0x8d251);
  return {name:models[(n>>>0)%models.length],x:p.x,y:p.y,z:p.z,red:!!p.red,
    r:size/128,fall:fall*.1,a:turn*tau/1024,code:p.red?-code:code,level:-1};
}

export function talusLevel(q,distance,simple=false){
  const d=distance/q.r;
  const near=simple?6.4:17,mid=simple?29:61;
  // Leave a dead band at both distances. A breathing camera shouldn't
  // continually replace a rock even if the underlying tile is unchanged.
  if(q.level<0)return q.level=d<near?2:d<mid?1:0;
  if(q.level===2&&d<near*1.15)return 2;
  if(q.level===0&&d>mid*.88)return 0;
  return q.level=d<near*.88?2:d>mid*1.13?0:1;
}

function fit(q,vertices){
  const c=q.r*Math.cos(q.a),s=q.r*Math.sin(q.a);
  return vertices.map(([x,h,z])=>[q.x+x*c-z*s,
    q.y+q.r*(h-q.fall*Math.min(1,Math.max(0,-h/.335))),q.z+x*s+z*c]);
}

function mineral(rgb,red){
  const scale=red?[1.176,.736,.562]:[1,1,1];
  let hex='#';
  for(let i=0;i<3;i++){
    hex+=Math.min(255,Math.round(rgb[i]*255*scale[i])).toString(16).padStart(2,'0');
  }
  return hex;
}

function tint(f,red){
  const key=red?'clay':'stone';
  if(f[key])return f[key];
  return f[key]=mineral([0,1,2].map(i=>(f.ink[0][i]+f.ink[1][i]+f.ink[2][i])/3),red);
}

export function drawTalus(g,p,lod){
  const q=placeTalus(p),mesh=rockMesh(q.name,lod?0:1);
  const v=fit(q,mesh.vertices);
  for(const f of mesh.faces){
    const [a,b,c]=f.ids;
    g.tri(v[a],v[b],v[c],tint(f,q.red));
  }
}

export function visitTalus(stream,frame,eye,inView,draw,pass='colour',basic=false){
  const software=pass==='canvas';
  const power=Math.max(1,Math.min(3,frame.cam?.spyglass||1));
  const reach=software?216:basic?352:530;
  const [x,y,z]=eye;
  stream?.forEach(({rocks})=>{
    if(!rocks?.length)return;
    for(const q of rocks){
      const d2=(q.x-x)**2+(q.y-y)**2+(q.z-z)**2;
      if(d2>Math.min(reach,q.r*(software?71:basic?106:152)*power)**2)continue;
      // Include the extended foot downhill. Also use the centred sphere
      // in the sun pass, so it doesn't disappear at the edge of a shadow.
      const h=q.y+(.09-q.fall*.5)*q.r;
      const r=q.r*Math.sqrt(1+(.6+q.fall*.5)**2);
      if(!inView(q.x,h,q.z,r,q.r))continue;
      const level=talusLevel(q,Math.sqrt(d2)/power,software);
      draw(q.name,level,q.x,q.y,q.z,q.code,q);
    }
  });
}

export function talusBatch(gl,stream,mesh,prepare){
  const ext=stream&&gl.getExtension('ANGLE_instanced_arrays');
  let shader;
  const batch=placementBatch(gl,{...mesh,ext,visit:(frame,eye,visible,draw,pass)=>{
    let ready=pass==='sun';
    visitTalus(stream,frame,eye,visible,(name,level,x,y,z,code)=>{
      if(!ready){prepare(shader.u);ready=true}
      draw(name,level,x,y,z,code);
    },pass,!ext);
  }});
  return {submit(program,...args){shader=program;batch.submit(program,...args)},dispose:batch.dispose};
}

// Keep fitted vertices and face orientation with the current tile only.
// The colour and depth buffer both use the same stretched skirt.
export function projectTalus(stream,frame,eye,visible,draw){
  visitTalus(stream,frame,eye,visible,(name,level,x,y,z,code,q)=>{
    if(q.fitted?.level!==level){
      const mesh=rockMesh(name,level),v=fit(q,mesh.vertices);
      const co=Math.cos(q.a),si=Math.sin(q.a);
      const faces=mesh.faces.map(f=>{
        const pts=f.ids.map(i=>v[i]),[a,b,c]=pts;
        const n=unit(cross(sub(b,a),sub(c,a)));
        const face={pts,n,hex:tint(f,q.red)};
        if(level===2)face.corners=f.corners.map(([nx,ny,nz],i)=>{
          const depth=-mesh.vertices[f.ids[i]][1];
          if(depth>0&&depth<.335)ny/=1+q.fall/.335;
          return {n:unit([co*nx-si*nz,ny,si*nx+co*nz]),color:mineral(f.ink[i],q.red)};
        });
        return face;
      });
      q.fitted={level,faces};
    }
    for(const f of q.fitted.faces){
      const p=f.pts[0],n=f.n;
      if(n[0]*(eye[0]-p[0])+n[1]*(eye[1]-p[1])+n[2]*(eye[2]-p[2])>0)draw(f);
    }
  },'canvas');
}

// The Canvas renderer normally assigns one colour per face. Close to a
// rock this reveals the construction triangles. Fit the two barycentric
// gradients in world space so interpolation also survives near clipping.
export function talusBrush(f,{cam,w,h,forward,up,right,lens,travel},earth,light){
  const [a,b,c]=f.pts,n=f.n;
  const ac=sub(c,a),ab=sub(b,a);
  const m=1/dot(n,cross(ab,ac));
  const origin=[cam.x-a[0],cam.y-a[1],cam.z-a[2]];
  function weight(g){
    return [m*dot(origin,g),m*dot(forward,g),m*dot(right,g),m*dot(up,g)];
  }
  const u=weight(cross(ac,n)),v=weight(cross(n,ab));
  const [p,q,r]=f.corners.map(light);
  const red=p&255,green=p>>8&255,blue=p>>16&255;
  const rx=(q&255)-red,ry=(r&255)-red;
  const gx=(q>>8&255)-green,gy=(r>>8&255)-green;
  const bx=(q>>16&255)-blue,by=(r>>16&255)-blue;
  const {axis,scale}=earth;
  const [na,nb,nc]=f.corners.map(p=>p.n);
  const sweep=travel?Math.min(.176,Math.hypot(...travel)):0;
  return (x,y,reciprocal)=>{
    const d=1/reciprocal,s=(x-w*.5)/lens,t=(h*.5-y)/lens;
    const i=u[0]+(u[1]+u[2]*s+u[3]*t)*d,j=v[0]+(v[1]+v[2]*s+v[3]*t)*d;
    const k=1-i-j;
    const a=(na[0]*k+nb[0]*i+nc[0]*j)**4;
    const b=(na[1]*k+nb[1]*i+nc[1]*j)**4;
    const c=(na[2]*k+nb[2]*i+nc[2]*j)**4;
    const wx=2*(cam.x+(forward[0]+right[0]*s+up[0]*t)*d);
    const wz=2*(cam.z+(forward[2]+right[2]*s+up[2]*t)*d);
    const wy=2*(cam.y+(forward[1]+right[1]*s+up[1]*t)*d)+.154*wx-.091*wz;
    const span=2*Math.max(d/lens,d*d*scale,2.15*sweep);
    const east=a>.003?axis.read(wz,wy,d,span)-1:0;
    const shelf=b>.003?axis.read(wx,wz,d,span)-1:0;
    const north=c>.003?axis.read(wx,wy,d,span)-1:0;
    const tone=1+1.835*(east*a+shelf*b+north*c)/Math.max(.001,a+b+c);
    return 0xff000000|Math.min(255,(blue+bx*i+by*j)*tone)<<16|
      Math.min(255,(green+gx*i+gy*j)*tone)<<8|Math.min(255,(red+rx*i+ry*j)*tone);
  };
}
