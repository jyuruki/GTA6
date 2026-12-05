export const venueNames={zoo:'Zoo',aquarium:'Aquarium',mall:'Mall',hospital:'Hospital',police:'Police station',grocery:'Grocery store',convenience:'Convenience store',gas:'Gas station'};
import {campusDistances} from './campus-distances.js';
import {displayMetres,walkTime} from './campus-network.js';
const details={zoo:'Follow the habitat trails through wetlands, savanna, forest and field stations.',aquarium:'Explore the shore, reef, kelp forests, open water and deep-sea galleries.',mall:'Explore four shopping levels with open storefronts, anchor courts, a cinema and an arcade.',hospital:'Visit reception, the outpatient clinics, rehabilitation gardens and patient pavilions.',police:'Visit the public counter, records offices, community classrooms and civic forum.',grocery:'Explore the market hall, fresh-food pavilion, bakehouse and food court.',convenience:'Visit the neighborhood shop, roadside market and lunch terrace.',gas:'A compact station with pumps, a store and an optional till robbery.'};
export function bindDirectory(world,game,ui){
  const root=document.querySelector('#cityDirectory'),filter=root.querySelector('select'),list=root.querySelector('.directoryList'),name=root.querySelector('.directoryName'),detail=root.querySelector('.directoryDetail'),tools=root.querySelector('.directoryActions');
  const dist=v=>Math.hypot(game.player.x-v.parking.x,game.player.z-v.parking.z);
  const option=(value,text)=>{const o=document.createElement('option');o.value=value;o.textContent=text;filter.append(o)};
  option('all','All places');for(const [id,type] of Object.entries(venueNames))option(id,type);
  let selected=null;
  function choose(v){
    selected=v;name.textContent=v.name;const metres=campusDistances[v.id];detail.textContent=v.area+' · '+details[v.type]+(metres?' Full walk '+displayMetres(metres)+' · '+walkTime(metres)+'.':'');tools.hidden=false;
    for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.id===v.id));
    const t=root.querySelector('.directoryTravel');t.disabled=game.sideActive;t.textContent=game.sideActive?'Finish current job to travel':'Travel here';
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
  root.querySelector('.directoryTravel').onclick=()=>{if(!selected)return;if(ui.travel(selected)===false)detail.textContent='Go ashore or reach a clear parking area to travel.'};
  root.querySelector('.directoryPin').onclick=()=>{if(selected)ui.pin(selected)};
  root.querySelector('.directoryClose').onclick=ui.close;filter.onchange=render;
  return ()=>{filter.value='all';render();list.scrollTop=0;ui.open()};
}
