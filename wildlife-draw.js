// Select after rejecting invisible animals, so an off-screen flock cannot
// spend the budget. Different entry and exit distances prevent oscillation.
const previous=[new WeakMap(),new WeakMap()];
export function drawWildlife(wildlife,eye,visible,emit,software=false,contact){
 if(!wildlife)return;
 const levels=previous[software?1:0];
 let count=0,close=0,portraits=0;
 for(const animal of wildlife.animals){
   const radius=animal.radius||1,r=Math.max(1.25,radius*1.45);
   const dx=animal.x-eye[0],dy=animal.y-eye[1],dz=animal.z-eye[2],d=Math.hypot(dx,dy,dz);
   if(d>Math.min(200,80+r*26)||!visible(animal.x,animal.y+r*.3,animal.z,r))continue;
   const last=levels.get(animal),scale=Math.min(1.2,Math.max(.275,radius*1.47));
   const detail=close<(software?3:5)&&d<(software?23:36)*scale*(last===0||last==='portrait'?1.11:1);
   const portrait=detail&&animal.species&&portraits<(software?1:2)&&
     d<(software?5:10)*scale*(last==='portrait'?1.18:1);
   if(detail)close++;
   if(portrait)portraits++;
   const lod=portrait?'portrait':detail?0:1;
   levels.set(animal,lod);
   const shadow=detail&&d<26&&!animal.airborne&&!animal.water?contact:null;
   wildlife.triangles(animal,wildlife.time,lod,emit,detail&&!software,shadow);
   if(++count===(software?14:24))break;
 }
}

// Reuse the fully posed sole positions. A lifted foot loses its small contact
// shadow first, then the larger belly shadow fades as the animal bounds.
export function wildlifeContacts(heightAt,draw){
 return (a,rig)=>{
   const r=a.radius||.45,heading=-(a.a||0);
   const cy=a.floor??heightAt(a.x,a.z),lift=Math.max(0,a.y-cy-.022);
   const long=a.species==='americanAlligator'||a.species==='americanCrocodile';
   const wide=long?.42:.656;
   draw(a.x,cy,a.z,r*wide,r*1.19,heading,.335*Math.max(0,1-lift/(r+.15)),a);
   for(const sole of rig.feet){
     let x=0,y=Infinity,z=0;
     for(const id of sole){
       const p=rig.points[id];
       x+=p[0];z+=p[2];y=Math.min(y,p[1]);
     }
     x/=sole.length;z/=sole.length;
     const ground=a.floor??heightAt(x,z);
     const amount=.638*Math.max(0,1-Math.max(0,y-ground-.021)/Math.max(.072,r*.183));
     if(amount>.016)draw(x,ground,z,r*.194,r*.256,heading,amount,a);
   }
 };
}

// Exhibit records live with their streamed section. The entrance and a
// neighbouring wing can be visible at once, so rank them together. A narrow
// view of a tank should not animate every animal in the building.
export function drawExhibits(rooms,eye,visible,emit,software=false,contact){
  if(!rooms?.length)return 0;
  const candidates=[],levels=previous[software?1:0];
  for(const room of rooms){
    const actors=room.scene.exhibitAnimals;
    if(!actors?.length)continue;
    const {c,s}=room,yaw=Math.atan2(s,c);
    for(const display of actors){
      const site=display.site;
      const dx=room.x+c*site.x-s*site.z-eye[0],dz=room.z+s*site.x+c*site.z-eye[2];
      if(dx*dx+dz*dz>55**2)continue;
      const a=display.pose(display.time||0);
      const x=room.x+c*a.x-s*a.z,z=room.z+s*a.x+c*a.z;
      a.x=x;a.y+=room.y;a.z=z;a.a-=yaw;
      a.radius=display.radius;
      const y=a.y+display.height,r=display.size*.83;
      const d=Math.hypot(x-eye[0],y-eye[1],z-eye[2]);
      if(d>(software?33:46)+r||!visible(x,y,z,r))continue;
      if(!a.water&&display.gait!=='perch')a.floor=a.y;
      const range=d/Math.max(.684,Math.min(1.49,display.size*.73));
      candidates.push({a,display,range,d});
    }
  }
  candidates.sort((p,q)=>p.range-q.range);
  let near=0,portrait=0,count=0;
  for(const {a,display,range,d} of candidates){
    const last=levels.get(display);
    const detail=near<(software?5:11)&&range<(software?12:20)*(last===0||last==='portrait'?1.13:1);
    const focus=detail&&portrait<(software?1:3)&&range<(software?5.3:8.5)*(last==='portrait'?1.15:1);
    const lod=focus?'portrait':detail?0:1;
    levels.set(display,lod);
    if(detail)near++;
    if(focus)portrait++;
    const shade=detail&&d<24&&a.floor!==undefined?contact:null;
    display.renderAnimal(a,lod,emit,!software&&detail,shade);
    if(++count===(software?24:48))break;
  }
  return count;
}
