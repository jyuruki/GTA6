// The stations sit just downstream of three existing beach crossings.
// Dimensions here come from the same model as the planks and handrails.
import library from './studio-watch.js';

const {deck,depth,lane,run,drop}=library.PatrolDeck.meta;
const {center,half}=library.PatrolHut.meta;
const tip=deck+run;
const pitch=x=>drop*Math.max(0,Math.min(1,(x-deck)/run));
const angle=(shore,z)=>-Math.atan((shore.waterline(z+5)-shore.waterline(z-5))*.1);
const local=(p,u,v)=>({x:p.x+p.c*u-p.s*v,z:p.z+p.s*u+p.c*v});
const base=(x,z,a)=>({x,z,a,c:Math.cos(a),s:Math.sin(a)});
const courses=[
  {id:'shallows',name:'The Shallows',path:1,tower:34,z:20,
   waypoints:[[8,0],[21,0,1],[8,0]]},
  {id:'elbow',name:'The Elbow',path:3,tower:315,z:303.55,
   waypoints:[[9,0],[22,0],[36,0,1],[34,18,1],[21,12],[9,0]]},
  {id:'south',name:'South Circuit',path:6,tower:602,z:589.2,
   waypoints:[[9,0],[28,0],[53,0,1],[63,-26],[55,-51,1],[31,-53,1],[22,-30],[20,-12],[9,0]]}
];

// mark is a paired gate. At a dog-leg the tall chevron cans are wider
// apart, giving the body room to finish a stroke before changing course.
function layoutCourse(club,shore,add,solid){
  const {z}=club,x=shore.waterline(z);
  const start=base(x-4.86,z,0);
  const gates=[],placed=new Map();
  let last=start,total=0;
  function mark(p,r,kind){
    const {x,z,a}=p;
    total+=Math.hypot(x-last.x,z-last.z);
    gates.push({x,z,r,kind,a,distance:total});
    last=p;
    const id=x+'/'+z;
    if(placed.has(id))return;
    placed.set(id,p);
    for(const side of [-1,1]){
      const q=local(p,0,r*side);
      if(kind==='beach'){
        const y=shore.height(q.x,q.z);
        add('StartSail',q,y,side>0?0:Math.PI);
        solid({...q,baseY:y,r:.067,h:2.79});
      }else{
        const buoy=add(kind==='turn'?'TurnBuoy':'SprintBuoy',q,-.62,a);
        buoy.wave=.697*q.x+.754*q.z;
        solid({...q,baseY:-.78,r:kind==='turn'?.437:.306,h:kind==='turn'?1.59:.92});
      }
    }
  }
  mark(start,3.83,'beach');
  for(const [k,[u,v,turn]] of club.waypoints.entries()){
    const incoming=Math.atan2(z+v-last.z,x+u-last.x);
    const [m,n]=club.waypoints[k+1]||[start.x-x,0];
    const outgoing=Math.atan2(n-v,m-u);
    // A gate across the incoming segment alone can put a buoy in
    // the next leg. Bisect the bend except on a full reversal.
    const bend=Math.atan2(Math.sin(outgoing-incoming),Math.cos(outgoing-incoming));
    const a=incoming+(Math.abs(bend)>2.931?0:bend*.5);
    mark(base(x+u,z+v,a),turn?4.17:3.83,turn?'turn':'gate');
  }
  mark(start,3.83,'beach');
  // A short row of training floats leads both swimmers through the surf.
  for(let u=1.52;u<=6.7;u+=1.674)for(const side of [-1,1]){
    const q={x:x+u,z:z+3.83*side};
    if(shore.waterline(q.z)>q.x-.53)continue;
    add('SwimFloat',q,-.62,0).wave=.81*u+.753*side;
  }
  const apron=local(start,-1.9,0);
  return {start,apron:{...apron,a:Math.PI/2},gates,distance:total};
}

