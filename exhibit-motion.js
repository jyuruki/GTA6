// Local rotations in radians. A stride follows actual travelling speed. The
// slower motion of the eyes, ears and gills continues at rest.
const {sin,cos,PI,max}=Math;
const channels={
  shoulder:(offset,side,power)=>(t,a)=>{
    const p=t*2.25+offset,load=a.stride*power;
    return [.36*load*sin(p)-side*.13*load*max(0,cos(p))**2,0,.016*load*cos(p)];
  },
  knee:(offset,side,power)=>(t,a)=>[side*.45*a.stride*power*max(0,cos(t*2.25+offset))**2,0,0],
  paw:(offset,side,power)=>(t,a)=>{
    const p=t*2.25+offset;
    return [-a.stride*power*(.28*sin(p)+side*.29*max(0,cos(p))**2),0,0];
  },
  head:(pitch,yaw,rate=1)=>(t,a)=>[
    pitch*(.78*sin(t*.83*rate)+.22*a.stride*sin(t*4.5))-.075*(a.attention||0),
    yaw*sin(t*.59*rate)*(1-(a.attention||0)*.8),.024*cos(t*.68*rate)],
  ear:(s,k)=>t=>[.059*sin(t*2+s),s*k*(.48*sin(t*1.3)+.52*max(0,sin(t*1.92+.57*s))**6),s*.046*sin(t*.66+s)],
  trunk:(i)=>t=>[.036+.119*sin(t*1.48-i*.67)-.151*max(0,sin(t*.96-.82))**2,.141*sin(t*1.03-i*.55),.092*cos(t*1.3-i*.23)],
  tail:(i,rate,power)=>t=>[.08*power*sin(t*rate-.53*i),power*.27*sin(t*rate-.61*i),.052*cos(t*rate-i*.3)],
  jaw:(k)=>t=>[k*(.54+.46*sin(t*2.2))*max(0,sin(t*.75+.2))**2,0,0],
  flipper:(s,rate,k)=>t=>[.17*k*cos(t*rate+.74),s*.22*k*sin(t*rate+.77),s*.42*k*sin(t*rate)],
  wing:(s,k)=>t=>[.048*sin(t*1.2),s*.082*cos(t*1.1),s*k*(.1*sin(t*1.82)+.9*max(0,sin(t*1.61))**3)],
  stroke:(i,rate,k)=>t=>[.032*cos(t*rate-i*.72),k*sin(t*rate-i*.67),0],
  bell:angle=>t=>{
    const v=.091+.291*sin(t*2.6+angle*.168);
    return [-sin(angle)*v,0,cos(angle)*v];
  },
  mantle:(s,i)=>t=>[.041*cos(t*2.15-i*.52),0,s*.222*cos(t*2.15-i*.8)],
  tendril:(phase,i,k)=>t=>[k*.172*sin(t*1.66+phase-i*.84),.184*sin(t+phase),k*.116*cos(t*1.49+phase-i*.7)],
  arm:(angle,i)=>t=>{
    const a=.17*sin(t*1.69+angle-i*.87),b=.097*sin(t*1.26-angle*.73-i*.94);
    return [-sin(angle)*a, .142*cos(t*1.4+angle-i*.73),cos(angle)*a+b];
  },
  breathe:(offset,k)=>t=>[k*.06*sin(t*2+offset),k*.14*sin(t*.91+offset),.058*k*cos(t*1.07+offset)],
  scuttle:(s,i)=>t=>[.13*sin(t*3.4+i*1.61+s*PI),s*.31*cos(t*3.4+i*1.61+s*.8),s*.07*sin(t*3.4+i*.7)]
};
export function exhibitJoint([name,...args]){
  return channels[name](...args);
}
