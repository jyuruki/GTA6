import {noteStops,fieldNotes,trailPoint} from './hiking.js';

const metres=t=>Math.round(t)+' m';
const km=t=>(t/1000).toFixed(2)+' km';
const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const biome={pine:'Pine forest',alpine:'High country',wetland:'Boardwalk',coastal:'Coast',woodland:'Woodland'};
const svg=(tag,attrs)=>{
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const key in attrs)el.setAttribute(key,attrs[key]);
  return el;
};
function add(node,tag,str,cls=''){
  const el=document.createElement(tag);el.className=cls;el.textContent=str;node.append(el);return el;
}
function badge(t,collected){
  const el=svg('svg',{viewBox:'0 0 60 60',width:54,height:54,'aria-hidden':'true',class:'trailSeal'});
  const line=(d,color,width)=>el.append(svg('path',{d,fill:'none',stroke:color,'stroke-width':width,'stroke-linejoin':'round','stroke-linecap':'round'}));
  const ink=collected?'#1e322b':'#c9d1c1';
  el.append(svg('path',{d:'M6 6L30 2 54 6V29Q54 49 30 58Q6 49 6 29Z',
    fill:collected?t.color:'#27413d',stroke:t.color,'stroke-width':2}));
  el.append(svg('circle',{cx:38,cy:18,r:5,fill:collected?'#fff2be':t.color}));
  if(t.biome==='coastal'||t.biome==='wetland'){
    line('M12 34 Q16 31 21 34T31 34T41 34T49 34 M15 41Q19 38 24 41T34 41T44 41',ink,2.3);
    if(t.biome==='coastal')line('M23 34Q20 25 22 18M13 19Q17 15 22 18T30 24M16 12Q21 13 22 18T16 26M22 18Q25 12 30 14',ink,2.2);
    else line('M20 33V19 M26 35V22 M21 31L15 24 M26 30L31 24 M18 16V20 M28 16V20',ink,2.2);
  }else{
    line('M10 35L23 15 38 35 M31 26L34 22 47 35M16 40H44M19 23L23 25 26 21',ink,2.3);
  }
  if(collected)line('M26 47L29 50 36 43','#fff7d9',2.5);
  return el;
}
// Use vertical units from each actual tread. A sea-level route should not
// look like a mountain just because a boardwalk has an access ramp.
function profile(t,pos,record){
  const chart=svg('svg',{viewBox:'0 0 460 121',class:'trailProfile',role:'img',
    'aria-label':'Trail elevation from '+metres(t.trailhead.y)+' to '+metres(t.lookout.y)});
  const low=Math.floor(t.trailhead.y/10)*10,top=Math.max(50,...t.points.map(p=>p.y))-low;
  const x=s=>12+s/t.length*436,y=h=>92-68*(h-low)/Math.max(50,top);
  const path=t.points.map((p,i)=>(i?'L':'M')+x(p.s).toFixed(1)+' '+y(p.y).toFixed(1)).join(' ');
  for(let row=0;row<4;row++)chart.append(svg('path',{d:'M12 '+(24+row*23)+'h436',stroke:'#476057','stroke-dasharray':'3 4'}));
  chart.append(svg('path',{d:path+' V95 H12 Z',fill:t.color,opacity:'.25'}),svg('path',{d:path,stroke:t.color,'stroke-width':2.6,fill:'none'}));
  const marker=(p,r,fill)=>chart.append(svg('circle',{cx:x(p.s),cy:y(p.y),fill,r,stroke:'#162c28','stroke-width':2}));
  noteStops.forEach((f,i)=>marker(trailPoint(t,t.length*f),4.5,record.notes>i?'#ffe4a7':'#b7c9b1'));
  if(pos)marker(trailPoint(t,pos.meters),6.2,'#66ffcf');
  const label=(str,h,r,anchor)=>{
    const el=svg('text',{x:h,y:r,'text-anchor':anchor,'font-size':13,fill:'#e7ecdb'});
    el.textContent=str;chart.append(el);
  };
  label('Start  '+metres(t.trailhead.y),12,15,'start');
  label('Lookout  '+metres(t.lookout.y),448,15,'end');
  label(pos?'You  '+metres(pos.meters):'Distance',12,114,'start');
  label(km(t.length),448,114,'end');
  return chart;
}

