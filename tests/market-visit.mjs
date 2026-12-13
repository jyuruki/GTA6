import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createMarketVisit,marketTake} from '../market-visit.js';
import {marketVoices,branches} from '../market-lines.js';
import {createCityServices} from '../city-services.js';
import {stores,cookbook} from '../kitchen.js';
import {geometry} from '../interior.js';
import {buildCivicVenue} from '../civic-venues.js';
import {marketCamera} from '../market-camera.js';

function rig(store=stores[0]){
  const scene=buildCivicVenue('grocery',geometry(false,true),(w,h)=>({width:w,height:h}),{id:store,name:'Local'});
  const game={cash:1000,elapsedSeconds:0,time:0,day:.36};
  game.city=createCityServices(game,()=>null,()=>{});
  const cast=scene.liveActors.map(a=>({...a,id:store+'/entry/'+a.id}));
  game.streetActors=()=>cast;
  const chat=createMarketVisit(store,scene,game,t=>game.toast=t);
  const step=(p,t)=>{game.time=t;chat.update(p);return chat.call};
  return {game,scene,cast,chat,k:game.city.kitchen,step};
}

test('every caption has its own recorded take, a matching file and a valid recipe',()=>{
  let total=0;
  for(const [role,{name,lines,recipe}] of Object.entries(marketVoices)){
    if(recipe)assert(cookbook[recipe]);
    let end=0,bank;
    for(const key of Object.keys(lines)){
      const {text,caption,clip,take}=marketTake(role,key);
      assert.equal(caption,name+' · '+text);
      if(!bank){
        const digest=createHash('sha256').update(readFileSync(new URL('../audio/'+clip+'.mp3',import.meta.url))).digest('hex');
        bank='market-'+role+'-'+digest.slice(0,10);
      }
      assert.equal(clip,bank);assert(take[0]>=end&&take[1]>.75&&take[1]<8);
      end=take[0]+take[1];total++;
    }
  }
  assert.equal(total,58);
});

function approach(actor,t=0){
  const {x,z}=actor.route(t);
  return {x,z:z+1.47,a:0};
}
const till={x:5.51,z:5.1,a:0},deli={x:8.33,z:-.28,a:0};
const exit={x:0,z:7.3,a:0};

test('ask all six shoppers for an idea, an ingredient hint and a response to the loaded basket',()=>{
  for(const store of stores)for(let i=2;i<5;i++){
    const {game,scene,chat,k,step}=rig(store);
    const customer=scene.liveActors[i],guest=approach(customer);
    const {name,recipe}=marketVoices[branches[store][i]];
    k.track('omelet');
    assert.equal(step(guest,0),null);
    assert.equal(chat.label,'Ask '+name);
    chat.talk();
    assert.equal(chat.call.cue.key,'idea');
    assert.equal(chat.call.cue.conversation,true);
    assert.equal(chat.call.cue.speaker,store+'/entry/'+customer.id);
    assert.equal(k.data.list,'omelet');
    assert.equal(chat.label,'Track · '+cookbook[recipe].name);
    chat.talk();
    assert.equal(k.data.list,recipe);
    assert(game.toast.includes(cookbook[recipe].name));
    const original=chat.call.cue;
    step(guest,1);
    chat.talk();
    assert.equal(chat.label,null);
    assert.equal(chat.call.cue,original);
    step(guest,original.end+.1);chat.talk();
    assert.equal(chat.call.cue.key,'hint');
    for(const key of cookbook[recipe].needs)assert.equal(k.change(store,key,1),'');
    step(guest,chat.call.cue.end+.1);chat.talk();
    assert.equal(chat.call.cue.key,'ready');
    assert.equal(step(exit,chat.call.cue.end+.5),null);
    assert.equal(chat.label,null);
  }
});

test('an offer waits for the reader but clears on departure or an unavailable speaker',()=>{
  const {game,scene,cast,chat,k,step}=rig();
  const actor=scene.liveActors[3],guest=approach(actor);
  const ask=()=>{step(guest,game.time);chat.talk()};
  ask();step(exit,1);
  assert.equal(chat.label,null);assert.equal(k.data.list,null);
  ask();cast[3].returning=true;
  assert.equal(step(guest,2),null);assert.equal(chat.label,null);
  cast[3].returning=false;
  ask();assert(chat.call);
  step(guest,60);
  assert.equal(chat.call,null);
  assert.equal(chat.label,'Track · Garden rice & beans');
  chat.talk();
  assert.equal(k.data.list,'ricebowl');
  const other=rig(),buyer=other.scene.liveActors[3],p=approach(buyer);
  other.scene.obstacles.push({l:p.x-.55,r:p.x+.55,n:p.z-1.03,s:p.z-.57});
  other.step(p,0);other.chat.talk();
  assert.equal(other.chat.label,null);assert.equal(other.chat.call,null);
});

test('shoppers brake, engage and return to the same aisle without skipping any steps',()=>{
  let samples=0,moving=0;
  for(let i=2;i<5;i++)for(const t of [0,1.2,2.25,3.73,4.15,5.1,6.91,8.28,9.35]){
    const {scene,chat,step}=rig(),actor=scene.liveActors[i];
    const guest=approach(actor,t);
    step(guest,t);
    if(!chat.label)continue;
    let prev=actor.route(t);
    if(prev.speed>.3)moving++;
    chat.talk();
    assert(chat.call);
    let stop,went=false;
    for(let j=1;j<=1100;j++){
      const now=t+.02*j;
      step(guest,now);
      const at=actor.route(now);
      const d=Math.hypot(at.x-prev.x,at.z-prev.z);
      const turn=at.a-prev.a;
      assert(d<.027);
      assert(Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))<.065);
      if(j===60)stop=at;
      if(j>60&&j<=200){
        assert(Math.hypot(at.x-stop.x,at.z-stop.z)<1e-10);
        assert.equal(at.speed,0);assert.equal(at.activity.shopList.read,0);
      }
      went||=j>540&&at.speed>.7;
      prev=at;samples++;
    }
    assert(went);
  }
  assert(samples>22000&&moving>6);
});

