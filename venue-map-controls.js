import {venueIcon} from './venue-symbols.js';
import {venueNames} from './venue-directory.js';

export function bindVenueMapControls(world,maps,{open,select,refresh,redraw}){
  if(!world.venues?.length)return;
  const venues=new Map(world.venues.map(v=>[v.id,v])),mini=document.getElementById('miniBtn'),canvas=document.getElementById('mini');
  const list=document.getElementById('placeList'),hud=document.getElementById('hud');
  const filter=document.createElement('select');filter.id='venueMapFilter';filter.setAttribute('aria-label','Map destinations');
  const option=(id,text)=>{const o=document.createElement('option');o.value=id;o.textContent=text;filter.append(o)};
  option('all','All destinations');
  if(world.fieldSites?.length)option('field','Local jobs and landmarks');
  if(world.places.some(p=>p.northCounty))option('north','North County');
  if(world.trails?.length)option('trails','Trailheads');option('venues','All '+venues.size+' venues');
  for(const [type,name] of Object.entries(venueNames))option(type,name);
  list.parentElement.classList.add('venueMapPlaces');list.before(filter);
  for(const b of list.children){
    if(world.places.some(p=>p.id===b.dataset.place&&p.northCounty))b.dataset.county='north';
    if(world.trails?.some(t=>t.id===b.dataset.place))b.dataset.trail='true';
    const v=venues.get(b.dataset.place)||world.fieldSites?.find(s=>s.id===b.dataset.place);if(!v)continue;
    if(v.type==='field')b.dataset.field='true';
    b.dataset.venueType=v.type;b.setAttribute('aria-label',v.type==='field'?v.name+' · Local landmark':v.name+' · '+venueNames[v.type]+' · '+v.area);
    const chip=document.createElement('canvas');chip.width=chip.height=40;chip.className='venueListIcon';chip.setAttribute('aria-hidden','true');
    venueIcon(chip.getContext('2d'),v.type,20,20,17);b.prepend(chip);
  }
  function apply(value){
    filter.value=value;
    for(const b of list.children){
      const matches=value==='all'||value===b.dataset.county||value===b.dataset.venueType
        ||value==='trails'&&b.dataset.trail||value==='venues'&&b.dataset.venueType&&!b.dataset.field;
      b.hidden=!matches;
    }
    list.scrollTop=0;maps.setVenueFilter(value);redraw();
  }
  filter.onchange=()=>apply(filter.value);

  const mode=document.createElement('button');mode.id='venueRadarMode';mode.type='button';mode.setAttribute('aria-controls','miniBtn');
  mini.after(mode);let statewide=false;
  const destinationCount=venues.size+(world.fieldSites?.length||0);
  function placeSwitch(){
    const r=mini.getBoundingClientRect(),parent=hud.getBoundingClientRect();if(!r.width)return;
    mode.style.left=(r.right-parent.left+5)+'px';mode.style.top=(r.top-parent.top+4)+'px';
  }
  function updateRadar(){
    maps.setRadar(statewide);mini.classList.toggle('venueRadar',statewide);mode.setAttribute('aria-pressed',String(statewide));
    mode.textContent=statewide?'Street view':destinationCount+' places';
    mode.setAttribute('aria-label',statewide?'Return to the street minimap':'Show all '+destinationCount+' local and public venues on the minimap');
    mini.setAttribute('aria-label',statewide?'Pinch to zoom or tap a marker to open the atlas':'Open road map, or pinch to zoom the minimap');
    placeSwitch();refresh();
  }
  mode.onclick=()=>{statewide=!statewide;updateRadar()};
  mini.onclick=e=>{
    if(!statewide){open();return}
    const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    const story=maps.radarContactAt(x,y),venue=story?null:maps.radarVenueAt(x,y);
    open();apply(story?'all':venue?.type==='field'?'field':'venues');if(story||venue)select(story||venue);
  };
  new ResizeObserver(placeSwitch).observe(mini);new MutationObserver(placeSwitch).observe(hud,{attributes:true,attributeFilter:['class','hidden']});
  window.addEventListener('resize',placeSwitch);updateRadar();
}
