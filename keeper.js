import {subject} from './keeper-lines.js';

// All three marks are derived from placed scenery. A change to the
// landing, cottage or hotel moves its bearing with it.
const range=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const degree=Math.PI/180,wide=Math.tan(27*degree);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const scale=(power,aspect)=>2*Math.atan(wide/(power*Math.min(1,aspect)))/degree;
const yawTo=(p,q)=>Math.atan2(q.x-p.x,p.z-q.z);
export const powers=[2,4,8,12,16,24];
export const name='Pearl James';

function locate(w){
  const k=w.lantern;
  const eye={...k.lookout,y:k.scope.y+k.scope.axis};
  const roof={...k.house,y:k.ground(k.house.x,k.house.z)+4.902};
  const target=[roof,{...w.islandLine.ward,y:2.84},{...w.oceanHotel.door,y:7.03}];
  const marks=subject.map((info,i)=>{
    const q=target[i],d=range(eye,q);
    return {...info,index:i,range:d,point:q,yaw:yawTo(eye,q),pitch:Math.atan2(q.y-eye.y,d)};
  });
  return {eye,marks};
}

export function createOptics(book){
  const {marks,eye}=book;
  let index=marks.findIndex(p=>!book.has(p)),power=0;
  if(index<0)index=0;
  let yaw=-Math.PI*.51,pitch=-.066;
  function turn(dx,dy){
    // West-facing sector. Positive dx looks right, positive dy up.
    yaw=clamp(yaw+dx,-2.645,-.663);
    pitch=clamp(pitch+dy,-.782,.265);
  }
  function camera(aspect){
    const fov=scale(powers[power],aspect);
    const d=32,ground=d*Math.cos(pitch);
    return {...eye,tx:eye.x+ground*Math.sin(yaw),ty:eye.y+d*Math.sin(pitch),tz:eye.z-ground*Math.cos(yaw),
      fov,optics:true,spyglass:wide/Math.tan(fov*degree*.5)};
  }
  function center(){
    yaw=marks[index].yaw;pitch=marks[index].pitch;
  }
  function read(){
    const q=marks[index],dx=q.yaw-yaw,dy=q.pitch-pitch,d=Math.hypot(Math.cos(pitch)*dx,dy);
    const ready=book.aligned(q,yaw,pitch,powers[power]);
    return {q,dx,dy,ready,seen:book.has(q),power:powers[power],angle:Math.atan2(-dy,dx),
      bearing:((yaw/degree+360)%360),pitch:pitch/degree,
      radius:Math.tan(Math.min(1,d))*powers[power]/wide};
  }
  return {camera,turn,center,read,
    pan(x,y){turn(x*wide/powers[power],y*wide/powers[power])},
    zoom(steps){power=clamp(power+Math.sign(steps),0,powers.length-1)},
    select(i){index=(i+marks.length)%marks.length},
    next(){
      for(let n=1;n<=marks.length;n++){
        const k=(index+n)%marks.length;
        if(!book.has(marks[k])){index=k;return}
      }
      index=(index+1)%marks.length;
    },
    mark(){return book.observe(marks[index],yaw,pitch,powers[power])}
  };
}

