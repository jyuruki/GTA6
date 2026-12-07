// The recessed lobby, cafe tables and bags face the surveyed Ocean Beach sidewalk.
export function dressHotel(index,w,d,box,point,solids,frontages) {
  const face=w/2,side=index%2?-1:1,tableZ=side*d*.31;
  // A shaded vestibule projects around the inset glazing. Its entry stays clear.
  for(const v of [-1.05,1.05]){
    box(face+.51,1.2,v,.95,2.4,.12,'#8f9e97');
    box(face+.95,1.18,v,.12,2.35,.14,'#ddc7a5');
  }
  box(face+.13,.89,0,.11,1.71,1.66,'#587e86',2);
  for(const v of [-.81,0,.81])box(face+.21,1.07,v,.065,2.05,.048,'#c4ae89');
  for(const v of [-.16,.16])box(face+.26,1.06,v,.068,.32,.036,'#e4d5ac');
  box(face+.58,.05,0,1.12,.07,1.78,'#7d7169');
  box(face+.87,2.55,0,1.78,.21,2.42,'#e6c6a0');
  const chairs=[];
  const furnish=(u,v,sw,sd,h)=>{
    const q=point(u,v);solids.push({...q,w:sw,d:sd,h,a:q.a});
  };
  if(index%3!==1){
    // Alternating fabric bands follow the shade all the way out to its valance.
    for(let i=-3;i<=3;i++){
      const v=tableZ+i*.49;
      box(face+1.47,2.68,v,2.85,.115,.49,i%2?'#e7cfac':side>0?'#609d92':'#c78075');
      box(face+2.87,2.54,v,.075,.29,.49,i%2?'#e7cfac':side>0?'#609d92':'#c78075');
    }
    const u=face+1.65;
    box(u,.76,tableZ,.87,.085,.83,'#b89270');box(u,.39,tableZ,.095,.70,.095,'#506763');
    for(const dz of [-.66,.66]){
      box(u,.43,tableZ+dz,.52,.08,.46,'#7a9a89');
      box(u,.23,tableZ+dz,.16,.41,.18,'#5b6d60');
      box(u,.64,tableZ+dz+Math.sign(dz)*.21,.48,.35,.075,'#87a18d');
    }
    box(u+.21,.87,tableZ,.12,.14,.12,'#f2dfba');
    furnish(u,tableZ,.95,1.95,.91);
    chairs.push({...point(u,tableZ-.63),a:point(u,tableZ).a+Math.PI});
  }else{
    const u=face+1.1;
    for(const v of [tableZ-.52,tableZ+.52]){
      box(u,.41,v,.63,.72,.38,'#aa765d');box(u,.95,v,.052,.37,.071,'#968d74');
    }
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
