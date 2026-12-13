import {cut,boundary} from './bridge-surface.js';

// Coordinates along the centreline and across it, in metres. On gentle
// bends the edges meet at a shared cross-section, including the shoulder.
export function pavementPoint(r,s,o,y){
  const u=s+o*(s===0?r.miterStart||0:s===r.lengthMetres?r.miterEnd||0:0);
  const dx=(r.x2-r.x1)/r.lengthMetres,dz=(r.z2-r.z1)/r.lengthMetres;
  return [r.x1+dx*u-dz*o,y,r.z1+dz*u+dx*o];
}

function describe(r){
  const vertex=(s,o)=>pavementPoint(r,s,o*r.w*.5,0);
  const p=[vertex(0,1),vertex(r.lengthMetres,1),vertex(r.lengthMetres,-1),vertex(0,-1)];
  const x=p.map(v=>v[0]),z=p.map(v=>v[2]);
  const sides=p.map((a,i)=>{
    const b=p[(i+1)%4],dx=b[0]-a[0],dz=b[2]-a[2],inv=1/Math.hypot(dx,dz);
    return v=>((v[0]-a[0])*dz-(v[2]-a[2])*dx)*inv;
  });
  return {r,p,minX:Math.min(...x),maxX:Math.max(...x),minZ:Math.min(...z),maxZ:Math.max(...z),sides};
}

function subtract(poly,sides,out){
  if(sides.some(dist=>poly.every(p=>dist(p)<=1e-7))){out.push(poly);return}
  const keep=[];
  for(const dist of sides){
    poly=cut(poly,dist,keep);
    if(poly.length<3)break;
  }
  for(const p of keep){
    const q=boundary(p);
    if(q.length>=3)out.push(q);
  }
}

// Give the main carriageway priority through a merge. Two independently
// triangulated roads at the same height otherwise swap depth order between
// frames, showing and hiding the paint. Only cut the actual overlap. The
// rest of a ramp retains its original width, turn arrows and dash spacing.
export function joinPavement(roads,joints){
  for(const j of joints.values()){
    if(j.count!==2)continue;
    const [a,b]=j.arms;
    if(a.r.w!==b.r.w)continue;
    const k=(a.dx*b.dz-a.dz*b.dx)/(1-a.dx*b.dx-a.dz*b.dz);
    // Stay within the end radius of the road and the first deck panel.
    if(!(Math.abs(k)*(j.w/2+.9)<Math.min(Math.sqrt(.3*(j.w+2.1)),2.8,a.n*.2,b.n*.2)))continue;
    a.r[a.rev?'miterEnd':'miterStart']=k;
    b.r[b.rev?'miterEnd':'miterStart']=-k;
    j.miter=true;
  }
  const sweep=roads.map(describe).sort((a,b)=>a.minX-b.minX);
  const overlaps=new Map();
  for(let i=0;i<sweep.length;i++){
    const a=sweep[i];
    for(let j=i+1;j<sweep.length;j++){
      const b=sweep[j];
      if(b.minX>=a.maxX)break;
      if(b.minZ>=a.maxZ||b.maxZ<=a.minZ)continue;
      if(a.sides.some(d=>b.p.every(p=>d(p)<=1e-7))||b.sides.some(d=>a.p.every(p=>d(p)<=1e-7)))continue;
      const [main,minor]=a.r.w>b.r.w||a.r.w===b.r.w&&a.r.lengthMetres>b.r.lengthMetres?[a,b]:[b,a];
      if(!overlaps.has(minor.r))overlaps.set(minor.r,[]);
      overlaps.get(minor.r).push(main.sides);
    }
  }
  return function exposed(r,polygon){
    let result=[polygon];
    for(const sides of overlaps.get(r)||[]){
      const out=[];
      for(const part of result)subtract(part,sides,out);
      result=out;
    }
    return result;
  };
}
