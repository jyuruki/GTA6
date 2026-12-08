// Track only fingers that began on this map. A finger on the driving stick
// stays with the stick even when a second finger lands on the minimap.
export function bindMapGestures(element,{scale,pan,tap,finish}){
  const points=new Map();
  let previous=null,moved=false,ignoreClick=false;
  const local=e=>{const r=element.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}};
  function pair(){
    if(points.size<2)return null;
    const [a,b]=points.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  element.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    if(!points.size){moved=false;ignoreClick=false}
    const p=local(e);points.set(e.pointerId,{...p,start:p});
    element.setPointerCapture(e.pointerId);
    if(points.size>1){moved=true;ignoreClick=true;previous=pair()}
  });
  element.addEventListener('pointermove',e=>{
    const p=points.get(e.pointerId);if(!p)return;
    const next=local(e);points.set(e.pointerId,{...next,start:p.start});
    const current=pair();
    if(current){
      if(previous?.d>2&&current.d>2)scale(current.d/previous.d,previous,current);
      previous=current;return;
    }
    if(!moved&&Math.hypot(next.x-p.start.x,next.y-p.start.y)>6){
      moved=true;ignoreClick=true;
      pan?.(next.x-p.start.x,next.y-p.start.y);
    }else if(moved)pan?.(next.x-p.x,next.y-p.y);
  });
  function release(e){
    if(!points.has(e.pointerId))return;
    if(e.type!=='pointerup'){moved=true;ignoreClick=true}
    points.delete(e.pointerId);previous=pair();
    if(!points.size){
      if(!moved&&tap){const p=local(e);tap(p.x,p.y)}
      if(moved)finish?.();
    }
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])element.addEventListener(name,release);
  element.addEventListener('click',e=>{
    if(ignoreClick&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation()}
  },true);
  element.addEventListener('wheel',e=>{
    e.preventDefault();
    const p=local(e),amount=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?element.clientHeight:1);
    scale(Math.exp(-Math.max(-180,Math.min(180,amount))*.0026),p,p);finish?.();
  },{passive:false});
}
