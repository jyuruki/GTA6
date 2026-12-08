// Each dispatch uses street-side counters and reduces to a repeatable set of
// handoffs. Their attendants exist before a player accepts the job.
export const dispatches={
  market:{name:'Market run',item:'grocery box',base:85,drops:1},
  fragile:{name:'Photo lab express',item:'framed prints',base:110,drops:1},
  round:{name:'Neighborhood round',item:'mail bundle',base:155,drops:2}
};
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const contacts=['Rae','Emilio','Nia','Tomas','Kim','Izzy','Sam','Bea','Alex','Jules','Marta','Noel'];
const shirts=['#507876','#ae795c','#9c7691','#b19b62'];
export function createCourier(world,graph,{clear,line,ground,pay,notify,changed,signal,unavailable=()=>false}){
  let sites=null,current=null,completed=0,lastPay=0,history=[];
  function counters(){
    if(sites)return sites;
    const cityDepots=world.kind==='state'?(world.venues||[]).filter(v=>v.type!=='gunshop'):[];
    const bases=cityDepots.length?cityDepots.map(v=>({id:v.id,name:v.name,...v.road})):
      world.places.filter(p=>['beach','cuba','hearts','port','bayside','garage','tackle','motel','gellhorn','airport','downtown'].includes(p.id));
    sites=[];
    function entranceClear(q){
      return !(world.venues||[]).some(v=>{
        if(!v.parking||!v.door||distance(q,v.road)>42)return false;
        return [v.parking,v.door,...(v.pumps||[])].some(o=>distance(o,q)<7) ||
          [0,.25,.5,.75,1].some(t=>distance(q,{x:v.road.x+t*(v.parking.x-v.road.x),z:v.road.z+t*(v.parking.z-v.road.z)})<5);
      });
    }
    const types=cityDepots.length?['receiving desk','outfitter','parcel counter']:['parcel counter'];
    for(const base of bases){
      for(let i=0;i<types.length;i++){
        const ref=graph.nearestEdge(base);if(!ref.edge)continue;
        const edge=ref.edge,dx=(edge.b.x-edge.a.x)/edge.length,dz=(edge.b.z-edge.a.z)/edge.length;
        // Extra counters use the neighborhood's roads, including the next
        // segment on short blocks. Keep every worker on solid land off traffic.
        const offset=[18,95,-110][i],hint={x:ref.point.x+dx*offset,z:ref.point.z+dz*offset};
        const next=graph.nearestEdge(hint),e=next.edge;if(!e)continue;
        const ex=(e.b.x-e.a.x)/e.length,ez=(e.b.z-e.a.z)/e.length;
        const t=(next.point.x-e.a.x)*ex+(next.point.z-e.a.z)*ez;
        let found;
        for(const shift of [0,7,-7,14,-14,24,-24]){
          const d=Math.max(2,Math.min(e.length-2,t+shift));
          const road={x:e.a.x+ex*d,z:e.a.z+ez*d};
          for(const side of [1,-1]){
            const gap=(e.w/2+2)*side;
            const p={x:road.x-ez*gap,z:road.z+ex*gap};
            if(!entranceClear(p)||!clear(p,.65)||ground(p.x,p.z)==='water'||sites.some(s=>distance(s,p)<22))continue;
            const entry={x:road.x-ez*(gap-side*1.1),z:road.z+ex*(gap-side*1.1)};
            if(!clear(entry,.45)||ground(entry.x,entry.z)==='water')continue;
            found={...p,outfitter:world.kind==='state'&&i===1,id:base.id+'-'+i,name:base.name+' '+types[i],road,a:Math.atan2(road.x-p.x,p.z-road.z)};
            break;
          }
          if(found)break;
        }
        if(found){
          const n=sites.length;
          found.actor={x:found.x,z:found.z,a:found.a,name:contacts[n%contacts.length],id:'counter-'+found.id,
            color:shirts[n%shirts.length],walk:0,pose:'phone',role:'dispatcher'};
          const lateral=[1,-1].map(sign=>({x:found.x+Math.cos(found.a)*sign*.89,z:found.z+Math.sin(found.a)*sign*.89})).find(q=>entranceClear(q)&&clear(q,.5)&&ground(q.x,q.z)!=='water');
          if(lateral)found.bin={...lateral,type:'dispatch-box',color:found.outfitter?'#b8854b':'#43847a',a:found.a};
          sites.push(found);
        }
      }
    }
    return sites;
  }
  const target=()=>current?counters().find(s=>s.id===current.stops[current.phase]):null;
  function offer(kind,player){
    const spec=dispatches[kind];if(!spec)return null;
    const ordered=counters().slice().sort((a,b)=>distance(a,player)-distance(b,player));
    if(ordered.length<=spec.drops)return null;
    const start=ordered[0],stops=[start];
    for(let i=0;i<spec.drops;i++){
      const prev=stops.at(-1);
      const pool=ordered.filter(s=>!stops.includes(s)).sort((a,b)=>distance(a,prev)-distance(b,prev));
      const choices=pool.slice(0,3);
      const finish=choices[(completed+i+Object.keys(dispatches).indexOf(kind))%choices.length];
      if(!finish)return null;
      stops.push(finish);
    }
    const meters=stops.slice(1).reduce((sum,s,i)=>sum+distance(stops[i],s),0);
    return {kind,stops:stops.map(s=>s.id),pickup:start.name,payout:spec.base+Math.min(140,Math.round(meters/28)),meters};
  }
  function start(kind,player){
    if(current)return false;const quote=offer(kind,player);if(!quote)return false;
    current={kind,stops:quote.stops,payout:quote.payout,phase:0,condition:100};changed();return true;
  }
  function locker(t){return !!(t&&unavailable(t.actor.id))}
  function handoff(player,vehicle,blocked){
    const t=target();if(!t||vehicle||blocked)return false;
    if(!locker(t))return distance(player,t)<2.9&&line(player,t);
    // The cabinet itself is solid. Reach the clear apron in front of its slot.
    const bin=t.bin||t,front={x:bin.x+Math.sin(t.a)*.71,z:bin.z-Math.cos(t.a)*.71};
    return distance(player,front)<1.65&&line(player,front);
  }
  function interact(player,vehicle,blocked){
    if(!handoff(player,vehicle,blocked))return false;
    signal('courier');const job=current,spec=dispatches[job.kind];
    job.phase++;
    if(job.phase===job.stops.length){
      const bonus=job.kind==='fragile'?Math.round(job.condition*.50):0;
      lastPay=job.payout+bonus;completed++;
      history=[{kind:job.kind,pay:lastPay},...history].slice(0,4);current=null;
      pay(lastPay);notify(spec.name+' delivered · +$'+lastPay,4);signal('reward');
    }else{notify((job.phase===1?'Collected '+spec.item:'First delivery complete')+' · '+target().name,3.5)}
    changed();return true;
  }
  function impact(power,previous=0){
    if(current?.kind==='fragile'&&current.phase>0&&power>3)current.condition=Math.max(0,current.condition-Math.max(0,power-Math.max(3,previous))*2.5);
  }
  function actors(player,time){
    const list=[];
    for(const c of counters()){
      if(distance(c,player)>150)continue;
      const active=c===target(),near=distance(c,player)<9;
      const p=c.actor;p.a=near?Math.atan2(player.x-p.x,p.z-player.z):c.a;
      p.pose=active&&near?'wave':Math.sin(time*.10+p.x)>.2?'phone':'watch';
      p.carryParcel=active&&current.phase===0;list.push(p);
    }
    return list;
  }
  function restore(data){
    current=null;completed=Math.max(0,Math.floor(data?.completed)||0);lastPay=Math.max(0,Math.floor(data?.lastPay)||0);
    history=(Array.isArray(data?.history)?data.history:[]).filter(h=>dispatches[h?.kind]&&Number.isFinite(h.pay)).slice(0,4);
    const c=data?.current,spec=dispatches[c?.kind];
    if(!spec||!Array.isArray(c.stops)||c.stops.length!==spec.drops+1||!Number.isInteger(c.phase)||c.phase<0||c.phase>=c.stops.length||
       !Number.isFinite(c.payout)||!c.stops.every(id=>counters().some(s=>s.id===id)))return;
    current={kind:c.kind,stops:[...c.stops],phase:c.phase,payout:Math.max(0,c.payout),condition:Number.isFinite(c.condition)?Math.max(0,Math.min(100,c.condition)):100};
  }
  function counterAt(player){return counters().find(c=>!unavailable(c.actor.id)&&distance(c,player)<2.9&&line(player,c))}
  function outfitter(player){return counters().reduce((best,c)=>c.outfitter&&!unavailable(c.actor.id)&&(!best||distance(c,player)<distance(best,player))?c:best,null)}
  function items(player){return counters().filter(c=>c.bin&&distance(player,c)<185).map(c=>c.bin)}
  function addCounters(add){
    for(const s of counters())if(s.bin)add({...s.bin,w:.76,d:.58,h:1.16});
  }
  return {outfitter,counterAt,items,addCounters,offer,start,handoff,interact,impact,actors,restore,cancel(){current=null},snapshot:()=>({completed,lastPay,history,current}),
    get active(){return !!current},get target(){return target()},get title(){return dispatches[current?.kind]?.name},
    get carrying(){return !!current?.phase},get history(){return history},get completed(){return completed},
    get label(){if(locker(target()))return current?.phase?'Leave parcel in locker':'Collect from locker';return current?.phase?'Hand over parcel':'Collect parcel'},
    get objective(){if(!current)return '';const t=target(),spec=dispatches[current.kind];
      const instruction=current.phase?'Deliver the '+spec.item+' to ':'Collect the '+spec.item+' from ';
      const person=locker(t)?'the parcel locker':t.actor.name;
      return instruction+person+' at '+t.name+'.'+(current.kind==='fragile'&&current.phase?' Condition '+Math.round(current.condition)+'%.':'')}
  };
}

