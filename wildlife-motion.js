import {bySpecies} from './wilderness-fauna-catalog.js';

// The asset stores the joint hierarchy, pivots and channel parameters.
// The same channels animate the Blender previews and the live animals.
const stride=a=>a.gaitWeight??(a.behavior==='flee'?1.65:a.behavior==='walk'||a.behavior==='swim'?1:a.behavior==='forage'?.22:.045);
const stepTime=(t,a)=>a.gaitPhase===undefined?t:a.gaitPhase+(a.phase||0);
const forage=a=>a.forageWeight??(a.behavior==='forage'?1:0);

const flying=a=>a.airborne===true||a.airborne!==false&&['fly','soar','flee','glide','takeoff'].includes(a.behavior);
const airborne=a=>{
  if(!flying(a))return 0;
  // Waders unfold while lifting out of the shallows, then fold on landing.
  if(!Number.isFinite(a.flight)||bySpecies[a.species]?.gait!=='wader')return 1;
  const t=Math.max(0,Math.min(1,(a.flight-.15)/.56));
  return t*t*(3-2*t);
};

function footfall(jump,phase,swing){
  const cycle=(t,a)=>stepTime(t,a)*(jump?5.6:3.35)+phase;
  const flex=(t,a)=>Math.max(0,-Math.cos(cycle(t,a)))**2*stride(a);
  return swing(cycle,flex);
}
const movement={
  thigh:(jump,phase,r)=>footfall(jump,phase,(cycle,flex)=>(t,a)=>[stride(a)*.32*Math.sin(cycle(t,a))-r*.18*flex(t,a),0,0]),
  shin:(jump,phase,r)=>footfall(jump,phase,(cycle,flex)=>(t,a)=>[r*.52*flex(t,a),0,0]),
  paw:(jump,phase)=>footfall(jump,phase,(cycle,flex)=>(t,a)=>[-.19*stride(a)*Math.sin(cycle(t,a))-.22*flex(t,a),0,0]),
  tailBase:(rate)=>(t,a)=>[-.09+.095*Math.sin(t*.7),(.11+.065*stride(a))*Math.sin(t*rate),0],
  tailLink:(i,rate)=>t=>[.045*Math.sin(t-i*.36),.10*Math.sin(t*rate-i*.56),0],
  browse:(deer)=>(t,a)=>{
    const feed=forage(a);
    const bob=.059-(deer?.028*feed:0);
    return [feed*(deer?1.645:.42)+bob*Math.sin(t*1.25)-.17*Math.max(0,stride(a)-1),
      (.16+.065*feed)*Math.sin(t*.74),.028*Math.sin(t*.72)];
  },
  ear:(s)=>t=>[.095*Math.sin(t*1.1+s),0,s*.064*Math.cos(t*.73+s)],
  rabbitHead:()=>(t,a)=>[forage(a)*(.36+.12*Math.sin(t*2))+.055*Math.sin(t)*(1-forage(a)),.22*Math.sin(t*.81),0],
  rabbitEar:(side)=>t=>[-.15+.17*Math.sin(t*1.16+side),0,side*.09],
  rabbitBack:()=>(t,a)=>[.55*stride(a)*Math.sin(5.6*stepTime(t,a)+1),0,0],
  rabbitFront:()=>(t,a)=>[.44*stride(a)*Math.sin(5.6*stepTime(t,a)+3.0),0,0],
  coil:(j)=>(t,a)=>{
        const phase=t*1.1+stepTime(t,a)*2.1-j*.64;
        // Subtract the parent's yaw so the wave propagates without
        // accumulating into an ever tighter spiral.
        return [0,.28*(Math.sin(phase)-(j===1?0:Math.sin(phase+.64))),0];
      },
  frogLeg:()=>(t,a)=>[stride(a)*.51*Math.sin(5*stepTime(t,a)),0,0],
  turtleHead:()=>(t,a)=>[stride(a)*.13*Math.sin(t*2),.17*Math.sin(t),0],
  turtlePaddle:(s,r)=>(t,a)=>[stride(a)*.40*Math.sin(stepTime(t,a)*2.1+s*r*1.57),0,0],
  lizardHead:()=>(t,a)=>[.033*Math.sin(t),stride(a)*.15*Math.sin(t*1.5),0],
  lizardLeg:(s,r)=>(t,a)=>[stride(a)*.27*Math.sin(stepTime(t,a)*2.1+s*r),stride(a)*.14*Math.cos(stepTime(t,a)*2.1+s*r),0],
  flipper:(s)=>t=>[.14*Math.cos(t*1.4),0,s*.25*Math.sin(t*1.5)],
  stock:(rate)=>t=>[.31*Math.sin(t*rate),0,0],
  fluke:(rate)=>t=>[.23*Math.sin(t*rate-1.14),0,0],
  fishTail:()=>t=>[0,.31*Math.sin(t*3.33),0],
  tailFin:()=>t=>[0,.38*Math.sin(t*3.33-1.22),0],
  rayWing:(s)=>t=>[0,0,s*.27*Math.sin(t*1.78)],
  rayTip:(s)=>t=>[0,0,s*.41*Math.sin(t*1.78-1.05)],
  rayTail:()=>t=>[0,.25*Math.sin(t),0],
  flipperStroke:(s,r)=>t=>[0,s*.13*Math.sin(t*1.7+r),s*.44*Math.sin(t*1.78+r)],
  otterLeg:(s,r)=>(t,a)=>[.43*Math.sin(t*(a.behavior==='swim'?2.1:3.18)+s*r*1.57),0,0],
  otterTail:()=>t=>[.12*Math.cos(t*1.6),.23*Math.sin(t*1.9),0],
  shoulder:(rate,side)=>(t,a)=>{
      const f=airborne(a),stroke=t*rate;
      const beat=a.behavior==='soar'||a.behavior==='glide'?.09:.68;
      const fold=-.22+.027*Math.sin(t);
      return [.02*f,side*(1.08+f*(-.99+.082*Math.cos(stroke))),
        side*(fold+f*(.14+beat*Math.sin(stroke)-fold))];
    },
  wrist:(rate,side)=>(t,a)=>{
      const f=airborne(a),stroke=t*rate;
      const beat=a.behavior==='soar'||a.behavior==='glide'?.04:.30;
      const recovery=.5+.5*Math.cos(stroke-.4);
      return [f*beat*recovery,side*(.65*(1-f)+beat*recovery*f),
        side*(.18*(1-f)+f*(beat*Math.sin(stroke-1.65)-.055))];
    },
  waderHead:()=>(t,a)=>[-.24*airborne(a)+(1-airborne(a))*(a.behavior==='forage'?.24+.26*Math.sin(t*1.3):.07*Math.sin(t*.66)),.14*Math.sin(t*.8),0],
  waderLeg:(side)=>(t,a)=>[1.19*airborne(a)+(1-airborne(a))*(a.behavior==='walk'?.24:.035)*Math.sin(2.4*t+side*1.57),0,0],
  raptorHead:(owl)=>(t,a)=>[.05*Math.sin(t+.4),.20*Math.sin(t*(owl?.43:.74)),0],
  fan:()=>(t,a)=>[.076*Math.sin(t*1.83),-(a.roll||0)*.31,.036*Math.cos(t*1.5)],
  flutter:(bat,s)=>t=>[0,.02,s*.88*Math.sin(t*(bat?10:6.5))]
};
export function wildlifeChannel([key,...parameters]){
  return movement[key](...parameters);
}
