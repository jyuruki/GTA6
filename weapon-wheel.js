// Responsive radial inventory, with the same click handlers for touch and pointer.
const silhouettes={
 sidearm:'M4 22h10l6-4v-4h-4l-1 3H4z',moreland:'M3 17h21v3H3zm3-5h11l3 3H6z',
 mediator:'M2 14h20v3H2zm9 3h3v5h-3z',revolver:'M4 16h16v3H4zm7-4h7v4h-7z',
 compact:'M2 11h20v5H2zm10 5h3v7h-3z',carbine:'M1 12h22v4H1zm6-4h13v4H7zm4 8h3v7h-3z',
 marksman:'M1 12h22v3H1zm10-5h4v5h-4zm-1 8h3v7h-3z',launcher:'M2 9h20v7H2zm3-3h5v3H5zm6 10h3v7h-3z'
};
export function createWeaponWheel(root,onChoose,onClose){
 const shade=document.createElement('div');
 shade.className='weapon-wheel-shade';shade.hidden=true;
 shade.setAttribute('role','dialog');shade.setAttribute('aria-modal','true');shade.setAttribute('aria-label','Choose weapon');
 const hub=document.createElement('div');hub.className='weapon-wheel-hub';shade.append(hub);
 const heading=document.createElement('div');heading.className='weapon-wheel-heading';heading.textContent='WEAPONS';hub.append(heading);
 const options=document.createElement('div');options.className='weapon-wheel-options';hub.append(options);
 const close=document.createElement('button');close.className='weapon-wheel-close';close.textContent='Cancel';hub.append(close);
 close.onclick=onClose;
 shade.addEventListener('pointerdown',e=>{if(e.target===shade)onClose()});
 root.append(shade);
 let selected=0,items=[];
 function update(ids,equipped,stock,infinite){
  items=ids.slice();
  options.replaceChildren();
  items.forEach((id,i)=>{
   const w=stock[id],angle=(-Math.PI/2+i*Math.PI*2/items.length),x=Math.cos(angle)*36,y=Math.sin(angle)*39;
   const b=document.createElement('button');b.type='button';b.className='weapon-wheel-item';
   b.style.left=(50+x)+'%';b.style.top=(50+y)+'%';
   b.dataset.weapon=id;b.setAttribute('aria-label','Equip '+w.name);
   const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 26 26');icon.setAttribute('aria-hidden','true');
   const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',silhouettes[id]||silhouettes.sidearm);icon.append(p);
   const name=document.createElement('span');name.textContent=w.name;
   const count=document.createElement('small');count.textContent=infinite?'∞ AMMO':w.capacity+' MAX';
   b.append(icon,name,count);b.onclick=()=>onChoose(id);options.append(b);
  });
  selected=Math.max(0,items.indexOf(equipped));
  highlight();
 }
 function highlight(){
  for(let i=0;i<options.children.length;i++){
   const el=options.children[i];el.classList.toggle('chosen',i===selected);
   el.setAttribute('aria-pressed',String(i===selected));
  }
 }
 function open(ids,equipped,stock,infinite){
  update(ids,equipped,stock,infinite);shade.hidden=false;
  options.children[selected]?.focus({preventScroll:true});
 }
 function dismiss(){shade.hidden=true;}
 function controller(pad){
  if(shade.hidden)return false;
  if(pad.pressed('east')||pad.pressed('menu')){onClose();return true;}
  if(pad.nav){selected=(selected+(pad.nav==='left'||pad.nav==='up'?-1:1)+items.length)%items.length;highlight();return true;}
  if(Math.hypot(pad.moveX,pad.moveY)>.55){
   const angle=Math.atan2(-pad.moveY,pad.moveX),n=items.length;
   selected=(Math.round(((angle+Math.PI/2+Math.PI*2)%(Math.PI*2))/(Math.PI*2)*n))%n;highlight();
  }
  if(pad.pressed('south')||pad.pressed('rt')){onChoose(items[selected]);return true;}
  return true;
 }
 return {open,dismiss,controller,get visible(){return !shade.hidden}};
}
