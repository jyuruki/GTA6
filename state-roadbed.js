import {cut,join,boundary} from './bridge-surface.js';

// Bench paved mountain roads into the hillside. The surface follows the climb
// along the road with a level cross-section between the two shoulders.
const shoulder=26;
export function buildRoadbeds(roads,land) {
  const joints=new Map();
  const jointKey=(x,z)=>x+','+z;
  for(const r of roads){
    const n=Math.ceil(r.lengthMetres/20),sx=-(r.z2-r.z1)/r.lengthMetres,sz=(r.x2-r.x1)/r.lengthMetres;
    const radius=r.w/2+1;
    const points=[];
    for(let i=0;i<=n;i++){
      const f=i/n,x=i===n?r.x2:r.x1+(r.x2-r.x1)*f,z=i===n?r.z2:r.z1+(r.z2-r.z1)*f;
      const center=land(x,z),left=land(x-sx*radius,z-sz*radius),right=land(x+sx*radius,z+sz*radius);
      points.push({x,z,h:Math.max(center,left,right)});
    }
    if(!points.some(q=>q.h>.4)||r.deck)continue;
    r.bed={points,sx,sz,radius,reach:radius+shoulder};
    for(const p of [points[0],points[n]]){
      const key=jointKey(p.x,p.z);
      joints.set(key,Math.max(joints.get(key)||0,p.h));
    }
  }
  for(const r of roads)if(r.bed){
    const ps=r.bed.points;
    for(const p of [ps[0],ps[ps.length-1]])p.h=joints.get(jointKey(p.x,p.z));
  }
}

// Treat a road cut as a level top with four tapered sides. The rise at
// any point is capped by both ends and both shoulders, measured from the
// natural ground. Across a terrain triangle every one of these is a plane.
// The tracer, painter and tyre probes can therefore use the same surface.
const approach=.052,bank=.151,fall=.175;
export function roadbedHeight(r,x,z,base){
  const {points,sx,sz,radius}=r.bed,dx=x-r.x1,dz=z-r.z1;
  const along=dx*sz-dz*sx;
  const end=Math.min(along,r.lengthMetres-along);
  const edge=radius+shoulder-Math.abs(dx*sx+dz*sz);
  if(edge<=0||end<=0)return base;
  const t=along/r.lengthMetres*(points.length-1),i=Math.min(points.length-2,Math.floor(t));
  const h=points[i].h+(points[i+1].h-points[i].h)*(t-i);
  return base+Math.max(0,Math.min(h-base-fall*Math.max(0,shoulder-edge),approach*end,bank*edge));
}

function banks(r){
  const {sx:s,sz:c,points:p,radius}=r.bed;
  const origin=c*r.x1-s*r.z1,offset=s*r.x1+c*r.z1,L=r.lengthMetres,W=radius+shoulder;
  const slopes=[
    [c*approach,-s*approach,-approach*origin,1],
    [-c*approach,s*approach,approach*(L+origin),1],
    [s*bank,c*bank,bank*(W-offset),1],
    [-s*bank,-c*bank,bank*(W+offset),1]
  ];
  const sections=[],span=L/(p.length-1);
  for(let i=0;i+1<p.length;){
    const h=p[i].h,grade=(p[i+1].h-h)/span;
    let j=i+1;
    while(j+1<p.length&&Math.abs(p[j+1].h-p[j].h-grade*span)<1e-8)j++;
    const top=[grade*c,-grade*s,h-grade*(origin+i*span)];
    const sides=[-fall,fall].map(k=>[top[0]+s*k,top[1]+c*k,top[2]+radius*fall-offset*k]);
    sections.push({hi:j*span,faces:[top,...slopes,...sides]});
    i=j;
  }
  const station=p=>c*p[0]-s*p[2]-origin;
  return function raise(poly,out){
    // Most cut planes only matter near a junction. Reject polygons on
    // the other side before splitting them at changes in the paved grade.
    let a=Infinity,b=-Infinity,l=Infinity,h=-Infinity;
    for(const v of poly){
      const x=station(v),z=s*v[0]+c*v[2]-offset;
      a=Math.min(a,x);b=Math.max(b,x);l=Math.min(l,z);h=Math.max(h,z);
    }
    if(b<=1e-7||a>=L-1e-7||h<=-W+1e-7||l>=W-1e-7){out.push(poly);return}
    let part=poly;
    for(const q of sections){
      if(q.hi<=a+1e-7)continue;
      if(q.hi>=b-1e-7||q===sections.at(-1)){
        join(part,q.faces,out);
        return;
      }
      const after=[];
      const before=cut(part,v=>q.hi-station(v),after);
      if(before.length>=3)join(before,q.faces,out);
      if(!after.length)return;
      part=after[0];
    }
    out.push(part);
  };
}

