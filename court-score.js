// Shared LED layout for the physical scoreboard and the Blender replay.
export const counterFace={x:[-1.474,0,1.474],y:-.088,z:.115,width:.429,height:.748,spacing:.558};
export const digits=[63,6,91,79,102,109,125,7,127,111];
const pair=n=>[Math.floor(n/10)%10,n%10];
export function scoreLights({score,shotClock}){
  return [...pair(score[0]),...pair(Math.ceil(shotClock)),...pair(score[1])].map(n=>digits[n]);
}
export function displaySegments(){
  const {x,y,z,width,height,spacing}=counterFace;
  const lamps=[];
  for(let i=0;i<6;i++){
    const pair=i>>1;
    const x0=x[pair]+(i%2-.5)*spacing;
    const color=['digit','led','score'][pair];
    const a=width*.5,b=height*.5;
    const boxes=[[0,b,width-.039,.068],[a,.5*b,.068,b-.048],
      [a,-.5*b,.068,b-.048],[0,-b,width-.039,.068],
      [-a,-.5*b,.068,b-.048],[-a,.5*b,.068,b-.048],[0,0,width-.044,.068]];
    for(const [j,[u,v,w,h]] of boxes.entries()){
      const l=x0+u-w/2,r=l+w,t=y+v+h/2,d=t-h;
      lamps.push({digit:i,bit:1<<j,color,pts:[[l,d,z],[r,d,z],[r,t,z],[l,t,z]]});
    }
  }
  return lamps;
}
