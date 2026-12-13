// Fit a moving shot in camera space. Pull back along the lens axis so
// the horizon and travel direction stay put. Projected vertical offsets
// are unchanged by this move and the horizontal limits grow linearly.
import {hoop,clamp} from './court-physics.js';

export function courtCamera(camera,me,play,aspect){
  const ratio=clamp(aspect||1,.35,4),narrow=clamp((1.36-ratio)/.86);
  const fov=58+9*narrow,tan=Math.tan(fov*Math.PI/360);
  const pitch=.37+narrow*.098,c=Math.cos(pitch),s=Math.sin(pitch);
  const z=Math.min(11.62,4.5+me.z*.39+play.z*.22,me.z+3.34,play.z+3.66);
  const y=1.386+.32*narrow;
  // Look past the player's shooting shoulder at check ball. Ease back
  // towards the lane axis as play moves to either sideline.
  const yaw=-.215*Math.max(0,1-(me.x/6.85)**2)**2;
  const cs=Math.cos(yaw),sn=Math.sin(yaw);
  let distance=9.81+.76*narrow;
  const limits=[];
  function include(lateral,h,depth,r,margin,edge){
    const x=cs*lateral-sn*(depth-z),d=sn*lateral+cs*(depth-z);
    const up=c*(h-y)+s*d,ahead=c*d-s*(h-y);
    distance=Math.max(distance,(Math.abs(up)+r)/(2*tan*margin)-ahead);
    const span=2*edge*ratio*tan;
    for(const p of limits){
      // Each centre must lie in every horizontal interval at once.
      // Tangency of two opposite edges gives the minimum distance.
      const wide=Math.abs(p.x-x)+r+p.r;
      distance=Math.max(distance,(wide-p.ahead*p.span-ahead*span)/(span+p.span));
    }
    limits.push({x,span,ahead,r});
  }
  include(me.x,.04,me.z,.185,.279-.058*narrow,.329);
  include(me.x,2.14,me.z,.324,.344,.385);
  include(play.x,play.y??1.18,play.z,.208,.356-.078*narrow,.39);
  include(play.x,.28,play.z,.233,.312-.061*narrow,.363);
  include(0,hoop.y,hoop.z,.276,.347-.087*narrow,.407);
  include(0,5.96,16.56,.18,.489-.159*narrow,.496);
  distance+=.142;
  let min=-Infinity,max=Infinity;
  for(const p of limits){
    const w=(distance+p.ahead)*p.span-p.r;
    min=Math.max(min,p.x-w);max=Math.min(max,p.x+w);
  }
  const x=clamp(me.x*.445+play.x*.231,min,max);
  const tx=x*cs,tz=z-x*sn;
  return camera([tx-sn*c*distance,y+s*distance,tz-cs*c*distance],[tx,y,tz],fov);
}
