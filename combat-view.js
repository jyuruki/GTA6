// Use the final, wall-clipped camera for both touch targeting and the sight.
export function projectStreetView(camera,aspect,heightAt){
  const dx=camera.tx-camera.x,dy=camera.ty-camera.y,dz=camera.tz-camera.z;
  const flat=Math.hypot(dx,dz)||1,length=Math.hypot(flat,dy);
  const lens=.5/Math.tan(camera.fov*Math.PI/360);
  return (p,height=1.12)=>{
    const floor=p.seatFloor??(p.swimming?0:heightAt?.(p.x,p.z)||0);
    const x=p.x-camera.x,y=floor+(p.y||0)+height-camera.y,z=p.z-camera.z;
    const forward=x*dx+z*dz,depth=(forward+y*dy)/length;
    if(depth<=.24)return null;
    return {x:.5+lens*(z*dx-x*dz)/(flat*aspect*depth),
      y:.5-lens*(y*flat-forward*dy/flat)/(length*depth),depth};
  };
}
export function groundedActor(p){
  return !!(p.incapacitated||p.down||p.duel?.phase==='fall'||p.fallen>0||p.recovery!==undefined);
}
export function bodyHeight(p,upright,down){
  if(!groundedActor(p))return upright;
  const t=Math.max(0,Math.min(1,p.actionT||0));
  const fall=p.pose==='collapse'?Math.min(1,t/.76):p.pose==='rise'?1-t:1;
  return upright+(down-upright)*fall;
}
// Touch can select a person's head, torso or legs. Overlapping silhouettes select
// the nearer person. World line-of-sight is checked before confirming a selection.
export function pickStreetFocus(people,project,screen,x,y,visible){
  let choice=null,best=Infinity;
  for(const p of people){
    if(!p||p.lead||p.protected||p.seated||p.seatFloor!==undefined)continue;
    const low=groundedActor(p),top=project(p,bodyHeight(p,1.80,.48)),base=project(p,.06);
    if(!top||!base)continue;
    const h=Math.abs(base.y-top.y)*screen.height;
    const width=Math.max(15,low ? Math.max(20,h*1.8) : h*.22);
    const side=Math.abs(x-(top.x+base.x)*.5*screen.width);
    const vertical=Math.max(0,Math.min(top.y,base.y)*screen.height-y,y-Math.max(top.y,base.y)*screen.height);
    if(side>width||vertical>12)continue;
    const score=side/width+vertical/12+Math.log1p(top.depth)*.12;
    if(score<best&&visible(p)){choice=p;best=score}
  }
  return choice;
}
