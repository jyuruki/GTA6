export const venueNames={zoo:'Zoo',aquarium:'Aquarium',mall:'Mall',hospital:'Hospital',police:'Police station',grocery:'Grocery store',convenience:'Convenience store',gas:'Gas station'};
const details={zoo:'Walk the habitat trails and meet the keepers at the viewing rails.',aquarium:'Explore the galleries and meet the aquarists at the tanks.',mall:'Browse the shops, eat in the food court, or play the arcade cabinet.',hospital:'Visit the reception desk for a health check or treatment.',police:'Visit the public counter to file a traffic report.',grocery:'Pick up groceries for the road.',convenience:'Stock your bag with snacks and drinks.',gas:'Pull up beside a pump to refuel, or visit the station shop.'};
export function bindDirectory(world,game,ui){
  const root=document.querySelector('#cityDirectory'),filter=root.querySelector('select'),list=root.querySelector('.directoryList'),name=root.querySelector('.directoryName'),detail=root.querySelector('.directoryDetail'),tools=root.querySelector('.directoryActions');
  const dist=v=>Math.hypot(game.player.x-v.parking.x,game.player.z-v.parking.z);
  const option=(value,text)=>{const o=document.createElement('option');o.value=value;o.textContent=text;filter.append(o)};
  option('all','All places');for(const [id,type] of Object.entries(venueNames))option(id,type);
  let selected=null;
  function choose(v){
    selected=v;name.textContent=v.name;detail.textContent=v.area+' · '+details[v.type];tools.hidden=false;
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
