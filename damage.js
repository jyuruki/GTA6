// Local impact zones: front, rear, left, right.
export function damageVehicle(v,power,nx,nz){
 if(!v||!Number.isFinite(power)||power<4.4)return;
 const d=v.crush||(v.crush=[0,0,0,0]);
 const forward=nx*Math.sin(v.a)-nz*Math.cos(v.a),side=nx*Math.cos(v.a)+nz*Math.sin(v.a);
 const energy=Math.min(.85,Math.pow(Math.max(0,power-3.8)/27,1.45)*.55);
 const add=(i,w)=>d[i]=Math.min(1,d[i]+energy*w);
 add(forward<0?0:1,Math.abs(forward));add(side>0?2:3,Math.abs(side));
 v.damaged=Math.min(.99,(v.damaged||0)+energy*.24);
}
