import {stridePhase} from './locomotion.js';
import {displayName} from './crew-names.js';
// One ticket stays with one car, including when the player goes inside, leaves it
// parked, or reloads a save several hundred metres away at the ferry.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const other=name=>name==='Lucia'?'Jason':'Lucia';
const validPoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const crewColors={Lucia:'#cb5369',Jason:'#667950'};
const caseColors=['#a06243','#709393'];
const offset=(p,right,forward)=>({x:p.x+Math.cos(p.a||0)*right+Math.sin(p.a||0)*forward,z:p.z+Math.sin(p.a||0)*right-Math.cos(p.a||0)*forward,a:p.a||0});

export function valetFare(car){
  const panels=car?.panelDepths||car?.crush||[];
  const deepest=Math.max(0,...panels),mean=panels.reduce((s,n)=>s+n,0)/(panels.length||1);
  const penalty=Math.min(1,Math.max(0,(car?.damaged||0)*.65+Math.sqrt(deepest)*.23+Math.sqrt(mean)*.12));
  return 220+Math.round(80*(1-penalty));
}

// Find the local foot approach using the same building, vehicle and ground checks
// as the walking controller. Faraway map markers only need a way around the car
// beside the player. Near the hotel the whole frontage fits in the search.
export function walkingApproach(from,door,walkable){
  const start={...from},range=distance(start,door),reach=range>76?16:range;
  const goal={x:start.x+(door.x-start.x)*reach/(range||1),z:start.z+(door.z-start.z)*reach/(range||1)};
  const line=(a,b)=>{
    const steps=Math.ceil(distance(a,b)/.42);
    for(let i=1;i<=steps;i++)if(!walkable({x:a.x+(b.x-a.x)*i/steps,z:a.z+(b.z-a.z)*i/steps}))return false;
    return true;
  };
  const finish=points=>reach===range?points:points.concat(door);
  if(line(start,goal))return finish([start,goal]);
  const size=1.25,margin=6;
  const ix=Math.round((goal.x-start.x)/size),iz=Math.round((goal.z-start.z)/size);
  const open=[{x:start.x,z:start.z,i:0,j:0,g:0,f:reach}],cost=new Map([['0,0',0]]);
  for(let n=0;n<1800&&open.length;n++){
    let best=0;
    for(let k=1;k<open.length;k++)if(open[k].f<open[best].f)best=k;
    const node=open.splice(best,1)[0];
    if(distance(node,goal)<2.1&&line(node,goal)){
      const raw=[goal];
      for(let p=node;p;p=p.parent)raw.unshift({x:p.x,z:p.z});
      const path=[raw[0]];
      for(let i=0;i<raw.length-1;){
        let j=raw.length-1;
        while(j>i+1&&!line(raw[i],raw[j]))j--;
        path.push(raw[j]);i=j;
      }
      return finish(path);
    }
    for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
      if(!di&&!dj)continue;
      const i=node.i+di,j=node.j+dj;
      if(i<Math.min(0,ix)-margin||i>Math.max(0,ix)+margin||j<Math.min(0,iz)-margin||j>Math.max(0,iz)+margin)continue;
      const g=node.g+Math.hypot(di,dj)*size,id=i+','+j;
      if(g>=(cost.get(id)??Infinity)-1e-6)continue;
      const p={x:start.x+i*size,z:start.z+j*size,i,j,g,parent:node};
      if(!line(node,p))continue;
      cost.set(id,g);p.f=g+distance(p,goal);open.push(p);
    }
  }
  return [start,door];
}

function remainingTrail(player,trail,clearance){
  let closest=Infinity,next=1;
  for(let i=1;i<trail.length;i++){
    const a=trail[i-1],b=trail[i],dx=b.x-a.x,dz=b.z-a.z;
    const k=Math.max(0,Math.min(1,((player.x-a.x)*dx+(player.z-a.z)*dz)/(dx*dx+dz*dz||1)));
    const d=Math.hypot(player.x-(a.x+dx*k),player.z-(a.z+dz*k));
    if(d<=closest){closest=d;next=i}
  }
  if(next<trail.length-1&&distance(player,trail[next])<clearance)next++;
  return {closest,points:[player,...trail.slice(next)]};
}

