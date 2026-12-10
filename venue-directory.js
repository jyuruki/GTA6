export const venueNames={gunshop:'Gun store',airport:'Airport',zoo:'Zoo',aquarium:'Aquarium',mall:'Mall',hospital:'Hospital',police:'Police station',grocery:'Grocery store',convenience:'Convenience store',gas:'Gas station'};
import {campusDistances} from './campus-distances.js';
import {displayMetres,walkTime} from './campus-network.js';
const details={
  gunshop:'Walk inside to the staffed counter to buy ammunition or a weapon for your loadout.',
  airport:'Check in, visit the checkpoint, follow the transfer tunnel and board at B8. Both concourses offer shops, lounges and flight boards.',
  zoo:'Meet tortoises and flamingos at the gate, then explore the large grassland and wetland loops, giraffe meadow and elephant waterhole.',
  aquarium:'Walk beneath the whale mount and through the predator tunnel to the living reef and midnight canyons.',
  mall:'Browse the atrium shops, play the arcade and visit the adjoining Market Crossing.',
  hospital:'Check in with the nurse at reception and visit the adjoining imaging department.',
  police:'File a report at the public counter and visit the records exchange.',
  grocery:'Shop the produce stand, bakehouse, coolers and checkout in one market.',
  convenience:'Pick up provisions and a cold drink at the neighborhood shop.',
  gas:'Pull up at the pumps and visit the station shop.'
};
export function bindDirectory(world,game,ui){
  const root=document.querySelector('#cityDirectory'),filter=root.querySelector('select'),list=root.querySelector('.directoryList'),name=root.querySelector('.directoryName'),detail=root.querySelector('.directoryDetail'),tools=root.querySelector('.directoryActions');
  const dist=v=>Math.hypot(game.player.x-v.parking.x,game.player.z-v.parking.z);
  const option=(value,text)=>{const o=document.createElement('option');o.value=value;o.textContent=text;filter.append(o)};
  option('all','All places');for(const [id,type] of Object.entries(venueNames))option(id,type);
  let selected=null;
  function choose(v){
    selected=v;name.textContent=v.name;const metres=campusDistances[v.id];detail.textContent=v.area+' · '+details[v.type]+(metres?' Full walk '+displayMetres(metres)+' · '+walkTime(metres)+'.':'');tools.hidden=false;
    for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.id===v.id));
  }
  function render(){
    selected=null;list.replaceChildren();tools.hidden=true;name.textContent='';detail.textContent='';
    for(const v of [...world.venues].filter(v=>filter.value==='all'||filter.value===v.type).sort((a,b)=>dist(a)-dist(b))){
      const b=document.createElement('button'),title=document.createElement('strong'),sub=document.createElement('small');
      b.dataset.id=v.id;title.textContent=v.name;const m=dist(v);
      sub.textContent=v.area+' · '+(m<1000?Math.round(m)+' m':(m/1000).toFixed(1)+' km')+(game.city.record.visits.includes(v.id)?' · Visited':'');
      b.append(title,sub);b.onclick=()=>choose(v);list.append(b);
    }
    if(list.children.length===1)list.firstChild.click();
  }
  root.querySelector('.directoryPin').onclick=()=>{if(selected)ui.pin(selected)};
  root.querySelector('.directoryClose').onclick=ui.close;filter.onchange=render;
  return ()=>{filter.value='all';render();list.scrollTop=0;ui.open()};
}
