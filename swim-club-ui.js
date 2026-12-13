import {displayName} from './crew-names.js';
import {fitPatterns} from './clothes.js';
import {raceTime,medalNames,standards} from './swim-race.js';

const el=(root,tag,name,str)=>{
  const node=document.createElement(tag);
  if(name)node.className=name;
  if(str!=null)node.textContent=str;
  root.append(node);return node;
};
const put=(node,str)=>{if(node.textContent!==str)node.textContent=str};
const delta=v=>(v<0?'−':'+')+Math.abs(v).toFixed(2);
const metres=s=>Math.round(s.distance)+' m';
const badge=s=>'Ocean Watch 0'+s.number+'   /   '+metres(s);
const gateName=g=>g.kind==='beach'?'Flags':g.kind==='turn'?'Turn':'Gate';
function plan(node,s,rival){
  const NS='http://www.w3.org/2000/svg';
  function add(name,attributes,root=node){
    const obj=document.createElementNS(NS,name);
    for(const [k,v] of Object.entries(attributes))obj.setAttribute(k,v);
    root.append(obj);return obj;
  }
  const {gates,start}=s,x0=start.x,z0=Math.min(...gates.map(q=>q.z)),z1=Math.max(...gates.map(q=>q.z));
  const scale=Math.min(125/Math.max(...gates.map(q=>q.x-x0)),78/(z1-z0||.1));
  const map=p=>[28+(p.x-x0)*scale,52+(p.z-(z1+z0)/2)*scale];
  const position=(dot,p)=>{
    const [x,y]=map(p);
    dot.setAttribute('transform','translate('+Math.max(6,Math.min(162,x)).toFixed(1)+' '+Math.max(6,Math.min(98,y)).toFixed(1)+')');
  };
  add('path',{d:'M 0 0 H 16 L 12 34 L 20 58 L 10 104 H 0 Z',fill:'#f9d29a',opacity:.86});
  const track=gates.map(map);
  const path=track.map(v=>v.join(',')).join(' ');
  add('polyline',{points:path,stroke:'#adf0ea','stroke-linejoin':'round',fill:'none','stroke-dasharray':'3 2','stroke-width':'1.5'});
  const leg=add('line',{stroke:'#fff3d7','stroke-width':'2'});
  const halo=add('circle',{r:7.2,fill:'none',stroke:'#fff9dd','stroke-width':'1.5'});
  const done=new Set();
  const colors={turn:'#ff705b',gate:'#ffbf57',beach:'#f9eee2'};
  gates.forEach((g,i)=>{
    const [cx,cy]=track[i];
    const key=cx+' '+cy;
    if(done.has(key))return;
    done.add(key);
    add('circle',{cx,cy,r:g.kind==='turn'?4:3,fill:colors[g.kind],stroke:'#162837','stroke-width':'1.25'});
  });
  const dot=fill=>add('circle',{r:4,fill,stroke:'#17202c','stroke-width':'1.5'});
  const other=rival?dot('#ff83ad'):null,player=dot('#70ffdc');
  let next=-1;
  return (m,p)=>{
    if(next!==m.next){
      next=Math.min(m.next,gates.length-1);
      const [x,y]=track[next],[a,b]=track[Math.max(next-1,0)];
      leg.setAttribute('x1',a);leg.setAttribute('y1',b);
      leg.setAttribute('x2',x);leg.setAttribute('y2',y);
      position(halo,gates[next]);
    }
    if(other)position(other,m.rival.actor);
    position(player,p);
  };
}

