// Project onto the marked footpath so joining a trail midway or turning back
// gives directions from the hiker's actual position.
export function remainingTrail(points,position,descending=false){
 if(!points?.length)return [];
 let nearest=null,segment=0,best=Infinity;
 for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
   const t=Math.max(0,Math.min(1,((position.x-a.x)*dx+(position.z-a.z)*dz)/(dx*dx+dz*dz||1)));
   const x=a.x+dx*t,z=a.z+dz*t,d=(position.x-x)**2+(position.z-z)**2;
   if(d<best){best=d;segment=i;nearest={x,z}}
 }
 return nearest?[position,nearest,...(descending?points.slice(0,segment).reverse():points.slice(segment))]:[position,...points];
}