export function buildWatch(shore,solids){
  const sites=[],groups=[],lights=[],stations=[],contacts=[];
  const add=(name,p,y,a=0)=>{
    const part={x:p.x,z:p.z,y,a,name};
    sites.push(part);
    return part;
  };
  const solid=item=>solids.push(item);
  const group=(first,x,z,r)=>groups.push({first,end:sites.length,x,z,r});
  function contact(p,a,w,d,strength){
    contacts.push({...base(p.x,p.z,a),w,d,strength});
  }
  for(const [j,q] of courses.entries()){
    const z=q.tower,x=shore.waterline(z)-17.88,a=angle(shore,z);
    const p=base(x,z,a);
    const at=(u,v=0)=>local(p,u,v);
    const sample=v=>{const f=at(tip,v);return shore.height(f.x,f.z)};
    // Leave the last 28 mm buried so the toe never stands clear of
    // the sand, even where it changes slope across one timber.
    const y=Math.min(sample(-lane),sample(0),sample(lane))+drop-.028;
    const first=sites.length;
    add('PatrolDeck',p,y,a);
    add('PatrolHut',p,y,a);
    add('WatchNumber'+(j+1),p,y,a);
    const [u,h,v]=library.BeachPennant.meta.socket;
    add('BeachPennant',at(u,v),y+h,a).sway=j*1.375;
    const rail=(u,v,w,d,top,foot=-1.58)=>solid({...at(u,v),w,d,a,h:top-foot,baseY:y+foot});
    rail(center+.176,0,2*(half[0]+.295),half[1]*2+.139,2.91);
    rail(-deck+.08,0,.166,depth*2,1.104);
    for(const side of [-1,1]){
      rail(0,side*(depth-.077),deck*2,.162,1.104);
      rail(deck-.078,side*(depth+lane)*.5,.172,depth-lane+.196,1.104);
      for(let k=0;k<run;k++){
        const u=deck+k+.43;
        rail(u,side*(lane-.063),1.024,.149,1.145-pitch(u-.5));
      }
      lights.push({...at(.755,1.43*side),y:y+1.964,family:8});
    }
    contact(p,a,3.954,4.597,.961);
    for(let k=0;k<8;k++)contact(at(deck+k+.5),a,1.23,1.631,.46+k*.014);
    group(first,x,z,12);
    const entry=at(1.466),marks=sites.length;
    stations.push({...p,y,number:j+1,id:q.id,name:q.name,path:q.path,
      counter:{...entry,y,a:-Math.PI*.5+a},toe:at(tip+.642),
      ...layoutCourse(q,shore,add,solid)});
    group(marks,x,z,92);
  }
  // A small local seed keeps chairs and the pedestrian corridors in
  // the same places when unrelated parts of the city change.
  let seed=11491;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const occupied=[];
  const row=(z,inset,j)=>{
    const x=shore.waterline(z)-inset;
    // Keep the full width of each winding access path clear.
    for(const k of shore.crossings.keys()){
      if(Math.abs(shore.crossing(k,x-shore.promenade(z)).z-z)<6.5)return;
    }
    if(stations.some(p=>Math.abs(p.z-z)<5.61||Math.abs(p.start.z-z)<6.44))return;
    if(occupied.some(p=>Math.hypot(x-p.x,z-p.z)<4.67))return;
    const p=base(x,z,angle(shore,z)+.482*rand()-.241);
    const first=sites.length;
    const ground=t=>shore.height(t.x,t.z);
    const alternate=j%3===1;
    const foot=ground(p);
    if(foot==null||foot<-.473)return;
    occupied.push(p);
    add(alternate?'SunsetShade':'BeachShade',p,foot,p.a);
    solid({x,z,r:.071,h:2.46,baseY:foot});
    contact(p,p.a,1.693,1.681,.44);
    for(const side of [-1,1]){
      const pt=local(p,rand()*.4-.297,side*(.78+rand()*.165));
      const a=p.a+side*(.11+.206*rand());
      const y=ground(pt);
      add(alternate?'BlueSling':'BeachSling',pt,y,a);
      solid({...pt,a,w:1.819,d:.785,h:1.019,baseY:y});
      contact(pt,a,1.367,.637,.929);
    }
    if(j%4!==1){
      const pt=local(p,.576+.209*rand(),.032);
      const y=ground(pt);
      add('SodaChest',pt,y,p.a);
      solid({...pt,w:.439,d:.67,h:.569,baseY:y,a:p.a});
      contact(pt,p.a,.454,.548,.868);
    }
    group(first,x,z,3.416);
  };
  for(let i=0,z=shore.top+38;z<shore.bottom-34;i++,z+=10.08+rand()*12.48){
    row(z,7.96+rand()*11.3,i);
    if(rand()<.416)row(z+3.51+rand()*3,13.88+rand()*9.54,2*i+1);
  }
  function support(x,z){
    if(x<5825||x>5893||z<24||z>609)return;
    for(const p of stations){
      if(Math.abs(z-p.z)>10||Math.abs(x-p.x)>11)continue;
      const dx=x-p.x,dz=z-p.z;
      const u=dx*p.c+dz*p.s,v=dz*p.c-dx*p.s;
      if(u>=-deck&&u<=tip&&Math.abs(v)<=(u>deck?lane:depth)){
        const h=p.y-pitch(u);
        if(u<tip-1||h>shore.height(x,z))return h;
      }
    }
  }
  return {sites,groups,lights,stations,support,contacts};
}

// The eastern half of the sand contact texture uses the unused alpha
// channel. Marks live on the actual sand samples, including under a
// tilted chair or crossing a triangle boundary at the ramp's foot.
const shadows=new WeakMap();
export function watchField(watch,scale=2){
  if(scale===2&&shadows.has(watch))return shadows.get(watch);
  const width=128*scale,height=1024*scale,map=new Uint8Array(width*height);
  for(const {x,z,c,s,w,d,strength} of watch.contacts){
    const a=(x-5800)*scale-.5,b=(z+128)*scale-.5;
    const u=Math.max(1.25,w*scale),v=Math.max(1.25,d*scale),reach=Math.max(u,v);
    for(let j=Math.ceil(b-reach);j<=b+reach;j++){
      if(j<0||j>=height)continue;
      for(let i=Math.ceil(a-reach);i<=a+reach;i++){
        if(i<0||i>=width)continue;
        const t=(c*(i-a)+s*(j-b))/u,r=(c*(j-b)-s*(i-a))/v;
        const amount=1-t*t-r*r;
        if(amount>0){
          const k=j*width+i;
          map[k]+=Math.round((255-map[k])*strength*amount*amount);
        }
      }
    }
  }
  const field={width,height,map};
  if(scale===2)shadows.set(watch,field);
  return field;
}

export function watchShade(watch,x,z){
  if(!watch||x<5801||x>5927||z< -116||z>792)return 0;
  const {map,width}=shadows.get(watch)||watchField(watch);
  const u=2*(x-5800)-.5,v=2*(z+128)-.5;
  const i=u|0,j=v|0,h=u-i,k=i+j*width,b=k+width;
  const a0=map[k]+h*(map[k+1]-map[k]),a1=map[b]+h*(map[b+1]-map[b]);
  return (a0+(a1-a0)*(v-j))/255;
}
