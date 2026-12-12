import {createRidgeBounds} from './terrain-visibility.js';
import {createMountainPatches} from './state-mountains.js';
// A continuous triangular height field under both the trail mesh and tyre probes.
// The reference is planimetric. Ridge positions follow the shaded national park;
// elevations, including the smaller northeastern hills, are original estimates.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function bump(u,v,x,z,rx,rz,angle){
  const dx=u-x,dz=v-z,c=Math.cos(angle),s=Math.sin(angle);
  const a=(dx*c+dz*s)/rx,b=(dz*c-dx*s)/rz;
  const t=Math.max(0,1-a*a-b*b);
  return t*t;
}
export function createStateRelief(bounds,scaleX,scaleZ,terrain,g,roadChains){
  const spacing=82,cols=Math.ceil((bounds.maxX-bounds.minX)/spacing)+1,rows=Math.ceil((bounds.maxZ-bounds.minZ)/spacing)+1;
  const heights=new Float32Array(cols*rows),shore=new Float32Array(cols*rows);
  const x0=bounds.minX,z0=bounds.minZ;
  const wx=i=>x0+i*spacing,wz=j=>z0+j*spacing;
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=wx(i),z=wz(j),id=j*cols+i;
    shore[id]=terrain(x,z)==='water'?0:10000;
    if(i&&j)shore[id]=Math.min(shore[id],shore[id-1]+1,shore[id-cols]+1,shore[id-cols-1]+1.414);
  }
  for(let j=rows-1;j>=0;j--)for(let i=cols-1;i>=0;i--){
    const k=j*cols+i;
    if(i+1<cols&&j+1<rows)shore[k]=Math.min(shore[k],shore[k+1]+1,shore[k+cols]+1,shore[k+cols+1]+1.414);
    const u=wx(i)/scaleX+310,v=wz(j)/scaleZ+425;
    if(v>343||shore[k]<1.6)continue;
    const crest=bump(u,v,284,196,85,42,-.39);
    const ridge=253*crest+141*bump(u,v,311,197,53,27,-.20)+118*bump(u,v,257,217,50,27,-.64)
      +91*bump(u,v,356,169,59,22,.22)+82*bump(u,v,405,229,44,26,.72)
      +72*bump(u,v,290,151,67,30,-.27)+48*bump(u,v,334,260,95,36,.24)
      +44*bump(u,v,214,305,42,43,-.40);
    const texture=(Math.sin(u*.103+Math.cos(v*.065))*Math.cos(v*.118)+.4*Math.sin(u*.23-v*.15))*.065;
    heights[k]=Math.max(0,ridge*(1+texture))*clamp((shore[k]-1.5)/7,0,1);
  }
  // Relax the sampled ridge along road corridors before triangulation. The
  // envelope has a 17% axial grade on either world axis, bounding any direction
  // of travel in the road cells to 24.1%. Cliffs farther from roads may be steeper.
  const roadCell=new Uint8Array(cols*rows);
  for(const chain of roadChains){
    for(let k=3;k+1<chain.length;k+=2){
      const xA=(chain[k-2]/80-310)*scaleX,zA=(chain[k-1]/80-425)*scaleZ;
      const dx=(chain[k]/80-310)*scaleX-xA,dz=(chain[k+1]/80-425)*scaleZ-zA;
      if(Math.min(zA,zA+dz)>-1550)continue;
      const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/(spacing*.7)));
      for(let h=0;h<=n;h++){
        const ix=Math.floor((xA+dx*h/n-x0)/spacing),iz=Math.floor((zA+dz*h/n-z0)/spacing);
        for(let j=Math.max(0,iz-2);j<=Math.min(rows-1,iz+2);j++)
          for(let i=Math.max(0,ix-2);i<=Math.min(cols-1,ix+2);i++)roadCell[j*cols+i]=1;
      }
    }
  }
  for(let pass=0;pass<8;pass++){
    let changed=false;
    for(const direction of [1,-1]){
      let k=direction>0?0:heights.length-1;
      for(let n=0;n<heights.length;n++,k+=direction){
        if(!heights[k])continue;
        const maxStep=spacing*(roadCell[k] ? .17 : .57);
        const neighbour=Math.min(heights[k-1]??0,heights[k+1]??0,heights[k-cols]??0,heights[k+cols]??0);
        if(heights[k]>neighbour+maxStep+.001){heights[k]=neighbour+maxStep;changed=true;}
      }
    }
    if(!changed)break;
  }
  const visibility=createRidgeBounds(x0,z0,spacing,cols,rows);
  const mountains=createMountainPatches({x0,z0,spacing,scaleX,scaleZ});
  function heightAt(x,z){
    const gx=(x-x0)/spacing,gz=(z-z0)/spacing,i=Math.floor(gx),j=Math.floor(gz);
    if(i<0||j<0||i+1>=cols||j+1>=rows)return 0;
    const fx=gx-i,fz=gz-j,k=j*cols+i,a=heights[k],b=heights[k+1],c=heights[k+cols],d=heights[k+cols+1];
    const base=fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz);
    return mountains.refined(i,j)?base+mountains.height(x,z):base;
  }
  const tri=(a,b,c,color,mat=36)=>g.terrainTri?g.terrainTri(a,b,c,color,mat):g.tri(a,b,c,color,mat);
  const colors=['#6f885f','#68835b','#627e55','#58764f','#536f4d','#66805a','#74805b'];
  for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
    const k=j*cols+i,ha=heights[k],hb=heights[k+1],hc=heights[k+cols],hd=heights[k+cols+1];
    // Mountain displacement is nonnegative. Coarse cells also supply a
    // conservative floor for every triangle of the finer summit mesh.
    visibility.put(i,j,Math.min(ha,hb,hc,hd)-.018);
    if(mountains.refined(i,j)){
      const step=spacing/4;
      for(let zz=0;zz<4;zz++)for(let xx=0;xx<4;xx++){
        const x=wx(i)+xx*step,z=wz(j)+zz*step;
        const p=(dx,dz)=>[x+dx,heightAt(x+dx,z+dz)-.018,z+dz];
        const a=p(0,0),b=p(step,0),c=p(0,step),d=p(step,step);
        const grade=Math.max(Math.abs(a[1]-b[1]),Math.abs(a[1]-c[1]),Math.abs(d[1]-c[1]))/step;
        const level=(a[1]+b[1]+c[1]+d[1])*.25;
        const band=Math.sin(level*.066+x*.0034+Math.cos(z*.005));
        const tint=grade>.85?(band>.49?'#aeaa95':band<-.50?'#807e72':'#999686')
          :level>526?(band>.2?'#b3ad91':'#969580'):grade>.42?'#898964':level>270?'#718061':'#71825d';
        tri(a,c,b,tint);tri(b,c,d,tint);
      }
      continue;
    }
    if(!(ha||hb||hc||hd))continue;
    const a=[wx(i),ha-.018,wz(j)],b=[wx(i+1),hb-.018,wz(j)],c=[wx(i),hc-.018,wz(j+1)],d=[wx(i+1),hd-.018,wz(j+1)];
    const altitude=(ha+hb+hc+hd)*.25,phase=Math.sin(i*.21+j*.44)+.5*Math.cos(i*.41-j*.16);
    const tint=colors[clamp(Math.floor(Math.min(5.6,altitude*.018)+phase*.49),0,6)];
    if(ha||hb||hc)tri(a,c,b,tint);if(hb||hc||hd)tri(b,c,d,tint);
  }
  // Clip the road polygon against the two planes in each terrain cell. This
  // keeps painted centre lines flush even where the slope changes mid-curve.
  function clip(poly,distance){
    const out=[];let prev=poly[poly.length-1],dp=distance(prev);
    for(const cur of poly){
      const dc=distance(cur);
      if((dp<0)!==(dc<0)){
        const t=dp/(dp-dc);out.push(prev.map((x,i)=>x+(cur[i]-x)*t));
      }
      if(dc>=0)out.push(cur);dp=dc;prev=cur;
    }
    return out;
  }
  function drape(points,color,base=heightAt,flat=null){
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[2]);
    const il=Math.floor((Math.min(...xs)-x0)/spacing),ir=Math.floor((Math.max(...xs)-x0)/spacing);
    const jl=Math.floor((Math.min(...zs)-z0)/spacing),jr=Math.floor((Math.max(...zs)-z0)/spacing);
    let raised=false;
    for(let j=jl;j<=jr&&!raised;j++)for(let i=il;i<=ir&&!raised;i++){
      const k=j*cols+i;raised=!!(heights[k]||heights[k+1]||heights[k+cols]||heights[k+cols+1]);
    }
    function emit(poly){
      const p=poly.map(([x,y,z])=>[x,y+base(x,z),z]);
      if(!raised&&p.length===4&&g.quad){g.quad(...p,color);return;}
      for(let n=1;n+1<p.length;n++){
        if(raised)tri(p[0],p[n],p[n+1],color,0);else g.tri(p[0],p[n],p[n+1],color);
      }
    }
    if(!raised){if(flat)flat();else emit(points);return;}
    for(let j=jl;j<=jr;j++)for(let i=il;i<=ir;i++){
      const left=wx(i),top=wz(j);
      let poly=points;
      for(const fn of [p=>p[0]-left,p=>left+spacing-p[0],p=>p[2]-top,p=>top+spacing-p[2]]){
        poly=clip(poly,fn);if(poly.length<3)break;
      }
      if(poly.length<3)continue;
      const divisions=mountains.refined(i,j)?4:1,size=spacing/divisions;
      for(let y=0;y<divisions;y++)for(let x=0;x<divisions;x++){
        const l=left+x*size,t=top+y*size;
        let local=poly;
        if(divisions>1)for(const fn of [p=>p[0]-l,p=>l+size-p[0],p=>p[2]-t,p=>t+size-p[2]]){
          local=clip(local,fn);if(local.length<3)break;
        }
        if(local.length<3)continue;
        for(const side of [1,-1]){
          const face=clip(local,p=>side*(size-(p[0]-l)-(p[2]-t)));
          if(face.length>=3)emit(face);
        }
      }
    }
  }
  return {heightAt,drape,hiddenFrom:cam=>visibility.hiddenFrom(cam,heightAt),isMountainAt:(x,z)=>mountains.refined(Math.floor((x-x0)/spacing),Math.floor((z-z0)/spacing))};
}
