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

export function drawFrontageRoom(g,b,plan,paint,trim,lod=0){
  const {height,doorWidth}=plan,front=b.d/2;
  const box=(u,y,v,w,h,d,col,mat=0)=>{
    const p=frontagePoint(b,u,v);g.box(p.x,b.baseY+y,p.z,w,h,d,col,b.a,mat);
  };
  for(const part of plan.walls)box(part.u,height/2,part.v,part.w,height,part.d,paint);
  // The full upper mass starts above the room. No full-footprint collider is
  // used: the game's planar pedestrian collision would turn it into a wall.
  box(0,height+(b.h-height)/2,0,b.w,b.h-height,b.d,paint);
  box(0,3.025,front-.12,doorWidth,.55,.24,trim);
  box(0,.065,0,b.w-.25,.08,b.d-.25,lod?'#b3a38e':'#c7b598');
  box(0,height-.065,0,b.w-.25,.13,b.d-.25,'#e4dbc8');
  if(lod)return;
  const wood=['#a57653','#7f695d','#bc9571'][b.variant%3];
  for(const part of plan.furniture){
    const {u,v,w,h,d,kind}=part;
    if(kind==='table'){
      box(u,.73,v,w,.10,d,wood);
      box(u,.36,v,.21,.72,.21,'#555a54');
      for(const side of [-1,1]){
        box(u+side*.48,.41,v+side*.43,.32,.11,.32,'#867c69');
        box(u+side*.48,.18,v+side*.43,.15,.36,.15,'#555a54');
      }
    }else if(kind==='shelf'){
      box(u,h/2,v,w,h,d,'#92745b');
      for(let level=0;level<3;level++){
        box(u,h*(.18+level*.29),v,w+.04,.08,d+.04,wood);
        for(let i=0;i<3;i++)box(u,h*(.28+level*.29),v+(i-1)*d*.27,w+.055,.19,d*.18,
          ['#ba8161','#869e8f','#d5b567'][(i+level+b.variant)%3]);
      }
    }else{
      box(u,h/2,v,w,h,d,wood);
      box(u,h+.025,v,w+.09,.07,d+.09,kind==='bench'?'#718b81':'#e4ceb0');
      if(kind==='counter'){
        box(u+w*.28,h+.18,v, .36,.27,.31,'#3e555b');
        box(u-w*.23,h+.12,v,.76,.14,.42,'#b88a60');
      }else if(kind==='display')box(u,h+.25,v,.43,.42,.43,'#8aada7');
    }
  }
  // Warm ceiling panels and wall artwork stay in this building's scenery tile.
  for(const u of [-b.w*.22,b.w*.22])box(u,height-.14,0,1.35,.045,.60,'#fff0cf',15);
  for(const u of [-b.w*.24,b.w*.24]){
    box(u,2.06,-front+.285,1.65,1.03,.08,trim);
    box(u,2.06,-front+.34,1.43,.81,.025,['#5d8e91','#bd8561','#9cae79'][b.variant%3]);
  }
  box(0,.111,front-.65,doorWidth+.12,.018,1.15,'#596a65');
}
