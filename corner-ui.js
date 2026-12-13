import {corners} from './corner-script.js';

export function drawCornerMeter(s,$,overlay){
  const e=s.encounters,el=$('cornerMeter');
  const goal=!overlay&&s.status==='play'&&!s.vehicle&&e.live&&e.task();
  const show=Number.isFinite(goal?.meter);
  if(el.hidden===show)el.hidden=!show;
  if(!show)return;
  const id=e.current.id,marker=$('cornerTick'),zone=$('cornerZone'),name=$('cornerMeterName');
  const label={drums:'Downbeat',icing:'Tilt',toss:'Power',pebble:'Trust'}[id];
  if(name.textContent!==label)name.textContent=label;
  marker.style.left=goal.meter*100+'%';
  const aim=Number.isFinite(goal.mark);
  zone.hidden=!aim;
  if(aim){zone.style.left=(goal.mark-goal.zone)*100+'%';zone.style.width=goal.zone*200+'%'}
  el.classList.toggle('warning',id==='icing'&&goal.meter>.69);
}
function note(row,text,kind=''){
  const el=document.createElement('p');
  el.textContent=text;el.className='neighbor-note '+kind;row.append(el);
}
export function cornerJournal(s,{page,button,finishPage,back,route}){
  const events=s.encounters;
  function show(){
    const current=events.current,records=events.records;
    const count=Object.keys(records).length;
    const row=page('Street encounters',count+' / '+corners.length+' stories completed',back);
    row.closest('#menu').dataset.page='corners';
    if(current){
      note(row,current.spec.title+'   /   '+events.district,'neighbor-label');
      const task=events.task();
      note(row,task?.text||'Resume free play outside to continue.');
      if(events.available){
        button(row,'Mark '+current.spec.name,()=>route(current));
        button(row,events.live?'Leave activity':'Pass on this one',events.live?confirm:cancel);
      }
    }else{
      note(row,'Look for a mint ring on the sidewalk. You can join in, keep walking, or follow a lead here. Perfect runs pay double.');
      if(events.available)button(row,'Find a lead',()=>{
        if(events.find(true))route(events.current);
        else note(row,'No clear space just now. Try again in a different area.');
      });
    }
    if(count)note(row,'Completed','neighbor-label');
    for(const d of corners){
      const r=records[d.id];if(!r?.wins)continue;
      note(row,d.title+'   ·   '+r.wins+'×   ·   $'+r.earnings+(r.stars?'   ★ '+r.stars:'')+
        (r.best?'   ·   '+r.best.toFixed(2)+' s':''));
    }
    finishPage(row,back);
  }
  function cancel(){events.cancel();show()}
  function confirm(){
    const row=page('Leave encounter?',events.current.spec.title,show);
    note(row,'Leaving clears this attempt. You can meet them again later.');
    button(row,'Keep playing',show);button(row,'Leave encounter',cancel);finishPage(row,show);
  }
  show();
}
