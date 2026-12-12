import {eyeContact} from './facial-motion.js';

// The first scene starts at a parked car. Frame the speakers beside the
// passenger door and cut toward the person replying before the drive begins.
export function stageCrewConversation(frame,scene,car,stage,elapsed,heightAt){
  if(scene?.title!=='Spare Keys'||scene.count!==2||stage!==0||!car)return;
  const sin=Math.sin(car.a),cos=Math.cos(car.a);
  const point=(right,forward)=>({x:car.x+cos*right+sin*forward,z:car.z+sin*right-cos*forward});
  const lucia=point(1.80,.85),jason=point(1.87,-.93),speaker=scene.speaker==='Lucia'?lucia:jason;
  const yaw=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
  const actors=[[lucia,jason,'Lucia','#aa5c4b'],[jason,lucia,'Jason','#aeb59b']].map(([p,to,lead,color])=>({
    ...p,a:yaw(p,to)+(lead==='Lucia'?.32:-.32),color,lead,walk:0,pose:p===speaker?'talk':'watch'
  }));
  const floor=p=>heightAt?.(p.x,p.z)||0;
  actors[0].eyeContact=eyeContact(actors[0],actors[1],floor);
  actors[1].eyeContact=eyeContact(actors[1],actors[0],floor);
  // Preserve the street actors already in the rendered scene.
  frame.people=frame.people.filter(p=>!p.lead).concat(actors);
  const first=speaker===lucia,dolly=Math.min(1,elapsed*.20);
  const camera=point(first?4.45-.12*dolly:4.08-.10*dolly,first?-1.97:1.87);
  const subject=point(1.78,first?.15:-.25);
  frame.cam={x:camera.x,z:camera.z,y:(heightAt?.(camera.x,camera.z)||0)+1.55,
    tx:subject.x,tz:subject.z,ty:(heightAt?.(subject.x,subject.z)||0)+1.24,fov:48};
}
