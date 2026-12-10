import test from 'node:test';
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {campaignForWorld} from '../campaign-stories.js';
import {voicedLine} from '../dialogue-audio.js';

test('every campaign subtitle and either finale take resolve to shipped audio',()=>{
  for(const ep of campaignForWorld(false,new Map())){
    const beats=[['intro',ep.intro],...ep.steps.filter(step=>step.talk).map(step=>['meeting',step.talk]),['outro',ep.outro]];
    for(const step of ep.steps)if(step.when?.step.talk)beats.push(['meeting',step.when.step.talk]);
    if(ep.alternateEnding)beats.push(['outro',ep.alternateEnding.dialogue]);
    if(ep.farmOutro)beats.push(['outro',ep.farmOutro]);
    for(const [beat,lines] of beats){
      for(const [i,[speaker,text]] of lines.entries()){
        const voice=voicedLine({title:ep.title,index:i+1,direction:{beat},speaker,text});
        assert.ok(voice&&voice.take[0]>=0&&voice.take[1]>.4,text);
        assert.ok(statSync(new URL('../audio/'+voice.clip+'.mp3',import.meta.url)).size>1000);
      }
    }
  }
});

test('opening subtitles select their dedicated Eleven v4 takes without changing other campaign coverage',()=>{
  const lines=[
    ['Lucia','First night back and you already have us on a guest list?','welcome-lucia-v4',3.892245],
    ['Jason','Dre’Quan said to come around the front. Look for the club lights.','welcome-jason-v4',3.343673]
  ];
  for(const [i,[speaker,text,clip,duration]] of lines.entries()){
    const scene={title:'Welcome to Vice City',index:i+1,direction:{beat:'intro'},speaker,text};
    assert.deepEqual(voicedLine(scene),{clip,take:[0,duration]});
    assert(statSync(new URL('../audio/'+clip+'.mp3',import.meta.url)).size>50000);
    assert.notEqual(voicedLine({...scene,speaker:'Someone else'})?.clip,clip);
    assert.notEqual(voicedLine({...scene,direction:{beat:'outro'}})?.clip,clip);
  }
  assert.equal(voicedLine({title:'Welcome to Vice City',direction:{beat:'outro'},speaker:'Lucia',text:'You can hear the ocean through the window. I’m keeping this key.'}).clip,'story-welcome');
});
