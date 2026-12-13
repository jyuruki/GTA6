// Trailers and side stories stay out of the save and only fetch media on demand.
import {projectionSource,still} from './first-print.js';

export const shorts=[
  {id:'spare-keys',title:'Spare Keys',seconds:13,place:'Ocean Beach',logline:'Mara has already promised her mother a place to stay. Ellis has news.'},
  {id:'last-light',title:'Last Light',seconds:11,place:'Pelican Pier',logline:'The ferry captain keeps a photograph of the coast. Mara wants to take another before sundown.'},
  {id:'half-a-dozen',title:'Half a Dozen',seconds:11,place:'Palm Grove Market',logline:'Mara checks the shopping list. Ellis has to explain six limes.'},
  {id:'league-night',title:'League Night',seconds:9,place:'Palm Lanes',logline:'Ellis trails by fifteen in the tenth. He has one ball left.'},
  {id:'last-possession',title:'Last Possession',seconds:9,place:'Ocean Beach',logline:'Tied at eight. One clean look from beyond the arc could win it.'}
];
export const filmFile=(id,extension)=>new URL('cinema/'+id+'.'+extension,import.meta.url).href;
const el=(host,type,css,text='')=>{
  const node=document.createElement(type);
  node.className=css;node.textContent=text;host.append(node);return node;
};

export function filmList({page,button,finishPage,back,play}){
  function show(){
    const row=page('Short films','Local screenings  ·  English captions',back);
    row.closest('#menu').dataset.page='screenings';
    for(const film of shorts){
      const card=button(row,'',()=>play(film,show),'screening');
      card.setAttribute('aria-label','Watch '+film.title);
      const cover=el(card,'img','');
      cover.alt='';cover.src=still(film.id);
      const text=el(card,'span','bill');
      el(text,'small','',film.place+'  ·  '+film.seconds+'s');
      el(text,'b','',film.title);
      el(text,'span','',film.logline);
    }
    finishPage(row,back);
  }
  show();
}

export function transcript(vtt){
  return vtt.trim().split(/\r?\n\s*\r?\n/).slice(1).map(block=>{
    const lines=block.split(/\r?\n/),i=lines.findIndex(line=>line.includes(' --> '));
    return i<0?'':lines.slice(i+1).join('\n');
  }).filter(Boolean).join('\n\n');
}

export function screenShort(film,{page,button,back,muted,refresh}){
  const row=page(film.title,'',back);
  row.closest('#menu').dataset.page='screening';
  const stage=el(row,'div','shortStage');
  const video=el(stage,'video','');
  const message=el(stage,'div','shortLoading','Loading film…');
  message.setAttribute('role','status');
  video.playsInline=true;video.controls=true;video.disablePictureInPicture=true;
  video.muted=muted;video.volume=.87;video.poster=still(film.id);
  video.setAttribute('aria-label',film.title+' · '+film.place);
  const track=el(video,'track','');
  track.kind='captions';track.label='English';track.srclang='en';track.default=true;
  track.src=filmFile(film.id,'vtt');
  const actions=el(row,'div','shortControls');
  const toggle=button(actions,'Play',play,'strong');
  const rewind=button(actions,'Back 3s',()=>seek(-3));
  const captions=button(actions,'Captions',()=>{
    track.track.mode=track.track.mode==='showing'?'hidden':'showing';sync();
  });
  const audio=button(actions,'',()=>{video.muted=!video.muted;sync()});
  button(actions,'Back',back,'filmBack');
  const abort=new AbortController();
  const {signal}=abort;
  let source=null,failed=false,wantPlay=!document.hidden;
  function sync(){
    toggle.disabled=rewind.disabled=!source||failed;
    audio.disabled=captions.disabled=failed;
    toggle.textContent=video.ended?'Replay':video.paused?'Play':'Pause';
    audio.textContent=video.muted?'Unmute':'Mute';
    captions.setAttribute('aria-pressed',String(track.track.mode==='showing'));
  }
  function seek(by){
    if(source&&!failed)video.currentTime=Math.max(0,Math.min(video.currentTime+by,film.seconds));
  }
  function hold(){
    wantPlay=false;video.pause();sync();
  }
  function play(){
    if(!source||failed||signal.aborted||document.hidden)return;
    if(!video.paused)return hold();
    if(video.ended)video.currentTime=0;
    video.play().catch(e=>{
      if(signal.aborted||e.name==='AbortError')return;
      if(e.name==='NotSupportedError')unavailable();
      else{message.hidden=true;sync()}
    });
  }
  async function unavailable(){
    if(failed||signal.aborted)return;
    failed=true;hold();message.hidden=false;
    video.controls=false;stage.classList.add('shortStill');
    toggle.hidden=rewind.hidden=audio.hidden=captions.hidden=true;
    message.textContent='Film unavailable. Showing captions below.';
    const text=el(row,'p','shortScript');
    try{
      const res=await fetch(track.src,{signal});
      if(res.ok)text.textContent=transcript(await res.text());
    }catch{}
    if(!text.textContent)message.textContent='Film unavailable. Please try again later.';
  }
  for(const name of ['play','pause','ended','volumechange'])video.addEventListener(name,sync,{signal});
  video.textTracks.addEventListener('change',sync,{signal});
  video.oncanplay=video.onplaying=()=>{if(!failed)message.hidden=true};
  video.onerror=unavailable;
  sync();refresh();
  projectionSource(filmFile(film.id,'mp4'),signal).then(loaded=>{
    if(signal.aborted){loaded.release();return}
    source=loaded;video.src=source.src;sync();
    if(wantPlay)play();
  }).catch(unavailable);
  return {
    hold,
    key(k){
      if(k===' ')play();
      if(k==='c')captions.click();
      if(k==='m')audio.click();
      if(k==='arrowleft'||k==='arrowright')seek(k==='arrowleft'?-3:3);
    },
    dispose(){
      abort.abort();
      video.oncanplay=video.onplaying=video.onerror=null;
      video.pause();video.removeAttribute('src');video.replaceChildren();video.load();
      source?.release();stage.remove();
    }
  };
}
