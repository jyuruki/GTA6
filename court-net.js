// Seven rings joined by the diagonal cords of Cotton12. The first ring
// is tied to the steel. The other six respond at the court's 120 Hz step.
import {hoop,radius,clamp} from './court-physics.js';

export const hang=[-.024,-.071,-.146,-.223,-.307,-.391,-.447];
export const width=[.232,.212,.178,.145,.126,.128,.139];
const axes=['x','y','z','r'];
const node=()=>({x:0,y:0,z:0,r:0,vx:0,vy:0,vz:0,vr:0});
export const createNet=()=>({rings:hang.map(node),age:2,latched:false});

export function moveNet(net,ball,dt){
  if(!ball?.scored)net.latched=false;
  const start=ball?.scored&&!net.latched;
  if(start){net.latched=true;net.age=0}
  if(net.age>1.41)return;
  net.age+=dt;
  const rows=net.rings;
  // The change in speed as the ball enters the pocket tugs on the
  // hanging section. Propagate tension before advancing any position.
  for(let i=1;i<rows.length;i++){
    const q=rows[i],a=rows[i-1],b=rows[i+1]||q,f=i/6;
    if(start){
      q.vx+=ball.vx*.216*f;q.vy+=ball.vy*.294*f;q.vz-=ball.vz*.216*f;
      q.vr+=.265*f;
    }
    for(const k of axes){
      const v='v'+k,tight=k==='y'||k==='r';
      const neighbours=a[k]+b[k]-2*q[k];
      q[v]+=dt*(592*neighbours-(tight?763:321)*q[k]-(tight?19:12.4)*q[v]);
    }
  }
  for(let i=1;i<rows.length;i++){
    const q=rows[i];
    for(const k of axes)q[k]+=dt*q['v'+k];
    if(!ball?.scored||net.age>.27)continue;
    const high=ball.y-hoop.y-hang[i]-q.y;
    const clearance=radius+.008;
    if(Math.abs(high)>=clearance)continue;
    // Check the inside of the polygonal weave, including the extra
    // space required by each chord between two consecutive knots.
    const x=ball.x-q.x,z=hoop.z-ball.z-q.z;
    const d=Math.hypot(x,z),cross=Math.sqrt(clearance*clearance-high*high);
    const overlap=d+cross-(width[i]+q.r)*.966;
    if(overlap<=0)continue;
    const move=Math.min(d,overlap*.812);
    q.x+=x*move/(d||1);q.z+=z*move/(d||1);q.r+=(overlap-move)/.966;
    const drag=clamp(1-Math.abs(high)/clearance);
    q.vx+=(ball.vx*.385-q.vx)*drag*.24;
    q.vz+=(-ball.vz*.385-q.vz)*drag*.24;
    q.vy+=(ball.vy*.187-q.vy)*drag*.23;
  }
}
export function netShape(net){
  if(net.age>1.41)return null;
  return net.rings.map((q,i)=>[q.x,q.y,q.z,1+q.r/width[i]]);
}
export function cordPoint([x,y,z],rows){
  if(!rows)return [x,y,z];
  let i=1;
  while(i<6&&y<hang[i])i++;
  const a=rows[i-1],b=rows[i],t=clamp((y-hang[i-1])/(hang[i]-hang[i-1]));
  const r=a[3]+t*(b[3]-a[3]);
  return [x*r+a[0]+t*(b[0]-a[0]),y+a[1]+t*(b[1]-a[1]),z*r+a[2]+t*(b[2]-a[2])];
}
