import {reliefOutline} from './relief-outline.js';
import {createEscarpment} from './escarpment.js';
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
export function createStateRelief(bounds,scaleX,scaleZ,terrain,g,roadChains,original=false,wetCell){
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
  function baseline(x,z){
    const gx=(x-x0)/spacing,gz=(z-z0)/spacing,i=Math.floor(gx),j=Math.floor(gz);
    if(i<0||j<0||i+1>=cols||j+1>=rows)return 0;
    const fx=gx-i,fz=gz-j,k=j*cols+i,a=heights[k],b=heights[k+1],c=heights[k+cols],d=heights[k+cols+1];
    const base=fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz);
    return mountains.refined(i,j)?base+mountains.height(x,z):base;
  }
  // Insert the finer survey where an 82 m triangle would otherwise
  // span a channel. Retain every grade outside this near-shore strip.
  const step=spacing/4,shelf=new Map(),banks=new Set();
  const key=(i,j)=>i+2048*j;
  if(wetCell)for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
    const k=i+j*cols;
    if(!(heights[k]||heights[k+1]||heights[k+cols]||heights[k+cols+1]||mountains.refined(i,j)))continue;
    if(!wetCell(wx(i+.5),wz(j+.5),spacing*.5+.001))continue;
    for(let iz=j*4;iz<j*4+4;iz++)for(let ix=i*4;ix<i*4+4;ix++){
      if(!wetCell(x0+(ix+.5)*step,z0+(iz+.5)*step,step*.5+.001))continue;
      for(let z=iz;z<=iz+1;z++)for(let x=ix;x<=ix+1;x++){
        const d=baseline(x0+x*step,z0+z*step);
        if(d>1e-9)shelf.set(key(x,z),d);
      }
    }
  }
  for(const k of shelf.keys()){
    const i=k%2048,j=(k-i)/2048;
    for(let dx=i-1;dx<=i;dx++)for(let dz=j-1;dz<=j;dz++)banks.add(key(dx>>2,dz>>2));
  }
  function survey(x,z){
    const h=baseline(x,z);
    if(!h)return 0;
    const u=(x-x0)/step,v=(z-z0)/step,i=Math.floor(u),j=Math.floor(v);
    if(!banks.has(key(i>>2,j>>2)))return h;
    const f=u-i,t=v-j,k=key(i,j);
    const a=shelf.get(k)||0,b=shelf.get(k+1)||0,c=shelf.get(k+2048)||0,d=shelf.get(k+2049)||0;
    const cut=f+t<=1?a+(b-a)*f+(c-a)*t:d+(c-d)*(1-f)+(b-d)*(1-t);
    return Math.max(0,h-cut);
  }
  const park=original?null:createEscarpment(x0,z0,spacing/4,survey,g);
  const heightAt=park?(x,z)=>park.height(x,z)??survey(x,z):survey;
  const refined=(i,j)=>banks.has(key(i,j))||mountains.refined(i,j)||park?.floor(i,j)!==undefined;
  const outline=reliefOutline(x0,z0,step,scaleX,scaleZ);
  const skin=h=>h<1e-8?-.038:h-.018;
  const tri=(a,b,c,color,mat=36)=>g.terrainTri?g.terrainTri(a,b,c,color,mat):g.tri(a,b,c,color,mat);

  // Light the continuous survey, not the diagonal chosen for a particular
  // triangle. A least-squares gradient over the six neighbours shares the
  // same vertex normal across both halves of a cell and every tile edge.
  const normals=new Map(),d=spacing/4;
  function terrainNormal(p){
    const i=Math.round((p[0]-x0)/d),j=Math.round((p[2]-z0)/d),key=j*2048+i;
    let normal=normals.get(key);
    if(normal)return normal;
    const x=x0+i*d,z=z0+j*d;
    const a=heightAt(x+d,z)-heightAt(x-d,z),b=heightAt(x,z+d)-heightAt(x,z-d);
    const c=heightAt(x+d,z-d)-heightAt(x-d,z+d);
    const u=-2*a-b-c,v=-a-2*b+c,dy=6*d,n=1/Math.hypot(u,v,dy);
    normal=[u*n,dy*n,v*n];
    normals.set(key,normal);
    return normal;
  }
  const low=['#647e50','#678052','#6a8253','#6c8355','#718455','#778655','#80875a','#89895d'];
  const high=['#76815d','#7e825f','#898567','#918a72','#9b937e','#a59c88','#aaa18b','#b5ac95'];
  function terrainFace(a,b,c){
    const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3,z=(a[2]+b[2]+c[2])/3;
    const na=terrainNormal(a),nb=terrainNormal(b),nc=terrainNormal(c);
    const u=na[0]+nb[0]+nc[0],v=na[1]+nb[1]+nc[1],w=na[2]+nb[2]+nc[2];
    const s=1/Math.hypot(u,v,w),n=[u*s,v*s,w*s];
    const stone=Math.max(1-n[1],(y-275)/920);
    const tone=clamp(.32+Math.sin(x*.0085+z*.002)*.22+.23*Math.cos(z*.011-x*.003)+.19*n[0],0,1);
    const color=stone>.084?high[clamp(Math.round(12*stone+1.4*tone-1),0,7)]:low[Math.round(tone*7)];
    // Cut embankments share the land material even where a shoulder
    // meets a previously flat field. The GPU handles continuous pigment.
    if(g.terrainTri)g.terrainTri(a,b,c,color,36,n,[na,nb,nc]);
    else g.tri(a,b,c,color,36);
  }
  for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
    const k=j*cols+i,ha=heights[k],hb=heights[k+1],hc=heights[k+cols],hd=heights[k+cols+1];
    // A sculpted gully can dip below the four coarse survey heights.
    // Include every triangle touching this cell in the occlusion floor.
    visibility.put(i,j,Math.min(banks.has(key(i,j))?-.018:Infinity,ha-.018,hb-.018,hc-.018,hd-.018,park?.floor(i,j)??Infinity));
    if(refined(i,j)){
      const step=spacing/4;
      for(let zz=0;zz<4;zz++)for(let xx=0;xx<4;xx++){
        const ix=i*4+xx,iz=j*4+zz;
        if(park?.cell(ix,iz)){
          outline.add(ix,iz,1,true,true);
          continue;
        }
        const x=wx(i)+xx*step,z=wz(j)+zz*step;
        const p=(dx,dz)=>[x+dx,skin(heightAt(x+dx,z+dz)),z+dz];
        const a=p(0,0),b=p(step,0),c=p(0,step),d=p(step,step);
        const first=Math.max(a[1],c[1],b[1])>-.038,last=Math.max(b[1],c[1],d[1])>-.038;
        outline.add(ix,iz,1,first,last);
        if(first)terrainFace(a,c,b);
        if(last)terrainFace(b,c,d);
      }
      continue;
    }
    if(!(ha||hb||hc||hd))continue;
    const a=[wx(i),skin(ha),wz(j)],b=[wx(i+1),skin(hb),wz(j)],c=[wx(i),skin(hc),wz(j+1)],d=[wx(i+1),skin(hd),wz(j+1)];
    const first=!!(ha||hb||hc),last=!!(hb||hc||hd);
    outline.add(i*4,j*4,4,first,last);
    if(first)terrainFace(a,c,b);if(last)terrainFace(b,c,d);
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
  function drape(points,color,base=heightAt,flat=null,visit=null){
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(const p of points){
      left=Math.min(left,p[0]);right=Math.max(right,p[0]);
      top=Math.min(top,p[2]);bottom=Math.max(bottom,p[2]);
    }
    const il=Math.floor((left-x0)/spacing),ir=Math.floor((right-x0)/spacing);
    const jl=Math.floor((top-z0)/spacing),jr=Math.floor((bottom-z0)/spacing);
    let raised=false;
    for(let j=jl;j<=jr&&!raised;j++)for(let i=il;i<=ir&&!raised;i++){
      const k=j*cols+i;raised=!!(heights[k]||heights[k+1]||heights[k+cols]||heights[k+cols+1]);
    }
    function emit(poly){
      if(visit){visit(poly);return}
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
      const divisions=refined(i,j)?4:1,size=spacing/divisions;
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
  return {outline:outline.rings(),heightAt,survey,drape,terrainFace,hiddenFrom:cam=>visibility.hiddenFrom(cam,heightAt),isMountainAt:(x,z)=>refined(Math.floor((x-x0)/spacing),Math.floor((z-z0)/spacing))};
}
