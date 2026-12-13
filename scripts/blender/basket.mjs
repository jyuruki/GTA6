// Half a Dozen. Record the two hand props and both performances together.
// All coordinates in this file use the game's Y-up convention in metres.
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {actorGeometry,actorMovement,articulatePoint} from '../../actor-model.js';
import {fitPatterns,outfitFor} from '../../clothes.js';
import {eyeContact} from '../../facial-motion.js';
import {voiceShape} from '../../voice-motion.js';
import {marketTake} from '../../market-visit.js';
import {shelfRoute} from '../../market-floor.js';
import {shopLoad} from '../../shopping.js';
import {packedPoint} from '../../basket-pack.js';
import {turnInPlace} from '../../locomotion.js';
import {phonePoint} from '../../handset.js';

const root=fileURLToPath(new URL('../../',import.meta.url));
const fps=24,total=264;
const script=[
  ['mara','limes',1.17],['ellis','dozen',4.209],
  ['mara','eggs',6.013],['ellis','pie',8.203]
];
const lines=script.map(([role,key,start])=>{
  const {clip,take,name,text}=marketTake(role,key);
  return {start,speaker:name,text,clip,offset:take[0],duration:take[1]};
});
function decode({clip,offset,duration}){
  const data=execFileSync('ffmpeg',['-nostdin','-loglevel','error','-ss',String(offset),
    '-t',String(duration),'-i','audio/'+clip+'.mp3','-f','f32le','-ar','24000','-ac','1','-'],{cwd:root});
  return new Float32Array(data.buffer,data.byteOffset,data.length/4);
}
const smooth=u=>u<0?0:u>1?1:u*u*(3-2*u);
const rise=(v,a,b)=>smooth((v-a)/(b-a));
const hold=(v,a,b,c,d)=>rise(v,a,b)*(1-rise(v,c,d));
const pulse=(v,c,w)=>hold(v,c-w,c,c,c+w);
const palm=(power,reach,spread,bend,cross,roll)=>({power,reach,spread,bend,cross,roll});
const stop=.95,approach=shelfRoute(0,0,2.5,1,5/1.14+.69-stop);
function performance(cast,t){
  const [woman,man]=cast.map(p=>({...p.person,pose:'idle',y:-.0233}));
  // Mara is just catching up when she sees the basket.
  const leg=approach(Math.min(t,stop)),d=2.5-leg.z;
  woman.a=1.94;woman.x=-4.982-d*Math.sin(woman.a);woman.z=1.49+d*Math.cos(woman.a);
  woman.walk=leg.walk;woman.speed=leg.speed;woman.gaitBlend=leg.activity.gaitBlend;
  const step=(t-.54)/.965,turn=.832;
  man.a=-2.815+turn*smooth(step);man.x=-3.47;man.z=1.549;
  man.walk=1.274;man.speed=0;man.gaitBlend=0;
  if(step>0&&step<1)man.footwork=turnInPlace(man.walk,turn,step);

  const first=hold(t,-1,0,1.43,2.47),second=hold(t,3.217,4.19,6.953,7.827);
  man.shopList={read:first+second};
  const basket=hold(t,1.801,2.398,3.27,3.811)+hold(t,7.28,7.788,8.28,8.918);
  const phone=hold(t,-1,0,1.022,1.457)+hold(t,3.474,4.153,4.81,5.46)+hold(t,6.62,6.957,7.307,7.743);
  const lookAt=eyeContact(man,woman);
  man.eyeContact={
    yaw:lookAt.yaw*(1-phone-basket)+.38*phone-.92*basket,
    pitch:lookAt.pitch-.733*phone-.98*basket,
    distance:lookAt.distance*(1-phone-basket)+.47*phone+.85*basket
  };
  const think=hold(t,7.019,7.689,8.04,8.765);
  const ask=hold(t,8.231,8.957,9.811,10.786);
  man.acting={
    lean:.053*basket+.047*ask,tilt:-.149*think+.084*ask-.061*pulse(t,5.57,.51),
    nod:-.073*pulse(t,4.533,.26)+.075*pulse(t,5.418,.28)-.071*pulse(t,8.745,.316)+.047*ask,
    brow:.48*pulse(t,1.674,.467)-.369*think+.77*ask,arms:[null,null]
  };

  const check=hold(t,.04,.53,.969,1.584)+hold(t,2.061,2.69,3.16,3.682);
  const read=hold(t,4.29,4.981,6.397,6.907);
  const gaze=eyeContact(woman,man);
  woman.eyeContact={yaw:gaze.yaw+.245*check+.147*read,pitch:gaze.pitch-.68*check-.317*read,
    distance:gaze.distance-.48*read};
  const present=hold(t,1.127,1.846,2.808,3.974),point=hold(t,5.391,6.102,6.93,7.67);
  const laugh=hold(t,9.314,9.917,10.23,11.02);
  woman.acting={
    tilt:.114*present-.126*point+.064*laugh,lean:.083*check+.07*point-.048*laugh,
    nod:.045*pulse(t,1.637,.35)-.083*pulse(t,2.829,.355)-.067*pulse(t,6.14,.284)+
      .049*pulse(t,7.176,.442)-.099*pulse(t,10.222,.356)+.048*pulse(t,10.584,.34),
    brow:.723*present+.305*point+.73*laugh,
    arms:[palm(.7*point,.32,.104,1.126,.181,.83),palm(present,.208,.197,.863,.094,1.48)]
  };
  return [woman,man];
}

// Four transformed landmarks allow a rigid, editable empty to carry all
// the meshes in an assembly. Save these again as independent test probes.
const basis=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]];
export async function errand(){
  if(!await fitPatterns())throw Error('Missing outfits');
  const bag=shopLoad({},'palmmarket',{lime:6});
  const cast=[{lead:'Lucia',outfit:'havana~havana~breeze~none'},
    {lead:'Jason',outfit:'dock~breeze~home~none',shopBag:bag,shopList:{read:1}}]
    .map((person,i)=>({person,look:{...outfitFor(person.outfit),face:i?'Ellis':'Mara'},
      frames:[],positions:[],props:i?{Handset:[],Trug:[]}:null}));
  const pcm=lines.map(decode);
  for(let i=0;i<total;i++){
    const t=i/fps,people=performance(cast,t);
    for(const [j,p] of people.entries()){
      const entry=cast[j],mesh=actorGeometry(p,true);
      for(const [index,line] of lines.entries()){
        const age=t-line.start;
        if(line.speaker!==entry.look.face||age<0||age>line.duration)continue;
        const mouth=voiceShape(pcm[index],24000,age);
        p.speaking=true;p.lips=mouth.open;p.lipRound=mouth.round;p.emphasis=mouth.stress;
      }
      const state=actorMovement(p,t+2.83,mesh);
      if(!state.matrices.every(Number.isFinite))throw Error('Invalid frame '+i);
      entry.frames.push(Array.from(state.matrices));
      entry.positions.push([p.x,p.y,p.z,p.a]);
      if(entry.props){
        entry.props.Handset.push(basis.map(q=>articulatePoint([...phonePoint(mesh,q),40],state)));
        entry.props.Trug.push(basis.map(q=>articulatePoint([...q,36],state)));
      }
    }
  }
  if(Math.abs(cast[0].positions[25][0]+4.982)>.001)throw Error('Missed the mark at the fruit stand');
  const goods=bag.load.items.map(item=>({model:item.model,anchors:basis.map(q=>packedPoint(item,q))}));
  return {title:'Half a Dozen',fps,total,lines,cast,goods};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  process.stdout.write(JSON.stringify(await errand()));
}
