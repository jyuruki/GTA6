import {appearanceVariant} from './human-appearance.js';

// A beat has four times. Let a thought develop, hold the gesture through
// the word, then let the elbow lead the hand back to a resting position.
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const beat=(t,inAt,apex,hold,outAt)=>smooth((t-inAt)/(apex-inAt))*(1-smooth((t-hold)/(outAt-hold)));

function direction(p,scene,u){
  const talking=p.pose==='talk',face=appearanceVariant(p);
  const opening=scene.title==='Spare Keys'&&scene.count===2&&(!scene.direction||scene.direction.beat==='intro');
  const arms=[null,null];
  let lean=0,tilt=0,nod=0,yaw=0,pitch=0,brow=0,smile=0;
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
  }else if(scene.title==='Sugar Glass'&&scene.direction?.beat==='intro'){
    // The glassmaker's drawing sits low. Both actors follow its lines
    // up to the proposed lintel, then meet each other's eyes again.
    if(scene.speaker==='Lucia'){
      const sketch=beat(u,.061,.204,.246,.383);
      const frame=beat(u,.271,.47,.615,.773);
      const delivery=beat(u,.689,.816,.883,1);
      if(talking){
        lift(0,.76*sketch+.937*frame,.241+.22*frame,.26-.48*frame,.106+.63*frame,.186,1.326);
        lift(1,.911*frame+.698*delivery,.235,.15-.368*frame,.825,.16,1.302);
        yaw=.304*sketch+.753*beat(u,.22,.392,.557,.719);
        pitch=-.272*sketch+.242*frame;
        nod=-.073*delivery;lean=.047*sketch+.061*delivery;
        tilt=.069*sketch-.046*delivery;brow=.619*frame;smile=.361*sketch-.187*delivery;
      }else{
        yaw=-.335*sketch-.733*beat(u,.31,.467,.628,.838);
        pitch=-.125*sketch+.177*frame;tilt=.071*frame;
        nod=-.096*beat(u,.818,.869,.905,.973);
        brow=.44*frame;smile=-.246*frame;
      }
    }else{
      // Each promise gets a small denial. The quiet beat between the
      // second and third phrases is where the listener starts to smile.
      const first=beat(u,0,.146,.181,.289),second=beat(u,.25,.383,.437,.58);
      const answer=beat(u,.541,.742,.872,1);
      if(talking){
        lift(0,.86*first+.772*second,.137,.096,.804,.133,1.27);
        lift(1,.931*answer,.171,.278,1.079,.062,1.51);
        yaw=-.295*first+.226*second;pitch=-.079*first+.082*answer;
        nod=-.104*beat(u,.61,.751,.779,.917);lean=.043*answer;
        tilt=.057*first-.04*second;smile=.873*answer;brow=.67*second+.336*answer;
      }else{
        tilt=-.073*second;smile=.273*second+.877*answer;
        nod=-.083*beat(u,.723,.828,.844,1);brow=.87*first;
      }
    }
  }else if(scene.title==='Last Light'&&scene.direction?.beat==='intro'){
    // He frames the old photograph with his hands, then follows the
    // skyline. She picks up the same line of sight on the next turn.
    if(scene.speaker==='Jason'){
      const print=beat(u,.13,.294,.416,.604);
      const coast=beat(u,.394,.633,.716,.99);
      if(talking){
        lift(0,.74*print,.162,.284,.19,.048,1.47);
        lift(1,.8*print+.96*coast,.181+.27*coast,.38-.461*coast,.61+.386*coast,.07+.12*coast,1.45-.19*coast);
        yaw=.565*beat(u,.379,.515,.713,.94);
        pitch=.194*coast-.139*print;tilt=.043*print;lean=.037*print;
        nod=-.047*print+.044*coast;brow=.52*coast;smile=.37*print-.129*coast;
      }else{
        yaw=-.614*beat(u,.527,.682,.789,1);
        pitch=.138*coast-.078*print;
        nod=-.04*beat(u,.232,.36,.409,.54);
        tilt=.057*coast;brow=.236*coast;smile=.329*coast;
      }
    }else{
      const answer=beat(u,.024,.149,.315,.494);
      const horizon=beat(u,.39,.618,.729,.975);
      if(talking){
        lift(0,.912*horizon,.454,-.241,.75,.189,1.467);
        lift(1,.772*answer,.193,.195,.979,.085,1.32);
        yaw=-.626*beat(u,.277,.515,.722,.998);
        pitch=.214*horizon;lean=.048*answer;tilt=-.062*answer;
        nod=-.074*answer+.036*horizon;brow=.636*answer+.28*horizon;smile=.731*answer+.563*horizon;
      }else{
        yaw=.517*beat(u,.506,.676,.841,1);pitch=.116*horizon;
        tilt=.052*answer;nod=-.062*beat(u,.299,.431,.48,.571);
        brow=.279*horizon;smile=.623*horizon;
      }
    }
  }else if(scene.direction?.beat==='porch'){
    // The keeper shows the height of the glass with a glance, and
    // plays the two bell strikes on her palm before the held note.
    const key=scene.direction.line;
    const hear=beat(u,.016,.154,.223,.336),palm=beat(u,.09,.336,.437,.69);
    const answer=beat(u,.42,.687,.856,1);
    const up=key==='start'||key==='favor'||key==='climb'||key==='lamp';
    const present=key==='gift'||key==='hand'||key==='keep'||key==='finish';
    if(!talking){
      const agree=beat(u,.447,.639,.651,.808);
      tilt=.036*palm;nod=-.092*agree;brow=.24*answer;
      if(up){yaw=.384*answer;pitch=.116*answer}
      if(present){smile=.527*answer;pitch=-.097*palm}
    }else if(up){
      const point=beat(u,.223,.448,.629,.923);
      yaw=-.524*beat(u,.07,.248,.422,.701);pitch=.155*point;
      lift(0,point,.529,-.179,.785,.194,1.017);
      lean=.034*answer;nod=.061*point;brow=.625*point;
    }else if(present){
      const ring=beat(u,.051,.143,.149,.245)+beat(u,.227,.322,.334,.491);
      const a=key==='finish'?ring:palm;
      lift(1,.86*palm+.58*answer,.28,.199,1.33,.042,1.086);
      lift(0,.763*a,.251,.423,.331,.061,1.385+.152*a);
      pitch=-.148*palm;smile=.659*answer;tilt=.029*a;
      lean=.062*palm;nod=-.066*a;
    }else if(scene.speaker==='Pearl James'){
      const greeting=key==='intro'||key==='late'||key==='rain';
      lift(greeting?0:1,.918*palm,.337,.178,1.252,.156,1.25);
      if(!greeting)lift(0,.663*answer,.16,.21,.411,.082,1.426);
      yaw=greeting?.272*hear:-.113*palm;lean=.052*palm;
      nod=-.06*answer;tilt=-.062*palm;smile=.554*answer;brow=.42*hear;
    }else{
      if(key==='ask'||key==='hello'){
        lift(1,.773*answer,.232,.041,1.044,.173,1.327);
        brow=.783*answer;tilt=-.067*answer;lean=.05*answer;
      }else{
        lift(0,.767*palm,.193,.32,.675,.061,1.381);
        smile=.52*answer;nod=-.105*hear+.034*palm;
      }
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
  return {arms,lean,tilt,nod,yaw,pitch,brow,smile};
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
