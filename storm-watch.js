// The camera measures the same world-space subjects that the renderer draws.
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const storageKey='ld-storm-watch-photos-v1';
export function coastPhotos(world){
  const h=world.oceanHotel,k=world.keyLento;
  if(!h||!k)return [];
  const end=h.pierHead,angle=end.a-Math.PI,c=Math.cos(angle),s=Math.sin(angle);
  const alongPier=(u,v)=>({x:end.x+c*u-s*v,z:end.z+s*u+c*v});
  return [
    {id:'palm',title:'Rain on Palm Court',place:'oceanhotel',district:'Ocean Beach',weather:'Rain',hint:'Photograph the hotel façade from the visitor bay while it rains.',vantage:h.parking,radius:17,subject:{...h.door,y:5.4},ready:w=>w.rain>.25},
    {id:'ferry',title:'The last crossing',place:'pelicanpier',district:'Pelican Pier',weather:'Thunderstorm',hint:'Cross the boulevard and follow the boardwalk toward the ferry. Frame the moored catamaran in a thunderstorm.',vantage:alongPier(-16,0),radius:12,subject:{...alongPier(-4,6.16),y:2},ready:w=>w.kind==='storm'&&w.rain>.46},
    {id:'slip',title:'Clear skies at Slip 1',place:'keyquay',district:'Key Lento',weather:'Clear',hint:'Walk to the marina boardwalk. Frame the Slip 1 sign and boardwalk under clearing or clear skies.',vantage:k.boardwalk,radius:12,subject:k.slipSign,ready:w=>w.rain<.18&&w.cloud<.58}
  ];
}

