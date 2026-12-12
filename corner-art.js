import library from './studio-corners.js';
import {studioMesh} from './studio-mesh.js';
import {posePoint,terrierMotion} from './terrier-motion.js';
import {tint} from './human-appearance.js';
import {cornerTints} from './corner-script.js';
import {sportHand} from './sport-art.js';
import {gap,heading,spot,printAt,station,drumAt,playerAt,hoopAt,benchAt,bagFlight,colorAt,cakeGates} from './corner-games.js';

const copies=['Afterglow','CloudSail','SugarPines'];
const shades=new Map();
function color(base,part,face){
  if(!part.occlusion)return base;
  if(face.shade===undefined){
    const sum=face.ids.reduce((n,k)=>n+part.occlusion[k],0);
    face.shade=Math.round(sum/face.ids.length);
  }
  const q=face.shade;
  if(!q)return base;
  const key=base+q;
  if(!shades.has(key))shades.set(key,tint(base,1-q/37.5));
  return shades.get(key);
}
export function guideRing(p,tri){
  const y=p.floor+.082,r=p.r||.77,co=p.tag||'#6be7c8';
  const at=(j,k)=>[p.x+k*Math.cos(j*Math.PI/16),y,p.z+k*Math.sin(j*Math.PI/16)];
  for(let i=0;i<32;i++){
    const a=at(i,r),b=at(i+1,r),c=at(i+1,r-.075),d=at(i,r-.075);
    tri(a,c,b,co,4);tri(a,d,c,co,4);
  }
}
export function cornerMesh(p,tri,low=false,local=false){
  if(p.name==='Ring'){guideRing(p,tri);return}
  const name=p.name==='Pebble'&&low?'PebbleLo':p.name,source=library[name];
  const turns=p.dog&&terrierMotion(source.meta,p.dog,p.time);
  const c=Math.cos(p.a||0),s=Math.sin(p.a||0),floor=p.floor+(p.y||0);
  for(const part of studioMesh(source)){
    const m=turns&&turns[part.bone];
    const lean=(p.lean||0)*(1+part.bone*.8);
    const l=Math.cos(lean),k=Math.sin(lean);
    const pts=local?part.vertices:part.vertices.map(v=>{
      const [u,y,z]=m?posePoint(m,v):v;
      const x=u*l-y*k;
      return [p.x+c*x-s*z,floor+u*k+y*l,p.z+c*z+s*x];
    });
    for(const face of part.faces){
      const {slot,ids}=face;
      const base=slot==='tag'&&p.tag?p.tag:slot==='light'?p.on?p.tag:'#ac9273':source.palette[slot]||slot;
      const co=color(base,part,face);
      const mat=slot==='metal'||slot==='gold'?1:slot==='light'&&p.on?4:0;
      tri(pts[ids[0]],pts[ids[1]],pts[ids[2]],co,mat);
      if(ids.length===4)tri(pts[ids[0]],pts[ids[2]],pts[ids[3]],co,mat);
    }
  }
}
export function cornerProps(d,p,hero,time,ground,goal){
  const items=[];
  const site=d.site,angle=heading(site,spot(site,1)),live=d.mode==='live';
  function add(name,q,extras={}){
    items.push({type:'corner-object',name,x:q.x,z:q.z,floor:ground(q.x,q.z)||0,
      a:q.a??angle,y:q.y||0,lean:q.lean||0,moving:!!q.lean,...extras});
  }
  switch(d.id){
    case 'pebble':{
      const dog=d.dog||{...spot(site,13.3,-.46),a:angle+Math.PI};
      const close=gap(p,dog)<2;
      if(live&&hero&&close&&Math.abs(p.speed)<.4){
        const k=d.step?Math.max(0,1-(d.run-(d.metAt??-1))/.58):Math.min(1,d.trust*2.2);
        if(k>0)Object.assign(hero,{a:heading(hero,dog)-.26*k,walk:0,speed:0,pose:'idle',dogPat:k*k*(3-2*k)});
      }
      add('Pebble',dog,{dog:{...dog,attention:d.step||close?.96:.23,sniff:!d.step&&close?.34:0},
        moving:true,time});
      break;
    }
    case 'prints':
      for(let i=0;i<3;i++)if(!d.marks?.includes(i))add(copies[i],printAt({...d,run:d.run??d.age},i));
      break;
    case 'lights':case 'baggage':
      for(let i=0;i<3;i++){
        const light=d.id==='lights',on=d.marks?.includes(i);
        if(!light&&on)continue;
        add(light?'Lantern':'Weekend',station(d,i),{tag:cornerTints[colorAt(d,i)],on:!!on,a:angle-1.44});
      }
      break;
    case 'drums':
      add('Conga',drumAt(d));add('Conga',spot(site,2.10,.53));
      if(hero&&live&&gap(hero,playerAt(d))<1.68&&Math.abs(p.speed)<.6){
        Object.assign(hero,playerAt(d),{a:angle,walk:0,pose:'percussion',beat:(d.run-(d.start||0))*Math.PI*2/.89,
          drumHand:Number.isFinite(d.start)?d.slot%2===0?-1:1:0,sinceHit:d.run-(d.struck??-1)});
      }
      break;
    case 'relay':
      for(const t of [.8,4.1,9.4,15.8])for(const r of [-1.27,1.27]){
        add('CourseFlag',spot(site,t,r),{a:angle+(r>0?0:Math.PI),tag:t===15.8?'#fab55a':'#44dbb7'});
      }
      break;
    case 'icing':{
      const cart=benchAt(d),table=spot(site,1.28,.89);
      add('PastryCart',cart,{a:angle+Math.PI});
      add('GardenTable',table);
      const delivered=d.mode==='return'||d.mode==='paid';
      if(!d.holding)add('Cake',delivered?table:cart,{y:delivered?.784:.847});
      else if(hero){
        hero.pose='cake';
        const left=sportHand(hero,time,-1),right=sportHand(hero,time);
        add('Cake',{x:(left.x+right.x)/2,y:(left.y+right.y)/2+.023,z:(left.z+right.z)/2},
          {a:hero.a,moving:true,lean:.063*d.tilt*Math.sin(9*time)});
      }
      for(const [i,t] of cakeGates.entries())add('Cone',spot(site,t,i%2?-.4:.4),{tag:i<d.step?'#63cfa4':'#ff7143'});
      break;
    }
    case 'toss':{
      add('PitchBoard',hoopAt(d));
      for(const b of d.bags||[])add('Beanbag',b,{tag:b.tag});
      const flight=bagFlight(d),age=d.throw?d.run-d.throw.at:0;
      const atLine=hero&&live&&gap(hero,playerAt(d))<=1.68&&Math.abs(p.speed)<.6;
      if(atLine){
        hero.pose='underhand';hero.a=angle;hero.throwT=Math.min(1,age/.8);
      }
      if(atLine&&age<.16){
        add('Beanbag',sportHand(hero,time),{tag:cornerTints[d.step],a:angle,moving:true});
      }else if(flight)add('Beanbag',flight,{moving:true,tag:cornerTints[d.step]});
      else if(d.mode==='offer'){
        for(let i=0;i<3;i++)add('Beanbag',spot(site,1.35,.49-i*.23),{y:.045,tag:cornerTints[i]});
      }
      break;
    }
  }
  if(goal&&!(live&&d.id==='pebble'&&hero?.dogPat)&&!(live&&['toss','drums'].includes(d.id)&&gap(p,playerAt(d))<=1.68)&&!(d.mode==='live'&&d.step&&d.id==='pebble'&&goal.target===d.dog&&gap(d.dog,p)<1))
    add('Ring',goal.target,{moving:true,r:d.id==='relay'&&live?1.03:.73,tag:goal.color});
  return items;
}
export function stageCorner(frame,s,world,scene,aspect=1.78){
  if(!s.encounters.visible||(!scene?.corner&&scene)||s.sports.active||s.transit.active||s.airline.active)return;
  const d=s.encounters.current,live=d.mode==='live'&&!scene;
  const i=frame.people.findIndex(p=>p.lead===s.protagonist);
  const hero=i>=0?{...frame.people[i]}:null;
  const props=cornerProps(d,s.player,hero,frame.time,world.walkHeightAt||world.heightAt||(()=>0),scene?null:s.encounters.task());
  if(i>=0)frame.people[i]=hero;
  frame.items=frame.items.concat(props);
  if(live&&!s.vehicle){
    frame.target=null;
    if(hero?.dogPat&&gap(hero,d.dog)<2){
      const dog=d.dog,k=hero.dogPat,cam=frame.cam;
      const c=spot({...d.site,x:(hero.x+dog.x)/2,z:(hero.z+dog.z)/2},-.63,-2.42);
      const floor=(world.walkHeightAt||world.heightAt)?.(hero.x,hero.z)||0;
      const shot={x:c.x,y:floor+.92,z:c.z,tx:(hero.x+dog.x)/2,ty:floor+.58,tz:(hero.z+dog.z)/2,fov:Math.max(49,Math.min(80,39/aspect))};
      frame.cam={...cam};
      for(const key in shot)frame.cam[key]=(cam[key]??61)*(1-k)+shot[key]*k;
    }
    if((d.id==='toss'||d.id==='drums')&&hero&&gap(hero,playerAt(d))<1.66&&Math.abs(s.player.speed)<.6){
      const toss=d.id==='toss',q=spot(d.site,toss?-1.8:3.69,toss?.68:-2.92),aim=spot(d.site,toss?6.4:1.76,toss?-.39:.074);
      const floor=(world.walkHeightAt||world.heightAt)?.(q.x,q.z)||0;
      frame.cam={x:q.x,y:floor+(toss?2.01:1.73),z:q.z,tx:aim.x,ty:floor+(toss?.75:1.04),tz:aim.z,fov:toss?47:Math.min(76,Math.max(46,34/aspect))};
    }
  }
}
