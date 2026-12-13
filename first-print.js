// The movie is requested only from the projector or a completed journal.
// The silent print is shared by the two mixes. Cut positions follow the
// Blender timeline in scripts/blender/picture.
import {pictureLength} from './supper-table.js';

export const still=name=>new URL('cinema/'+name+'.webp',import.meta.url).href;
const media=name=>new URL('cinema/'+name,import.meta.url).href;
const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0');
const notes=[
  [0,'title','Seventeen little moons on a pink transfer.'],
  [5,'moon','A hand offers the ticket. The punch snaps shut.'],
  [8.67,'birdie','Birdie glances back from the wheel.'],
  [14,'bus','The last bus glides across the water.'],
  [24,'reflection','A camera reflected in the window. Two hands, one much smaller.'],
  [28,'pot','Seventeen bowls. The long table comes to life.'],
  [40,'key','A chair engraved on a small brass key.'],
  [45,'mae','Mae catches sight of the camera and waves.'],
  [51.1,'chair','She sits down. This time, Alma holds the camera.'],
  [57,'end','The end.']
];
export function printCue(time){
  return notes.findLast(note=>time>=note[0])||notes[0];
}
export function endTitles(choices){
  const road=choices.screening==='road',band=choices.galaCrew==='juniors';
  const plates=['','One star for','Two stars for','Three stars for'][choices.supper]||'Home cooking for';
  return [
    ['First delivery',choices.edition==='farm'?'The growers sent their sweetest peppers.':'Ward brought the rice and all his good bowls.'],
    ['At the stove',plates+' the supper at Bayside.'],
    ['On the record',band?'The junior orchestra left a bar for the street.':'Ward’s grandson sang the low part with the dock chorus.'],
    ['The four windows',choices.collection==='pier'?'The waterfront co-op opened a second showing.':'Nell’s archive still looks down on the river.'],
    ['Next Thursday',road?'Birdie added another stop to the cinema tour.':'Cleo hung the screen between the balconies again.']
  ];
}

// Some static servers return the entire file to every Range request. In
// Chromium those URLs can play forward but any seek snaps back to zero.
// Stream on range-capable hosts and give the other hosts a seekable Blob.
export async function projectionSource(url,signal){
  const response=await fetch(url,{headers:{Range:'bytes=0-1'},signal});
  if(response.status===206){
    await response.body?.cancel();
    return {src:url,release(){}};
  }
  if(!response.ok)throw new Error('Media unavailable ('+response.status+')');
  const data=await response.blob();
  const src=URL.createObjectURL(data);
  return {src,release(){URL.revokeObjectURL(src)}};
}

