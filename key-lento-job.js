import {displayName} from './crew-names.js';
// A dock reservation belongs to this outing only while the crew is on the job.
// The boat and floatplane remain usable between runs and retain their positions.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const other=name=>name==='Lucia'?'Jason':'Lucia';
const validPoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const phaseNames=['Nora’s dock office','Marina launch','Channel sample buoy','Sample winch','Key Lento berth','Nora’s dock office'];

export function createMarinaOuting(site,game){
  let phase=-1,completed=0,helm='Jason',hooked=false,haulTime=0;
  let boat=null,plane=null,shoreCar=null;
  const seaCar=()=>game.vehicle()?.marinaId==='boat';
  const near=(p,meters)=>validPoint(p)&&distance(game.player(),p)<meters;
  function storeVehicle(v){
    if(!v)return null;
    return {x:v.x,z:v.z,a:v.a,y:v.y||0,style:v.style,color:v.color,
      damage:v.damaged||0,crush:v.crush?.slice(),panelDepths:v.panelDepths?.slice()};
  }
  function setBoatHome(){
    if(!boat)return;
    Object.assign(boat,site.berth,{speed:0,lateral:0,driver:null,braking:false});
  }
  function installCraft(saved={}){
    if(!site)return;
    function install(id,style,start,save){
      const active=game.vehicle();
      if(active?.marinaId===id)return active;
      const p=validPoint(save)&&game.water(save)?save:start;
      const craft=game.spawnCraft(style,p,p.a??start.a,save?.color);
      craft.marinaId=id;game.restoreDamage(craft,save);return craft;
    }
    boat=install('boat','boat',site.berth,saved.boat);
    if(site.plane)plane=install('plane','seaplane',site.plane,saved.plane);
    shoreCar=null;
    if(saved.shoreCar&&game.roadCar(saved.shoreCar)&&validPoint(saved.shoreCar)){
      const v=game.vehicle();
      if(v&&!v.marinaId&&distance(v,saved.shoreCar)<2)shoreCar=v;
      else shoreCar=game.restoreShoreCar(saved.shoreCar);
    }
  }
  // Clip the walking trail at its nearest point so the atlas guides the crew
  // around the office wall and along the actual pier in either direction.
  function walkRoute(){
    if(game.vehicle()||!(phase===1||phase===5))return null;
    const trail=[site.door,...site.officeWalk,site.boarding];
    if(phase===5)trail.reverse();
    const player=game.player();
    let closest=Infinity,next=1;
    for(let i=1;i<trail.length;i++){
      const a=trail[i-1],b=trail[i],dx=b.x-a.x,dz=b.z-a.z;
      const t=Math.max(0,Math.min(1,((player.x-a.x)*dx+(player.z-a.z)*dz)/(dx*dx+dz*dz||1)));
      const d=Math.hypot(a.x+t*dx-player.x,a.z+t*dz-player.z);
      if(d<=closest){closest=d;next=i}
    }
    if(next<trail.length-1&&distance(player,trail[next])<1.6)next++;
    return [player,...trail.slice(next)];
  }
  const state={
    get phase(){return phase},get completed(){return completed},
    get active(){return phase>=0},get busy(){return phase===3},get busyHarbor(){return phase===5||completed>0},
    get atOffice(){return !!site&&!game.vehicle()&&near(site.door,3.7)},
    get roadApproach(){return phase===0&&game.vehicle()&&game.roadCar(game.vehicle())},
    get objective(){
      if((phase===2||phase===4)&&!seaCar())return 'Return to the marina launch and board with your partner.';
      if(phase===0)return 'Park at Key Lento Boat Yard. Walk into the office and talk to Nora.';
      if(phase===1)return 'Follow the boardwalk to the launch. Board with your partner.';
      if(phase===2)return 'Take the launch to the channel buoy. Slow down and hand over the helm.';
      if(phase===3)return !hooked?'Hook the sample line from the foredeck while '+displayName(helm)+' holds the launch steady.':
        haulTime<1.6?'Keep the boat steady while the sampler rises.':'Haul the sample aboard and give the helm back to '+displayName(helm)+'.';
      if(phase===4)return 'Bring the launch back beside the pier. Slow down and tie up.';
      if(phase===5)return 'Carry the sample to Nora in the dock office to collect $260.';
      return '';
    },
    get target(){
      if(!site||phase<0)return null;
      if(phase===0||phase===5)return site.door;
      if(phase===1)return site.boarding;
      if((phase===2||phase===4)&&!seaCar())return boat;
      return phase===4?site.berth:site.pickup;
    },
    get name(){return (phase===2||phase===4)&&!seaCar()?'Marina launch':phaseNames[phase]||''},
    get items(){
      if(!site||phase<2||phase>4)return [];
      const anchor={...site.pickup,y:-.57,type:'sample-buoy'};
      const load={x:site.pickup.x+.67,z:site.pickup.z+.38,y:-.27,a:site.pickup.a,type:'sample-case'};
      if(!boat)return [anchor,load];
      const nose={x:boat.x+Math.sin(boat.a)*1.73,z:boat.z-Math.cos(boat.a)*1.73};
      if(phase===4)return [anchor,{...load,...nose,a:boat.a,y:.11}];
      if(!hooked)return [anchor,load];
      const t=Math.min(1,haulTime/1.6),ease=t*(2-t);
      load.x+=(nose.x-load.x)*ease;load.z+=(nose.z-load.z)*ease;load.y+=.38*t;
      const length=distance(nose,load);
      return length>.28?[anchor,load,{...nose,y:.32,type:'sample-line',length,
        a:Math.atan2(load.x-nose.x,nose.z-load.z)}]:[anchor,load];
    },
    get action(){
      const v=game.vehicle();
      if(!site)return '';
      if(state.atOffice&&(phase===-1||phase===0||phase===5))return 'Enter dock office';
      if(phase===3&&seaCar())return !hooked?'Hook sample line':haulTime>=1.6?'Haul sample':'Winching…';
      if(!v&&phase===1&&boat&&!boat.inactiveLead&&(near(boat,7.4)||near(site.boarding,5.3)&&distance(boat,site.boarding)<8))return 'Board marina launch';
      if(seaCar()&&phase===2&&near(site.pickup,10)&&Math.abs(v.speed)<3.5)return 'Hand over helm';
      if(seaCar()&&phase===4&&near(site.berth,9)&&Math.abs(v.speed)<3.5)return 'Tie up';
      if(!v&&!plane?.inactiveLead&&site.planeBoarding&&near(site.planeBoarding,3.2)&&distance(plane,site.planeBoarding)<10)return 'Board floatplane';
      if(v===plane&&plane&&site.planeBoarding&&near(site.plane,9)&&(v.y||0)<.8&&Math.abs(v.speed)<2)return 'Step onto float dock';
      if(!v&&!boat?.inactiveLead&&near(site.boarding,3.8)&&distance(boat,site.boarding)<8)return 'Board marina launch';
      if(seaCar()&&near(site.berth,7)&&Math.abs(v.speed)<2)return 'Step onto pier';
      return '';
    },
    installCraft,walkRoute,
    rememberShoreCar(){if(game.parked())shoreCar=game.parked()},
    keeps(v){return v===boat||v===plane||v===shoreCar},
    start(){
      if(!site||phase>=0)return;
      phase=0;hooked=false;haulTime=0;
      game.signal('marina-radio');stageNotice();
    },
    visit(){
      if(!state.atOffice)return false;
      if(phase===-1||phase===0){
        phase=1;helm=game.crew();hooked=false;haulTime=0;setBoatHome();
        if(game.parked())shoreCar=game.parked();
        stageNotice();return true;
      }
      if(phase===5){
        completed++;phase=-1;game.pay(260);game.changed();
        game.signal('reward');game.notify('Low Tide complete · +$260',5);game.save();return true;
      }
      return false;
    },
    interact(){
      const action=state.action;
      if(!action||action==='Enter dock office')return false;
      if(action==='Board marina launch'){
        if(game.parked())shoreCar=game.parked();
        game.sit(boat);game.signal('enter');
        if(phase===1){helm=game.crew();phase=2;stageNotice();}else game.notify('Key Lento launch',2);
      }else if(action==='Board floatplane'){if(game.parked())shoreCar=game.parked();game.sit(plane);game.signal('enter');game.notify('Marlin floatplane',2);}
      else if(action==='Step onto float dock'||action==='Step onto pier'){
        game.land(action==='Step onto pier'?site.boarding:site.planeBoarding);game.signal('exit');
      }else if(action==='Hand over helm'){
        game.anchor();helm=other(game.crew());phase=3;hooked=false;haulTime=0;
        // The player moves from the controls to the foredeck. The second character
        // now holds the launch at the buoy while the player works the sampler.
        stageNotice();
        game.scene('At the channel buoy',[[helm,'I have the wheel. Bring the orange float in on your side.'],[game.crew(),'Hold her here. I can reach the sample line.']]);
      }else if(action==='Hook sample line'){
        hooked=true;haulTime=0;game.signal('deck');stageNotice();
      }else if(action==='Haul sample'){
        phase=4;hooked=false;haulTime=0;
        game.setCrew(helm);game.signal('deck');stageNotice();
        game.scene('Sample aboard',[[other(helm),'I sealed the bottle. Lunch is on Nora today.'],[helm,'I’ll bring us in. You take the bow line.']]);
      }else if(action==='Tie up'){
        game.anchor();setBoatHome();game.land(site.boarding);phase=5;game.signal('deck');stageNotice();
        game.scene('Back at the boat yard',[[other(helm),'Bow line’s on. I’ve got the sample.'],[helm,'Let’s get it to Nora before the next boat comes in.']]);
      }
      game.save();return true;
    },
    crewActors(){
      if(!boat||game.vehicle()!==boat)return [];
      const driver=phase===3?helm:game.crew(),deck=phase===3;
      const actor=(name,u,f,pose)=>({x:boat.x+Math.cos(boat.a)*u+Math.sin(boat.a)*f,
        z:boat.z+Math.sin(boat.a)*u-Math.cos(boat.a)*f,a:boat.a+(pose==='line'?1.0:0),y:.10,
        lead:name,pose,color:name==='Lucia'?'#cb5369':'#667950',walk:0});
      return [actor(driver,.40,-.20,'helm'),actor(other(driver),deck?-.36:-.4,deck?1.1:-.68,deck?'line':'sit')];
    },
    tick(dt){if(phase===3&&hooked)haulTime=Math.min(2,haulTime+dt)},
    recover(){
      if(phase<1||phase>5)return false;
      if(phase===1||phase===5){
        if(phase===1)setBoatHome();
        game.land(phase===1?site.boarding:site.door);
      }else{
        const pos=phase===3?site.pickup:site.berth;
        Object.assign(boat,pos,{speed:0,lateral:0});game.sit(boat);
      }
      stageNotice();return true;
    },
    cancel(){phase=-1;hooked=false;haulTime=0;},
    save(){return site?{phase,completed,helm,hooked,haulTime,boat:storeVehicle(boat),plane:storeVehicle(plane),
        shoreCar:shoreCar!==game.vehicle()&&shoreCar!==game.parked()?storeVehicle(shoreCar):null}:undefined},
    restore(data={}){
      phase=site&&Number.isInteger(data.phase)&&data.phase>=0&&data.phase<6?data.phase:-1;
      completed=Math.max(0,Math.floor(Number(data.completed)||0));
      helm=data.helm==='Lucia'?'Lucia':'Jason';hooked=phase===3&&!!data.hooked;
      haulTime=hooked?Math.max(0,Math.min(2,Number(data.haulTime)||0)):0;
    }
  };
  function stageNotice(){game.changed();game.notify(state.objective,4);game.save();}
  return state;
}
