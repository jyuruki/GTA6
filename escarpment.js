import archive from './studio-escarpment.js';

// The four Blender meshes replace groups of 20.5 m survey squares. Their
// outer knots are evaluated against the same survey as the neighbouring
// triangles. A saved trail, the photo camera and a hiker use this surface.
const key=(i,j)=>i+j*2048,tracked=new Map(archive.map(p=>[p.trail,p.start]));
export const firstCut=id=>tracked.get(id)??Infinity;
const normalize=(x,y,z)=>{const m=1/Math.hypot(x,y,z);return [x*m,y*m,z*m]};
const plants=['#596747','#6c7653','#6f794c','#86855a'];
const stone=['#756d5c','#7b796b','#887c6d','#8f8977','#98937e','#a69f87','#b1a58f'];
const ochre=['#78533f','#855e48','#925e43','#96684e','#9d7152','#a77c5b','#ad8461'];
function color(h,ny,sky,type,red){
  if(type===1)return red?'#b0875e':'#b29970';
  if(type===2)return red?'#966341':'#8c765b';
  if(ny>.84&&h<415)return plants[Math.min(3,Math.floor((sky-.55)*7+ny-1+.72))]??plants[0];
  return (red?ochre:stone)[Math.min(6,Math.max(0,Math.floor((sky-.62)*9+2*ny+Math.min(2,h/335))))];
}
function decode(p,x0,z0,s,base){
  const src=atob(p.data);
  let i=0,x=0,y=0,z=0;
  function index(){
    let k,v=0,step=1;
    do{
      if(i>=src.length||step>2**28)throw Error('Damaged survey on '+p.trail);
      k=src.charCodeAt(i++);v+=(k&127)*step;step*=128;
    }while(k>127);
    return v;
  }
  function delta(v=index()){return v&1?-(v+1)/2:v/2}
  const n=index(),points=[],heights=[],normals=[],tones=[],red=p.id==='red-bluff';
  for(let k=0;k<n;k++){
    x+=delta();y+=delta();z+=delta();
    const code=src.charCodeAt(i++),nx=src.charCodeAt(i++)-128,nz=src.charCodeAt(i++)-128;
    const flag=code>>6;
    let a=p.cx+x/4096,b=y/4096,c=p.cz+z/4096;
    if(flag===1){
      a=x0+s*Math.round((a-x0)/s);c=z0+s*Math.round((c-z0)/s);
      b=base(a,c);
    }
    // The low skirt clears the road and shore overlays. Keep the footpath
    // on its actual grade, including both meeting edges at the trailhead.
    heights.push(b);
    points.push([a,flag>=2?b:flag===1&&b<1e-8?-.038:b-.018,c]);
    normals.push(normalize(nx,Math.max(.25,127-Math.abs(nx)-Math.abs(nz)),nz));
    // Open sky, edge of the footpath, and local rock formation.
    tones.push([(code&63)/63,flag===2?0:flag===3?.63:1,red?.061:0]);
  }
  const triangles=new Uint16Array(index()*4);
  let prev=0;
  for(let k=0;k<triangles.length;k+=4){
    const v=index(),a=prev+delta(v>>2),b=a+delta(),c=b+delta();
    triangles[k]=a;triangles[k+1]=b;triangles[k+2]=c;triangles[k+3]=v&3;
    prev=c;
  }
  const cells=[];let cell=0;
  while(i<src.length)cells.push(cell+=index());
  return {points,heights,normals,tones,triangles,cells,red};
}

export function createEscarpment(x0,z0,s,base,g){
  const lookup=new Map(),coarse=new Map(),cellX=x=>Math.floor((x-x0)/s),cellZ=z=>Math.floor((z-z0)/s);
  const hill=(i,j)=>key(i>>2,j>>2);
  let south=-Infinity,north=Infinity;
  for(const patch of archive){
    const {points,heights,normals,tones,triangles,cells,red}=decode(patch,x0,z0,s,base);
    for(const k of cells){
      lookup.set(k,[]);
      const i=k%2048,j=(k-i)/2048;
      coarse.set(hill(i,j),Infinity);
      north=Math.min(north,z0+j*s);south=Math.max(south,z0+(j+1)*s);
    }
    for(let k=0;k<triangles.length;k+=4){
      const ia=triangles[k],ib=triangles[k+1],ic=triangles[k+2],type=triangles[k+3];
      const a=points[ia],b=points[ib],c=points[ic];
      const u=b[0]-a[0],v=b[2]-a[2],w=c[0]-a[0],t=c[2]-a[2];
      const r=b[1]-a[1],h=c[1]-a[1],det=u*t-w*v;
      if(det>=0)throw Error('Reversed face on '+patch.id);
      // Index against every square touched by the triangle bounds.
      // Store the two barycentric gradients and the original elevations.
      const y=heights[ia];
      const q={a,pu:t/det,qu:-w/det,pv:-v/det,qv:u/det,y,r:heights[ib]-y,h:heights[ic]-y};
      const lo=cellX(Math.min(a[0],b[0],c[0])),hi=cellX(Math.max(a[0],b[0],c[0]));
      const lz=cellZ(Math.min(a[2],b[2],c[2])),hz=cellZ(Math.max(a[2],b[2],c[2]));
      const floor=Math.min(a[1],b[1],c[1]);
      for(let j=lz;j<=hz;j++)for(let i=lo;i<=hi;i++){
        const bin=lookup.get(key(i,j));
        if(!bin)continue;
        bin.push(q);
        const p=hill(i,j);coarse.set(p,Math.min(coarse.get(p),floor));
      }
      const n=normalize(r*t-v*h,-det,u*h-r*w);
      const ink=[tones[ia],tones[ib],tones[ic]];
      const sky=(ink[0][0]+ink[1][0]+ink[2][0])/3;
      const tint=color((a[1]+b[1]+c[1])/3,n[1],sky,type,red),tag=type?37:36;
      if(g.terrainTri){
        // A horizontal ledge shares its edge with a near-vertical cliff.
        // Keep those normals apart to stop the top projection from running
        // in straight streaks down the rock. Smooth shallow slopes as usual.
        const adjust=normal=>{
          const k=normal[0]*n[0]+normal[1]*n[1]+normal[2]*n[2];
          const t=Math.min(.95,Math.max(.16,(1-k)*2.05));
          return normalize(normal[0]*(1-t)+n[0]*t,normal[1]*(1-t)+n[1]*t,normal[2]*(1-t)+n[2]*t);
        };
        const field=type===1?null:[adjust(normals[ia]),adjust(normals[ib]),adjust(normals[ic])];
        g.terrainTri(a,b,c,tint,tag,n,field,null,null,ink);
      }else g.tri(a,b,c,tint,tag);
    }
  }
  function height(x,z){
    if(z<north||z>south)return;
    const tris=lookup.get(key(cellX(x),cellZ(z)));
    if(!tris)return;
    for(const q of tris){
      const dx=x-q.a[0],dz=z-q.a[2];
      const u=dx*q.pu+dz*q.qu,v=dx*q.pv+dz*q.qv;
      if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8)return q.y+u*q.r+v*q.h;
    }
  }
  return {height,cell:(i,j)=>lookup.has(key(i,j)),floor:(i,j)=>coarse.get(key(i,j))};
}