export function projector({host,make,button,record,juniors,exit,action,muted}){
  let gone=false,fallback=false,waiting=true,subtitle=false,protectedTime=record.time;
  const stage=make(host,'div','printTheater');
  const film=make(stage,'video','firstPrint');
  film.setAttribute('aria-label','Supper Service, a picture by Mae and Alma');
  film.muted=true;film.playsInline=true;film.disablePictureInPicture=true;
  film.poster=still(printCue(record.time)[1]);
  const track=make(stage,'audio','');
  track.preload='auto';track.muted=muted;track.volume=.72;
  const alt=make(stage,'img','firstPrint');
  alt.alt='';alt.hidden=true;
  const loading=make(stage,'div','printLoading','Loading picture…');
  loading.setAttribute('role','status');
  const line=make(stage,'p','printCaptions');
  const controls=make(host,'div','printTransport');
  const status=make(controls,'div','printStatus');
  const time=make(status,'time','',stamp(record.time));
  const bar=make(status,'progress','');
  bar.max=pictureLength;bar.value=record.time;
  bar.setAttribute('aria-label','Projection progress');
  make(status,'time','',stamp(pictureLength));
  const row=make(controls,'div','printButtons');
  const pause=button(row,'Pause',()=>act('toggle'),'primary');
  pause.dataset.default='1';
  button(row,'Back 10s',()=>act('rewind'));
  const cc=button(row,'Captions',()=>{subtitle=!subtitle;update()});
  const speaker=button(row,muted?'Unmute':'Mute',()=>{
    track.muted=!track.muted;
    if(!track.muted)sync(true);
    update();
  });
  const skip=button(row,'Skip picture',()=>action(record.time>=pictureLength?'finish':'skip'),'exit');
  const reel=new AbortController(),score=new AbortController(),sources=[];
  let last='',lastTry=-5,timeout=0,silent=false;
  function update(){
    const ended=record.time>=pictureLength;
    loading.hidden=!waiting||record.paused||ended;
    const code=printCue(record.time);
    if(code[1]!==last){
      last=code[1];line.textContent=code[2];
      if(fallback)alt.src=still(last);
    }
    line.hidden=!subtitle&&!fallback;
    cc.setAttribute('aria-pressed',String(subtitle||fallback));cc.disabled=fallback;
    const state=ended?'Replay':record.paused?'Play':'Pause';
    if(pause.textContent!==state)pause.textContent=state;
    const closing=ended?'Continue':exit?'Back':'Skip picture';
    if(skip.textContent!==closing)skip.textContent=closing;
    const label=silent?'No audio':track.muted?'Unmute':'Mute';
    if(speaker.textContent!==label)speaker.textContent=label;
    const elapsed=stamp(record.time);
    if(time.textContent!==elapsed)time.textContent=elapsed;
    bar.value=record.time;
  }
  function sync(force=false){
    if(!track.src||silent)return;
    if(gone||waiting||record.paused||record.time>=pictureLength||document.hidden){track.pause();return}
    if(track.readyState>0&&(force||Math.abs(track.currentTime-record.time)>.25))track.currentTime=record.time;
    if(track.paused&&(force||Math.abs(record.time-lastTry)>2)){
      lastTry=record.time;
      track.play().catch(error=>{
        if(gone||error.name!=='NotAllowedError')return;
        // A mobile browser may require an extra gesture for audible playback.
        track.muted=true;update();
      });
    }
  }
  function play(){
    if(gone||record.paused||record.time>=pictureLength)return;
    if(!fallback&&film.src)film.play().catch(e=>{
      if(gone||fallback||e.name==='AbortError')return;
      if(e.name==='NotSupportedError')stills();
      else{record.paused=true;update()}
    });
    sync(true);
  }
  function stills(){
    if(gone||fallback)return;
    fallback=true;waiting=false;last='';reel.abort();
    film.pause();film.hidden=true;alt.hidden=false;
    update();sync(true);
  }
  function act(key){
    if(gone)return;
    const before=record.time;
    action(key);
    if(gone)return;
    if(record.time!==before){
      protectedTime=record.time;
      if(film.readyState>0&&!fallback)film.currentTime=record.time;
    }
    if(record.paused){film.pause();track.pause()}else play();
    update();
  }
  film.onloadedmetadata=()=>{
    if(gone||fallback)return;
    if(protectedTime>0)film.currentTime=Math.min(protectedTime,film.duration);
  };
  film.onwaiting=()=>{if(!fallback){waiting=true;track.pause()}};
  film.onplaying=()=>{if(!fallback){waiting=false;timeout=0;sync(true)}};
  film.onended=()=>{if(!gone&&!fallback){record.time=pictureLength;track.pause();update()}};
  film.onerror=stills;
  track.onloadedmetadata=()=>{if(!gone)sync(true)};
  function silence(){
    if(gone)return;
    silent=true;speaker.disabled=true;update();
  }
  track.onerror=silence;
  if(record.time>=pictureLength){waiting=false;record.paused=true}
  async function load(tag,name,request){
    try{
      const source=await projectionSource(media(name),request.signal);
      if(gone||request.signal.aborted){source.release();return}
      sources.push(source);
      tag.src=source.src;
      if(tag===film)play();
    }catch{
      if(!gone&&!request.signal.aborted)(tag===film?stills:silence)();
    }
  }
  load(track,juniors?'orchestra.mp3':'chorus.mp3',score);
  load(film,'supper-service.mp4',reel);
  update();
  return {
    tick(dt){
      if(gone||record.paused||record.time>=pictureLength)return;
      if(fallback)record.time=Math.min(pictureLength,record.time+dt);
      else if(waiting){timeout+=dt;if(timeout>10)stills()}
      else if(!film.seeking)record.time=Math.min(pictureLength,film.currentTime);
      sync();update();
    },
    hold(){
      if(!gone&&!record.paused&&record.time<pictureLength)act('toggle');
    },
    key(k){
      if(k==='arrowleft')act('rewind');
      if(k==='c')cc.click();
      if(k==='m')speaker.click();
      if(k===' '||k==='e')(record.time>=pictureLength?skip:pause).click();
    },
    destroy(){
      gone=true;reel.abort();score.abort();
      for(const tag of [film,track]){
        tag.pause();tag.removeAttribute('src');tag.load();
      }
      for(const source of sources)source.release();
      alt.removeAttribute('src');
    }
  };
}
