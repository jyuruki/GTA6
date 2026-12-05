// The sampling rig is small enough to draw the same faces in either renderer.
// Line length is binned to a quarter metre while the crew reels the case in.
const models=new Map();
export function samplerMesh(kind,lineLength=0){
  const length=kind==='sample-line'?Math.max(.25,Math.round(lineLength*4)*.25):0;
  const key=kind+length;
  if(models.has(key))return models.get(key);
  const faces=[];
  const face=(color,...points)=>faces.push({color,points});
  function box(x,y,z,w,h,d,color){
    const a=w/2,b=d/2,foot=[[x-a,y,z-b],[x+a,y,z-b],[x+a,y,z+b],[x-a,y,z+b]];
    const top=foot.map(([xx,yy,zz])=>[xx,yy+h,zz]);
    for(let i=0;i<4;i++){const j=(i+1)%4;face(color,foot[i],top[i],top[j],foot[j]);}
    face(color,top[3],top[2],top[1],top[0]);
  }
  function ring(base,top,r0,r1,col){
    const pt=(i,h,r)=>[Math.cos(i*Math.PI/6)*r,h,Math.sin(i*Math.PI/6)*r];
    for(let i=0;i<12;i++){face(col,pt(i,base,r0),pt(i,top,r1),pt(i+1,top,r1),pt(i+1,base,r0));}
  }
  if(kind==='sample-buoy'){
    ring(0,.24,.22,.38,'#b55332');ring(.24,.53,.38,.22,'#f5863d');
    ring(.53,.77,.22,.09,'#f2e8cf');ring(.77,1.18,.037,.033,'#ecaa55');
    ring(1.18,1.25,.09,.06,'#ff984b');
    face('#f06b32',[0,1.19,0],[0,.93,0],[.33,1.01,.06]);
  }else if(kind==='sample-case'){
    box(0,0,0,.54,.28,.39,'#2d6f73');
    box(0,.28,0,.58,.07,.42,'#dae0cf');box(0,.333,0,.28,.042,.07,'#4d5750');
    for(const x of [-.18,.18])box(x,.10,-.20,.043,.20,.028,'#f7b96d');
  }else if(kind==='sample-line'){
    const point=(i,lift,side)=>{
      const t=i/5;
      return [side,-Math.min(.57,length*.15)*t-.09*Math.sin(t*Math.PI)+lift,-t*length];
    };
    for(let i=0;i<5;i++){
      face('#e5c47f',point(i,0,-.023),point(i+1,0,-.023),point(i+1,0,.023),point(i,0,.023));
      face('#ad8c5f',point(i,-.023,0),point(i+1,-.023,0),point(i+1,.023,0),point(i,.023,0));
    }
  }
  models.set(key,faces);return faces;
}
