import test from 'node:test';
import assert from 'node:assert/strict';
import {createCampaignCinema,lineDuration} from '../campaign-cinema.js';
import {cinematicActorGeometry} from '../cinematic-props.js';
import {actorGeometry,actorMovement,articulatePoint} from '../actor-model.js';

const world={places:[{id:'beach',x:32,z:-34}],heightAt:()=>0,ground:()=>'land',blocks:[],solids:[]};
const car={x:1,z:2,a:.6,style:'sport',occupied:true,crewLead:'Lucia',companion:'Jason'};
const player={x:1,z:2,a:car.a};
const game={player,vehicle:car,cars:[car],protagonist:'Lucia'};
function scene(episode,names,index=1,beat='intro'){
  return {title:episode,speaker:names[index-1],text:'Keep the original recording.',index,count:names.length,
    direction:{episode,cast:names,beat}};
}
function frame(){return {people:[{lead:'Lucia'}],cars:[car],player,items:[{id:'objective'}],target:player,time:12}}
const position=(shot,name)=>shot.people.find(p=>p.cinemaName===name);

test('an establishing shot cuts to a two-shot and reverses to the reply, without moving the saved cast or car',()=>{
  const film=createCampaignCinema(world),first=scene('Welcome to Vice City',['Lucia','Jason']);
  const wide=frame(),pair=frame(),reverse=frame();
  film.stage(wide,first,game,.5);
  film.stage(pair,first,game,2);
  film.stage(reverse,scene(first.title,['Lucia','Jason'],2),game,2);
  assert.notDeepEqual(wide.cam,pair.cam);
  assert.notDeepEqual(pair.cam,reverse.cam);
  assert.equal(position(reverse,'Jason').pose,'talk');
  assert.equal(position(reverse,'Lucia').pose,'watch');
  assert.equal(reverse.cars[0].occupied,false);
  assert.equal(car.occupied,true);
  assert.equal(game.player.x,1);
  assert.equal(reverse.target,null);
  assert.deepEqual(reverse.items,[]);
});

test('phone coverage cuts to Raul at the actual beach and back to the crew at the player',()=>{
  const film=createCampaignCinema(world),beach=world.places[0],a=frame(),b=frame();
  film.stage(a,scene('Getaway Driver',['Raul','Jason']),game,2);
  assert.deepEqual(a.people.map(p=>p.cinemaName),['Raul']);
  assert.ok(Math.hypot(a.cam.tx-beach.x,a.cam.tz-beach.z)<2);
  film.stage(b,scene('Getaway Driver',['Raul','Jason'],2),game,2);
  assert.ok(Math.hypot(b.cam.tx-player.x,b.cam.tz-player.z)<5);
  assert.equal(position(b,'Jason').pose,'phone');
});

test('the field recorder, master tape and newspapers are skinned hand props with their own insert shot',()=>{
  for(const [title,contact,kind] of [['The Last Broadcast','Alma','recorder'],['Borrowed Time','Inez','tape'],['The Morning Edition','Rosa','paper']]){
    const film=createCampaignCinema(world),line=scene(title,[contact,'Lucia']),insert=frame(),face=frame();
    film.stage(insert,line,game,1.9);
    const actor=position(insert,contact);
    assert.equal(actor.cinemaProp,kind);
    assert.equal(actor.id,'story-contact/'+contact);
    const base=actorGeometry(actor,true),body=cinematicActorGeometry(actor,true);
    assert.ok(body.faces.length>=base.faces.length+24);
    const v=body.vertices.at(-1),a=articulatePoint(v,actorMovement(actor,0)),b=articulatePoint(v,actorMovement(actor,1));
    assert.equal(v[3],17);
    assert.notDeepEqual(a,b);
    assert.ok(Math.hypot(insert.cam.x-insert.cam.tx,insert.cam.z-insert.cam.tz)<1.05);
    film.stage(face,line,game,3.8);
    assert.ok(Math.hypot(face.cam.x-face.cam.tx,face.cam.z-face.cam.tz)>1.5);
    assert.equal(lineDuration(line,8)>8,true);
  }
});