export function createStormWatch(world,game,ui){
  const shots=coastPhotos(world),$=id=>document.getElementById(id);
  let album={},tracked='',selected=null,subject=null,heading=0,pitch=0,zoom=1,drag=null,pending=false,fresh=false;
  try{
    const parsed=JSON.parse(localStorage.getItem(storageKey)||'{}');
    for(const shot of shots){
      const entry=parsed?.photos?.[shot.id];
      if(entry&&typeof entry.image==='string'&&entry.image.startsWith('data:image/jpeg;base64,'))album[shot.id]=entry;
    }
    if(shots.some(p=>p.id===parsed?.tracked))tracked=parsed.tracked;
  }catch{}
  function persist(){
    try{localStorage.setItem(storageKey,JSON.stringify({photos:album,tracked}));return true}catch{return false}
  }
  const trackedShot=()=>shots.find(p=>p.id===tracked);
  const stopAllowed=()=>!game.sideActive&&(!game.vehicle||Math.abs(game.vehicle.speed)<.7);
  const near=p=>p&&distance(p.vantage,game.player)<=p.radius;
  const nearest=()=>shots.find(near);
  const count=()=>Object.keys(album).length;
  const add=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt)el.textContent=txt;return el};
  function action(parent,label,fn,cls='glass'){
    const el=add('button',cls,label);el.onclick=fn;parent.append(el);return el;
  }
  function track(p){
    tracked=p.id;persist();ui.leave();
    ui.route();
    ui.notice('Storm Watch · '+p.hint);
  }
  function journal(id){
    ui.open('journal');selected=shots.find(p=>p.id===id)||null;
    const content=$('watchContent');content.replaceChildren();
    $('watchTitle').textContent=selected?selected.title:'Storm Watch';
    $('watchSubtitle').textContent=selected?selected.district+' · '+selected.weather:count()+' of '+shots.length+' coastal photographs';
    $('watchBack').textContent=selected?'Album':'Close';$('watchBack').onclick=()=>selected?journal():ui.leave();
    if(!selected){
      const grid=add('div','watchGrid');content.append(grid);
      for(const p of shots){
        const b=add('button','watchCard'),pic=album[p.id];
        if(pic){const img=add('img');img.src=pic.image;img.alt=p.title;b.append(img);}
        const label=add('span','watchLabel');label.append(add('small','',p.district),add('strong','',p.title),add('span','',pic?'In album':p.weather));
        b.append(label);b.dataset.photo=p.id;b.onclick=()=>journal(p.id);grid.append(b);
      }
      if(tracked)action(content,'Stop tracking photo',()=>{tracked='';persist();ui.leave();ui.clearRoute();},'watchText');
      return;
    }
    const p=selected,pic=album[p.id];
    if(pic){const img=add('img','watchPrint');img.src=pic.image;img.alt=p.title+' · '+p.district;content.append(img)}
    content.append(add('p','watchHint',p.hint));
    const row=add('div','watchActions');content.append(row);
    if(game.sideActive){content.append(add('p','watchHint','Finish or leave your current job to take this photograph.'));return}
    if(near(p)&&stopAllowed())action(row,pic?'Retake photo':'Open camera',()=>openCamera(p),'primary');
    else action(row,'Track this photo',()=>track(p),'primary');
    if(!near(p))action(row,'Travel to '+p.district,()=>{
      if(!game.travelTo(p.place)){$('watchSubtitle').textContent='Go ashore or reach a road vehicle before fast travel.';return}
      ui.resetCamera();track(p);
    });
    action(row,'Weather forecast',()=>ui.forecast(p.id));
  }
  function openCamera(p=trackedShot()||nearest()){
    if(!near(p)||!stopAllowed())return;
    subject=p;pending=false;fresh=false;zoom=1;drag=null;
    const pos=game.player;
    heading=Math.atan2(p.subject.x-pos.x,pos.z-p.subject.z);
    pitch=Math.atan2(p.subject.y-eyeHeight(),Math.max(1,distance(pos,p.subject)));
    ui.open('photo');updateControls();
  }
  function eyeHeight(){
    const p=game.player;return (world.heightAt?.(p.x,p.z)||0)+(game.vehicle?2.14:1.66);
  }
  function camera(){
    const p=game.player,y=eyeHeight();
    return {x:p.x,y,z:p.z,tx:p.x+Math.sin(heading)*20,ty:y+20*Math.tan(pitch),tz:p.z-Math.cos(heading)*20,fov:64/zoom};
  }
  function problem(){
    if(!subject)return '';
    if(!near(subject)||!stopAllowed())return 'Stop inside the marked photo area.';
    if(!subject.ready(game.weather))return 'Waiting for '+subject.weather.toLowerCase()+' · change conditions in Weather.';
    const p=game.player,q=subject.subject,b=Math.atan2(q.x-p.x,p.z-q.z),angle=Math.atan2(Math.sin(heading-b),Math.cos(heading-b));
    const h=Math.atan2(q.y-eyeHeight(),Math.max(1,distance(p,q))),halfV=32*Math.PI/180/zoom,halfH=Math.atan(Math.tan(halfV)*innerWidth/innerHeight);
    if(Math.abs(angle)>halfH*.77||Math.abs(pitch-h)>halfV*.77)return 'Move the subject into the frame.';
    return '';
  }
  function updateControls(){
    if(!subject)return;
    const message=problem();
    $('photoTitle').textContent=subject.title;$('photoHint').textContent=message||'Drag to compose, then take the photo.';
    $('shutter').disabled=!!message||pending||!fresh;$('photoZoom').textContent=zoom===1?'1×':'1.5×';
  }
  function capture(canvas){
    if(!subject)return;
    if(!fresh){fresh=true;updateControls()}
    if(!pending)return;pending=false;
    if(problem()){updateControls();return}
    const p=subject,buffer=document.createElement('canvas'),scale=Math.min(1,900/Math.max(canvas.width,canvas.height));
    buffer.width=Math.max(1,Math.round(canvas.width*scale));buffer.height=Math.max(1,Math.round(canvas.height*scale));
    try{
      buffer.getContext('2d').drawImage(canvas,0,0,buffer.width,buffer.height);
      album[p.id]={image:buffer.toDataURL('image/jpeg',.77)};
    }catch{ui.notice('The camera could not save this frame.');updateControls();return}
    if(tracked===p.id)tracked='';
    const saved=persist();ui.sound();ui.clearRoute();journal(p.id);
    $('watchSubtitle').textContent=saved?(count()===shots.length?'Album complete · 3 of 3 photos':'Photo saved · '+count()+' of '+shots.length):'Photo available this session · device storage is full';
  }
  const pad=$('viewfinder');
  pad.onpointerdown=e=>{if(e.target!==pad||drag)return;pad.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};};
  pad.onpointermove=e=>{if(drag?.id!==e.pointerId)return;fresh=false;heading-=(e.clientX-drag.x)*.0055/zoom;pitch=clamp(pitch+(e.clientY-drag.y)*.004/zoom,-.97,.97);drag.x=e.clientX;drag.y=e.clientY;updateControls();};
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null};
  $('photoClose').onclick=()=>journal(subject?.id);$('photoWeather').onclick=()=>ui.forecast(subject?.id);
  $('photoZoom').onclick=()=>{zoom=zoom===1?1.5:1;fresh=false;updateControls()};
  $('shutter').onclick=()=>{if(subject&&!problem()){pending=true;$('shutter').disabled=true}};
  return {journal,camera,openCamera,capture,updateControls,get needsFrame(){return pending||!fresh},get tracked(){return trackedShot()},get nearest(){return nearest()},get canShoot(){return stopAllowed()&&!!nearest()},
    start(){const next=trackedShot()||shots.find(p=>!album[p.id]);if(next)track(next);else journal()},cancelView(){pending=false;drag=null;subject=null},get count(){return count()}};
}