function footprint(r,expand){
  return {x:(r.x1+r.x2)*.5,z:(r.z1+r.z2)*.5,
    c:(r.x2-r.x1)/r.lengthMetres,s:(r.z2-r.z1)/r.lengthMetres,
    length:r.lengthMetres*.5,width:r.w*.5+expand};
}
function touches(a,b){
  const u=b.x-a.x,v=b.z-a.z;
  if(Math.abs(u)>a.length+b.length+a.width+b.width||Math.abs(v)>a.length+b.length+a.width+b.width)return false;
  const c=Math.abs(a.c*b.c+a.s*b.s),s=Math.abs(a.s*b.c-a.c*b.s);
  return Math.abs(u*a.c+v*a.s)<a.length+b.length*c+b.width*s&&
    Math.abs(v*a.c-u*a.s)<a.width+b.width*c+b.length*s&&
    Math.abs(u*b.c+v*b.s)<b.length+a.length*c+a.width*s&&
    Math.abs(v*b.c-u*b.s)<b.width+a.width*c+a.length*s;
}

export function hillsidePainter(g,roads,relief,junctions){
  const cuttings=roads.filter(r=>r.bed).map(r=>({r,box:footprint(r,1+shoulder),raise:banks(r)}));
  const tri=g.terrainTri||g.tri,groups=new Map();
  function painter(r,sources){
    function paint(poly,color,lift){
      const bias=lift??poly[0][1];
      relief.drape(poly,color,relief.heightAt,null,polygon=>{
        let pieces=[polygon.map(([x,y,z])=>{
          const ground=relief.heightAt(x,z);
          return [x,ground+(lift==null?0:y),z,ground];
        })];
        for(const src of sources){
          // Each bank already has its own polygon above the natural
          // ground. Neighbouring banks cover it where they are higher.
          if(bias<0&&src.r!==r)continue;
          const out=[];
          for(const part of pieces)src.raise(part,out);
          pieces=out;
        }
        for(const part of pieces){
          if(bias<0&&part.every(p=>p[1]-p[3]<.0001))continue;
          const row=boundary(part).map(([x,y,z])=>[x,y+bias,z]);
          for(let i=2;i<row.length;i++){
            if(bias<0)relief.terrainFace(row[0],row[i-1],row[i]);
            else tri(row[0],row[i-1],row[i],color,0);
          }
        }
      });
    }
    return {paint,graded:true,tri:(a,b,c,col)=>paint([a,b,c],col),quad:(a,b,c,d,col)=>paint([a,b,c,d],col)};
  }
  for(const r of roads){
    const box=footprint(r,1.22);
    box.length+=Math.max(Math.abs(r.miterStart||0),Math.abs(r.miterEnd||0))*(r.w*.5+.9);
    const sources=cuttings.filter(q=>touches(box,q.box));
    if(sources.length)groups.set(r,painter(r,sources));
  }
  for(const j of junctions){
    const width=j.w/2+.05;
    const box={x:j.x,z:j.z,c:1,s:0,width,length:width};
    const sources=cuttings.filter(q=>touches(box,q.box));
    if(sources.length)groups.set(j,painter(j,sources));
  }
  return groups;
}

export function paintRoadShoulders(g,r){
  const {sx,sz,radius}=r.bed;
  const point=(end,off)=>[(end?r.x2:r.x1)+sx*off,-.006,(end?r.z2:r.z1)+sz*off];
  for(const side of [-1,1]){
    // The pavement ends at radius - .10, 11 mm above the bank.
    // Tuck the bank just under that edge so an oblique line of sight
    // never reaches the dark, ungraded valley through a hairline gap.
    const lo=side*(radius-.194),hi=side*(radius+shoulder);
    const row=[point(0,lo),point(0,hi),point(1,hi),point(1,lo)];
    if(side<0)row.reverse();
    g.paint(row,'#8e886c');
  }
}
