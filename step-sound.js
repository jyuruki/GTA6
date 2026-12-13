import {contactPlayer} from './contact-foley.js';

// One cue per heel strike. The animation supplies the foot and the
// contact point. Audio reads only the latest live cue, even if a frame
// contains several physics ticks.
export function treadAt(world,x,z,inside=false){
  if(inside)return 'tile';
  if(world.watch?.support(x,z)!=null||world.quays?.support(x,z)>0||
     world.quays?.steps(x,z)!=null)return 'timber';
  const path=world.trailProgress?.(x,z);
  if(path?.deck||path?.trail?.biome==='wetland')return 'timber';
  const ground=world.surface?.(x,z);
  if(ground==='sand'||ground==='water'||path?.trail?.biome==='coastal')return 'sand';
  if(ground==='dirt'||path)return 'earth';
  if(ground==='grass')return 'grass';
  return 'stone';
}

// Mix a low impact, short scrape and individual high-frequency grains.
// Knock frequencies are in Hz. Duration, damping and scuff delay are in
// seconds. Each variation uses its own seed and slightly different pitch.
const floors={
  timber:[.428,122,294,.107,.48,.034,.27],
  sand:[.339,72,174,.032,.085,.049,1.17],
  stone:[.228,98,346,.045,.26,.021,.47],
  grass:[.354,69,187,.037,.082,.062,.82],
  earth:[.302,82,198,.049,.123,.034,.846],
  tile:[.289,173,531,.069,.359,.022,.278],
  wet:[.25,113,246,.022,0,.019,1.08]
};
const rate=24000,pi=Math.PI;
export function stepSamples(surface,variant=0){
  const [duration,low,high,decay,ring,delay,texture]=floors[surface];
  let seed=27133+845023*variant+low*3911;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const data=new Float32Array(Math.round(rate*duration));
  const air=surface==='grass',splash=surface==='wet';
  const pitch=1+(rand()-.5)*.106;
  let next=0,tap=0,top=0,mid=0,pulse=0,grain=.3,envelope=.29,peak=.01;
  for(let j=0;j<data.length;j++){
    const t=j/rate,angle=2*pi*t*pitch;
    const n=2*rand()-1;
    if(next<=j){
      next=j+Math.floor(9+rand()*(air?226:splash?133:82));
      grain=.1+1.38*rand()**2;
      tap=n*grain;
    }
    pulse+=.101*(grain-pulse);
    envelope+=.125*(tap-envelope);
    tap*=splash?.921:.838;
    mid+=.228*(n-mid);top+=.569*(n-top);
    const thud=.41*Math.sin(angle*(65+412*Math.max(0,.049-t)))*Math.exp(-t*39);
    const body=ring*Math.exp(-t/decay)*(Math.sin(angle*low)+
      .533*Math.sin(angle*high)*Math.exp(-t*13)+.207*Math.sin(angle*(high*2.59))*Math.exp(-t*31));
    const dry=(.65*mid+.244*(top-mid)+.141*(n-top))*.82;
    const scuff=(splash?.41*n-.34*mid:air?.62*top-.398*mid:dry)*(pulse+.22)+.323*envelope;
    const drag=Math.max(0,t-delay);
    const friction=texture*scuff*(1.02*Math.exp(-t*65)+
      1.45*drag*61*Math.exp(-drag*(air?23:32)));
    const attack=Math.min(1,t/.0023),tail=Math.min(1,(data.length-j-1)/546);
    data[j]=((splash?0:body+thud)+friction)*attack*tail;
    peak=Math.max(peak,Math.abs(data[j]));
  }
  for(let j=0;j<data.length;j++)data[j]*=.85/peak;
  return data;
}

export function stepCues(step,play){
  const {surface,side,serial,speed,wetness=0}=step;
  const pace=Math.min(1,speed/7.59);
  const gain=(.111+.11*pace)*Math.min(1,speed/.91);
  const k=(serial+Math.floor(serial/4))%3,pan=(side?1:-1)*.188;
  play(surface,k,gain,pan,.928+.133*pace+.014*side);
  const rain=surface==='tile'?0:wetness;
  if(rain>.12)play('wet',(k+1)%3,gain*.73*rain,pan,1-.067*rain);
}

export function stepFoley(ac,master){
  const play=contactPlayer(ac,master,stepSamples,rate);
  let previous=null;
  return (step,audible)=>{
    if(step&&step!==previous&&audible)stepCues(step,play);
    previous=step;
  };
}
