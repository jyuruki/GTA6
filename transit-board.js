import {coachSurface} from './coach-light.js';
import {ferryPose,ferryPoint} from './harbor-motion.js';
import {entryTime} from './island-line.js';
import {transitClock} from './transit.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const walk=n=>n>999?(n/1000).toFixed(1)+' km':Math.ceil(n)+' m';
function time(m,now){
  const days=Math.floor(m/1440)-Math.floor(now/1440);
  return transitClock(m)+(days>0?' +'+days:'');
}
const fare=(amount,free)=>free||!amount?'Included':'$'+amount;
function element(row,tag,text,cls){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  el.textContent=text;row.append(el);
  return el;
}

const trailInfo=trail=>walk(trail.length)+' trail · '+Math.round(trail.ascent)+' m climb';

export function transitBoard(game,ui,id,destination){
  const {page,button,refresh,menu,free,route,start,trailGuide}=ui;
  const t=game.transit,{table}=t;
  const stop=table.lookup.get(id)||t.here()||t.nearest();
  if(!stop)return;
  const again=()=>transitBoard(game,ui,stop.id);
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
  function browse(book,query='',limit=12){
    const network=table.breeze;
    const row=open(book?'Breeze shuttle':'Breeze stops',book?'From '+stop.name+'   /   Direct rides':
      'Choose a stop to see pickups and walking directions.',book?again:selectStop);
    const search=element(row,'input','','breezeSearch');
    search.type='search';search.placeholder='Stop number, place or activity';
    search.autocomplete='off';search.spellcheck=false;
    search.setAttribute('aria-label','Find a shuttle stop');
    search.value=query;
    const note=element(row,'div','','boardDivider');
    note.setAttribute('aria-live','polite');
    const results=element(row,'div','','breezeStops');
    const more=button(row,'Show more',()=>{limit+=12;paint(true)},'menuBack');
    function paint(append=false){
      if(!append)results.replaceChildren();
      const choices=network.find(book?stop:null,search.value,book?stop:game.player);
      const n=Math.min(choices.length,limit);
      note.textContent=n?n+' of '+choices.length+' stops   /   Nearest first':'No stops found. Try another name.';
      for(const {p,hint,gap} of choices.slice(append?results.children.length:0,n)){
        const via=p.trail?trailInfo(p.trail):p.quay?'Island Line ferry':p.rail?'Rail & bus':p.local?p.street?p.area:'Breeze':'Bus';
        const description=hint&&!p.trail?hint.name+' · '+walk(hint.distance)+' from stop':via+' · '+walk(gap)+' away';
        link(results,p.name,description,()=>{
          if(!book){
            transitBoard(game,ui,p.id);return;
          }
          const trip=network.plan(stop.id,p.id,t.now);
          if(!trip){note.textContent='This stop has no direct service.';return}
          details(trip,()=>browse(book,search.value,limit),hint);
        });
      }
      more.hidden=n===choices.length;
    }
    search.addEventListener('input',()=>{limit=12;paint()});
    search.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!search.value)return;
      e.stopPropagation();
      if(e.key==='Enter'&&!e.isComposing)results.querySelector('button')?.click();
      if(e.key==='ArrowDown'){e.preventDefault();results.querySelector('button')?.focus()}
    });
    button(row,'Back',book?again:selectStop,'menuBack');paint();refresh();
  }
  function selectStop(){
    const row=open('All stops','Choose a stop for directions and timetables.',again);
    if(table.breeze.local.length)button(row,'Find a Breeze stop',()=>browse(false),'breezeButton');
    for(const p of [...table.stations].sort((a,b)=>distance(a,game.player)-distance(b,game.player))){
      link(row,p.name,walk(distance(p,game.player))+'  ·  '+(p.ferry?'Ferry':p.rail?'Rail':'Bus'),
        ()=>transitBoard(game,ui,p.id));
    }
    button(row,'Back',again,'menuBack');refresh();
  }
  function directions(row,title,css){
    if(!stop.offshore||distance(game.player,stop)<180){
      button(row,title,()=>route(stop),css);return;
    }
    const ports=table.ports.filter(p=>p.road).sort((a,b)=>distance(a,game.player)-distance(b,game.player));
    button(row,'Ferry via '+ports[0].name,()=>transitBoard(game,ui,ports[0].id),css);
  }
  function details(trip,back=again,hint){
    const {stop:to,rides,arrival,price}=trip;
    const row=open(to.name,'From '+stop.name+'   /   '+fare(price,free),back);
    const shuttle=rides[0].service.shuttle;
    const separation=distance(stop,to);
    const card=element(row,'div','','railPlan');
    for(const [i,r] of rides.entries()){
      if(i)element(card,'p','Change at '+r.from.name,'transferNote');
      const title=element(card,'div','','itinerary');
      lineBadge(title,shuttle?{line:'B',kind:'breeze'}:r.service);
      element(title,'strong',r.service.name);
      element(title,'span',shuttle?walk(r.service.legs[0].path.length)+' by road':r.service.headsign);
      if(shuttle){
        const at=element(card,'div','','clockRow');
        element(at,'time',time(r.start,t.now));
        element(at,'span','Pickup');element(at,'small','Boarding opens');
      }
      for(let j=r.i;j<=r.j;j++){
        const call=r.service.calls[j],end=j===r.j;
        const line=element(card,'div','','clockRow'+(j===r.i||end?'':' via'));
        element(line,'time',time(end?(shuttle?r.start+call.arrive:r.arrival):r.start+call.leave,t.now));
        element(line,'span',call.stop.name);
        element(line,'small',end?'Arrive':j===r.i?'Depart':'Via');
      }
    }
    if(to.trail)element(card,'p',trailInfo(to.trail)+' · '+walk(to.access.length)+' to the start.','lastLeg');
    else if(hint)element(card,'p',walk(hint.distance)+' from this stop to '+hint.name+'.','lastLeg');
    const reason=t.issue(stop.id,to.id);
    element(row,'div',reason||(shuttle?
      'Pickup every 15 minutes. Waiting is skipped. You can watch the ride or skip ahead at any time.':
      stop.ferry?
      'Daybreak sails every six hours. Waiting is skipped. The fare includes your return from Lantern Key.':
      'Wait until boarding or take the next available connection. Your vehicle stays behind.'),'boardHint');
    if(shuttle&&!reason&&separation<820&&rides[0].service.legs[0].path.length>separation*1.28){
      button(row,'Walk to stop  ·  '+walk(separation)+' away',()=>route(to),'breezeButton');
    }
    if(reason)directions(row,'Route to '+stop.name,'strong');
    else button(row,free||!price?'Board & ride':'Board for $'+price,()=>{
      const result=t.buy(stop.id,to.id);
      if(result.error){row.querySelector('.boardHint').textContent=result.error;return}
      start();
    },'strong');
    button(row,'Back',back);
    refresh();
  }
  if(destination){
    const trip=table.breeze.plan(stop.id,destination.id,t.now);
    if(trip){details(trip,menu);return}
  }
  const row=open(stop.name,'TRANSIT   /   '+transitClock(t.now)+'   /   '+walk(distance(game.player,stop))+' away',menu);
  const card=element(row,'div','','departurePanel');
  element(card,'p',stop.local?'Breeze   /   Every 15 minutes':'Next departures');
  if(stop.local){
    const pickup=table.breeze.pickup(stop.id,t.now);
    const line=element(card,'div','','clockRow');
    lineBadge(line,{line:'B',kind:'breeze'});
    element(line,'strong','Next pickup');
    element(line,'time',time(pickup,t.now));
    element(line,'small','Departs '+time(pickup+table.breeze.dwell,t.now));
  }
  for(const {service,leave,boarding} of t.departures(stop.id)){
    const line=element(card,'div','','clockRow');
    lineBadge(line,service);
    element(line,'strong',service.headsign);
    element(line,'small',boarding?'Boarding':Math.ceil(leave-t.now)+' min');
    element(line,'time',time(leave,t.now));
  }
  if(table.breeze.local.length&&!stop.ferry){
    button(row,stop.local?'Find a destination':'Breeze shuttle',()=>browse(true),'breezeButton');
  }
  if(stop.trail&&trailGuide){
    link(row,'Trail guide',trailInfo(stop.trail)+' · '+walk(stop.access.length)+' from stop',
      ()=>trailGuide(stop.trail,again));
  }
  button(row,'All stops',selectStop);
  directions(row,'Route here',t.issue(stop.id)?'strong':'');
  if(stop.ferry)element(row,'div',stop.offshore?'Return to either mainland pier at no charge.':
    'Island Line  ·  Sails every six hours. Includes your return from Lantern Key.','boardHint');
  const transfer=stop.ferry?table.breeze.local.find(p=>p.quay===stop.id):table.lookup.get(stop.quay);
  if(transfer){
    link(row,transfer.ferry?'Island Line ferry':'Breeze shuttle',transfer.name+' · '+walk(distance(stop,transfer))+' away',
      ()=>transitBoard(game,ui,transfer.id));
  }
  if(stop.local){
    element(row,'div','Choose a rail or bus connection','boardDivider');
    for(const p of [...table.stops].sort((a,b)=>distance(stop,a)-distance(stop,b))){
      link(row,p.name,walk(distance(stop,p))+' away  ·  '+(p.rail?'Train & bus':'Bus'),
        ()=>details(table.breeze.plan(stop.id,p.id,t.now)));
    }
  }else element(row,'div','Choose a destination','boardDivider');
  for(const trip of t.routes(stop.id)){
    const title=link(row,trip.stop.name,'Arrive '+time(trip.arrival,t.now)+'  ·  '+fare(trip.price,free),()=>details(trip));
    const badges=element(title,'span','','tripBadges');
    for(const {service} of trip.rides)lineBadge(badges,service);
  }
  button(row,'Back',menu,'menuBack');
  refresh();
}

