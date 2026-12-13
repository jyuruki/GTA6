import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {filmFile,shorts,transcript} from '../short-films.js';

// Confirm the audio, captions and camera cuts on the actual delivery files
// without requiring a desktop codec or a separate asset registry for tests.
const cuts={
  'spare-keys':[24,1,58,142,205],
  'last-light':[24,1,38,85,147,214],
  'half-a-dozen':[24,1,42,64,92,134,178,221],
  'league-night':[30,1,31,68,98,143,182,212,246],
  'last-possession':[30,1,57,102,140,182,211]
};
function boxes(bytes,key){
  const list=[];
  for(let i=0;i<bytes.length;){
    const size=bytes.readUInt32BE(i);
    assert.ok(size>=8&&size<=bytes.length-i,'truncated movie box at '+i);
    if(key===bytes.toString('ascii',i+4,i+8))list.push(bytes.subarray(i+8,i+size));
    i+=size;
  }
  return list;
}
function get(bytes,key){
  const result=boxes(bytes,key);
  assert.equal(result.length,1,key);
  return result[0];
}
test('the film list links to unique prints with full captions and poster art',()=>{
  assert.deepEqual(shorts.map(f=>f.id).sort(),Object.keys(cuts).sort());
  assert.equal(new Set(shorts.map(s=>s.title)).size,shorts.length);
  for(const film of shorts){
    const path=ext=>new URL(filmFile(film.id,ext));
    const poster=readFileSync(path('webp'));
    assert.equal(poster.toString('ascii',8,12),'WEBP');
    assert.equal(poster.readUInt32LE(4)+8,poster.length);
    const script=readFileSync(path('vtt'),'utf8');
    const text=transcript(script);
    assert.equal(transcript(script.replaceAll('\n','\r\n')),text);
    assert.ok(text.includes('\n\n')&&!text.includes('-->'));
    const times=[...script.matchAll(/(\d\d):(\d\d):(\d\d\.\d{3})/g)].map(([,h,m,s])=>h*3600+m*60+Number(s));
    assert.ok(times.length>=8&&times.length%2===0);
    assert.ok(times[0]<1&&times.at(-1)>film.seconds-1);
    for(const [i,t] of times.entries())assert.ok(t<=film.seconds&&t>=(times[i-1]||0));
  }
});
for(const f of shorts)test(f.title+' has indexed camera cuts, English audio and subtitles',()=>{
  const movie=readFileSync(new URL(filmFile(f.id,'mp4')));
  const index=get(movie,'moov');
  assert.ok(index.byteOffset<get(movie,'mdat').byteOffset);
  const tracks=boxes(index,'trak').map(track=>get(track,'mdia'));
  assert.deepEqual(tracks.map(track=>get(track,'hdlr').toString('ascii',8,12)),['vide','soun','sbtl']);
  const [fps,...frames]=cuts[f.id];
  for(const [i,track] of tracks.entries()){
    const time=get(track,'mdhd'),hz=time.readUInt32BE(12);
    assert.equal(time.readUInt8(0),0);
    const seconds=time.readUInt32BE(16)/hz;
    const table=get(get(track,'minf'),'stbl');
    const format=get(get(table,'stsd').subarray(8),['avc1','mp4a','tx3g'][i]);
    if(i===0){
      assert.equal(format.readUInt16BE(24),1280);
      assert.equal(format.readUInt16BE(26),720);
      assert.equal(f.seconds,seconds);
      assert.equal(get(table,'stsz').readUInt32BE(8),f.seconds*fps);
      const freq=get(table,'stts');
      assert.equal(freq.readUInt32BE(4),1);
      assert.equal(hz/freq.readUInt32BE(12),fps);
      const sync=get(table,'stss');
      const starts=Array.from({length:sync.readUInt32BE(4)},(_,k)=>sync.readUInt32BE(8+4*k));
      for(const frame of frames)assert.ok(starts.includes(frame),'missing cut '+frame);
      for(const [k,start] of starts.entries())assert.ok((starts[k+1]??f.seconds*fps+1)-start<=2*fps);
    }else{
      assert.equal(time.readUInt16BE(20),0x15c7); // ISO 639-2 eng
      assert.ok(Math.abs(seconds-f.seconds)<(i===1?.035:1));
      if(i===1)assert.equal(format.readUInt16BE(16),2);
    }
  }
});

test('a screening at Palm Lanes keeps the selected ball and starts only on request',async()=>{
  const {playMenu}=await import('../sport-interface.js');
  const {covers}=await import('../lane-finish.js');
  const old=globalThis.document;
  const buttons=new Map(),films=[],matches=[];
  const ui={
    page(){buttons.clear();return {append(){}}},
    button(row,key,action){
      const item={style:{setProperty(){}},classList:{add(){}},action};
      buttons.set(key,item);return item;
    },
    closeAll(){},refresh(){},
    showFilm(id,back){films.push(id);back()},
    start(...args){matches.push(args)}
  };
  try{
    globalThis.document={createElement:()=>({})};
    playMenu({sports:{here:()=>({kind:'bowling'}),record:{}}},ui);
    buttons.get('').action();
    buttons.get('Watch League Night').action();
    assert.deepEqual(films,['league-night']);
    assert.deepEqual(matches,[]);
    assert.equal(buttons.get('').textContent,covers[1][0]+' ball');
    buttons.get('Bowl against Sam').action();
    assert.deepEqual(matches,[['versus',1]]);
  }finally{
    if(old===undefined)delete globalThis.document;
    else globalThis.document=old;
  }
});