export function swimDisplay(hud){
  const shell=el(hud,'aside','swimClock');shell.hidden=true;
  shell.setAttribute('aria-label','Swim race');
  const head=el(shell,'div','swimHead');
  const left=el(head,'div'),title=el(left,'small'),timer=el(left,'strong');
  const right=el(head,'div'),mode=el(right,'small'),count=el(right,'b');
  const bar=el(shell,'div','swimReserve'),fill=el(bar,'i');
  const task=el(shell,'div','swimTarget');
  const pointer=el(task,'b',null,'➤'),target=el(task,'span'),reach=el(task,'small');
  const notes=el(shell,'div','swimDelta');
  const chart=document.createElementNS('http://www.w3.org/2000/svg','svg');
  chart.setAttribute('viewBox','0 0 168 104');
  chart.setAttribute('aria-hidden','true');
  shell.append(chart);
  const banner=el(hud,'div','swimStart');
  banner.hidden=true;banner.setAttribute('role','status');
  let heat,draw;
  return (game,angle)=>{
    const m=game.swimClub.current,on=!!m&&!m.result;
    if(on!==!shell.hidden){
      shell.hidden=!on;
      hud.classList.toggle('swimMeet',on);
    }
    if(!on){banner.hidden=true;heat=draw=null;return}
    if(heat!==m){
      heat=m;chart.replaceChildren();
      draw=plan(chart,m.station,m.rival);
      put(title,m.station.name);
    }
    const {guide,wind,kick,next,station,elapsed,countdown,rival,split}=m;
    if(!guide)return;
    draw(m,game.player);
    put(timer,raceTime(elapsed));
    put(count,String(next).padStart(2,'0')+' / '+station.gates.length);
    put(mode,wind?'Rest':kick<.21?'Ease off':kick<.995?'Sprint '+Math.round(kick*100)+'%':'Sprint full');
    fill.style.transform='scaleX('+kick.toFixed(3)+')';
    shell.classList.toggle('spent',wind||kick<.21);
    shell.classList.toggle('missed',guide.missed);
    const last=next===station.gates.length-1,turn=guide.gate.kind==='turn';
    const dir=guide.heading-angle;
    pointer.style.transform='rotate('+(dir-Math.PI/2).toFixed(3)+'rad)';
    put(target,guide.missed?'Missed gate · Return':last?'Finish at the flags':turn?'Red buoys · Turn':!next?'Through the flags':'Orange buoys');
    put(reach,Math.ceil(guide.reach)+' m');
    banner.hidden=!countdown&&elapsed>.86;
    if(!banner.hidden)put(banner,countdown?String(Math.ceil(countdown)):'GO');
    let note=m.assist?'Hold forward to follow the course':'Steer between the buoys';
    if(wind)note='Recovering · Keep moving';
    else if(guide.missed)note='Cross the same gate from either side';
    else if(split&&elapsed-split.time<2.6){
      note='Split  '+raceTime(split.time)+(split.delta==null?'':'   '+delta(split.delta)+' s');
    }else if(rival&&next){
      const shared=Math.min(rival.next,next)-1;
      const gap=shared<0?null:m.times[shared]-rival.times[shared];
      note=displayName(rival.actor.lead)+'  ·  '+(gap==null?'Behind you':
        Math.abs(gap).toFixed(2)+' s '+(gap>0?'ahead':'behind')+'  at '+(shared+1));
    }else if(elapsed>4)note=Math.ceil(guide.remaining)+' m to finish';
    put(notes,note);
  };
}

function timing(root,station,stats,m){
  const row=el(root,'div','swimTimes');
  standards(station).forEach((v,i)=>{
    const tile=el(row,'div',m?.result?.place===3-i?'earned':'');
    el(tile,'small',null,medalNames[3-i]);el(tile,'b',null,raceTime(v));
  });
  const best=stats.best==null?'No time yet':'Best  '+raceTime(stats.best);
  el(root,'p','swimRecord',best+'    ·    '+stats.swims+' finishes    ·    '+stats.wins+' wins');
}
function splits(root,m){
  const data=el(root,'details','swimSplits');
  el(data,'summary',null,'Gate times');
  const rows=el(data,'table');
  const names=el(rows,'tr');
  for(const v of ['Point','Leg','Time',m.rival?'Gap':''])el(names,'th',null,v);
  m.times.forEach((t,i)=>{
    const tr=el(rows,'tr'),other=m.rival?.times[i];
    el(tr,'td',null,i===m.times.length-1?'Finish':gateName(m.station.gates[i])+' '+(i+1));
    el(tr,'td',null,(t-(m.times[i-1]||0)).toFixed(2)+' s');
    el(tr,'td',null,raceTime(t));
    el(tr,'td',null,other!=null?delta(t-other):m.rival?'—':'');
  });
}

