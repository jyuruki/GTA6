import {eyeContact,eyeHeight} from './facial-motion.js';

const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;

// Hold an over-the-shoulder view only for a recipe the player requested.
// Test both sides before moving. A counter greeting never takes the camera.
export function marketCamera(call,frame,world,options){
  const {cue,age}=call;
  if(!cue.conversation)return;
  const {drag,aspect,lead}=options;
  const person=frame.people.find(p=>p.id===cue.speaker);
  const customer=frame.people.find(p=>p.lead===lead);
  if(!person||!customer||person.duel||customer.duel)return;
  const ground=p=>p.groundY??frame.player.worldY??0;
  const dx=person.x-customer.x,dz=person.z-customer.z,d=Math.hypot(dx,dz);
  const a=Math.atan2(dx,-dz),cs=Math.cos(a),sn=Math.sin(a);
  const cam=frame.cam;
  const angle=Math.atan2(cam.tx-cam.x,cam.z-cam.tz);
  const diff=Math.atan2(Math.sin(a-angle),Math.cos(a-angle));
  if(drag||Math.abs(frame.player.speed)>.28||d<.77||d>2.94||Math.abs(diff)>1.29)cue.release??=age;
  const amount=ease(age/.67)*ease((cue.end-cue.at-age)/.63)*
    (cue.release==null?1:1-ease((age-cue.release)/.39));
  if(!amount)return;
  if(!customer.carryParcel){
    const look=eyeContact(customer,person,ground);
    customer.eyeContact={...look,yaw:amount*look.yaw,pitch:amount*look.pitch};
  }
  if(frame.reducedMotion)return;
  if(!cue.shoulder){
    const side=(cam.x-customer.x)*cs+(cam.z-customer.z)*sn>=0?1:-1;
    const lift=ground(customer)+eyeHeight(customer);
    for(const s of [side,-side]){
      const reach=.69*s,back=.57;
      const eye={x:customer.x+cs*reach-sn*back,y:lift+.039,z:customer.z+sn*reach+cs*back};
      const focus={x:person.x,y:ground(person)+eyeHeight(person),z:person.z};
      const origin={x:customer.x,y:lift,z:customer.z};
      if(world.roomRayFraction(eye,origin)<1||world.roomRayFraction(eye,focus)<1)continue;
      cue.shoulder={eye,side:s};break;
    }
    if(!cue.shoulder){cue.release=age;return}
  }
  const {eye,side}=cue.shoulder;
  const endY=ground(person)+eyeHeight(person);
  const view={...cam,x:mix(cam.x,eye.x,amount),y:mix(cam.y,eye.y,amount),z:mix(cam.z,eye.z,amount)};
  if(amount<1)world.clipRoomCamera(customer,ground(customer)+1.58,view);
  const wide=aspect>1,pan=(wide?.182:.045)*side;
  const length=Math.max(.1,Math.hypot(cam.tx-cam.x,cam.tz-cam.z));
  const factor=1.13/length;
  view.tx=mix(view.x+(cam.tx-cam.x)*factor,person.x-cs*pan,amount);
  view.ty=mix(view.y+(cam.ty-cam.y)*factor,endY-(wide?.186:.243),amount);
  view.tz=mix(view.z+(cam.tz-cam.z)*factor,person.z-sn*pan,amount);
  view.fov=mix(cam.fov,(wide?43:53)+Math.max(0,1.4-d)*8,amount);
  frame.cam=view;
}
