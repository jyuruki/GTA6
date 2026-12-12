import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {printCue,projectionSource,endTitles,still} from '../first-print.js';
import {pictureLength,rolls} from '../supper-table.js';

test('every shot has a local fallback and the four rolls land on their own inserts',()=>{
  const order=[];
  for(let i=0;i<12*pictureLength;i++){
    const [at,frame,caption]=printCue(i/12);
    assert.ok(at<=i/12&&caption.trim().length>4);
    if(order.at(-1)===frame)continue;
    order.push(frame);
    const bytes=readFileSync(new URL(still(frame)));
    assert.equal(bytes.toString('ascii',0,4),'RIFF');
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    assert.equal(bytes.readUInt32LE(4)+8,bytes.length);
  }
  assert.deepEqual(order,['title','moon','birdie','bus','reflection','pot','key','mae','chair','end']);
  for(const {at,id} of rolls)assert.equal(printCue(at)[1],id);
});
test('the score and closing cards depend on the saved premiere, food and ensemble choices',()=>{
  const courtyard=endTitles({edition:'pier',collection:'hill',supper:1,galaCrew:'dock',screening:'yard'});
  const tour=endTitles({edition:'farm',collection:'pier',supper:3,galaCrew:'juniors',screening:'road'});
  assert.deepEqual(courtyard.map(x=>x[0]),tour.map(x=>x[0]));
  for(let i=0;i<tour.length;i++)assert.notEqual(tour[i][1],courtyard[i][1]);
  assert.match(courtyard[2][1],/dock chorus/);
  assert.match(tour[2][1],/junior orchestra/);
  const file=name=>readFileSync(new URL('../cinema/'+name+'.mp3',import.meta.url));
  const a=file('chorus'),b=file('orchestra');
  for(const score of [a,b])assert.ok(Math.abs(score.length/16000-pictureLength)<.2);
  assert.ok(!a.equals(b));
});
test('range hosts stream media and whole-file hosts get a seekable, releasable URL',async t=>{
  const address='http://localhost/test.mp4';
  const realFetch=fetch;
  let partial=true;
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,address);
    assert.equal(options.headers.Range,'bytes=0-1');
    return partial?new Response('ab',{status:206}):new Response('abcdef',{status:200});
  });
  const stream=await projectionSource(address);
  assert.equal(stream.src,address);
  stream.release();
  partial=false;
  const local=await projectionSource(address);
  assert.ok(local.src.startsWith('blob:'));
  assert.equal(await (await realFetch(local.src)).text(),'abcdef');
  local.release();await assert.rejects(realFetch(local.src));
});

test('the projection print is seekable 720p AVC with one complete silent picture for both scores',()=>{
  const movie=readFileSync(new URL('../cinema/supper-service.mp4',import.meta.url));
  // Read the ISO base media file fields written by picture/encode.py. Keep
  // this check portable to machines running the game tests without FFmpeg.
  function boxes(data){
    const keys=new Map();
    for(let i=0;i<data.length;){
      const size=data.readUInt32BE(i),key=data.toString('ascii',i+4,i+8);
      assert.ok(size>=8&&size<=data.length-i,'invalid box '+key);
      if(key==='trak')assert.ok(!keys.has(key),'the soundtrack is selected during play');
      keys.set(key,data.subarray(i+8,i+size));
      i+=size;
    }
    return keys;
  }
  const root=boxes(movie),index=root.get('moov'),data=root.get('mdat');
  assert.ok(index.byteOffset<data.byteOffset,'load the index before fetching frames');
  const track=boxes(index).get('trak');
  const media=boxes(boxes(track).get('mdia')),clock=media.get('mdhd');
  assert.equal(media.get('hdlr').toString('ascii',8,12),'vide');
  assert.equal(clock.readUInt8(0),0);
  const hz=clock.readUInt32BE(12);
  assert.equal(clock.readUInt32BE(16)/hz,pictureLength);
  const table=boxes(boxes(media.get('minf')).get('stbl'));
  const codec=boxes(table.get('stsd').subarray(8)).get('avc1');
  assert.equal(codec.readUInt16BE(24),1280);
  assert.equal(codec.readUInt16BE(26),720);
  const sizes=table.get('stsz'),frames=sizes.readUInt32BE(8);
  assert.equal(frames,pictureLength*12);
  assert.equal(sizes.readUInt32BE(4),0);
  let bytes=0;
  for(let i=0;i<frames;i++)bytes+=sizes.readUInt32BE(12+i*4);
  assert.equal(bytes,data.length);
  const timing=table.get('stts');
  assert.equal(timing.readUInt32BE(4),1);
  assert.equal(timing.readUInt32BE(8),frames);
  assert.equal(hz/timing.readUInt32BE(12),12);
  const cuts=table.get('stss'),starts=[];
  for(let i=0;i<cuts.readUInt32BE(4);i++)starts.push(cuts.readUInt32BE(8+i*4));
  assert.equal(starts[0],1);
  for(const [j,n] of starts.entries())assert.ok((starts[j+1]??frames+1)-n<=36,'fast rewind');
});
