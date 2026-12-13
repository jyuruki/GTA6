// The chair is a rigid frame with a slack sling. Distances along it
// increase toward the footrest. In actor coordinates that is minus Z.
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
export function recline(p,mesh,state,time,joint){
  const {matrices:m}=state,j=mesh.pivots,h=mesh.stature||0;
  const {phase,look=0,turn=0}=p.recliner;
  const breath=Math.sin(time*1.466+phase);
  const glance=clamp(look,0,1),side=phase<3?1:-1;
  const lift=glance*.098;
  const x=-.324+.06*h;
  const y=.405+.038*h;
  const spine=.648+.201*h+.003*breath-.185*lift;
  const pelvis=.551;
  joint(m,0,null,j[0],pelvis,0,0,0,y-j[0][1],-x-j[0][2]);
  joint(m,33,0,j[33],spine-pelvis,0,0);
  joint(m,32,33,j[32],-.922-lift-.013*breath,side*.079+.31*turn,.07*side);
  for(let i=0;i<2;i++){
    const s=2*i-1;
    const thigh=1.589+.078*h+.006*s*side;
    const shin=1.66-.452*h-.005*s*side;
    joint(m,10+i,0,j[10+i],thigh-pelvis,s*.033,s*.022);
    joint(m,14+i,10+i,j[14+i],shin-thigh,0,0);
    joint(m,34+i,14+i,j[34+i],.162+.056*s*side,.119*s,-.031*s);
    joint(m,12+i,33,j[12+i],-.372+.006*breath,s*.024,-s*.017);
    joint(m,16+i,12+i,j[16+i],.361+.009*s*side,-s*.004,.012*s);
  }
  return state;
}
