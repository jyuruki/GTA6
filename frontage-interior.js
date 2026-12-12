// Islands keep a wide centre aisle. Their local Z axis points from
// the centre of the display toward its customer.
const goods={
  market:['Pastries','Produce','Pottery','Pastries','Gelato','Posies'],
  office:['LPs','Pottery','Pastries','Tailor','Editions','Optician'],
  deco:['Surf','Gelato','Produce','Posies','Pastries','LPs'],
  port:['Marine','Tailor','Pastries','Marine','Marine','Pottery']
};
const displayHeights={Surf:2.05,Tailor:1.88,Marine:1.25,Posies:1.34,Pottery:1.47};
// Street shops share one layout for their visible shell and physical obstacles.
// Dimensions are metres. Upper storeys remain exterior scenery; the ground floor
// is a continuous walk-in space and never requires an interior teleport.
export function frontageInterior(b){
  const half=b.w/2,front=b.d/2,thickness=.24,doorWidth=2.1,height=3.30;
  const side=(b.w-doorWidth)/2;
  const walls=[
    {u:-half+thickness/2,v:0,w:thickness,d:b.d},
    {u:half-thickness/2,v:0,w:thickness,d:b.d},
    {u:0,v:-front+thickness/2,w:b.w,d:thickness},
    {u:-(doorWidth+side)/2,v:front-thickness/2,w:side,d:thickness},
    {u:(doorWidth+side)/2,v:front-thickness/2,w:side,d:thickness}
  ];
  const furniture=[];
  const add=(u,v,w,h,d,kind)=>furniture.push({u,v,w,h,d,kind});
  // Keep the center aisle and the two-metre entrance entirely clear. Side
  // displays and a back counter make the rooms useful shelter and walkable space.
  const counterW=Math.min(3.8,b.w*.40);
  add(-half+counterW/2+.65,-front+1.12,counterW,1.04,1.15,'counter');
  const furnishing={
    market:['cafe','shelf','display','cafe','cafe','display'],
    office:['shelf','display','cafe','display','shelf','display'],
    deco:['shelf','cafe','cafe','display','cafe','shelf'],
    port:['shelf','display','cafe','display','shelf','display']
  }[b.style][b.variant%6];
  if(furnishing==='cafe'){
    add(half-1.12,-front+1.38,1.35,.78,1.35,'table');
    add(half-1.12,.50,1.35,.78,1.35,'table');
    add(-half+.67,.30,.74,1.4,2.3,'shelf');
  }else if(furnishing==='shelf'){
    for(const sign of [-1,1])add(sign*(half-.64),.22,.72,1.72,Math.max(1.8,b.d-4.1),'shelf');
  }else{
    add(half-1.0,-.65,1.22,.75,1.9,'bench');
    add(-half+.72,.35,.82,1.1,1.36,'display');
  }
  const variety=goods[b.style][b.variant%6];
  for(const s of [-1,1]){
    const u=s*Math.min(3.12,Math.max(2.22,half*.45)),v=s*.26+.27;
    const w=1.06,d=2.08;
    const clear=furniture.every(q=>Math.abs(q.u-u)>(q.w+w)/2+.97||Math.abs(q.v-v)>(q.d+d)/2+.97);
    if(!clear||front-d/2-Math.abs(v)<1.39||half<4.72)continue;
    const product=s>0&&furnishing==='cafe'?b.style==='market'?'Produce':'Pottery':variety;
    furniture.push({u,v,w,h:displayHeights[product]||1.11,d,kind:'island',product});
  }
  return {height,thickness,doorWidth,entry:0,furnishing,walls,furniture};
}

export function frontagePoint(b,u,v){
  const c=b.c??Math.cos(b.a||0),s=b.s??Math.sin(b.a||0);
  return {x:b.x+c*u-s*v,z:b.z+s*u+c*v};
}

export function frontageObstacles(b,plan){
  return [
    ...plan.walls.map(part=>({...frontagePoint(b,part.u,part.v),w:part.w,d:part.d,h:b.h+.26,
      a:b.a,baseY:b.baseY,frontage:true,frontageId:b.id,frontagePart:'wall'})),
    ...plan.furniture.map(part=>({...frontagePoint(b,part.u,part.v),w:part.w,d:part.d,h:part.h,
      a:b.a,baseY:b.baseY+.105,frontageFurniture:true,frontageId:b.id}))
  ];
}

// Coarse shell for world queries and tools without the mesh interface.
export function drawFrontageRoom(g,b,plan,paint,trim){
  const {height,doorWidth}=plan,front=b.d/2;
  const box=(u,y,v,w,h,d,col,mat=0)=>{
    const p=frontagePoint(b,u,v);g.box(p.x,b.baseY+y,p.z,w,h,d,col,b.a,mat);
  };
  for(const part of plan.walls)box(part.u,height/2,part.v,part.w,height,part.d,paint);
  // The full upper mass starts above the room. No full-footprint collider is
  // used: the game's planar pedestrian collision would turn it into a wall.
  box(0,height+(b.h-height)/2,0,b.w,b.h-height,b.d,paint);
  box(0,3.025,front-.12,doorWidth,.55,.24,trim);
  box(0,.065,0,b.w-.25,.08,b.d-.25,'#c7b598');
  box(0,height-.065,0,b.w-.25,.13,b.d-.25,'#e4dbc8');
}
