// Row-major 3x4 rigid transforms in Y-up metres. The same motion is
// sampled by Blender when the editable terrier action is baked.
const {sin,cos,hypot,atan2,acos,PI}=Math;
const turn=2*PI;
const clamp=n=>Math.max(0,Math.min(1,n));
export function posePoint(m,[x,y,z]){
  return [x*m[0]+y*m[1]+z*m[2]+m[3],x*m[4]+y*m[5]+z*m[6]+m[7],x*m[8]+y*m[9]+z*m[10]+m[11]];
}
function rotate(p,x,y=0,z=0,destination=p){
  const a=cos(x),b=sin(x),c=cos(y),d=sin(y),e=cos(z),f=sin(z);
  const m=[c*e,b*d*e-a*f,a*d*e+b*f,0,
    c*f,b*d*f+a*e,a*d*f-b*e,0,
    -d,b*c,a*c,0];
  posePoint(m,p).forEach((v,j)=>{m[3+4*j]=destination[j]-v});
  return m;
}
function child(parent,local){
  const t=[];
  for(let i=0;i<12;i+=4)for(let k=0;k<4;k++){
    t[i+k]=parent[i]*local[k]+parent[i+1]*local[k+4]+parent[i+2]*local[k+8]+(k===3?parent[i+3]:0);
  }
  return t;
}
export const terrierStride=.68;
export function terrierMotion(meta,{phase=0,gait=0,attention=0,sniff=0},time){
  const p=meta.pivots,m=[];
  const weight=clamp(gait),watch=clamp(attention),look=clamp(sniff);
  const cycle=phase*turn;
  const lift=-.002+.002*sin(time*3.1)-weight*(.027+.006*cos(2*cycle+.33));
  m[0]=rotate(p[0],0,0,0,[p[0][0],p[0][1]+lift,p[0][2]]);
  m[1]=child(m[0],rotate(p[1],.14*watch-.67*look+.032*sin(time*4.7)+weight*.042*cos(2*cycle),
    .19*sin(time*1.65)*(1-watch),.093*sin(time*2.4)+.09*watch));
  for(let k=2;k<=3;k++)m[k]=child(m[1],rotate(p[k],.064*sin(time*7+k)+.18*weight*sin(2*cycle+.6),
    .1*watch,(k===2?-1:1)*(.22*watch+.08*sin(time*5))));
  m[4]=child(m[0],rotate(p[4],.13*sin(14*time)-watch*.09,(.22+.49*watch)*sin(time*13+.03),0));
  m[13]=child(m[1],rotate(p[13],-.108-.056*sin(8*time)));
  // Alternate diagonal pairs. During stance paw speed cancels forward
  // speed exactly. Solve the two segments to keep the foot on the ground.
  for(let i=0;i<4;i++){
    const hip=p[i+5],knee=p[i+9],foot=p[i+14],at=posePoint(m[0],hip);
    const angle=(phase+(i===1||i===2?.5:0))%1;
    const air=clamp((angle-.36)/.64);
    const stride=angle<=.36?angle-.18:.18-.36*(air*air*(3-2*air));
    const step=sin(PI*air)**2*weight;
    const y=foot[1]+step*.074,z=foot[2]+weight*stride*terrierStride;
    const a=hypot(hip[1]-knee[1],hip[2]-knee[2]),b=hypot(knee[1]-foot[1],knee[2]-foot[2]);
    const dy=at[1]-y,dz=z-at[2],d=hypot(dy,dz),alpha=atan2(dz,dy);
    const bend=acos(Math.max(-1,Math.min(1,(a*a+d*d-b*b)/(2*a*d))));
    const reach=alpha+bend;
    const atKnee=[at[0],at[1]-a*cos(reach),at[2]+a*sin(reach)];
    m[5+i]=rotate(hip,atan2(knee[2]-hip[2],hip[1]-knee[1])-reach,0,0,at);
    m[9+i]=rotate(knee,atan2(foot[2]-knee[2],knee[1]-foot[1])-atan2(z-atKnee[2],atKnee[1]-y),0,0,atKnee);
    m[14+i]=rotate(foot,-.32*step*cos(PI*air),0,0,[foot[0],y,z]);
  }
  return m;
}
