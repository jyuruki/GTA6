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
