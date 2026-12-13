// Heights are measured from the building floor. Throw physics has already
// settled here. Keep this sequence entirely visual so suspension, scoring
// and a slow frame never change the pins used by the next delivery.
import hall from './studio-lanes.js';
const ease=x=>{const t=Math.max(0,Math.min(x,1));return t*t*(3-2*t)};
const bob=(age,a,b)=>ease((age-a)/(b-a));
export const cycleTime=2.1;
export const fullMask=1023;
export function pinMask(pins){
  let bits=0;
  for(const p of pins)if(!p.down)bits|=1<<(p.id-1);
  return bits;
}
const parts=hall.Mariner.meta.parts;
const base=parts.find(p=>p.move==='sweep');
const upper=parts.find(p=>p.move==='table');
const deck=hall.SugarMaple.meta.top;
const grip=deck+.272;
const lift=upper.y-grip;

export function pinsetter(time,replace=false){
  const out=bob(time,.636,1.176),back=bob(time,1.207,1.591);
  const lower=(base.y-deck-.004)*bob(time,.086,.385)*(1-bob(time,1.49,1.842));
  const take=replace?0:bob(time,.054,.327)*(1-bob(time,.349,.607));
  // Take fresh pins from above the masking unit so the new rack
  // cannot appear abruptly at the top of the visible pin deck.
  const load=replace?.552*bob(time,.781,1.167)*(1-bob(time,1.334,1.552)):0;
  const down=bob(time,replace?1.552:1.482,1.823);
  const set=down*(1-bob(time,1.852,2.089));
  return {
    sweep:{y:-lower,z:-2.284*(out-back)},
    table:{y:load-lift*(take+set),z:0},
    height:load+lift*(replace?1:bob(time,.349,.607))*(1-down),
    replace,loaded:replace&&time>=1.334,clear:time>=1.196,
    front:-base.z+2.284*out+.059,
    comingBack:time>=1.207
  };
}

export function sweptPin(p,cycle){
  if(!cycle)return p;
  if(!p.down&&!cycle.replace)return {...p,lift:cycle.height};
  if(cycle.clear)return null;
  // Slide fallen pins in front of the rubber edge. Standing leftovers at
  // the end of an open frame topple into the pit under the same sweep.
  const contact=cycle.front-p.z;
  const tip=Math.max(p.tilt,Math.PI*.5*ease((contact+.054)/.234));
  const angle=p.down?p.angle:0;
  const tail=Math.max(0,-Math.cos(angle))*.311*Math.sin(tip);
  const z=Math.max(p.z,cycle.front+.059+tail);
  const fall=ease((z-10.178)/.211);
  return {...p,z,angle,tilt:tip,lift:-.331*fall};
}

// Centres sit tangent to the two steel tubes. Use the exported rail break
// and slope, including the runout after the return mechanism.
const {track,offset,radius}=hall.Backspin.meta;
export const ballRadius=.108;
export function railY(z){
  const i=z<=track[1][0]?0:1;
  const [za,ya]=track[i],[zb,yb]=track[i+1];
  const slope=(yb-ya)/(zb-za);
  const height=Math.sqrt(((ballRadius+radius)**2-offset**2)*(1+slope*slope));
  return ya+(z-za)*slope+height;
}
export function onRail(slot){
  const z=1.715-slot*.219;
  return [0,railY(z),z];
}
export function returnBall(time){
  if(time<.418)return null;
  const t=bob(time,.418,1.55);
  const z=.359+(onRail(3)[2]-.359)*t;
  const rebound=.023*bob(time,1.55,1.632)*(1-bob(time,1.632,1.78));
  const run=z-rebound;
  return {z:run,y:railY(run),spin:(run-.359)/ballRadius};
}
