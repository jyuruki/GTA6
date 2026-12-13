import {cookbook,cookHit,mealStars,dialAt} from './kitchen.js';

// Four sections of a single hand-cranked picture. The offsets double as the
// thumbnail times on the editing table and as chapter marks in the player.
export const rolls=[
  {id:'moon',name:'The pink ticket',at:6,hint:'Start with the ticket in Birdie’s hand.'},
  {id:'bus',name:'The crossing',at:18,hint:'The bus crosses the bridge after the ticket is punched.'},
  {id:'pot',name:'Seventeen bowls',at:31,hint:'Set the table as soon as the bus arrives.'},
  {id:'chair',name:'One chair',at:54,hint:'Two white dots mark the end of the last roll.'}
];
export const pictureLength=62;
export const storyRecipe=cookbook.ricebowl;
export const atTable=mode=>mode==='supper'||mode==='splice'||mode==='picture';
export function restoreTable(st,raw){
  if(!atTable(st?.mode)||st.mode!==raw?.mode)return null;
  const table={mode:st.mode,open:false};
  if(st.mode==='picture'){
    return {...table,time:Number.isFinite(raw.time)?Math.min(pictureLength,Math.max(0,raw.time)):0,paused:false};
  }
  if(st.mode==='supper'){
    const hits=Array.isArray(raw.hits)&&raw.hits.length<=storyRecipe.steps.length&&raw.hits.every(hit=>[0,1,2].includes(hit))?raw.hits:[];
    return {...table,hits:[...hits],time:0};
  }
  const order=Array.isArray(raw.order)&&raw.order.length<=rolls.length&&raw.order.every(id=>rolls.some(r=>r.id===id))
    &&new Set(raw.order).size===raw.order.length?raw.order:[];
  return {...table,order:[...order],hint:''};
}
export function openTable(st,previous){
  const t=restoreTable(st,previous||{mode:st.mode});
  if(t)t.open=true;
  return t;
}
export function tickTable(t,seconds){
  if(!t?.open||!Number.isFinite(seconds)||seconds<=0)return;
  if(t.mode==='picture'&&!t.paused)t.time=Math.min(pictureLength,t.time+seconds);
  if(t.mode==='supper'&&t.hits.length<3)t.time+=seconds;
}
export function tableDial(t){return dialAt(t.time*1000,t.hits.length)}
export function operateTable(t,key){
  if(!t?.open)return;
  if(key==='close'){t.open=false;return}
  if(t.mode==='picture'){
    if(key==='toggle'){
      if(t.time>=pictureLength){t.time=0;t.paused=false}
      else t.paused=!t.paused;
    }
    if(key==='rewind')t.time=Math.max(0,t.time-10);
    if(key==='skip'||key==='finish'&&t.time>=pictureLength)return {done:true};
  }else if(t.mode==='supper'){
    const n=t.hits.length;
    if(key==='serve'&&n===3)return {done:true,stars:mealStars(t.hits)};
    if(n<3&&(key==='cook'||key==='assist')){
      t.hits.push(cookHit(storyRecipe,n,key==='assist'?null:tableDial(t)));
      t.time=0;
    }
    if(key==='retry')t.hits=[];
  }else{
    t.hint='';
    if(key==='undo')t.order.pop();
    if(key==='reset')t.order=[];
    if(key==='check'){
      const mismatch=rolls.findIndex((roll,i)=>t.order[i]!==roll.id);
      if(mismatch===-1)return {done:true};
      t.hint=rolls[mismatch].hint;
    }else if(rolls.some(r=>r.id===key)){
      const index=t.order.indexOf(key);
      if(index===-1)t.order.push(key);
      else t.order.splice(index,1);
    }
  }
}
