import {trailChart} from './trail-chart.js';
import {roadPlanner} from './breeze-path.js';

// Public codes are short enough to read from across the street. Store the
// surveyed location on tickets so adding a shelter cannot redirect a save.
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const tidy=s=>s.split(' · ')[0].trim();
const key=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function termsFor(place){
  const words=key(place.name);
  const tags=[];
  if(words.includes('community court'))tags.push('basketball sport');
  if(words.includes('palm lanes'))tags.push('bowling sport');
  if(words.includes('palm grove market')||words.includes('key pantry'))tags.push('grocery groceries shop store cooking food');
  if(words.includes('airport')||words.includes('air station'))tags.push('terminal flight airline coast air tsa');
  if(words.includes('pelican pier')||words.includes('palm court'))tags.push('ferry island line');
  if(words.includes('trail')||words.includes('kalaga')||words.includes('bluff'))tags.push('mount mountain hiking trail');
  return [words,...tags].join(' ');
}
// The direct line to the footpath can cut across the raised deck.
// Pass the end post at curb level, rounding the turn onto the tread.
// Use these points for guidance, the ticket's walking distance and the
// direction passengers face when they get out.
function walkIn({x,z,dx,dz,trail}){
  const tip=trail.trailhead,along=(tip.x-x)*dx+(tip.z-z)*dz,out=(tip.z-z)*dx-(tip.x-x)*dz;
  const corners=[{x,z}];
  if(out>.284){
    const cut=Math.min(.96,Math.abs(along)-2.74,Math.abs(out)*.61);
    const end=along-Math.sign(along)*cut;
    const u=Math.sign(out)*cut;
    corners.push({x:x+end*dx,z:z+end*dz},{x:x+along*dx-u*dz,z:z+along*dz+u*dx});
  }
  corners.push(tip);
  let length=0;
  for(let i=1;i<corners.length;i++)length+=gap(corners[i-1],corners[i]);
  return {corners,length};
}
const interval=15,dwell=10;
export function breezeNetwork(world,graph,stops,buildLeg){
  const sites=world.places||[],piers=world.islandLine?.ports||[];
  const local=(world.roadside?.shelters||[]).map((p,i)=>{
    const id='breeze/'+Math.round(p.x*10)+'/'+Math.round(p.z*10);
    const code='B'+String(i+1).padStart(3,'0');
    const street=world.roads[p.edge]?.streetName;
    const trail=p.trail&&world.trails.find(t=>t.id===p.trail);
    const quay=p.quay&&piers.find(q=>q.id===p.quay);
    let district=null;
    for(const q of sites)if(!district||gap(p,q)<gap(p,district))district=q;
    const area=quay?.name||tidy(district?.name||street||'Bayline');
    const name=code+' · '+(trail?.name||quay?.name||street||area);
    const stop={id,code,area,name,street,trail,quay:p.quay,shelter:p,local:true,
      x:p.x+1.4*p.dz,z:p.z-1.4*p.dx,dx:p.dx,dz:p.dz,a:Math.atan2(p.dx,-p.dz),road:p.road};
    if(trail)stop.access=walkIn(stop);
    return stop;
  });
  const hubs=stops.concat(local);
  const index=new Map(hubs.map((p,i)=>[p.id,{p,i,hints:[],words:key([p.name,p.area,p.street,p.quay?'ferry pier island line':'',p.trail?'hike trail hiking walk '+p.trail.biome:'',p.rail?'rail train':''].join(' '))}]));
  // Index the nearest stop for each destination. Searching for a venue
  // still works when its closest stop is named after a cross street.
  for(const site of sites){
    if(!site.name||!hubs.length)continue;
    let near=hubs[0];
    for(const p of hubs)if(gap(p,site)<gap(near,site))near=p;
    const distance=gap(near,site);
    if(distance<1600)index.get(near.id).hints.push({name:site.name,words:termsFor(site),distance});
  }
  function find(from,query='',origin){
    const text=key(query),terms=text.split(' ').filter(Boolean);
    const list=[];
    for(const {p,hints,words} of index.values()){
      if(from&&(p.id===from.id||!p.local&&!from.local))continue;
      const direct=terms.every(q=>words.includes(q));
      let hint=null;
      if(!direct){
        hint=hints.find(h=>terms.every(q=>h.words.includes(q)||words.includes(q)));
        if(!hint)continue;
      }
      list.push({p,hint,gap:gap(p,origin||from||world.spawn||p),priority:hint?-1:p.code&&text===p.code.toLowerCase()?-2:0});
    }
    return list.sort((a,b)=>a.priority-b.priority||a.gap-b.gap);
  }
  let planner;
  const recent=new Map();
  function pickup(from,now){
    const entry=index.get(from);
    if(!entry)return null;
    const offset=(entry.i*7+3)%interval;
    return Math.ceil((now-offset-1e-8)/interval)*interval+offset;
  }
  function plan(from,to,now){
    const a=index.get(from)?.p,b=index.get(to)?.p;
    if(!a||!b||a===b||!a.local&&!b.local||!Number.isFinite(now))return null;
    const id='B/'+from+'/'+to;
    let service=recent.get(id);
    if(!service){
      planner??=roadPlanner(world,graph);
      const path=planner.path(a,b);
      if(!path)return null;
      const leg=buildLeg(path),arrive=dwell+leg.duration;
      const fare=3+Math.min(4,Math.floor(path.length/3500));
      const calls=[{stop:a,arrive:0,leave:dwell},{stop:b,arrive,leave:arrive+dwell}];
      service={id,kind:'bus',shuttle:true,name:'Breeze',line:'B',headsign:b.name,
        fare,interval,calls,legs:[leg],length:arrive+dwell};
      if(recent.size===8)recent.delete(recent.keys().next().value);
      recent.set(id,service);
    }
    const start=pickup(from,now),leave=start+dwell,arrival=start+service.length;
    return {stop:b,arrival,price:service.fare,rides:[{from:a,to:b,service,start,i:0,j:1,leave,arrival}]};
  }
  const maps=new WeakMap();
  function chart(p){
    if(!p.trail)return null;
    if(!maps.has(p))maps.set(p,trailChart(world,p));
    return maps.get(p);
  }
  return {hubs,local,interval,dwell,pickup,plan,find,chart};
}