// Folded steel cabinet, sloping lid, recessed slot, tray and a parcel label.
const boxMeshes=new Map();
export function dispatchBoxMesh(color){
  if(boxMeshes.has(color))return boxMeshes.get(color);
  const faces=[];
  function panel(c,...points){faces.push({color:c,points})}
  const section=(y,w,front,back,lift=0)=>[[-w,y,front],[w,y,front],[w,y+lift,back],[-w,y+lift,back]];
  const rings=[section(.03,.29,-.22,.22),section(.12,.35,-.26,.26),section(.91,.35,-.26,.26),section(1.04,.38,-.29,.29,.12)];
  for(let i=1;i<rings.length;i++)for(let k=0;k<4;k++){
    const j=(k+1)%4;panel(i===1?'#444e4b':color,rings[i-1][k],rings[i][k],rings[i][j],rings[i-1][j]);
  }
  panel('#d8d0ad',...rings[3].slice().reverse());
  const plate=(x,y,w,h,z,c)=>panel(c,[x-w,y,z],[x-w,y+h,z],[x+w,y+h,z],[x+w,y,z]);
  plate(0,.70,.26,.075,-.265,'#253337');plate(0,.68,.27,.024,-.28,'#c9baa0');
  plate(-.09,.37,.12,.17,-.265,'#f4dcad');plate(-.09,.45,.078,.016,-.268,'#556465');
  for(const y of [.24,.29])plate(.19,y,.07,.015,-.265,'#364947');
  boxMeshes.set(color,faces);return faces;
}
