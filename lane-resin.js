// The fallback rasterizer has no material shader. Evaluate the same resin
// at the visible pixel's camera depth, keeping bore and lip faces intact.
// The brush is created once per nearby ball, never per triangle.
import {covers} from './lane-finish.js';

const ramps=covers.map(([, ...columns])=>columns.map(hex=>
  [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))));
const averages=ramps.map(([a,b,c,d])=>a.map((x,i)=>.22*x+.28*b[i]+.31*c[i]+.19*d[i]));
function step(a,b,x){
  const u=Math.min(1,Math.max(0,(x-a)/(b-a)));
  return u*u*(3-2*u);
}
function high(v){
  return v>201?Math.min(255,201+(v-201)/(1+.01725*(v-201))):Math.max(v,0);
}
export function resinBrush(item,eye,forward,right,up,w,h,lens,axis){
  const {a=0,spin=0,lean=0,dye=0}=item;
  const dx=item.x-eye[0],dy=item.y-eye[1],dz=item.z-eye[2];
  const distance=Math.hypot(dx,dy,dz);
  if(distance>15.5)return null;
  const alpha=Math.max(item.blur||0,step(4,13,distance))*.86;
  const bright=.41+.59*(1-step(3,16,distance));
  const [jet,base,veil,mist,pearl]=ramps[dye]||ramps[0];
  const average=averages[dye]||averages[0];
  const ca=Math.cos(a),sa=Math.sin(a),cf=Math.cos(spin),sf=Math.sin(spin);
  const cl=Math.cos(lean),sl=Math.sin(lean);
  return (x,y,depth)=>{
    const u=(x-w*.5)/lens,v=(h*.5-y)/lens;
    const rx=forward[0]+u*right[0]+v*up[0];
    const ry=forward[1]+u*right[1]+v*up[1];
    const rz=forward[2]+u*right[2]+v*up[2];
    const a=rx-dx*depth,b=ry-dy*depth,c=rz-dz*depth;
    const inv=1/Math.sqrt(a*a+b*b+c*c||1);
    const nx=a*inv,ny=b*inv,nz=c*inv;
    const cx=ca*nx+sa*nz,cz=ca*nz-sa*nx;
    const px=cl*cx+sl*ny,sy=cl*ny-sl*cx;
    const py=cf*sy+sf*cz,pz=cf*cz-sf*sy;
    const m=px*6.31+Math.sin(pz*4.12+Math.sin(py*4)*1.23)*1.38+1.84*py;
    const k=Math.sin(m+Math.sin(py*2.43-1.9*px)*1.42);
    const l=Math.sin(m*2.03+Math.sin(3.91*py+1.14*pz)*1.29);
    const f1=step(-1,-.57,k),f2=step(-.36,.37,k),f3=step(.34,.93,k);
    const f4=.8*step(.64,.986,k+.33*l);
    const r=1/Math.sqrt(1+u*u+v*v);
    const dot=(nx*rx+ny*ry+nz*rz)*r;
    const fres=(1-Math.min(1,Math.max(0,-dot)))**4;
    const ex=rx*r-2*nx*dot,ey=ry*r-2*ny*dot,ez=rz*r-2*nz*dot;
    const light=step(-.36,.88,ey),tube=(1-step(.08,.24,Math.abs(Math.abs(ex)-.413)))*
      step(-.08,.28,ey)*bright*.61;
    const gleam=Math.max(0,-.38*ex+.89*ey-.25*ez)**24;
    const lx=axis?nx*axis.c+nz*axis.s:nx,lz=axis?nz*axis.c-nx*axis.s:nz;
    const key=Math.max(0,Math.min(1,.35+.68*(-.402*lx+.816*ny+.416*lz)));
    const fill=Math.max(0,Math.min(1,.44+.56*(.622*lx+.513*ny-.591*lz)));
    const power=255*(.713+fres*.67);
    let out=0xff000000;
    for(let i=0;i<3;i++){
      let col=jet[i]+(base[i]-jet[i])*f1;
      col+=(veil[i]-col)*f2;
      col+=(mist[i]-col)*f3;
      col+=(pearl[i]-col)*f4;
      col+=(average[i]-col)*alpha;
      const gain=i===0?.59+.462*key+.185*fill:i===1?.501+.413*key+.232*fill:.568+.308*key+.276*fill;
      const spec=i===0?.035+.105*light+.56*tube+.96*gleam:
        i===1?.052+.147*light+.83*tube+.72*gleam:.11+.225*light+.91*tube+.52*gleam;
      out|=Math.round(high((col*gain+5)*(1-fres*.32)+spec*power+fres*(i===2?30:22)))<<(8*i);
    }
    return out;
  };
}
