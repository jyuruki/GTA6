import {transitClock} from './transit.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const walk=n=>n>999?(n/1000).toFixed(1)+' km':Math.ceil(n)+' m';
const time=(m,now)=>transitClock(m)+(Math.floor(m/1440)>Math.floor(now/1440)?' +1':'');
const fare=(amount,free)=>free?'Included':'$'+amount;
function element(row,tag,text,cls){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  el.textContent=text;row.append(el);
  return el;
}

export function transitBoard(game,{page,button,refresh,menu,free,route,start},id){
  const t=game.transit,{table}=t;
  const stop=table.lookup.get(id)||t.here()||t.nearest();
  if(!stop)return;
  const again=()=>transitBoard(game,{page,button,refresh,menu,free,route,start},stop.id);
  const open=(title,status,back)=>{
    const row=page(title,status,back);
    const sheet=row.closest('.sheet');
    document.getElementById('menu').dataset.page='transit';
    sheet.scrollTop=0;
    return row;
  };
  const lineBadge=(row,s)=>element(row,'span',s.line,'routeBadge '+s.kind);
  function link(row,title,sub,fn){
    const b=button(row,'',fn,'tripChoice');
    const titleLine=element(b,'span',title,'tripTitle');
    element(b,'small',sub);
    return titleLine;
  }
  function selectStop(){
    const row=open('All stops','Choose a stop for directions and timetables.',again);
    for(const p of [...table.stops].sort((a,b)=>distance(a,game.player)-distance(b,game.player))){
      link(row,p.name,walk(distance(p,game.player))+'  ·  '+(p.rail?'Rail':'Bus'),
        ()=>transitBoard(game,{page,button,refresh,menu,free,route,start},p.id));
    }
    button(row,'Back',again,'menuBack');refresh();
  }
  function details(trip){
    const {stop:to,rides,arrival,price}=trip;
    const row=open(to.name,'From '+stop.name+'   /   '+fare(price,free),again);
    const card=element(row,'div','','railPlan');
    for(const [i,r] of rides.entries()){
      if(i)element(card,'p','Change at '+r.from.name,'transferNote');
      const title=element(card,'div','','itinerary');
      lineBadge(title,r.service);
      element(title,'strong',r.service.name);
      element(title,'span',r.service.headsign);
      for(let j=r.i;j<=r.j;j++){
        const call=r.service.calls[j],end=j===r.j;
        const line=element(card,'div','','clockRow'+(j===r.i||end?'':' via'));
        element(line,'time',time(r.start+(end?call.arrive:call.leave),t.now));
        element(line,'span',call.stop.name);
        element(line,'small',end?'Arrive':j===r.i?'Depart':'Via');
      }
    }
    const reason=t.issue(stop.id);
    element(row,'div',reason||'Wait until boarding or take the next available connection. Your vehicle stays behind.','boardHint');
    if(reason)button(row,'Route to '+stop.name,()=>route(stop),'strong');
    else button(row,free?'Board & ride':'Board for $'+price,()=>{
      const result=t.buy(stop.id,to.id);
      if(result.error){row.querySelector('.boardHint').textContent=result.error;return}
      start();
    },'strong');
    button(row,'Back',again);
    refresh();
  }
  const row=open(stop.name,'TRANSIT   /   '+transitClock(t.now)+'   /   '+walk(distance(game.player,stop))+' away',menu);
  const card=element(row,'div','','departurePanel');
  element(card,'p','Next departures');
  for(const {service,leave,boarding} of t.departures(stop.id)){
    const line=element(card,'div','','clockRow');
    lineBadge(line,service);
    element(line,'strong',service.headsign);
    element(line,'small',boarding?'Boarding':Math.ceil(leave-t.now)+' min');
    element(line,'time',time(leave,t.now));
  }
  button(row,'All stops',selectStop);
  button(row,'Route here',()=>route(stop),t.issue(stop.id)?'strong':'');
  element(row,'div','Choose a destination','boardDivider');
  for(const trip of t.routes(stop.id)){
    const title=link(row,trip.stop.name,'Arrive '+time(trip.arrival,t.now)+'  ·  '+fare(trip.price,free),()=>details(trip));
    const badges=element(title,'span','','tripBadges');
    for(const {service} of trip.rides)lineBadge(badges,service);
  }
  button(row,'Back',menu,'menuBack');
  refresh();
}

export function rideCamera(j,forward){
  const p=j.unit,rail=p.kind==='rail',dx=Math.sin(p.a),dz=-Math.cos(p.a);
  // The cab view begins beyond the windscreen to keep the clipped body
  // outside the near plane. Chase stays over the deck through the platforms.
  const d=forward?(rail?5.9:5.01):rail?-12.5:-10.2;
  const offset=forward?-.4:rail?-1.16:-1.47;
  return {x:p.x+dx*d-dz*offset,z:p.z+dz*d+dx*offset,y:p.y+(forward?2.28:rail?5.5:4.65),
    tx:p.x+dx*(forward?26:3),tz:p.z+dz*(forward?26:3),ty:p.y+(forward?1.86:1.02),fov:forward?66:55};
}

export function updateRide(j,put,bar){
  const {ride:r,clock,unit:v,route}=j;
  put('rideLine',r.service.line+'   /   '+r.service.name);
  put('rideClock',transitClock(clock));
  put('rideNext',v.waiting?'At '+v.here.name:'Next  ·  '+v.next?.name);
  put('rideDestination',route.stop.name+'   ·   '+transitClock(route.arrival));
  const from=route.rides[0].leave;
  bar.style.transform='scaleX('+Math.max(0,Math.min(1,(clock-from)/(route.arrival-from)))+')';
}