export function trailGuide(game,ui,initial){
  const {page,finishPage,button,close,mark,back}=ui,h=game.hiking;
  const done=h.trails.filter(t=>h.record(t).visits).length;
  const at=h.near();
  function list(){
    const row=page('Trail guide',done+' / '+h.trails.length+' stamps · Walk from each trailhead to its lookout.',back);
    row.closest('#menu').dataset.page='trails';
    for(const t of [...h.trails].sort((a,b)=>a.length-b.length)){
      const r=h.record(t),btn=button(row,'',()=>detail(t),'trailCard');
      btn.append(badge(t,r.visits));
      const block=add(btn,'span','');
      add(block,'b',t.name);
      add(block,'small',km(t.length)+'  ·  ↑ '+metres(t.ascent)+(at?.trail===t?'  ·  Here':''));
    }
    finishPage(row,back);
  }
  function detail(t){
    const r=h.record(t),pos=at?.trail===t?at:null,guiding=h.guide?.trail===t;
    const row=page(t.name,biome[t.biome]+' · '+km(t.length)+' · '+metres(t.ascent)+' ascent',list);
    row.closest('#menu').dataset.page='trails';
    const banner=add(row,'div','','trailBanner');
    banner.append(badge(t,r.visits));
    const text=add(banner,'div','');
    add(text,'b',r.visits?'Stamped  ·  '+r.visits+' completed':'Trail passport');
    add(text,'small',r.visits?'Best moving time  '+time(r.best):'From the road  ·  '+metres(r.furthest)+' walked');
    row.append(profile(t,pos,r));
    const stop=game.transit?.table.breeze.local.find(p=>p.trail===t);
    if(!pos){
      if(guiding)button(row,'Stop guide',()=>{h.stop();close()},'strong trailWidth');
      else if(h.atShelter(t))button(row,'Guide to lookout',()=>mark(t,'out'),'strong trailWidth');
      else button(row,'Map trailhead',()=>mark(t),'strong trailWidth');
    }else{
      if(ui.shoot&&Math.hypot(game.player.x-t.lookout.x,game.player.z-t.lookout.z)<=5.3)
        button(row,'Photograph lookout',()=>ui.shoot(t),'strong trailWidth');
      const guide=back=>()=>mark(t,back?'back':'out');
      if(guiding)button(row,'Stop guide',()=>{h.stop();close()},'strong trailWidth');
      else if(pos.meters<t.length-1)button(row,'Guide to lookout',guide(false),'strong');
      if(!guiding&&pos.meters>=1)button(row,'Guide to road',guide(true),'trailRoute');
      if(!guiding)button(row,'Walk on my own',()=>mark(t,'manual'),'trailRoute');
      if(pos.meters>Math.max(16,r.furthest+4.5)&&r.furthest<t.length){
        add(row,'div','Resume at '+metres(r.furthest)+' from the start to earn this stamp.','trailHelp');
      }else add(row,'div','Move to take control. Hold sprint for a faster pace.','trailHelp');
    }
    if(stop&&ui.shuttle&&!guiding){
      const from=game.transit.here()||game.transit.nearest();
      if(from&&!from.ferry){
        const label=from===stop?'Breeze stop '+stop.code:'Breeze to '+stop.code;
        button(row,label,()=>ui.shuttle(from,stop,()=>detail(t)),'trailRoute trailWidth');
      }
    }
    const notes=add(row,'div','','trailNotes');
    add(notes,'b','Field notes   ·   '+r.notes+' / 3');
    noteStops.forEach((f,i)=>{
      const entry=add(notes,'div','','trailEntry');
      add(entry,'span',metres(t.length*f));
      add(entry,'span',i<r.notes?fieldNotes[t.id][i]:['A first look at the landscape','Along the trail','Approaching the lookout'][i]+' · Locked');
    });
    finishPage(row,list);
  }
  if(initial)detail(initial);else list();
}