export function swimPages(game,ui){
  const club=game.swimClub,{page,button,refresh,back,closeAll,route}=ui;
  let suit=game.outfit()==='breaker'?1:game.outfit()==='relay'&&club.member?2:0,assist=true;
  const leave=()=>{club.leave();closeAll()};
  function guide(){
    const row=page('Ocean Beach','Swim club   /   '+displayName(game.protagonist),back);
    el(row,'p','playInstructions','Park by a beach crossing. Follow the sand path and sign up at the station or the start flags. Time trials and head-to-head races are free.');
    el(row,'p','swimRecord',club.stamps+' / 3    ·    '+(club.member?'First Shift unlocked in Wardrobe':'Finish all three to earn the First Shift kit'));
    for(const s of club.stations){
      const best=club.stats(s).best;
      const b=button(row,s.name+'  ·  '+metres(s)+(best?'  ·  '+raceTime(best):''),()=>route(s));
      b.classList.add('swimListing');
    }
    button(row,'Back',back,'menuBack');refresh();
  }
  function lobby(){
    const station=club.where();
    if(!station){closeAll();return}
    const row=page(station.name,badge(station),closeAll);
    const ready=fitPatterns('tide');
    const relay=club.member&&fitPatterns('relay');
    const instructions=el(row,'p','playInstructions',
      'Cross the flags, swim between each pair of buoys and turn at red. Ease off sprint before your energy runs out. Keep moving to recover.');
    const options=[['tide','Morning tide'],['breaker','Breakwater']];
    if(club.member)options.push(['relay','First Shift']);
    options.push([null,'My outfit']);
    const run=async duel=>{
      const kit=options[suit][0];
      const loaded=kit==='relay'?await relay:await ready;
      if(!wardrobe.isConnected||game.status!=='pause')return;
      if(!loaded&&(duel||kit)){
        instructions.textContent='Couldn’t load the club kit. Reopen the club to retry, or select My outfit for a time trial.';
        return;
      }
      if(!club.start(station.id,duel,kit,assist)){
        instructions.textContent='The start line is blocked. Clear the space behind the flags and try again.';
        return;
      }
      closeAll();
    };
    button(row,'Race '+displayName(game.otherProtagonist),()=>run(true),'strong');
    button(row,'Time trial',()=>run(false));
    const wardrobe=button(row,'Kit · '+options[suit][1],()=>{
      suit=(suit+1)%options.length;put(wardrobe,'Kit · '+options[suit][1]);
    });
    const setting=()=>assist?'Guide on · Hold forward':'Guide off · Steer freely';
    const toggle=button(row,setting(),()=>{assist=!assist;put(toggle,setting())});
    timing(row,station,club.stats(station));
    button(row,'Back',closeAll,'menuBack');refresh();
  }
  function options(){
    const m=club.current;
    if(!m){closeAll();return}
    const {station,result}=m;
    const row=page(result?result.medal+'   '+raceTime(result.time):station.name,
      result?station.name+'   /   '+metres(station):'Swim club   /   '+raceTime(m.elapsed),result?leave:closeAll);
    if(result){
      const comments=[];
      if(result.joined)el(row,'p','swimOutcome','All three swims! First Shift unlocked in Wardrobe.');
      if(m.rival){
        const opponent=displayName(m.rival.actor.lead);
        if(result.won)comments.push('You beat '+opponent);
        else if(result.challenger===result.time)comments.push('Tie with '+opponent);
        else comments.push(opponent+' won in '+raceTime(result.challenger));
      }
      if(result.best)comments.push('Personal best');
      if(result.previous)comments.push(delta(result.time-result.previous)+' s vs previous best');
      if(comments.length)el(row,'p','swimOutcome',comments.join('   ·   '));
      timing(row,station,club.stats(station),m);
    }else{
      button(row,'Resume',closeAll,'strong');
      const setting=()=>m.assist?'Guide on · Hold forward':'Guide off · Steer freely';
      const toggle=button(row,setting(),()=>{m.assist=!m.assist;put(toggle,setting())});
    }
    const retry=button(row,result?'Swim again':'Restart',()=>{
      if(club.retry())closeAll();
      else put(retry,'Start line blocked');
    },result?'strong':'');
    button(row,result?'Return to the beach':'End swim',leave);
    if(result)splits(row,m);
    refresh();
  }
  return {guide,lobby,options};
}
