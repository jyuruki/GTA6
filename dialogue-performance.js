import {appearanceVariant} from './human-appearance.js';

// A beat has four times. Let a thought develop, hold the gesture through
// the word, then let the elbow lead the hand back to a resting position.
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const beat=(t,inAt,apex,hold,outAt)=>smooth((t-inAt)/(apex-inAt))*(1-smooth((t-hold)/(outAt-hold)));

function direction(p,scene,u){
  const talking=p.pose==='talk',face=appearanceVariant(p);
  const opening=scene.title==='Spare Keys'&&scene.count===2&&(!scene.direction||scene.direction.beat==='intro');
  const arms=[null,null];
  let lean=0,tilt=0,nod=0,yaw=0,pitch=0,brow=0;
  function lift(i,power,reach,cross,roll,spread,bend){
    // Shoulder flexion, shoulder rotation and forearm supination are
    // independent, so a hand can turn over without crossing the midline.
    arms[i]={power,reach,cross,roll,spread,bend};
  }
  if(opening&&scene.speaker==='Lucia'){
    // A glance away from Ellis before the admission, then both palms open.
    const mother=beat(u,.008,.18,.32,.56),place=beat(u,.36,.67,.82,.999);
    if(talking){
      const ask=beat(u,.38,.62,.67,.94);
      const first=beat(u,.01,.19,.24,.41);
      lift(1,.95*mother+.78*place,.135+.17*place,.57-.46*place,.34+.84*place,.038+.119*place,1.45-.31*place);
      lift(0,.92*place,.236,.34-.23*ask,1.04,.068+.15*ask,1.29);
      yaw=-.33*first;pitch=-.135*first-.034*ask;
      tilt=.074*first-.056*place;lean=.075*ask;
      nod=-.062*mother+.032*place;brow=.75*place;
    }else{
      nod=-.084*beat(u,.24,.36,.38,.52)+.031*place;
      tilt=.048*place;brow=.24*mother;
    }
  }else if(opening&&scene.speaker==='Jason'){
    // His glance up the street arrives before the hand indicating Bayside.
    const yes=beat(u,.012,.087,.10,.21),up=beat(u,.11,.245,.36,.52);
    const club=beat(u,.505,.703,.877,1);
    if(talking){
      lift(0,up,.41,-.21,.59,.24,1.54);
      lift(1,.86*club,.225,.27,.96,.106,1.27);
      yaw=-.55*beat(u,.067,.202,.34,.48);pitch=.18*up;
      lean=.046*club;tilt=-.04*up;nod=-.11*yes-.054*club;
      brow=.35*up;
    }else{
      yaw=.46*beat(u,.21,.335,.425,.63);
      pitch=.12*beat(u,.23,.337,.41,.61);
      nod=-.105*beat(u,.715,.806,.836,.971);
      tilt=-.046*club;brow=.36*yes;
    }
  }else{
    // Without authored marks, vary the hand and timing by performer, line
    // and punctuation. A question holds the open palm through the answer.
    const seed=(face+(scene.index||0)+(scene.text||'').length)%6;
    const question=/[?]\s*$/.test(scene.text||'');
    const thought=beat(u,.02,.19+.013*seed,.33,.57);
    const close=beat(u,.448,.67,question?.868:.77,1);
    if(talking){
      lift(seed%2,(.71+.053*seed)*thought,.215,.17+.046*seed,.43+.1*seed,.096,1.47);
      lift(1-seed%2,(question?.97:.78)*close,.28,.208,question?1.09:.71,.114,1.29);
      tilt=.041*(thought-close);lean=.044*thought+.061*close;
      brow=question?.74*close:.29*thought;
      nod=-.058*thought+.025*close;
    }else{
      const agree=beat(u,.39+.031*seed,.59+.022*seed,.62+.023*seed,.845+.024*seed);
      nod=-.077*agree;tilt=.035*thought;brow=.22*close;
    }
  }
  return {arms,lean,tilt,nod,yaw,pitch,brow};
}

export function directPerformance(p,scene,seconds,duration){
  if(!p.eyeContact||p.cinemaProp||(p.pose!=='watch'&&p.pose!=='talk'))return;
  const u=Math.min(1,Math.max(0,seconds/Math.max(.5,duration)));
  const action=direction(p,scene,u);
  // Stage copies only. A glance must not change the NPC's path or leave
  // its eye target pointing down the street after the scene finishes.
  p.acting=action;
  p.eyeContact={...p.eyeContact,yaw:p.eyeContact.yaw+action.yaw,pitch:p.eyeContact.pitch+action.pitch};
}