test('cashiers and cooks use branch, hour, recipe, stock and the actual receipt',()=>{
  for(const store of stores){
    const role=branches[store];
    function greet(day,items={},recipe=null,paid=false){
      const {game,k,chat,step}=rig(store);
      game.day=day;
      k.track(recipe);
      Object.assign(k.data.orders[store].items,items);
      if(paid)chat.paid(k.pay(store));
      const {cue}=step(till,1);
      assert.equal(cue.role,role[0]);assert(!cue.conversation);
      assert.equal(step(till,11),null);
      step(exit,12);
      if(!Object.keys(items).length||paid){
        const next=step(till,14);
        assert.equal(next.cue.key,paid?'again':'empty');
      }
      return cue.key;
    }
    assert.equal(greet(.1),'night');
    assert.equal(greet(.34),'welcome');
    assert.equal(greet(.61),'hello');
    assert.equal(greet(.35,{tomato:2}),'queued');
    assert.equal(greet(.35,{orange:1,yogurt:1},'parfait'),'complete');
    assert.equal(greet(.35,{pasta:5,milk:5,lime:4}),'full');
    assert.equal(greet(.35,{garlic:1},null,true),'paid');
    assert.equal(greet(.35,{eggs:1},null,true),'fragile');
    assert.equal(greet(.35,{lime:7,milk:5},null,true),'heavy');
    assert.equal(greet(.35,{orange:1,snapper:1},null,true),store===stores[0]?'fruit':'fish');
    for(const [recipe,item] of [['island','chicken'],['tacos','snapper'],['scampi','shrimp']]){
      const {k,step}=rig(store);k.track(recipe);
      const {cue}=step(deli,3);
      assert.equal(cue.role,role[1]);assert.equal(cue.key,item);
      const o=k.data.orders[store];
      step(exit,14);o.sold[item]=10;
      assert.equal(step(deli,17).cue.key,'sold');
      step(exit,26);o.sold[item]=0;k.change(store,item,1);
      assert.equal(step(deli,28).cue.key,item);
    }
    const {step}=rig(store);assert.equal(step(deli,0).cue.key,'hello');
    step(exit,10);assert.equal(step(deli,12).cue.key,'premium');
  }
});

test('a paid ticket can replace a welcome once and a list comes up only while idle',()=>{
  const {k,chat,step}=rig();
  k.track('sunrise');step(exit,0);
  for(let i=1;i<=9;i++)step(exit,.2*i);
  function dressed(p={}){
    chat.outfit(p);return p;
  }
  assert.equal(dressed().shopList.read,1);
  assert.equal(dressed().shopBag,null);
  k.change(stores[0],'eggs',1);
  assert.equal(dressed().shopBag.load.items.length,1);
  for(let i=10;i<=14;i++)step({...exit,walking:true},.2*i);
  assert.equal(dressed().shopList.read,0);
  assert(!dressed({pose:'phone'}).shopList);
  assert(!dressed({carryParcel:true}).shopBag);
  assert.equal(step(till,3).cue.key,'queued');
  chat.paid(k.pay(stores[0]));
  assert.equal(step(till,3.1).cue.key,'fragile');
  assert.equal(step(till,3.2).cue.at,3.1);
  assert.equal(step(till,15),null);
  assert.equal(dressed().shopBag,null);
});

test('an invited close-up respects both sightlines, comfort settings, movement and camera control',()=>{
  function camera({stop=0,reducedMotion=false,drag=false,speed=0,age=1,conversation=true,aspect=1.8}={}){
    const cue={conversation,speaker:'voice',at:10,end:14};
    const man={id:'voice',x:0,z:0,a:Math.PI,groundY:.14};
    const customer={lead:'Lucia',x:0,z:2,a:0,groundY:.14};
    const cam={x:.3,y:2.7,z:5,tx:0,ty:1.3,tz:0,fov:60};
    const frame={people:[man,customer],player:{speed},cam,reducedMotion};
    let hits=0,clips=0;
    const world={roomRayFraction:()=>++hits<=stop?.5:1,clipRoomCamera:()=>clips++};
    const options={lead:customer.lead,aspect,drag};
    marketCamera({cue,age},frame,world,options);
    return {cue,frame,options,world,customer,hits,clips,cam};
  }
  assert.equal(camera().frame.cam.fov,43);
  assert.equal(camera({aspect:.5}).frame.cam.fov,53);
  assert.equal(camera().cue.shoulder.side,1);
  assert.equal(camera({stop:1}).cue.shoulder.side,-1);
  assert.equal(camera({age:.31}).clips,1);
  for(const opt of [{stop:8},{reducedMotion:true},{conversation:false},{age:0}]){
    const {cam,frame}=camera(opt);
    assert.equal(frame.cam,cam);
  }
  for(const opt of [{drag:true},{speed:2}]){
    const {cue,cam,frame,options,world}=camera(opt);
    frame.cam=cam;options.drag=false;frame.player.speed=0;
    marketCamera({cue,age:2},frame,world,options);
    assert.equal(frame.cam,cam);
  }
});
