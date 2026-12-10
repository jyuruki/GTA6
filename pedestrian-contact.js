// Swept capsule contact prevents sprinting through a pedestrian on a slow frame.
export function sweptPedestrianContact(from,to,person,radius=.69){
  const dx=to.x-from.x,dz=to.z-from.z,length=dx*dx+dz*dz;
  if(length<1e-8)return false;
  const t=Math.max(0,Math.min(1,((person.x-from.x)*dx+(person.z-from.z)*dz)/length));
  const x=from.x+t*dx-person.x,z=from.z+t*dz-person.z;
  // Moving away from a person already beside us should never shove them.
  return x*x+z*z<radius*radius&&(person.x-from.x)*dx+(person.z-from.z)*dz>0;
}
