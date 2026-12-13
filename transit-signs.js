import {breezeLayout} from './breeze-model.js';
import {portPoint} from './island-line.js';
import {archStation} from './island-sites.js';
import {transitClock} from './transit.js';
import {lettering} from './guide-lettering.js';
import {placeInCoach,coachOf,coachSurface} from './coach-light.js';
import {coachPoint} from './transit-cabin.js';

const short={airport:'AIRPORT',washington:'WASHINGTON',hearts:'HEARTS ISL',tisha:'FLEA MKT'};
const title=stop=>short[stop.id]||stop.name.toUpperCase();
const amber='#ffbb57',white='#f9efd8',mint='#84ffc2';
const cache=new Map();
function layout(label,text,size,align,x,y,col){
  const units=Array.from(text).reduce((n,ch)=>n+(ch===' '?3.4:6),-1);
  const left=x-align*size*units;
  lettering((l,b,r,t)=>label.push([l,b,r,t,col]),text,left,y+size*3.5,size,col,0);
}
function glyphs(key,generate){
  if(cache.has(key))return cache.get(key);
  const rects=[];
  generate(rects);
  if(cache.size>=96)cache.delete(cache.keys().next().value);
  cache.set(key,rects);
  return rects;
}

// Draw the same pixels on the vehicle display, street sign and Canvas
// fallback. Only the model transform changes as an approaching bus moves.
export function signFaces(sign,quad,tri){
  if(sign.chart){
    for(const [points,col] of sign.chart.faces){
      const [a,b,c,d]=points;
      if(d)quad(a,b,c,d,col,4);
      else if(tri)tri(a,b,c,col,4);
      else quad(a,b,b.map((q,i)=>(q+c[i])*.5),c,col,4);
    }
    return;
  }
  if(sign.key.startsWith('breeze/')){
    quad([-.237,-.092,-.006],[.394,-.092,-.006],[.394,.092,-.006],[-.237,.092,-.006],'#14334a',0);
  }
  for(const [l,b,r,t,col] of sign.rects)quad([l,b,0],[r,b,0],[r,t,0],[l,t,0],col,4);
}
export function projectSign(sign,draw){
  const c=Math.cos(sign.a),s=Math.sin(sign.a);
  const cabin=coachOf(sign);
  const at=([x,y,z])=>coachSurface(cabin,[sign.x+x*c-z*s,sign.y+y,sign.z+x*s+z*c]);
  signFaces(sign,(a,b,c,d,col,mat)=>draw([at(a),at(b),at(c),at(d)],col,mat),
    (a,b,c,col,mat)=>draw([at(a),at(b),at(c)],col,mat));
}
export function transitDisplays(transit,eye,units){
  const signs=[],time=transit.now;
  function add(x,y,z,a,key,generate,range,unit){
    const u=eye.x-x,v=eye.z-z;
    if(v*Math.cos(a)-u*Math.sin(a)<=.025||u*u+v*v+(eye.y-y)**2>range*range)return;
    const sign={x,y,z,a,key,rects:glyphs(key,generate)};
    if(key.startsWith('quay/'))sign.radius=2.29;
    signs.push(unit?placeInCoach(sign,unit):sign);
    return sign;
  }
  for(const p of transit.table.ports||[]){
    if(Math.abs(eye.z-p.z)>48||Math.abs(eye.x-p.x)>305)continue;
    const [{service,leave,boarding}]=transit.table.departures(p.id,time);
    const dest=title(service.calls[1].stop);
    const when=boarding?'BOARDING':'SAILS '+transitClock(leave);
    const place=title(p);
    for(const s of [-1,1]){
      const sign=portPoint(p,archStation+s*.273,0);
      const to=s>0?dest:place,line=s>0?when:'ISLAND LINE';
      add(sign.x,3.83,sign.z,p.a-s*Math.PI/2,'quay/'+to+'/'+line,rects=>{
        layout(rects,to,Math.min(.041,.651/to.length),.5,0,.162,white);
        layout(rects,line,.036,.5,0,-.164,boarding&&s>0?mint:amber);
      },42);
    }
    if(p.shelter){
      const {x,z}=p.shelter;
      add(x+p.dz*1.108,1.73,z-p.dx*1.108,p.a,'quay/shelter/'+place+'/'+when,rects=>{
        layout(rects,place,Math.min(.041,.627/place.length),.5,0,.295,mint);
        layout(rects,'ISLAND LINE',.043,.5,0,-.05,white);
        layout(rects,when,.031,.5,0,-.389,amber);
      },43);
    }
  }
  for(const p of transit.table.breeze?.local||[]){
    if(Math.abs(eye.x-p.x)>17||Math.abs(eye.z-p.z)>17)continue;
    const s=p.shelter;
    if(p.trail){
      const q=coachPoint({...s,a:p.a},.168,-.716);
      const sheet=add(q.x,s.y+1.408,q.z,p.a+Math.PI/2,'trail/'+p.code,()=>{},13);
      if(sheet)sheet.chart=transit.table.breeze.chart(p);
      continue;
    }
    const sign=coachPoint({...s,a:p.a},.503,-1.59);
    add(sign.x,s.y+1.929,sign.z,p.a+Math.PI/2,'breeze/'+p.code,rects=>{
      layout(rects,'BREEZE',.0089,0,-.189,0,mint);
      layout(rects,p.code,.00917,1,.362,0,white);
    },15);
  }
  for(const p of transit.table.stops){
    if(Math.abs(eye.x-p.x)>22||Math.abs(eye.z-p.z)>22)continue;
    const rows=transit.table.departures(p.id,time).slice(0,4).map(({service:s,leave,boarding})=>[
      s.line,title(s.calls.at(-1).stop),boarding?'NOW':String(Math.ceil(leave-time))
    ]);
    add(p.x+p.dx*2.49+p.dz*.158,2.344,p.z+p.dz*2.49-p.dx*.158,
      Math.atan2(p.dz,p.dx)+Math.PI,'stop/'+rows.join('/'),rects=>{
        for(const [i,[line,to,when]] of rows.entries()){
          const y=-.189*i;
          layout(rects,line,.017,0,-.642,y,white);
          layout(rects,to,.01245,0,-.476,y,when==='NOW'?mint:amber);
          layout(rects,when,.01441,1,.655,y,when==='NOW'?mint:white);
        }
      },17);
  }
  for(const v of units){
    if((v.x-eye.x)**2+(v.z-eye.z)**2>41**2)continue;
    if(v.shuttle){
      const to=v.waiting?v.here:v.next;
      const text=(v.waiting?'AT ':'NEXT ')+(to.local?to.code+' '+to.name.slice(7).toUpperCase():title(to));
      const [u,y,z]=breezeLayout.display,q=coachPoint(v,u,z);
      add(q.x,v.y+y,q.z,v.a,'inside/'+text,rects=>{
        layout(rects,text,Math.min(.015,.249/text.length),.5,0,0,v.waiting?mint:amber);
      },9,v);
      continue;
    }
    const s=transit.table.services.find(s=>s.id===v.id);
    if(!s||!v.here)continue;
    const rail=v.kind==='rail',head=s.line+'  '+title(s.calls.at(-1).stop);
    function display(end,z,h,text,size,range,inside){
      const center=coachPoint(v,0,z*end);
      const yaw=v.a+((end>0)!==inside?0:Math.PI);
      add(center.x,v.y+h,center.z,yaw,text+'/'+size+'/'+inside+'/'+v.waiting,
        rects=>layout(rects,text,size,.5,0,0,inside&&v.waiting?mint:amber),range,v);
    }
    const nose=rail?5.322:4.716,top=rail?2.823:2.543;
    display(-1,nose,top,head,.022,34,false);
    display(1,nose,top,s.line,.031,22,false);
    const next=(v.waiting?'AT ':'NEXT ')+title(v.waiting?v.here:v.next||v.here);
    if(rail){
      for(const end of [-1,1])display(end,3.695,2.506,next,.0181,10,true);
    }else display(-1,2.749,2.423,next,.0138,9,true);
  }
  return signs;
}
