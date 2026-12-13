import library from './studio-rim.js';
import {studioMesh} from './studio-mesh.js';
import {trailSide} from './trail-width.js';

export const cedarFile=library.lookout.meta.texture;
const metal=new Set(['metal','bolt','bronze']);
const timber=199;

function place(g,model,lod,point,{threshold=false,cap=false,shift=0}={}){
  const {width,run}=model.meta;
  for(const part of studioMesh(model)){
    if(part.bone===(lod?1:2)||part.variants==='threshold'&&!threshold||cap&&part.variants==='rail')continue;
    const vertices=part.vertices.map(p=>point(...p));
    for(const {ids,slot} of part.faces){
      const [a,b,c,d]=ids,color=model.palette[slot],tag=metal.has(slot)?1:0;
      if(slot==='boards'){
        // Repeat the texture on the two halves of a platform. A span
        // uses its full width. Rotate between intact rows at each join.
        const left=part.vertices[a][0]<0;
        const runAt=k=>vertices[c][k]+vertices[d][k]-vertices[a][k]-vertices[b][k];
        const heading=(Math.atan2(runAt(2),runAt(0))/(2*Math.PI)+1)%1;
        const uv=ids.map(i=>{
          const [x,,z]=part.vertices[i];
          const along=width>5?x*2/width+(left?1:0):x/width+.5;
          return [shift%2?1-along:along,(shift/24-z/run)*.5,heading];
        });
        const panel=(i,j,k)=>g.tri(vertices[ids[i]],vertices[ids[j]],vertices[ids[k]],color,timber,
          null,null,null,null,[uv[i],uv[j],uv[k]]);
        panel(0,1,2);panel(0,2,3);
      }else if(d==null)g.tri(vertices[a],vertices[b],vertices[c],color,tag);
      else g.quad(vertices[a],vertices[b],vertices[c],vertices[d],color,tag);
    }
  }
}

export function platform(g,deck,lod,ground){
  const wet=deck.trail.biome==='wetland';
  function point(x,y,z){
    const [u,v]=deck.endAt(x,-z);
    // Each pile has its own survey point. Sink the foot into the rock or
    // below the waterline, preserving the exact height of the frame.
    const h=y< -2?Math.min(deck.y-.5,ground(u,v)-.27,wet?-.92:Infinity):deck.y+y;
    return [u,h,v];
  }
  place(g,library.lookout,lod,point);
}

export function boardwalk(g,s,lod){
  const {a,b,index}=s;
  function point(x,y,z){
    const f=-z/library.span.meta.run;
    // Interpolate the two mitres, including the true cross-slope. Both
    // spans sharing a joint read exactly the same endpoint coordinates.
    const side=x*2/library.span.meta.width;
    function at(p){
      const v=trailSide(p,side);
      return [p.x+p.ox*v,p.y+y,p.z+p.oz*v];
    }
    if(!f)return at(a);
    if(f===1)return at(b);
    const start=at(a),end=at(b);
    return start.map((t,k)=>t+f*(end[k]-t));
  }
  place(g,library.span,lod,point,{threshold:index===1,shift:(index*7+1)%24});
}

function anchor(p,side){
  const u=trailSide(p,side)*.942;
  if(Math.hypot(u*p.ox,u*p.oz)<1.13)return null;
  return {x:p.x+p.ox*u,y:p.y,z:p.z+p.oz*u};
}

export function rimSection({a,b,board,index,trail},side,ground){
  if(board||a.s<18||a.y<22||trail.length-b.s<6||b.s-a.s<1.48)return null;
  // Check beyond the lip on the exposed side. Omit the narrow inner
  // corners of switchbacks and the turnout at the viewing platform.
  function fall(p){
    const k=side*4.3/Math.hypot(p.ox,p.oz);
    return p.y-ground(p.x+p.ox*k,p.z+p.oz*k);
  }
  const u=fall(a),v=fall(b);
  if(u+v<7.2||Math.min(u,v)<1.8)return null;
  const start=anchor(a,side),end=anchor(b,side);
  if(!start||!end)return null;
  const dx=end.x-start.x,dz=end.z-start.z,length=Math.hypot(dx,dz);
  if(length<1.3||Math.abs(end.y-start.y)>.45*length)return null;
  return {start,end,dx,dz,length,side,index,last:true};
}

export function cliffRail(g,section,lod){
  const {start,end,dx,dz,length,last}=section;
  const pos=(x,y,z)=>{
    const f=-z/library.rim.meta.run;
    return [start.x+f*dx-x*dz/length,start.y+(end.y-start.y)*f+y,start.z+f*dz+x*dx/length];
  };
  place(g,library.rim,lod,pos);
  if(last)place(g,library.rim,lod,(x,y,z)=>pos(x,y,z-library.rim.meta.run),{cap:true});
}
