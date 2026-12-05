// Keep the shape used for visible panels and collision proxies in vehicle coordinates.
const profiles=new WeakMap();
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
function ease(a,b,x){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);}

// Four face depths followed by three independently accumulated samples per
// face. A narrow pole can dent a corner without straightening an earlier dent
// in the opposite corner. Old saves use the same depth across each face.
export function vehicleDamageProfile(car){
  if(!car.crush||!car.panelDepths)return car.crush;
  let profile=profiles.get(car);
  if(!profile){profile=new Array(16);profiles.set(car,profile);}
  for(let i=0;i<4;i++)profile[i]=car.crush[i];
  for(let i=0;i<12;i++)profile[i+4]=car.panelDepths[i];
  return profile;
}
export function panelDepth(profile,zone,position){
  if(!profile)return 0;
  if(profile.length<16)return profile[zone]||0;
  const u=clamp(position,-1,1)+1,i=u<=1?0:1,f=u-i;
  const left=profile[4+zone*3+i],right=profile[5+zone*3+i];
  return left+(right-left)*f;
}
export function impactFocus(profile,zone){
  if(!profile||profile.length<16)return 0;
  const i=4+zone*3;
  return (profile[i+2]-profile[i])/Math.max(.001,profile[i+2],profile[i]);
}
// Impact energy is stored in vehicle space, with the nose toward negative Z.
// Apply the same displacement to the shell, its trim and the surface details
// so buckles and stress marks stay attached when the vehicle turns or rolls.
export function deformVehiclePoint([x,y,z], crush){
  if(!crush)return [x,y,z];
  const end=z<0?0:1,side=x<0?2:3,az=Math.abs(z),ax=Math.abs(x);
  const endForce=Math.sqrt(panelDepth(crush,end,x));
  const sideForce=Math.sqrt(panelDepth(crush,side,z/1.8));
  const endWeight=ease(.48,2.30,az),sideWeight=ease(.26,1.00,ax);
  const endDent=endForce*endWeight;
  // The leading edge concertinas around the axle while the upper sheet
  // folds upward into a broken ridge. The reinforced floor travels less.
  const upper=ease(.47,.77,y),offCentre=.84+.14*x*(end===0?-1:1);
  const ridge=Math.max(0,1-Math.abs(az-(1.63+.23*x))/.48);
  const hood=ease(1.06,1.40,az)*(1-ease(1.98,2.17,az));
  const across=Math.max(0,1-ax*.56);
  const fold=endForce*upper*hood*(.08+ridge*(.27+.41*across))*offCentre;
  const flank=ease(.08,.60,y)*(1-ease(1.07,1.76,y));
  const doorBend=1-.60*ease(.20,1.78,Math.abs(z-.06));
  const sideDent=sideForce*sideWeight*flank*doorBend;
  const sway=endDent*(.10*x+.045)*(end===0?1:-1);
  const buckle=sideDent*(.23-.45*ease(.26,.84,Math.abs(z+.48)));
  return [x-Math.sign(x)*sideDent*.58+sway,
    y+fold+buckle-endDent*(.035+.070*ease(.50,1,ax)),
    z-Math.sign(z)*endDent*(.77+.045*upper)*offCentre];
}

