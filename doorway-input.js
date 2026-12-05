// When a held stick or key crosses a doorstep, its originating control loses
// focus. Track that particular gesture until release, even while the hall loads.
export function carryWalkingInput(target,keys,pointer,stick,x,y){
  const pressed=new Set(keys),rect=pointer!=null?stick.getBoundingClientRect():null;
  const releaseKey=e=>pressed.delete(e.key.toLowerCase());
  const move=e=>{
    if(e.pointerId!==pointer||!rect)return;
    const dx=(e.clientX-rect.left-rect.width/2)/(rect.width*.37),dy=(rect.top+rect.height/2-e.clientY)/(rect.height*.37),n=Math.max(1,Math.hypot(dx,dy));
    x=dx/n;y=dy/n;
  };
  const release=e=>{if(e.pointerId===pointer){pointer=null;x=y=0}};
  function clear(){pressed.clear();pointer=null;x=y=0}
  const events=[['keyup',releaseKey],['pointermove',move],['pointerup',release],['pointercancel',release],['blur',clear]];
  for(const [name,fn] of events)target.addEventListener(name,fn,name!=='blur');
  const down=(a,b)=>Number(pressed.has(a)||pressed.has(b));
  return {get released(){return pointer===null&&!pressed.size},read(){return {x:x+down('d','arrowright')-down('a','arrowleft'),y:y+down('w','arrowup')-down('s','arrowdown'),run:!!down('shift',' ')}},
    clear,dispose(){clear();for(const [name,fn] of events)target.removeEventListener(name,fn,name!=='blur')}};
}