function shuttleCamera(j,view,quiet,aspect){
  const p=j.unit,c=Math.cos(p.a),s=Math.sin(p.a);
  const portrait=Math.max(0,Math.min(1,(1.16-aspect)*1.65));
  const at=(x,y,z,follow)=>coachSurface(follow?p:null,[p.x+c*x-s*z,p.y+y,p.z+s*x+c*z]);
  function lens(a,b,fov,inside=false){
    const [x,y,z]=at(...a,inside),[tx,ty,tz]=at(...b,inside);
    return {x,y,z,tx,ty,tz,fov:fov+Math.min(96-fov,17)*portrait,inCoach:inside};
  }
  if(view===1)return lens([-.552,1.783,-2.133],[-.402,1.321,-4.016],73,true);
  if(view===2)return lens([.03,1.899,1.824],[-.061,1.39,-1.095],73,true);
  if(view===3)return lens([-.707,1.569,-1.005],[-2.417,1.365,-2.284],72,true);
  if(p.waiting&&j.ride){
    // Stay just below the canopy and outside the path of the tread.
    // Look from the rear quarter, with the curb in the foreground.
    const phase=p.stopIndex===1?j.ride.arrival-j.clock:j.clock-j.ride.start;
    const t=Math.min(1,Math.max(0,(phase-1.2)/5.2));
    const pan=quiet?.5:t*t*(3-2*t);
    return lens([3.484,1.794,2.287+portrait*.768],[2.589-1.645*pan,1.027,-.863],64);
  }
  const leg=j.ride?.service.legs[0];
  const look=leg?.path.pose(p.travel-2.141,0,4.571);
  const yaw=look?.a??p.a;
  const rear=8.96+portrait*2,side=1.224;
  const [tx,ty,tz]=at(0,1.256,-1.74,true);
  return {x:p.x-Math.sin(yaw)*rear-Math.cos(yaw)*side,
    y:p.y+4.247+(p.tilt?(p.tilt[7]*c-p.tilt[1]*s)*5.21:0),
    z:p.z+Math.cos(yaw)*rear-Math.sin(yaw)*side,tx,ty,tz,fov:53+portrait*11};
}

export const rideViews=['Chase view','Cab view','Aisle view','Window seat'];
export const ferryViews=['Stern view','Bow view','Sun deck','Waterline'];
export function rideCamera(j,mode=0,reducedMotion=false,aspect=16/9){
  const p=j.unit,rail=p.kind==='rail',dx=Math.sin(p.a),dz=-Math.cos(p.a);
  const view=Number(mode);
  if(p.shuttle)return shuttleCamera(j,view,reducedMotion,aspect);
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
  const arrive=r.service.shuttle?r.start+r.service.calls[1].arrive:route.arrival;
  put('rideDestination',v.shuttle?'Arrival   ·   '+time(arrive,clock):route.stop.name+'   ·   '+transitClock(route.arrival));
  const from=route.rides[0].leave;
  bar.style.transform='scaleX('+Math.max(0,Math.min(1,(clock-from)/(arrive-from)))+')';
}
