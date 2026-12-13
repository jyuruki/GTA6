import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import {actorGeometry,actorKey,actorMovement,articulatePoint} from '../actor-model.js';
import {displayName,castKey,crewBank} from '../crew-names.js';
import {companyCast} from '../company-cast.js';
import {residentStyle} from '../resident-style.js';
import {storyContactActor} from '../story-contacts.js';
import {roomActor} from '../room-actor.js';
import {createCampaignCinema} from '../campaign-cinema.js';
import models from '../studio-company.js';
import {studioMesh} from '../studio-mesh.js';
import {campaignForWorld} from '../campaign-stories.js';
import {companyVoice,voicedLine} from '../dialogue-audio.js';
import banks from '../company-takes.js';
import {speechKey} from '../neighborhood-script.js';

test('seventeen principals keep their own Blender heads and clothing at street, portrait and distance settings',()=>{
  const fingerprints=new Set();
  assert.equal(Object.keys(companyCast).length,17);
  for(const [name,spec] of Object.entries(companyCast)){
    const p=storyContactActor({name,x:0,z:0,a:0,color:'#ff3344'},{x:0,z:2});
    const look=residentStyle(p);
    assert.equal(p.company,name);
    assert.equal(look.face,spec.face);
    assert.equal(look.colors.coat,spec.coat);
    let high=0;
    for(const [suffix,detail] of [['',true],['Md','mid'],['Lo',false]]){
      const model=models[spec.face+suffix],parts=studioMesh(model);
      assert.equal(model.meta.slim,spec.slim);
      const count=parts.reduce((n,p)=>n+p.vertices.length,0);
      if(detail===true){
        high=count;
        assert.ok(parts.some(p=>p.bone===37));
        assert.ok(parts.some(p=>p.bone===38));
        fingerprints.add(createHash('sha256').update(JSON.stringify(parts.map(p=>p.vertices))).digest('hex'));
      }else assert.ok(count<high*.35);
      const mesh=actorGeometry(p,detail),pose=actorMovement({...p,pose:'talk',lips:.88},.4,mesh);
      for(const v of mesh.vertices)assert.ok(articulatePoint(v,pose).every(Number.isFinite));
    }
    const g={liveActors:[]};
    roomActor(g,'guest',0,0,0,0,'#123456',p.pose,true,null,1,name);
    assert.equal(actorKey(g.liveActors[0]),actorKey(p));
    assert.equal(residentStyle(g.liveActors[0]),look);
  }
  assert.equal(fingerprints.size,17);
});
test('a meeting and the next camera cut retain the same face at the same height above the sidewalk',()=>{
  const world={ground:()=>'land',heightAt:()=>0,walkHeightAt:()=>.16};
  const game={player:{x:0,z:0,a:0},protagonist:'Lucia',cars:[]},stage=createCampaignCinema(world);
  for(const name of Object.keys(companyCast)){
    const speaker=storyContactActor({name,role:'owner',x:1,z:1,a:0},{x:2,z:1});
    const scene={speaker:name,title:'Company',direction:{cast:[name,'Lucia'],beat:'meeting'},index:1};
    for(let i=0;i<2;i++){
      const frame={people:[speaker],items:[],cars:[],time:2,cam:{}};
      stage.stage(frame,scene,game,1.9);
      const actor=frame.people.find(p=>p.cinemaName===name);
      assert.equal(actor.company,name);
      assert.equal(actor.y,.16);
      assert.equal(residentStyle(actor).face,residentStyle(speaker).face);
      scene.index++;scene.speaker='Lucia';
    }
  }
});
test('public names keep their legacy save slots and every current recording uses the exact speaker and line',()=>{
  assert.equal(castKey('Lucia'),'Mara');assert.equal(displayName('Jason'),'Ellis');
  assert.equal(displayName('Inez'),'Inez');
  const plan=JSON.parse(execFileSync(process.execPath,['scripts/speech/company.mjs'],{encoding:'utf8'}));
  assert.deepEqual(Object.keys(plan),Object.keys(banks));
  let n=0;
  for(const [bank,script] of Object.entries(plan)){
    const {clip,takes}=banks[bank];
    const bytes=readFileSync(new URL('../audio/'+clip+'.mp3',import.meta.url));
    assert.equal(clip,bank+'-'+createHash('sha256').update(bytes).digest('hex').slice(0,10));
    let end=0;
    assert.equal(Object.keys(takes).length,script.lines.length);
    for(const [key,text] of script.lines){
      assert.equal(speechKey(text),key);
      const [time,duration]=takes[key];
      assert.ok(time>=end&&duration>.4,text);
      end=time+duration;n++;
    }
    assert.ok(Math.abs(end-bytes.length/8000)<.17);
  }
  assert.ok(n>=200);
  for(const ep of campaignForWorld(false,new Map())){
    const cues=[ep.intro,ep.outro,ep.alternateEnding?.dialogue,ep.farmOutro,
      ...ep.steps.flatMap(st=>[st.talk,st.when?.step.talk])];
    for(const lines of cues.filter(Boolean))for(const [speaker,text] of lines){
      const actual=voicedLine({title:ep.title,direction:{beat:'intro'},text,speaker});
      assert.ok(actual?.clip.startsWith(crewBank(speaker)+'-'),text);
      assert.equal(companyVoice(speaker,text+'*'),null);
      assert.equal(companyVoice('Unknown',text),null);
    }
  }
});
