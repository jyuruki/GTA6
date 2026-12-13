import {transitStops,railKnots,pierLayout} from './transit-routes.js';
import {railPaths,railHeight,trackOffset} from './transit-path.js';
import {stationDeck,stationSigns,bearing,railModule} from './station-models.js';
import {transitMesh} from './transit-art.js';

const shadow='#596470',edge='#e0dccc';
const deck=railHeight-.15;
function viaduct(g,world,path,pillars,first,last){
  // Join the deck and railheads edge to edge. There are no overlapping
  // horizontal faces at bends. Extend past the terminal for the end stops.
  let prev;
  const stations=path.nodes.map(p=>p.m);
  if(first)stations.unshift(-9);
  if(last)stations.push(path.length+9);
  for(const m of stations){
    const q=path.pose(m,0,.54),c=Math.cos(q.a),s=Math.sin(q.a);
    const here=(t,y)=>[q.x+c*t,deck+y,q.z+s*t];
    if(prev){
      const strip=(x,y,u,v,color,mat=0)=>
        g.quad(prev(x,y),prev(u,v),here(u,v),here(x,y),color,mat);
      strip(-3.29,0,3.29,0,shadow);
      strip(3.29,0,3.16,-.73,edge);
      strip(3.16,-.73,-3.16,-.73,'#7a8289');
      strip(-3.16,-.73,-3.29,0,edge);
      for(const side of [-1,1]){
        const t=side*trackOffset;
        for(const rail of [t-.74,t+.74]){
          strip(rail-.083,0,rail-.077,.15,shadow,1);
          strip(rail-.077,.15,rail+.077,.15,'#c7cdcd',1);
          strip(rail+.077,.15,rail+.083,0,shadow,1);
        }
      }
    }
    prev=here;
  }
  // Share four sleepers on straight runs. Follow the local tangent at
  // every sleeper through a bend so the inner ends never cross each other.
  const start=stations[0],length=stations.at(-1)-start,n=Math.ceil(length/4.4),span=length/n;
  function ties(p,single){
    railModule(g,single?'Sleeper':'Crossties',[p.x,deck,p.z],p.a,
      undefined,undefined,undefined,undefined,single?span/4:span);
  }
  let prevAngle=path.pose(start,0,.54).a;
  for(let i=0;i<n;i++){
    const m=start+(i+.5)*span,p=path.pose(m,0,span*.5);
    const angle=path.pose(m+span*.5,0,.54).a;
    if(Math.max(Math.abs(Math.sin(p.a-angle)),Math.abs(Math.sin(p.a-prevAngle)))>.004){
      for(let j=-1.5;j<=1.5;j++)ties(path.pose(m+j*span/4,0,.54),true);
    }else ties(p,false);
    prevAngle=angle;
  }
  for(const [m,offset] of pillars){
    const p=path.pose(m,offset),mid=path.pose(m,offset*.5);
    const base=(world.heightAt(p.x,p.z)||0)-.62;
    const h=bearing(g,p,mid,offset,base,deck);
    world.solids.push({x:p.x,z:p.z,r:.86,h,baseY:base});
  }
}

function station(g,w,p){
  const {dx,dz}=p,yaw=Math.atan2(dz,dx);
  const at=(u,y,v)=>[p.x+u*dx-v*dz,y,p.z+u*dz+v*dx];
  function box(u,y,v,a,b,c,col,tag=0){g.box(...at(u,y,v),a,b,c,col,yaw,tag)}
  function block(u,v,width,depth,h){
    const [x,,z]=at(u,0,v);
    w.solids.push({x,z,w:width,d:depth,h,a:yaw});
  }
  const [x,,z]=at(0,0,.36);
  w.siteLights.push({x,z,y:2.8});
  const pad=.183;
  box(0,pad-.126,1.3,6.55,.252,4.86,'#b4b2a9');
  g.pave?.(at(-3.275,pad,-1.13),at(3.275,pad,-1.13),at(3.275,pad,3.73),at(-3.275,pad,3.73));
  if(!p.rail){
    transitMesh(g,'Shelter',0,([x,y,z])=>at(x,y+pad,z));
    block(0,2.37,5.37,.24,3.4);
    block(-1.3,1.76,2.3,.78,.98);
  }else{
    block(0,3.36,3.53,3.064,14.1);
    block(-1.94,1.404,.538,.617,1.81);
    stationDeck(g,w,p,at,yaw,railHeight+.604);
  }
  stationSigns(g,p,at,yaw);
  block(2.49,.04,.32,.31,3.42);
}

export function reserveTransit(markSite){
  const paths=railPaths(railKnots);
  for(const path of paths){
    // Forest tiles are generated on demand. Reserve the alignment as well as
    // the piers so tall crowns cannot grow into a newly streamed train.
    for(let m=0;m<path.length;m+=10){
      const {x,z}=path.pose(m);
      markSite(x,z,5);
    }
  }
  return paths;
}

export function installTransit(g,world,paths){
  world.transitSites=transitStops();
  world.railTracks=paths;
  paths.forEach((path,i)=>viaduct(g,world,path,pierLayout[i],!i,i===paths.length-1));
  for(const stop of world.transitSites)station(g,world,stop);
  return world;
}
