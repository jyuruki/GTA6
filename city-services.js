import {restoreKitchen,createKitchen} from './kitchen.js';
import {restorePassengers,useTerminalService} from './airport-passengers.js';
const bounded=(n,limit)=>Number.isFinite(n)?Math.max(0,Math.min(limit,Math.floor(n))):0;
const goods={
  groceries:{price:12,count:3,bag:'provisions',name:'Three grocery servings'},
  snack:{price:3,count:1,bag:'provisions',name:'Snack'},coffee:{price:2,count:1,bag:'drinks',name:'Iced coffee'},
  drink:{price:2,count:1,bag:'drinks',name:'Cold drink'},
  shopping:{price:10,count:1,bag:'keepsakes',name:'Mall keepsake'},book:{price:7,count:1,bag:'books',name:'Paperback'},
  apparel:{price:20,count:1,bag:'shirts',name:'Mall shirt'}
};
export const roadFuel=v=>v&&!['seaplane','boat','plane'].includes(v.style);
export const fuelLevel=v=>Number.isFinite(v?.fuel)?Math.max(0,Math.min(1,v.fuel)):.72;

export function createCityServices(game,carAt,save,stationAlarm=()=>{}){
  let record;
  function restore(d={}){
    const source=d||{},ids=a=>Array.isArray(a)?[...new Set(a.filter(id=>typeof id==='string'&&id.length<140))].slice(0,6000):[];
    record={food:restoreKitchen(source.food),airport:restorePassengers(source.airport),visits:ids(source.visits),stops:ids(source.stops),provisions:bounded(source.provisions,999),drinks:bounded(source.drinks,999),
      keepsakes:bounded(source.keepsakes,999),books:bounded(source.books,999),shirts:bounded(source.shirts,999),best:bounded(source.best,5),
      tills:Object.fromEntries(Object.entries(source.tills||{}).filter(([id,until])=>['gulfstar','keysfuel'].includes(id)&&Number.isFinite(until)&&until>=0)),
      reports:bounded(source.reports,99999),lastReport:typeof source.lastReport==='string'?source.lastReport.slice(0,140):''};
  }
  restore();
  function mark(key,value){if(!record[key].includes(value)){record[key].push(value);save()}}
  function fuelCar(venue){
    const car=carAt();if(!roadFuel(car)||!venue||venue.type!=='gas')return null;
    const spots=[venue.parking,...(venue.pumps||[])].filter(Boolean);
    return spots.some(p=>Math.hypot(p.x-car.x,p.z-car.z)<19)?car:null;
  }
  function price(action,venue){
    if(action==='treatment')return game.health<99.99?18:0;
    if(action==='meal')return 9;
    if(action==='fuel'){const c=fuelCar(venue);return c&&fuelLevel(c)<.995?Math.max(1,Math.ceil((1-fuelLevel(c))*36)):0}
    return goods[action]?.price||0;
  }
  function use(action,venue){
    if(venue?.type==='airport'&&action?.startsWith('airport-'))return useTerminalService(action,record.airport[game.protagonist==='Jason'?'Jason':'Lucia'],game,save);
    const car=carAt(),cost=price(action,venue);
    if(action==='fuel'){
      if(!fuelCar(venue))return 'Pull your car onto this forecourt to fill the tank.';
      if(!cost)return 'Your tank is full.';
    }
    if(action==='till'){
      if(venue?.type!=='gas')return '';
      const now=game.elapsedSeconds||0;
      if((record.tills[venue.id]||0)>now)return 'The till is empty.';
      if(game.sideActive)return 'Finish the current job first.';
      record.tills[venue.id]=now+900;game.cash+=35;stationAlarm();save();
      return 'Till job · $35 collected. The alarm raised your wanted level.';
    }
    if(action==='report'){
      const condition=roadFuel(car)?Math.round((1-(car.damaged||0))*100)+'% vehicle condition':'on foot';
      const ref=venue.id+' · '+condition;
      if(record.lastReport!==ref){record.reports++;record.lastReport=ref;save()}
      return 'Traffic desk · Report LD-'+String(record.reports).padStart(4,'0')+' on file · '+condition+'.';
    }
    if(action==='treatment'&&!cost)return 'The nurse checks you in. Health 100% · no treatment charge.';
    if(game.cash<cost)return 'You need $'+cost+'. You have $'+Math.floor(game.cash)+'.';
    let message;
    if(action==='treatment'){game.health=100;message='Treatment complete · Health 100%.'}
    else if(action==='fuel'){car.fuel=1;message='Tank filled · 100% fuel.'}
    else if(action==='meal'&&game.health<100){game.health=Math.min(100,game.health+35);message='Meal served · Health '+Math.ceil(game.health)+'%.'}
    else{
      const item=action==='meal'?{bag:'provisions',count:1,name:'Takeaway meal'}:goods[action];
      if(!item)return '';
      if(record[item.bag]+item.count>999)return 'Your bag is full.';
      record[item.bag]+=item.count;message=item.name+' added to your bag.';
    }
    game.cash-=cost;save();return message+' Paid $'+cost+' · $'+Math.floor(game.cash)+' left.';
  }
  return {kitchen:createKitchen(game,()=>record,save),restore,get record(){return record},price,use,visit:id=>mark('visits',id),stop:(id,label)=>mark('stops',id+'/'+label),
    arcade(score){record.best=Math.max(record.best,bounded(score,5));save();return record.best},
    consume(kind){
      if(!['provisions','drinks'].includes(kind)||!record[kind])return 'Your bag is empty.';
      if(game.health>=100)return 'You feel fine. Saved for later.';
      record[kind]--;game.health=Math.min(100,game.health+(kind==='drinks'?8:22));save();return 'Health '+Math.ceil(game.health)+'%.';
    }
  };
}
