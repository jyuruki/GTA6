import {transitStops,railKnots,pierLayout} from './transit-routes.js';
import {railPaths,railHeight,trackOffset} from './transit-path.js';
import {transitMesh} from './transit-art.js';
import {lettering} from './guide-lettering.js';

const concrete='#abaeac',shadow='#596470',edge='#e0dccc',teal='#157774',ink='#142c3c';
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
  for(const [m,offset] of pillars){
    const p=path.pose(m,offset),mid=path.pose(m,offset*.5);
    const base=(world.heightAt(p.x,p.z)||0)-.62;
    const h=deck-1.33-base;
    g.cyl(p.x,base+h*.5,p.z,.86,.76,h,concrete,8);
    g.cyl(p.x,deck-1.78,p.z,.79,1.46,.9,shadow,8);
    g.box(mid.x,deck-1.03,mid.z,6.35+Math.abs(offset),.60,1.68,concrete,p.a);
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
  function sign(text,u,y,v,size){
    // Seen from the road, local X runs from right to left.
    const start=-size*(text.length*6-1)/2;
    lettering((l,b,r,t,col)=>g.quad(at(u-l,t,v),at(u-r,t,v),at(u-r,b,v),at(u-l,b,v),col,4),
      text,start,y+3.5*size,size,'#ffefd6');
  }
  const [x,,z]=at(0,0,.36);
  w.siteLights.push({x,z,y:2.8});
  box(0,.029,1.3,6.55,.143,4.86,'#b4b2a9');
  if(!p.rail){
    transitMesh(g,'Shelter',0,([x,y,z])=>at(x,y+.09,z));
    sign(p.name,0,3.51,-.31,.044);
    block(0,2.37,5.37,.24,3.4);
    block(-1.3,1.76,2.3,.78,.98);
  }else{
    transitMesh(g,'Lift',0,([x,y,z])=>at(x,y+.07,z+1.83));
    block(0,3.37,3.4,3.34,14.7);
    block(-1.92,1.45,.51,.6,1.72);
    sign('RAIL',0,2.934,1.666,.054);
    box(0,4.31,1.74,4.48,.87,.34,teal);
    sign(p.id==='airport'?'Airport':p.name,0,4.31,1.55,.053);
    const v=-p.radius,level=railHeight+.604;
    // A shared concourse below both tracks leads to two side platforms.
    box(0,deck-1.56,(v-4.7+2.4)*.5,3.4,1.23,6.95-v,shadow);
    box(0,deck-1.49,(v-4.7+2.4)*.5,3.49,.67,6.91-v,'#50737a',2);
    box(0,level-.46,(v+5.52+2.2)*.5,3.42,.92,2.25-(v+5.52),concrete);
    for(const side of [-1,1]){
      const width=side<0&&p.id==='hearts'?1.51:2.32;
      const mid=v+side*(3.24+width*.5),outside=v+side*(3.18+width);
      box(0,level-.377,mid,15.86,.754,width,concrete);
      box(0,level+.014,v+side*3.49,15.78,.028,.32,'#ecb04e');
      box(0,level+.55,outside,15.78,1.10,.094,'#577686',2);
      box(0,level+1.14,outside,15.78,.082,.147,teal);
      for(const x of [-6.8,-1.7,1.7,6.8]){
        box(x,level+1.58,outside-side*.112,.137,3.16,.19,shadow,1);
      }
      for(const x of [-4.3,4.3]){
        box(x,level+.36,outside-side*.41,2.46,.18,.64,'#c9754e');
        box(x,level+.72,outside-side*.16,2.45,.52,.15,'#ca8659');
        for(const end of [-1,1])box(x+end*.97,level+.15,outside-side*.41,.12,.3,.4,ink);
      }
      box(0,level+3.32,mid,15.97,.31,width+.38,edge);
      box(0,level+3.09,mid,14.86,.11,.13,'#fae7c2',4);
      box(0,level+3.38,outside+side*.267,16,.48,.19,teal);
      box(0,level-1.31,mid,2.66,1.33,width*.8,shadow);
    }
    for(const x of [-5.9,5.9])box(x,deck-1.19,v,1.13,.92,10.2,shadow);
  }
  // The marker sits to the side of the pedestrian path. The full entry pad
  // remains usable even when another passenger is at the fare reader.
  box(2.69,1.49,.02,.11,2.88,.11,shadow,1);
  box(2.69,2.5,.02,.82,.86,.213,p.rail?teal:'#c65a41');
  sign(p.rail?'R':'B',2.69,2.5,-.106,.08);
  block(2.69,.02,.16,.16,2.88);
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
