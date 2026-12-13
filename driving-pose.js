// A grip is a point inside the curved fingers. Fit both links to that
// point without changing shoulder, forearm or upper-arm length.
const delta=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const magnitude=a=>Math.hypot(a[0],a[1],a[2]);
const shift=(a,b,t)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
export function gripSocket(mesh,sign){
  const [x,y,z]=mesh.hands[sign<0?'left':'right'];
  if(mesh.roadGrip)return [x-.028*sign,y-.083,z-.008];
  return [x-.021*sign,y-.083,z-.008];
}
export function steeringTarget(p,sign){
  if(p.carrier&&p.carrier.v.style!=='boat')return [sign*.122,.902,-.406];
  const helm=p.carrier?.v.style==='boat';
  const turn=Math.max(-1,Math.min(1,p.steer||0));
  const angle=.416-sign*(helm?.64:.75)*turn;
  const rim=p.rim;
  if(helm)return [sign*.17*Math.cos(angle),.837+.1564*Math.sin(angle),-.397-.0663*Math.sin(angle)];
  return [sign*rim.radius*Math.cos(angle),rim.y+rim.up*Math.sin(angle),rim.z-rim.rake*Math.sin(angle)];
}
export function fitDriver(p,mesh,motion,place,segment){
  // Road drivers align an independent wrist to the rim in animateHands.
  if(p.rim?.road)return;
  const joint=mesh.pivots;
  const world=(p,bone)=>place([p[0],p[1],p[2],bone],motion);
  for(const side of [0,1]){
    const sign=side?1:-1,arm=12+side,forearm=16+side;
    const root=joint[arm],hinge=joint[forearm],grip=gripSocket(mesh,sign);
    const shoulder=world(root,33),goal=steeringTarget(p,sign);
    const upper=magnitude(delta(hinge,root)),lower=magnitude(delta(grip,hinge));
    const aim=delta(goal,shoulder),n=magnitude(aim);
    const axis=aim.map(x=>x/n);
    const reach=Math.max(Math.abs(upper-lower)+.0001,Math.min(n,upper+lower-.0001));
    const along=(upper*upper-lower*lower+reach*reach)/(2*reach);
    const pole=[sign*.163,-.386,.104];
    const bend=shift(pole,axis,-dot(axis,pole));
    const offset=Math.sqrt(Math.max(0,upper*upper-along*along));
    const elbow=shift(shift(shoulder,axis,along),bend,offset/magnitude(bend));
    segment(motion.matrices,arm,root,hinge,shoulder,elbow);
    segment(motion.matrices,forearm,hinge,grip,elbow,shift(shoulder,axis,reach));
  }
}
