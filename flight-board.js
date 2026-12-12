import {schedule} from './airline.js';
import {windowSeats} from './airport-passengers.js';
import {flightSpace} from './flight-art.js';
import {transitClock} from './transit.js';

function add(row,kind,text='',cls=''){
  const el=document.createElement(kind);
  el.className=cls;el.textContent=text;row.append(el);
  return el;
}
const steps={
  new:['entry','airport-checkin','Check-in'],
  ticket:['checkpoint','airport-screen','Passenger screening'],
  baggage:['checkpoint','airport-screen','Passenger screening'],
  screened:['concourse-b','airport-gate-B8','Gate B8'],
  'at-gate':['boarding','airport-board','Aircraft door']
};
export function openFlights(game,{page,button,refresh,closeAll,route,back,guide,notice=''}){
  const airline=game.airline,{terminals,pass}=airline,now=game.day*1440;
  const home=game.interior?.id==='airport',returning=airline.atKeys(),atDoor=airline.atBridge();
  const when=m=>transitClock(m)+(m>=1440?' +1':'');
  const price=airline.fare?'$'+airline.fare:'Included';
  const plan=!home&&!returning;
  function render(){
    const row=page('Coast Air',plan?'Regional flights  /  Hourly service':'Boarding pass  /  Tern 30',back);
    document.getElementById('menu').dataset.page='airline';
    row.closest('.sheet').scrollTop=0;
    function ticket(leg){
      const card=add(row,'div','','airPass'),top=add(card,'div','','airStrip');
      add(top,'strong',leg.id+'   /   '+(leg.returning?'Island desk':'Gate B8'));
      add(top,'span',price);
      const cities=add(card,'div','','airPlaces');
      for(const [name,time] of [[leg.from,leg.start],[leg.to,leg.finish]]){
        const cell=add(cities,'div');
        add(cell,'span',name);add(cell,'strong',when(time));
      }
      const next=add(card,'div','','airNext');
      add(next,'span','Next  '+when(leg.start+60)+'   ·   '+when(leg.start+120));
      if(!plan)add(next,'b','Seat '+pass.seat);
    }
    if(plan){
      for(const rt of [false,true]){
        ticket(schedule(now,rt));
        const stop=rt?terminals.keys:terminals.international;
        button(row,rt?'Mark Mile Zero desk':'Mark airport entrance',()=>route(stop),'airRoute');
      }
      add(row,'div','Check in at the international terminal or board at the Mile Zero counter. Fares are collected at boarding. Cars stay behind.','boardHint');
    }else{
      const leg=schedule(now,returning);
      ticket(leg);
      const canBoard=returning||(atDoor&&pass.step==='at-gate');
      const issue=canBoard?airline.issue(returning):'';
      add(row,'div',issue||notice||(returning?'Next nonstop to the city. Choose a seat and board here.':
        canBoard?'Your aircraft is ready. The fare covers one passenger.':'Your pass rolls over to the next departure if you miss a flight.'),'boardHint');
      if(returning||!['new','boarded'].includes(pass.step)){
        const rim=add(row,'div','','airSeats');
        add(rim,'strong','Window seat');
        const seats=add(rim,'div','','airGrid');
        for(const seat of windowSeats){
          const b=button(seats,seat,()=>{airline.select(seat);render()});
          b.setAttribute('aria-pressed',String(pass.seat===seat));
          b.title=(seat.endsWith('A')?'Left':'Right')+' · '+({'2':'Forward','5':'Wing','8':'Rear'})[seat[0]];
        }
      }
      if(canBoard){
        const b=button(row,'Board '+leg.id+'  ·  '+price,()=>{
          const result=airline.board(returning);
          if(result.error){notice=result.error;render();return}
          closeAll();
        },'strong airRoute');
        b.disabled=!!issue;
      }else{
        function walk(id,action,name){
          button(row,'Walk to '+name,()=>{closeAll();guide(id,action)},'strong airRoute');
        }
        walk(...(steps[pass.step]||steps.new));
        if(pass.step==='ticket'){
          button(row,'Check a bag',()=>{closeAll();guide('entry','airport-bag')},'airRoute');
        }
      }
    }
    button(row,plan?'Back':'Close',back,'menuBack airRoute');refresh();
  }
  render();
}

const views=['Chase','Window','Cabin','Flyby'];
export function flightCamera(j,view=0,aspect=1.65){
  const p=j.unit,d=j.seat.endsWith('A')?-1:1,z=Number(j.seat[0])-6;
  const world=flightSpace(p);
  function camera([x,y,z],[tx,ty,tz],fov,cabin=false){return {x,y,z,tx,ty,tz,fov,cabin}}
  if(view===1)return camera(world([.91*d,2.72,z]),world([d*6.8,1.43,z-.78]),72,true);
  if(view===2)return camera(world([-.26,2.85,4.28]),world([-.26,2.33,-4.15]),75,true);
  // Keep the horizon stable as the plane banks. The ground cameras are
  // closer to the centreline to clear the row of lamps on the short strip.
  const point=(u,h,w)=>[p.x+Math.cos(p.a)*u-Math.sin(p.a)*w,p.y+h,p.z+Math.sin(p.a)*u+Math.cos(p.a)*w];
  const distance=Math.max(1,1.02/aspect);
  if(view===3){
    const t=Math.min(1,p.y/32);
    return camera(point((6+27*t)*distance,12+t*6,-(29-11*t)*distance),point(0,1.72,0),43);
  }
  return camera(point(-10.6*distance,11.8,29.1*distance),point(0,1.1,-2.62),52);
}
export function updateFlight(j,view,put,bar){
  const p=j.unit;
  put('rideLine',j.id+'   /   '+j.seat+'   ·   '+Math.round(p.y)+' m');
  put('rideClock',transitClock(j.clock));
  put('rideNext',p.phase);
  put('rideDestination',j.to+'  ·  '+transitClock(j.finish));
  put('rideView',views[(view+1)%views.length]+' view');
  put('rideSkip','Skip flight');
  bar.style.transform='scaleX('+p.progress+')';
}
