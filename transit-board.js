import {ferryPose,ferryPoint} from './harbor-motion.js';
import {entryTime} from './island-line.js';
import {transitClock} from './transit.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const walk=n=>n>999?(n/1000).toFixed(1)+' km':Math.ceil(n)+' m';
const time=(m,now)=>transitClock(m)+(Math.floor(m/1440)>Math.floor(now/1440)?' +1':'');
const fare=(amount,free)=>free||!amount?'Included':'$'+amount;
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
    for(const p of [...table.stations].sort((a,b)=>distance(a,game.player)-distance(b,game.player))){
      link(row,p.name,walk(distance(p,game.player))+'  ·  '+(p.ferry?'Ferry':p.rail?'Rail':'Bus'),
        ()=>transitBoard(game,{page,button,refresh,menu,free,route,start},p.id));
    }
    button(row,'Back',again,'menuBack');refresh();
  }
  function directions(row,title,css){
    if(!stop.offshore||distance(game.player,stop)<180){
      button(row,title,()=>route(stop),css);return;
    }
    const ports=table.ports.filter(p=>p.road).sort((a,b)=>distance(a,game.player)-distance(b,game.player));
    button(row,'Ferry via '+ports[0].name,()=>transitBoard(game,
      {page,button,refresh,menu,free,route,start},ports[0].id),css);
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
        element(line,'time',time(end?r.arrival:r.start+call.leave,t.now));
        element(line,'span',call.stop.name);
        element(line,'small',end?'Arrive':j===r.i?'Depart':'Via');
      }
    }
    const reason=t.issue(stop.id);
    element(row,'div',reason||(stop.ferry?
      'Daybreak sails every six hours. Waiting is skipped. The fare includes your return from Lantern Key.':
      'Wait until boarding or take the next available connection. Your vehicle stays behind.'),'boardHint');
    if(reason)directions(row,'Route to '+stop.name,'strong');
    else button(row,free||!price?'Board & ride':'Board for $'+price,()=>{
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
  directions(row,'Route here',t.issue(stop.id)?'strong':'');
  if(stop.ferry)element(row,'div',stop.offshore?'Return to either mainland pier at no charge.':
    'Island Line  ·  Sails every six hours. Includes your return from Lantern Key.','boardHint');
  element(row,'div','Choose a destination','boardDivider');
  for(const trip of t.routes(stop.id)){
    const title=link(row,trip.stop.name,'Arrive '+time(trip.arrival,t.now)+'  ·  '+fare(trip.price,free),()=>details(trip));
    const badges=element(title,'span','','tripBadges');
    for(const {service} of trip.rides)lineBadge(badges,service);
  }
  button(row,'Back',menu,'menuBack');
  refresh();
}

export const rideViews=['Chase view','Cab view','Aisle view','Window seat'];
export const ferryViews=['Stern view','Bow view','Sun deck','Waterline'];
export function rideCamera(j,mode=0,reducedMotion=false,aspect=16/9){
  const p=j.unit,rail=p.kind==='rail',dx=Math.sin(p.a),dz=-Math.cos(p.a);
  const view=Number(mode);
  if(p.kind==='ferry'){
    const pose=ferryPose(p,{reducedMotion});
    const portrait=Math.max(0,Math.min(1,(1.08-aspect)*1.875));
    const lens=(u,h,w,tx,ty,tz,fov,float=true)=>{
      const [x,y,z]=ferryPoint(p,float?pose:ferryPose(p,{reducedMotion:true}),u,h,w);
      const [a,b,c]=ferryPoint(p,float?pose:ferryPose(p,{reducedMotion:true}),tx,ty,tz);
      return {x,y,z,tx:a,ty:b,tz:c,fov:fov+Math.min(24,93-fov)*portrait};
    };
    if(view===1)return lens(0,4.64,-5.56,0,2.05,-19,75);
    if(view===2)return {...lens(-.18,4.698,3.622,.61,3.924,-.85,78),sunDeck:true};
    if(view===3)return lens(-14.1,2.48,-12.1,0,1.96,.38,51,false);
    const loading=j.ride&&p.here===j.ride.from&&j.clock-j.ride.start<entryTime+13.6;
    const unloading=j.ride&&j.ride.arrival-j.clock<14.56;
    if(loading||unloading){
      const t=loading?j.clock-j.ride.start-entryTime:j.ride.arrival-j.clock;
      const fade=Math.max(0,Math.min(1,(t-5)/8.6)),f=fade*fade*(3-2*fade);
      // The deck spans both edges of a portrait screen. Follow the
      // player across the plate before easing out to the stern view.
      const cross=Math.max(0,Math.min(1,(t+.43)/5.85));
      const look=2.655+portrait*(2.149-4.374*cross*cross*(3-2*cross));
      return lens(1.64-11.19*f,4.796+4.044*f,10.51+5.28*f,look*(1-f),1.345+.405*f,4.681-6.211*f,52,false);
    }
    return lens(-9.55,8.84,15.79,0,1.75,-1.53,52,false);
  }
  if(view===0)return {
    x:p.x-dx*(rail?12.5:10.2)+dz*(rail?1.16:1.47),
    z:p.z-dz*(rail?12.5:10.2)-dx*(rail?1.16:1.47),
    y:p.y+(rail?5.5:4.65),tx:p.x+dx*3,tz:p.z+dz*3,ty:p.y+1.02,fov:55
  };
  const deck=p.y+(rail?.606:.326);
  const place=(x,z)=>[p.x-dz*x-dx*z,p.z+dx*x-dz*z];
  function lens(u,h,v,x,k,z,fov){
    const [cx,cz]=place(u,v),[tx,tz]=place(x,z);
    return {x:cx,y:deck+h,z:cz,tx,ty:deck+k,tz,fov,inCoach:true};
  }
  if(view===1)return lens(-.387,1.443,rail?-4.617:-3.672,.201,1.037,-11.23,73);
  if(view===2)return lens(.026,1.455,rail?3.648:3.253,.031,1.159,-2.616,73);
  return lens(.95,1.344,rail?-1.446:-1.342,5.84,1.126,rail?-5.26:-4.82,71);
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
