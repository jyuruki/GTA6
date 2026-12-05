// Walking instructions use the camera orientation, including after the player drags to look around.
export function walkingDirection(player,path,cameraYaw){
  const point=path.slice(1).find(p=>Math.hypot(p.x-player.x,p.z-player.z)>1.4);
  if(!point)return 'At the marker';
  const bearing=Math.atan2(point.x-player.x,player.z-point.z);
  const turn=Math.atan2(Math.sin(bearing-cameraYaw),Math.cos(bearing-cameraYaw));
  if(Math.abs(turn)<.48)return 'Walk ahead';
  if(Math.abs(turn)>2.5)return 'Turn around';
  return turn<0?'Walk left':'Walk right';
}

// Both shots put the active speakers beside the real cart or car. The camera
// looks back toward the hotel from the open curb while keeping the cases in frame.
export function stageValetScene(frame,scene,game,world,elapsed){
  const ticket=scene.title==='The valet ticket';
  if(!ticket&&scene.title!=='Bound for the pier')return;
  const site=world.oceanHotel;
  const car=game.vehicle,anchor=ticket?site.cart:car||site.curb;
  const sidewalk=site.door;
  const dx=site.curb.x-sidewalk.x,dz=site.curb.z-sidewalk.z,len=Math.hypot(dx,dz)||1;
  const nx=dx/len,nz=dz/len,tx=-nz,tz=nx;
  const a=anchor.a??site.curb.a??0;
  const focus=ticket?{x:anchor.x+nx*.9,z:anchor.z+nz*.9}:
    {x:anchor.x-Math.sin(a)*1.84-nx*.70,z:anchor.z+Math.cos(a)*1.84-nz*.70};
  const loc=(side,out)=>({x:focus.x+side*tx+out*nx,z:focus.z+side*tz+out*nz});
  const first=scene.index===1,partner=scene.speaker==='Lucia'?'Jason':'Lucia';
  const speaker=loc(first?-.8:.8,.15),listener=loc(first?.8:-.8,.03);
  function member(name,at,other,pose){
    return {...at,lead:name,walk:0,pose,color:name==='Lucia'?'#bc625c':'#a9b59c',
      a:Math.atan2(other.x-at.x,at.z-other.z)};
  }
  frame.people=frame.people.filter(p=>!p.lead).concat(member(scene.speaker,speaker,listener,'talk'),member(partner,listener,speaker,'watch'));
  const camera=loc(first?1.17:-1.26,3.52-Math.min(.19,elapsed*.047));
  const subject={x:speaker.x*.67+listener.x*.33,z:speaker.z*.67+listener.z*.33};
  const floor=(p)=>world.heightAt?.(p.x,p.z)||0;
  frame.cam={x:camera.x,y:floor(camera)+1.62,z:camera.z,tx:subject.x,ty:floor(subject)+1.22,tz:subject.z,fov:54};
}