export function createValetJob(site,game){
  let phase=-1,completed=0,lastPay=0,loaded=0,carrying=false,stowing=-1;
  let porter='Lucia',coupe=null,personal=null,departed=null,fare=300,lobbyTrail=null;
  let guest=null,boarding=0;
  const near=(p,m)=>validPoint(p)&&distance(game.player(),p)<m;
  const isGuestCar=()=>!!coupe&&game.vehicle()===coupe;
  const trunk=()=>offset(coupe||site.curb,0,-2.77);
  const getDriver=()=>other(porter);
  const direct=()=>!game.vehicle()||phase===1||phase===2||phase===4||((phase===3||phase===5)&&!isGuestCar());
  const waiting=()=>phase===2||phase===3||phase===4;
  const crewActor=(lead,p,pose)=>({...p,a:p.a||0,lead,color:crewColors[lead],pose,walk:0});
  function change(next){
    phase=next;lobbyTrail=null;game.changed();game.notify(job.objective,4);game.save();
  }
  function stagedDialogue(title,lines){game.scene(title,lines)}
  function retireCoupe(){
    if(coupe){delete coupe.hotelTicket;game.releaseParked(coupe)}
    coupe=null;
  }
  function bagAtCart(i){
    return offset(site.cases||site.cart,(i-.5)*.51,0);
  }
  function heldPoint(){
    return offset(game.player(),.32,.28);
  }
  function item(i,p,y,a){
    return {type:'hotel-case',variant:i,color:caseColors[i],x:p.x,z:p.z,a:a??p.a??0,y};
  }
  function snapshot(v){
    return v?{x:v.x,z:v.z,a:v.a,style:v.style,color:v.color,...game.body(v)}:null;
  }
  function identity(v){
    return !v?null:v===coupe?'coupe':v===personal?'personal':null;
  }
  function resolve(saved,name,data){
    if(!validPoint(saved))return null;
    if(data.active===name&&game.vehicle())return game.vehicle();
    if(data.parked===name&&game.parked())return game.parked();
    return game.restoreCar(saved);
  }
  function guestDoor(nearby){
    const left=offset(coupe,-1.60,-.55),right=offset(coupe,1.60,-.55);
    return distance(nearby,left)<distance(nearby,right)?left:right;
  }
  function positionGuest(){
    if(!site)return;
    if(!guest)guest={...site.guest,role:'guest',color:'#bc8267',pose:'watch',walk:0};
    if(phase!==4||!coupe||!boarding)return;
    const start=site.guest,end=guestDoor(start);
    guest.x=start.x+(end.x-start.x)*boarding;guest.z=start.z+(end.z-start.z)*boarding;
    guest.a=Math.atan2(end.x-start.x,start.z-end.z);
    guest.speed=boarding===1?0:1.36;
    guest.walk=boarding===1?0:stridePhase(.03,boarding*distance(start,end),guest.speed);
    guest.pose=boarding===1?'watch':'walk';
  }
  function exitGuest(){
    const curb=site.dropGuest||site.dropoff,end=site.ferryDoor||offset(curb,0,8);
    const start=guestDoor(curb);
    departed={path:[curb,end],person:{...start,role:'guest',color:'#bc8267',walk:0,pose:'luggage'},wait:0};
  }
  const job={
    get phase(){return phase},get active(){return phase>=0},get completed(){return completed},get lastPay(){return lastPay},
    get atHotel(){return !!site&&!game.vehicle()&&near(site.door,3.65)},
    get direct(){return direct()},
    get separate(){return waiting()},
    get handling(){return phase===4&&carrying},
    get target(){
      if(!site||phase<0)return null;
      if(phase===0)return site.door;
      if(phase===1)return site.cart;
      if(phase===2||((phase===3||phase===5)&&!isGuestCar()))return coupe||site.garage;
      if(phase===3)return site.curb;
      if(phase===4)return carrying?trunk():site.cart;
      return site.dropoff;
    },
    get name(){
      return phase===0?'Palm Court lobby':phase===1?'Hotel luggage cart':phase===2?'Guest coupe':
        phase===3?(isGuestCar()?'Palm Court loading bay':'Guest coupe'):phase===4?(carrying?'Coupe trunk':'Hotel luggage cart'):
        phase===5?(isGuestCar()?'Pelican Pier Ferry':'Guest coupe'):'';
    },
    get roadGoal(){
      if(!game.vehicle()||!site||phase<0)return null;
      const p=phase===0?site.road:phase===3&&isGuestCar()&&!near(site.curb,90)?site.curbRoad:phase===5&&isGuestCar()?site.dropRoad:null;
      return validPoint(p)&&!near(p,22)?{...p,name:job.name}:null;
    },
    get walkRoute(){
      if(game.transitioning()){lobbyTrail=null;return null}
      if(game.vehicle()||!site||!job.target)return null;
      const player=game.player();
      if(phase===0){
        if(!lobbyTrail)lobbyTrail=walkingApproach(player,site.door,game.walkable);
        let route=remainingTrail(player,lobbyTrail,.46);
        if(route.closest>2.3||(lobbyTrail.length>2&&route.points.length===2&&distance(player,site.door)>76)){
          lobbyTrail=walkingApproach(player,site.door,game.walkable);
          route=remainingTrail(player,lobbyTrail,.46);
        }
        return route.points;
      }
      if(phase!==2||!site.garageWalk?.length)return [player,job.target];
      return remainingTrail(player,[site.cart,...site.garageWalk,coupe||site.garage],1.0).points;
    },
    get driveRoute(){
      if(phase!==3||!isGuestCar()||!near(site.curb,90))return null;
      return remainingTrail(game.player(),[site.garage,site.garageExit,site.approach,site.curb],3.2).points;
    },
    get objective(){
      if(phase===0)return 'Park at the Palm Court Hotel on Ocean Beach. Walk into the lobby and speak to Inez.';
      if(phase===1)return 'Meet the guest by the luggage cart and tag both cases.';
      if(phase===2)return 'Retrieve the pearl coupe from the north motor court. '+displayName(porter)+' is waiting with the bags.';
      if(phase===3&&!isGuestCar()||phase===5&&!isGuestCar())return 'Get back in the guest’s pearl coupe to continue the trip.';
      if(phase===3)return 'Bring the coupe into the marked Palm Court loading bay. Stop alongside the curb.';
      if(phase===4)return stowing>=0?'Settle the case in the trunk.':carrying?'Walk to the back of the pearl coupe and stow the suitcase.':'Take the '+(loaded?'second':'first')+' tagged suitcase from the cart.';
      if(phase===5)return 'Take the guest to Pelican Pier Ferry. Park at the signed drop-off. Fare $220 + up to $80 for careful driving.';
      return '';
    },
    get action(){
      if(!site)return '';
      if(phase<1&&job.atHotel)return 'Enter Palm Court lobby';
      if(phase===1&&!game.vehicle()&&near(site.cart,3))return 'Tag suitcases';
      if((phase===2||phase===3||phase===5)&&!game.vehicle()&&near(coupe,7.4))return 'Collect guest coupe';
      if(phase===3&&isGuestCar()&&near(site.curb,5.7)&&Math.abs(coupe.speed)<1.6)return 'Park at the curb';
      if(phase===4&&!game.vehicle()){
        if(stowing>=0)return 'Stowing suitcase…';
        if(carrying&&near(trunk(),3.2))return 'Stow suitcase';
        if(!carrying&&near(site.cart,3.2))return 'Take suitcase';
      }
      if(phase===5&&isGuestCar()&&near(site.dropoff,6.2)&&Math.abs(coupe.speed)<1.6)return 'Let guest out';
      return '';
    },
    get items(){
      if(phase<1||phase>4)return [];
      const bags=[];for(let i=loaded;i<2;i++){
        const p=bagAtCart(i);
        if(i===loaded&&carrying){
          const hand=heldPoint();
          if(stowing<0)bags.push(item(i,hand,.25));
          else{
            const end=offset(coupe,0,-1.42),k=Math.min(1,stowing/.85);bags.push(item(i,{x:hand.x+(end.x-hand.x)*k,z:hand.z+(end.z-hand.z)*k},.26+.48*k+.37*Math.sin(k*Math.PI),coupe.a));
          }
        }else bags.push(item(i,p,site.cases?.y??.38));
      }
      return bags;
    },
    actors(){
      if(!site)return [];
      if(phase<1||phase>4)return departed?[departed.person]:[];
      positionGuest();
      if(!waiting())return [guest];
      if(phase===4){
        const waitingAt=offset(coupe||site.curb,-1.45,-.26);
        return [guest,crewActor(getDriver(),waitingAt,'watch')];
      }
      return [guest,crewActor(porter,site.staff||offset(site.cart,-.75,0),'watch')];
    },
    start(){
      if(!site||phase>=0)return;
      change(0);
    },
    visit(){
      if(!job.atHotel||phase>0)return false;
      const arrivalCar=game.parked();
      if(arrivalCar&&arrivalCar!==coupe)personal=arrivalCar;
      retireCoupe();departed=guest=null;boarding=0;porter=game.crew();loaded=0;carrying=false;stowing=-1;fare=300;
      const put=game.restoreCar({...site.garage,style:'coupe',color:'#e7ddc6'});
      if(!put){game.notify('The motor court is occupied. Speak to Inez again in a moment.',3);return false}
      coupe=put;coupe.hotelTicket=true;
      change(1);return true;
    },
    interact(){
      const action=job.action;
      if(action==='Tag suitcases'){
        game.setCrew(getDriver());change(2);
        stagedDialogue('The valet ticket',[[porter,'I’ll tag the bags. You take the ticket.'],[getDriver(),'Pearl coupe, north lot. I’ll bring it around.']]);
      }else if(action==='Collect guest coupe'){
        game.sit(coupe);change(phase===2?3:phase);game.signal('enter');
      }else if(action==='Park at the curb'){
        game.stop();game.land(site.cart,porter);change(4);game.signal('checkpoint');
      }else if(action==='Take suitcase'){
        carrying=true;change(4);game.signal('collect');
      }else if(action==='Stow suitcase'){
        stowing=0;change(4);game.signal('enter');
      }else if(action==='Stowing suitcase…'){return true}
      else if(action==='Let guest out'){
        fare=Math.min(fare,valetFare(coupe));lastPay=fare;completed++;phase=-1;delete coupe.hotelTicket;game.stop();exitGuest();
        game.pay(lastPay);game.changed();game.signal('reward');game.notify('Late Checkout complete · $220 fare + $'+(lastPay-220)+' condition tip',7);game.save();
      }else return false;
      return true;
    },
    tick(dt){
      if(departed){
        const {person,path}=departed;
        if(path.length){
          const end=path[0],range=distance(person,end),step=dt*1.25,k=Math.min(1,step/(range||1));
          person.a=Math.atan2(end.x-person.x,person.z-end.z);
          person.x+=(end.x-person.x)*k;person.z+=(end.z-person.z)*k;person.speed=1.25;
          person.walk=stridePhase(person.walk,range*k,person.speed);
          if(range<=step)path.shift();
        }else{
          person.walk=person.speed=0;
          if((departed.wait+=dt)>2){departed=null;game.refreshCast()}
        }
      }
      if(phase===4&&coupe&&boarding<1){
        const door=guestDoor(site.guest);
        boarding=Math.min(1,boarding+dt*1.36/Math.max(1,distance(site.guest,door)));
        positionGuest();
      }
      if(phase>=3&&coupe)fare=Math.min(fare,valetFare(coupe));
      if(phase===4&&stowing>=0){
        stowing+=dt;
        if(stowing>=.85){
          loaded++;stowing=-1;carrying=false;
          if(loaded===2){
            game.setCrew(getDriver());game.sit(coupe);change(5);
            stagedDialogue('Bound for the pier',[[porter,'Both cases are in. Our guest is buckled up.'],[getDriver(),'Pelican Pier. We’ll have you there before boarding.']]);
          }else change(4);
        }
      }
    },
    recover(){
      if(phase<1)return false;
      if(phase===1||phase===4){game.land(site.cart,porter);carrying=false;stowing=-1;}
      else{
        if(!coupe)return false;
        game.setCrew(getDriver());game.sit(coupe);
        game.recoverCar(coupe,phase<4?site.garage:site.curb);
        if(phase===2)phase=3;
      }
      change(phase);return true;
    },
    keeps:v=>!!v&&(v===coupe||v===personal),
    cancel(){
      if(phase<0)return;
      phase=-1;loaded=0;carrying=false;stowing=-1;guest=null;lobbyTrail=null;
      if(coupe&&(game.vehicle()===coupe||game.parked()===coupe))delete coupe.hotelTicket;
      else retireCoupe();
    },
    save(){
      return site?{phase,completed,lastPay,porter,loaded,carrying,stowing,fare,boarding,coupe:snapshot(coupe),personal:snapshot(personal),active:identity(game.vehicle()),parked:identity(game.parked())}:undefined;
    },
    restore(data={}){
      phase=site&&Number.isInteger(data.phase)&&data.phase>=0&&data.phase<6?data.phase:-1;
      completed=Math.max(0,Math.floor(Number(data.completed)||0));lastPay=Math.min(300,Math.max(0,Number(data.lastPay)||0));
      porter=data.porter==='Jason'?'Jason':'Lucia';loaded=phase===5?2:phase===4&&data.loaded===1?1:0;
      carrying=phase===4&&!!data.carrying;stowing=carrying&&Number.isFinite(data.stowing)&&data.stowing>=0?Math.min(.84,data.stowing):-1;
      fare=Number.isFinite(data.fare)?Math.max(220,Math.min(300,data.fare)):300;
      boarding=phase===4?Math.max(0,Math.min(1,Number(data.boarding)||0)):0;
      coupe=personal=departed=guest=lobbyTrail=null;
    },
    restoreFleet(data={}){
      if(!site)return;
      personal=resolve(data.personal,'personal',data);
      coupe=resolve(data.coupe,'coupe',data);
      if(phase>0&&!coupe)coupe=game.restoreCar({...site.garage,style:'coupe',color:'#e7ddc6'});
      if(coupe&&phase>0)coupe.hotelTicket=true;
    }
  };
  return job;
}
