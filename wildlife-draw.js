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
   const cy=heightAt(a.x,a.z),lift=Math.max(0,a.y-cy-.022);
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
     const ground=heightAt(x,z);
     const amount=.638*Math.max(0,1-Math.max(0,y-ground-.021)/Math.max(.072,r*.183));
     if(amount>.016)draw(x,ground,z,r*.194,r*.256,heading,amount,a);
   }
 };
}
