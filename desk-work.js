// Coast Air reader coordinates. Distances are in the model's unscaled
// frame, even on narrow gate desks and the wider double counters.
export const reader={angle:-.108,depth:-.052,xOffset:.23,top:1.061,
  agentX:-.171,agentZ:-.769,keyX:-.089,keyZ:-.283,keyHeight:1.0935};
export function deskAttendant(k,x,z,width,color,role='gateAgent'){
  const {angle,depth,xOffset,agentX,agentZ}=reader,c=Math.cos(angle),s=Math.sin(angle);
  const ax=x+width*xOffset+c*agentX-s*agentZ,az=z+depth+s*agentX+c*agentZ;
  k.actor(ax,az,color,'counter',Math.PI+angle,null,role);
}

const smooth=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
export function attendVisitor(person,guest){
  const x=guest.x-person.x,z=guest.z-person.z;
  const distance=Math.hypot(x,z),a=Math.atan2(x,-z)-person.a;
  const yaw=Math.atan2(Math.sin(a),Math.cos(a));
  // Approach the counter from the customer side. Staff finish a stroke
  // and raise their eyes gradually as the customer comes within earshot.
  const attention=smooth((3.55-distance)/1.56)*smooth((1.31-Math.abs(yaw))/.59);
  person.actionT=attention;
  person.eyeContact=attention?{yaw:Math.max(-.75,Math.min(.75,yaw))*attention,
    pitch:.058*attention,distance}:null;
}
