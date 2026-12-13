import {rolls,storyRecipe,tableDial,openTable,operateTable} from './supper-table.js';
import {cookBand,mealStars} from './kitchen.js';
import {endTitles,projector,still} from './first-print.js';
import {cookCamera,leaveStove} from './stove-view.js';
import {preview} from './market-ui.js';

function make(parent,tag,cls='',text=''){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text)el.textContent=text;
  parent.append(el);
  return el;
}
function button(row,text,handler,cls){
  const b=make(row,'button',cls,text);
  b.type='button';b.onclick=handler;
  return b;
}
function photo(row,frame,alt=''){
  const el=make(row,'img');
  el.alt=alt;el.src=still(frame);
  return el;
}
const cutOrder=['pot','moon','chair','bus'].map(id=>rolls.find(r=>r.id===id));
const cuts=['A','B','C','D'];
const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n);

export function createCuttingRoom(root,sound,leave){
  let game,view,record,copy,player=null,needle=null,fromCredits=false;
  function close(){
    if(!view)return;
    if(!copy&&record?.open)game.useTable('close');
    leaveStove();player?.destroy();player=needle=null;
    view=game=record=null;root.replaceChildren();root.hidden=true;
    leave();
  }
  function back(){
    if(fromCredits&&view==='picture'){
      player.destroy();player=null;show('credits',true);
    }else close();
  }
  function stop(){
    leaveStove();player?.destroy();player=needle=null;
    view=game=record=null;root.replaceChildren();root.hidden=true;
  }
  function action(key){
    if(!view)return;
    if(copy){
      if(operateTable(record,key)?.done)back();
    }else{
      game.useTable(key);
      if(!game.storyTable){close();return}
    }
    if(view==='picture')return;
    if(view==='supper'||view==='splice'){
      sound.effect(key==='cook'?'corner-land':key==='check'?'radio-click':'corner-click');
      paint();
    }
  }
  function panel(place,title){
    const card=make(root,'section','cutPanel');
    const head=make(card,'div','cutHead');
    const heading=make(head,'div');
    make(heading,'p','cutOverline',place);
    make(heading,'h2','',title);
    button(head,'Back',back,'cutBack');
    return card;
  }
  function cooking(){
    const n=record.hits.length,done=n===3;
    const card=panel('Bayside   /   Kitchen',storyRecipe.name);
    const split=make(card,'div','cutRecipe');
    const plate=make(split,'div','cutDish cookFocus');
    preview(plate,['prep-','pan-','dish-','dish-'][n]+storyRecipe.id);
    const details=make(split,'section','cutInstructions');
    make(details,'p','cutOverline',done?'Ready to serve':'Step '+(n+1)+' of 3');
    make(details,'h3','',done?'Supper for seventeen':storyRecipe.steps[n]);
    if(done){
      const rating=mealStars(record.hits);
      const marks=make(details,'p','cutRating',stars(rating));
      marks.setAttribute('aria-label',rating+' out of three stars');
      make(details,'p','cutBody','Keep one bowl covered for the projectionist.');
    }else{
      make(details,'p','cutBody','Press Cook when the needle is inside the gold band. Cleo can help with any step.');
      const gauge=make(details,'div','cutGauge'),[lo,hi]=cookBand(storyRecipe,n);
      const target=make(gauge,'i','cutBand');
      target.style.left=lo*100+'%';target.style.width=(hi-lo)*100+'%';
      needle=make(gauge,'i','cutNeedle');
    }
    const last=record.hits[n-1],message=n>0?['Needs practice','Nicely done','Perfect timing'][last]:'Ingredients supplied by the crew';
    make(details,'p','cutStep',message).setAttribute('role','status');
    const row=make(details,'div','cutButtons');
    const go=button(row,done?'Serve supper':'Cook',()=>action(done?'serve':'cook'),'primary');
    go.dataset.default='1';
    button(row,done?'Try again':'Ask Cleo',()=>action(done?'retry':'assist'));
    const camera=button(row,'View',null,'cookView'),start=performance.now();
    cookCamera(plate,game,storyRecipe,n,camera,{effect:key=>sound.effect(key),
      elapsed:()=>done?(performance.now()-start)*.001:record.time});
    go.focus({preventScroll:true});
  }
  function editing(){
    const card=panel('Splice House   /   Editing bench','The work print');
    make(card,'p','cutBody','Select four rolls in story order. Select a roll again to lift it out.');
    const desk=make(card,'div','cutRolls');
    const controls=cutOrder.map(({id,name},i)=>{
      const slot=record.order.indexOf(id);
      const b=button(desk,'',()=>action(id),'cutRoll');
      b.dataset.clip=id;
      b.setAttribute('aria-label','Roll '+cuts[i]+' · '+name+(slot>=0?' · position '+(slot+1):''));
      b.setAttribute('aria-pressed',String(slot>=0));
      const shot=make(b,'span','cutFrame');
      photo(shot,id);
      if(id==='chair')make(shot,'span','cutMark');
      make(b,'span','cutCode',slot>=0?String(slot+1):cuts[i]);
      make(b,'span','cutName',name);
      return b;
    });
    const strip=make(card,'div','cutStrip');
    strip.setAttribute('aria-label','Splice order');
    for(let i=0;i<4;i++){
      const part=record.order[i];
      const slot=make(strip,'div','cutSlot');
      make(slot,'small','',String(i+1));
      if(part)make(slot,'b','',rolls.find(r=>r.id===part).name);
    }
    const note=make(card,'p','cutNote',record.hint||'Mae’s notes   /   A transfer before a crossing. Supper at the far end of the bridge. Two white dots on the last roll.');
    note.setAttribute('role','status');
    const row=make(card,'div','cutButtons');
    const check=button(row,'Test the cut',()=>action('check'),'primary');
    button(row,'Undo',()=>action('undo')).disabled=!record.order.length;
    button(row,'Clear',()=>action('reset')).disabled=!record.order.length;
    const next=controls.find(b=>b.getAttribute('aria-pressed')==='false')||check;
    next.dataset.default='1';next.focus({preventScroll:true});
  }
  function credits(){
    const choices=game.storyDecisions;
    const card=panel('Leonida Drive   /   Story complete','Next Thursday');
    const split=make(card,'div','cutClosing');
    const column=make(split,'div','cutBill');
    photo(column,'chair','Mae in the last frame of Supper Service');
    make(column,'h3','',choices.screening==='road'?'The traveling cinema':'The courtyard cinema');
    make(column,'p','cutBody','A picture by Mae and Alma. Restored by Adrian and Nell. Presented by Mara and Ellis.');
    const rows=make(split,'dl','cutCast');
    for(const [label,text] of endTitles(choices)){
      make(rows,'dt','',label);make(rows,'dd','',text);
    }
    const buttons=make(card,'div','cutButtons');
    const end=button(buttons,'Continue',close,'primary');
    button(buttons,'Replay the picture',()=>{fromCredits=true;show('picture',true)});
    end.dataset.default='1';end.focus({preventScroll:true});
  }
  function paint(){
    root.replaceChildren();root.dataset.view=view;needle=null;
    if(view==='supper')cooking();
    if(view==='splice')editing();
    if(view==='credits')credits();
    if(view==='picture'){
      player=projector({host:root,make,button,record,action,exit:copy,juniors:game.storyDecisions.galaCrew==='juniors',muted:sound.muted});
      root.querySelector('[data-default]').focus({preventScroll:true});
    }
  }
  function show(mode,replay){
    view=mode;copy=replay;
    record=copy?openTable({mode}):game.storyTable;
    root.hidden=false;
    root.setAttribute('aria-label',({picture:'Supper Service',splice:'Editing table',supper:'Bayside kitchen',credits:'Closing credits'})[view]);
    paint();
  }
  function open(state,mode){
    game=state;fromCredits=false;
    show(mode||game.storyTable.mode,!!mode);
  }
  function key(event,k){
    if(k==='escape'){event.preventDefault();back();return}
    if(k==='enter'||k==='tab')return; // native button activation and focus
    if(player){player.key(k);return}
    if(k===' '||k==='e'){event.preventDefault();root.querySelector('[data-default]')?.click();return}
    if(view!=='splice')return;
    if(cuts.includes(k.toUpperCase()))action(cutOrder[cuts.indexOf(k.toUpperCase())].id);
    if(k==='backspace')action('undo');
  }
  function tick(seconds){
    if(player)player.tick(Math.min(.25,seconds));
    if(needle){
      game.update(Math.min(.16,seconds));
      needle.style.left=(tableDial(record)*100).toFixed(2)+'%';
    }
  }
  return {open,key,tick,back,stop,hold(){player?.hold()}};
}
