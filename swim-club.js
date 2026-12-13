import {beachDirections} from './swim-route.js';
import {courseAim,courseStatus,effort,createPacer,crossGate,medal,medalNames,raceTime,standards,startPoint} from './swim-race.js';

const range=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const beats=['swim-go','swim-one','swim-two','swim-three'];
const count=n=>Number.isSafeInteger(n)&&n>0?Math.min(n,1000000):0;
const empty=()=>({swims:0,wins:0,best:null,splits:[]});
const validTime=(v,station)=>Number.isFinite(v)&&v>station.distance/5&&v<station.distance*4;
const validSplits=(times,limit)=>Array.isArray(times)&&times.length<=32&&times.every((t,i)=>Number.isFinite(t)&&t>=0&&t<=limit&&(!i||t>times[i-1]));
export function createSwimClub(world,state,io){
  const stations=world.watch?.stations||[];
  const player=state.player,walk=beachDirections(world);
  let active=null,record={},resume=null;
  const statKey=(station,lead=state.protagonist)=>station.id+'-'+lead;
  const stamps=(lead=state.protagonist)=>stations.filter(s=>record[statKey(s,lead)]?.swims).length;
  const qualified=lead=>stations.length===3&&stamps(lead)===3;
  const validKit=suit=>[null,'tide','breaker'].includes(suit)||suit==='relay'&&qualified();
  const stats=station=>record[statKey(station)]||empty();
  const stationAt=id=>stations.find(s=>s.id===id);
  function where(){
    if(!stations.length||active||player.x<5790||!io.available())return null;
    return stations.find(s=>range(player,s.counter)<1.64||
      Math.abs(player.x-s.start.x)<3.55&&Math.abs(player.z-s.start.z)<4.739)||null;
  }
  function begin(station,versus,suit,assist,save){
    const next=save?.times.length||0,elapsed=save?.elapsed||0;
    const start=startPoint(station,versus);
    const rival=versus?createPacer(world,station,{
      lead:state.otherProtagonist,outfit:suit==='breaker'?'tide':'breaker',
      id:'club-pacer',color:'#cd5634'
    },io.blocked):null;
    // Reconstruct the partner from the same clock and placements.
    // This avoids trusting serialized coordinates or a saved joint array.
    if(rival&&elapsed)rival.update(0,elapsed);
    active={station,versus,suit,assist,rival,next,elapsed,
      kick:save?.kick??1,wind:save?.wind??false,times:save?.times.slice()||[],
      countdown:3,result:null,split:null,guide:null,recover:false};
    resume=null;
    io.enter(save?null:start);
    active.guide=courseStatus(station,next,player);
    active.recover=active.guide.missed=active.guide.missed||!!save?.recover;
    io.sound(beats[3]);
    if(!save)io.save();
    return true;
  }
  function clearStart(station,versus){
    if(io.blocked(startPoint(station,versus),.37))return false;
    if(!versus)return true;
    const other=startPoint(station,true);
    other.z=2*station.apron.z-other.z;
    return !io.blocked(other,.37);
  }
  function start(id,versus=false,suit=null,assist=false){
    const station=where();
    if(!station||id!==station.id||!['play','pause'].includes(state.status))return false;
    if(!validKit(suit))return false;
    if(!clearStart(station,versus))return false;
    return begin(station,!!versus,suit,!!assist,null);
  }
  function leave(){
    if(!active)return;
    active=null;
    io.leave();io.save();
  }
  function retry(){
    if(!active||!['play','pause'].includes(state.status))return false;
    const {station,versus,suit,assist}=active;
    if(!clearStart(station,versus))return false;
    return begin(station,versus,suit,assist,null);
  }
  function finish(){
    const m=active,key=statKey(m.station),stats=record[key]??=empty();
    const previous=stats.best,now=m.times.at(-1),best=previous===null||previous>now;
    const place=medal(m.station,now),won=!!m.rival&&(m.rival.finish==null||m.rival.finish>now);
    m.elapsed=now;
    const first=!stats.swims;
    stats.swims++;
    if(won)stats.wins++;
    if(best){stats.best=now;stats.splits=m.times.slice()}
    m.result={time:now,place,medal:medalNames[place],previous,best,won,joined:first&&qualified(),
      challenger:m.rival?.finish??null};
    io.sound('swim-finish');
    io.save();
    io.finished();
  }
  function step(dt,input,walk){
    const m=active;
    if(!m||m.result)return;
    if(m.countdown>0){
      const before=Math.ceil(m.countdown);
      m.countdown=Math.max(0,m.countdown-dt);
      if(m.countdown<1e-7)m.countdown=0;
      const after=Math.ceil(m.countdown);
      if(before!==after)io.sound(beats[after]);
      return;
    }
    const before={x:player.x,z:player.z};
    const mx=input.moveX||0,my=input.moveY||0,moving=Math.hypot(mx,my)>.05;
    const was=m.wind;
    const {sprint,factor}=effort(m,dt,state.swim?.afloat||0,!!input.sprint&&!input.stroll,moving);
    if(!was&&m.wind)io.sound('swim-rest');
    let viewAngle=input.viewAngle;
    if(m.assist&&my>.05&&Math.abs(mx)<.24){
      const aim=courseAim(m.station,m.next,player,m.versus?-.91:0,m.recover);
      viewAngle=Math.atan2(aim.x-player.x,player.z-aim.z);
    }
    const scale=factor/Math.max(1,Math.hypot(mx,my));
    walk(dt,{...input,sprint,moveX:mx*scale,moveY:my*scale,viewAngle});
    m.elapsed+=dt;
    m.rival?.update(dt,m.elapsed);
    const station=m.station,gate=station.gates[m.next];
    const t=crossGate(gate,before,player);
    if(t!=null){
      const split=m.elapsed-(1-t)*dt,ref=stats(station).splits[m.next];
      m.times.push(split);
      if(++m.next===station.gates.length){finish();return}
      m.split={time:split,delta:ref==null?null:split-ref,turn:gate.kind==='turn'};
      m.recover=false;
      io.sound(gate.kind==='turn'?'swim-turn':'swim-gate');
    }
    m.guide=courseStatus(station,m.next,player);
    if(m.guide.missed&&!m.recover)io.sound('swim-return');
    m.recover||=m.guide.missed;
    m.guide.missed=m.recover;
    if(m.guide.reach>Math.max(62,station.distance*.59)||m.elapsed>station.distance*4){
      leave();io.notify('Outside the course · Swim ended',3);
    }
  }
  function snapshot(){
    const m=active;
    const heat=m&&!m.result?{id:m.station.id,lead:state.protagonist,
      elapsed:m.elapsed,versus:m.versus,suit:m.suit,assist:m.assist,kick:m.kick,wind:m.wind,
      recover:m.recover,times:m.times.slice(),x:player.x,z:player.z}:resume;
    return {record:Object.fromEntries(Object.entries(record).map(([key,r])=>[key,{...r,splits:r.splits.slice()}])),heat};
  }
  function restore(data){
    active=resume=null;record={};
    for(const s of stations)for(const lead of [state.protagonist,state.otherProtagonist]){
      const key=s.id+'-'+lead,r=data?.record?.[key];
      if(!r||!validTime(r.best,s))continue;
      const swims=Math.max(1,count(r.swims)),wins=Math.min(swims,count(r.wins));
      const splits=r.splits;
      const ok=splits?.length===s.gates.length&&validSplits(splits,r.best)&&splits.at(-1)===r.best;
      record[key]={swims,wins,best:r.best,splits:ok?splits.slice():[]};
    }
    const cp=data?.heat,s=cp&&stationAt(cp.id);
    if(!s||!Number.isFinite(cp.elapsed)||cp.elapsed<0||cp.elapsed>s.distance*4||
       !validSplits(cp.times,cp.elapsed)||cp.times.length>=s.gates.length||
       typeof cp.versus!=='boolean'||typeof cp.assist!=='boolean'||typeof cp.wind!=='boolean'||
       typeof cp.recover!=='boolean'||!Number.isFinite(cp.kick)||cp.kick<0||cp.kick>1||!validKit(cp.suit)||
       !Number.isFinite(cp.x)||!Number.isFinite(cp.z)||cp.lead!==state.protagonist)return;
    if(cp.times.some((v,i)=>v<s.gates[i].distance/8))return;
    const n=cp.times.length,last=s.gates[n-1]||s.apron;
    const possible=8*(cp.elapsed-(cp.times[n-1]||0))+(last.r||1.23)+.6;
    if(range(cp,last)>possible)return;
    if(range(cp,s.gates[cp.times.length])>Math.max(62,s.distance*.59))return;
    resume={...cp,times:cp.times.slice()};
  }
  function resumeRace(){
    const cp=resume;resume=null;
    if(!cp||cp.lead!==state.protagonist||range(cp,player)>.65||!io.available())return false;
    return begin(stationAt(cp.id),cp.versus,cp.suit,cp.assist,cp);
  }
  function objective(){
    const m=active;
    if(m.result)return m.result.medal+' · '+raceTime(m.result.time);
    if(m.countdown)return 'Start in '+Math.ceil(m.countdown);
    const {gate,missed,reach}=m.guide;
    return (missed?'Return to the missed gate':gate.kind==='turn'?'Turn at the red buoys':
      gate.kind==='beach'?(m.next?'Finish at the flags':'Through the flags'):'Between the orange buoys')+
      ' · '+Math.ceil(reach)+' m';
  }
  return {stations,stats,qualified,where,start,retry,step,leave,restore,resume:resumeRace,snapshot,standards,
    routeTo:(id,road)=>walk(player,road,id),
    get counter(){const s=where();return s&&range(s.counter,player)<1.64?s:null},
    get member(){return qualified()},get stamps(){return stamps()},
    get active(){return !!active},get current(){return active},
    get objective(){return active?objective():''},
    get label(){return active?'Swim options':where()?'Swim club':''}};
}
