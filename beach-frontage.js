import {fixture} from './shop-displays.js';

// The vestibule is part of the fitted hotel. The porter's walk, luggage,
// cafe seats and their collision centres use the same sidewalk axes.
export function dressHotel(g,index,w,d,point,solids,frontages,trim,paint) {
  const face=w/2,side=index%2?-1:1,tableZ=side*d*.31;
  const chairs=[];
  const furnish=(u,v,sw,sd,h)=>{
    const q=point(u,v);solids.push({...q,w:sw,d:sd,h,a:q.a});
  };
  if(index%3!==1){
    const u=face+1.65,p=point(u,tableZ);
    if(g.architecture)fixture(g,'Sidewalk',p,0,p.a,trim,paint);
    furnish(u,tableZ,.95,1.95,.91);
    chairs.push({...point(u,tableZ-.63),a:point(u,tableZ).a+Math.PI});
  }else{
    const u=face+1.1,p=point(u,tableZ);
    if(g.architecture)fixture(g,'Baggage',p,0,p.a,trim,paint);
    furnish(u,tableZ,.74,1.52,1.1);
  }
  const entry=point(face+.76,0),outside=point(face+4.65,0),curb=point(face+4.65,-side*d*.43);
  frontages.push({entry,outside,curb,chairs,index});
}

export function hotelGuests(sites,p,t){
  const actors=[];
  for(const s of sites||[]){
    if(Math.abs(s.entry.x-p.x)>115||Math.abs(s.entry.z-p.z)>115)continue;
    const j=(t+s.index*9.3)%44;
    if(j<32){
      const a=j<11?s.curb:j<17?s.outside:j<23?s.entry:s.outside;
      const b=j<11?s.outside:j<17?s.entry:j<23?s.outside:s.curb;
      const f=j<11?j/11:j<17?(j-11)/6:j<23?(j-17)/6:(j-23)/9;
      actors.push({id:"frontage-"+s.index+"-porter",x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,a:Math.atan2(b.x-a.x,a.z-b.z),walk:t*5,pose:'carry',color:s.index%2?'#a87c73':'#698e92'});
    }
    if(s.chairs.length)actors.push({...s.chairs[0],id:'frontage-'+s.index+'-guest',pose:'sit',walk:0,color:'#cbac79'});
  }
  return actors;
}