export function createKeeper(w,state,actions){
  const key=w.lantern,site=key&&locate(w);
  const door=key&&{x:key.house.x-.642,z:key.house.z+6.665};
  // Keep the route on foot. Snapping to the nearest road here would
  // send the player straight across the channel to the mainland.
  const path=key?[key.port,...key.path].map(({x,z})=>({x,z,h:w.walkHeightAt(x,z)})):[];
  function closest(p){
    const h=w.walkHeightAt(p.x,p.z);
    let cost=Infinity,index=0;
    for(const [i,q] of path.entries()){
      const d=(p.x-q.x)**2+(p.z-q.z)**2+(q.h-h)**2;
      if(d<cost){cost=d;index=i}
    }
    return index;
  }
  const visits=key?{
    landing:[0,'Lantern Key · Ferry landing'],
    cottage:[closest(door),'Lantern Key · Meet Pearl'],
    gallery:[path.length-1,'Lantern Key · Telescope']
  }:null;
  function goal(id){
    if(!visits||!Object.hasOwn(visits,id))return null;
    const [i,name]=visits[id];
    return {x:path[i].x,z:path[i].z,id:'island-'+id,walkUp:true,island:id,name,color:'#91efdc'};
  }
  function trail(id){
    if(!visits||!Object.hasOwn(visits,id))return [];
    const origin=state.player,from=closest(origin),[to]=visits[id];
    const steps=to<from?path.slice(to,from+1).reverse():path.slice(from,to+1);
    if(steps.length>1&&range(steps[0],origin)<.42)steps.shift();
    return [origin,...steps];
  }
  const entries=new Set();
  let signature='',met=false;
  function snapshot(){
    return {met,found:Array.from(entries),signature};
  }
  function restore(data){
    entries.clear();lastTurn=-Infinity;visitor=false;
    for(const q of site?.marks||[])if(Array.isArray(data?.found)&&data.found.includes(q.id))entries.add(q.id);
    signature=entries.size===subject.length&&['hand','keep'].includes(data?.signature)?data.signature:'';
    met=!!signature||data?.met===true;
  }
  function where(){
    const p=state.player;
    if(!key||!key.near(p.x,p.z)||state.vehicle||!actions.available())return '';
    if(range(p,door)<3.12)return 'porch';
    if(range(p,key.viewer)<1.685&&w.walkHeightAt(p.x,p.z)>key.stair.rim-.186)return 'gallery';
    return '';
  }
  function aligned(q,yaw,pitch,power){
    if(!site?.marks.includes(q)||!powers.includes(power)||power<q.power)return false;
    // At low power a distant mast is smaller than a crosshair. Require
    // both the minimum resolving power and a centre within the ring.
    return Math.hypot(Math.cos(pitch)*(q.yaw-yaw),q.pitch-pitch)<=.173*wide/power;
  }
  function observe(q,yaw,pitch,power){
    if(where()!=='gallery'||!aligned(q,yaw,pitch,power)||entries.has(q.id))return false;
    entries.add(q.id);actions.save();
    return true;
  }
  function meet(){
    if(where()!=='porch')return false;
    if(!met){met=true;actions.save()}
    return true;
  }
  function finish(choice){
    if(!met||signature||where()!=='porch'||entries.size!==subject.length||!['hand','keep'].includes(choice))return false;
    signature=choice;actions.pay(75);actions.save();return true;
  }
  let facing=0,lastTurn=-Infinity,visitor=false;
  function actor(){
    if(!door||Math.abs(door.x-state.player.x)>77||Math.abs(door.z-state.player.z)>77)return null;
    const t=state.time,d=range(door,state.player),wet=state.weather?.rain>.23;
    const dt=t-lastTurn;
    visitor=d<(visitor&&dt>=0&&dt<.72?5.32:4.75);
    // Follow the visitor, check the lantern or listen for the next boat.
    // Turn along the shorter arc, even as the visitor crosses due south.
    const target=visitor?(d>.26||dt>.72?yawTo(door,state.player):facing):
      wet?-.91:Math.PI-.39*Math.sin(t*.231)-.48*Math.sin(t*.397);
    const angle=Math.atan2(Math.sin(target-facing),Math.cos(target-facing));
    if(dt<0||dt>.72)facing=target;
    else if(dt)facing+=clamp(angle*(1-Math.exp(-8*dt)),-3.47*dt,3.47*dt);
    lastTurn=t;
    const y=w.walkHeightAt(door.x,door.z)-w.heightAt(door.x,door.z);
    return {...door,y,a:facing,role:'principal',company:'Pearl',id:'keeper/pearl',name,
      color:'#32727a',pose:visitor?'watch':wet?'phone':t%25<8?'counter':'watch',speed:0,walk:0};
  }
  return {...site,door,where,meet,observe,aligned,finish,actor,snapshot,restore,goal,trail,
    get local(){return !!key&&range(state.player,key)<145},
    get met(){return met},get signature(){return signature},get complete(){return !!signature},
    get count(){return entries.size},has:q=>entries.has(q.id),
    get label(){
      const zone=where();
      return zone==='porch'?'Talk to Pearl':zone==='gallery'?'Use telescope':'';
    }
  };
}
