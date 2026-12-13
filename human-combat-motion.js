// Full-body clips in rig space. Each key specifies the joints changed from
// that clip's stance. Angles are radians. The body faces local negative Z.
const joints=['pelvis','spine','head','lThigh','rThigh','lShin','rShin','lFoot','rFoot','lArm','rArm','lElbow','rElbow','offset'];
const size=joints.length*3;
const guard={
  pelvis:[-.05,-.12,.015],spine:[-.07,.13,-.02],head:[.03,-.035,0],
  lThigh:[.25,0,-.07],rThigh:[-.09,0,.13],lShin:[-.28,0,0],rShin:[-.12,0,0],
  lArm:[.78,.37,-.13],lElbow:[1.53,0,0],rArm:[.67,-.39,.18],rElbow:[1.66,0,0]
};
const relaxed={};
const clips=new Map();
function install(name,stance,keys){
  const frames=keys.map(([time,pose])=>{
    const data=new Float32Array(size);
    for(let i=0;i<joints.length;i++){
      const value=pose[joints[i]]||stance[joints[i]];
      if(value)data.set(value,i*3);
    }
    return {time,data};
  });
  clips.set(name,frames);
}
install('jab',guard,[[0,{}],[.17,{spine:[-.065,.27,-.03],lElbow:[1.78,0,0]}],
  [.34,{pelvis:[-.12,.18,-.03],spine:[-.19,.31,-.04],lArm:[1.71,-.06,-.05],lElbow:[.12,0,0],head:[.14,-.35,0],offset:[-.018,0,-.066]}],
  [.58,{pelvis:[-.07,.12,-.025],lArm:[1.32,.06,-.10],lElbow:[.63,0,0],rElbow:[1.77,0,0]}],[1,{}]]);
install('cross',guard,[[0,{}],[.21,{pelvis:[-.04,.20,.04],spine:[-.10,.28,.05],rArm:[.34,-.26,.25],rElbow:[1.90,0,0]}],
  [.41,{pelvis:[-.11,-.29,.025],spine:[-.20,-.46,.07],rArm:[1.79,.04,.02],rElbow:[.13,0,0],lElbow:[1.83,0,0],rFoot:[.34,.27,0],head:[.12,.46,0],offset:[.018,0,-.075]}],
  [.68,{pelvis:[-.11,-.25,.02],spine:[-.09,-.26,.045],rArm:[1.26,-.03,.10],rElbow:[.66,0,0],rFoot:[.26,.18,0]}],[1,{}]]);
install('hook',guard,[[0,{}],[.25,{pelvis:[-.14,-.28,-.13],spine:[-.14,-.32,-.16],lArm:[.36,.28,-.63],lElbow:[1.68,0,0],lThigh:[.45,0,-.16],lShin:[-.56,0,0],offset:[-.05,0,.025]}],
  [.48,{pelvis:[-.06,.34,.015],spine:[-.07,.54,.09],lArm:[1.45,.17,-.93],lElbow:[1.10,-.81,.54],rArm:[.68,-.5,.13],head:[.08,-.48,-.04],lFoot:[.30,-.32,0],offset:[.03,0,-.076]}],
  [.68,{pelvis:[-.05,.41,.06],spine:[-.08,.63,.11],lArm:[1.54,.46,-.67],lElbow:[1.25,-.72,.59],head:[.1,-.60,-.07]}],[1,{}]]);
install('bodyshot',guard,[[0,{}],[.24,{pelvis:[-.15,.18,.10],spine:[-.24,.21,.17],rArm:[.26,-.24,.09],rElbow:[1.80,0,0],lThigh:[.55,0,-.12],rThigh:[.31,0,.13],lShin:[-.71,0,0],rShin:[-.67,0,0]}],
  [.43,{pelvis:[-.32,-.18,.06],spine:[-.36,-.40,.09],head:[.35,.30,-.1],rArm:[1.36,.12,.13],rElbow:[.22,0,0],lArm:[.84,.48,-.17],lThigh:[.57,0,-.11],rThigh:[.37,0,.12],lShin:[-.80,0,0],rShin:[-.70,0,0],offset:[.055,0,-.09]}],
  [.69,{spine:[-.23,-.17,.1],rArm:[1.03,-.07,.17],rElbow:[.86,0,0],lThigh:[.42,0,-.08],lShin:[-.51,0,0]}],[1,{}]]);
install('uppercut',guard,[[0,{}],[.27,{pelvis:[-.19,.19,.10],spine:[-.32,.26,.19],rArm:[.12,-.21,.13],rElbow:[1.33,0,0],lThigh:[.48,0,-.09],rThigh:[.52,0,.11],lShin:[-.70,0,0],rShin:[-.89,0,0],offset:[.04,0,.03]}],
  [.54,{pelvis:[.055,-.20,-.05],spine:[.11,-.40,-.13],head:[-.10,.33,.05],rArm:[1.96,.23,.09],rElbow:[1.21,0,0],rFoot:[.36,.21,0],offset:[.015,0,-.095]}],
  [.68,{spine:[.12,-.43,-.12],rArm:[2.20,.15,.12],rElbow:[1.06,0,0],rFoot:[.25,.22,0]}],[1,{}]]);
install('shove',guard,[[0,{}],[.24,{pelvis:[.12,0,0],spine:[.13,0,0],lArm:[.51,.39,-.25],rArm:[.51,-.39,.25],lElbow:[1.54,0,0],rElbow:[1.54,0,0]}],
  [.43,{pelvis:[-.22,0,0],spine:[-.29,0,0],head:[.23,0,0],lArm:[1.78,.07,-.05],rArm:[1.78,-.07,.05],lElbow:[.15,0,0],rElbow:[.15,0,0],lThigh:[.41,0,-.1],lShin:[-.51,0,0],rThigh:[-.15,0,.12],offset:[0,0,-.11]}],
  [.65,{pelvis:[-.14,0,0],spine:[-.22,0,0],lArm:[1.49,.09,-.07],rArm:[1.49,-.09,.07],lElbow:[.47,0,0],rElbow:[.47,0,0]}],[1,{}]]);
install('frontkick',guard,[[0,{}],[.31,{pelvis:[.10,-.18,.14],spine:[.09,.13,-.13],rThigh:[1.56,0,.12],rShin:[-1.76,0,0],rFoot:[.35,0,0],lThigh:[.20,0,-.12],lShin:[-.32,0,0],rArm:[.33,-.29,.33],offset:[-.07,0,.025]}],
  [.56,{pelvis:[.19,-.18,.15],spine:[.14,.22,-.16],head:[-.23,-.08,0],rThigh:[1.54,.09,.10],rShin:[-.12,0,0],rFoot:[.33,0,0],lThigh:[.19,0,-.11],lShin:[-.24,0,0],lArm:[.89,.42,-.19],rArm:[.05,-.12,.48],rElbow:[.74,0,0],offset:[-.06,0,-.07]}],
  [.73,{pelvis:[.09,-.15,.1],rThigh:[1.18,0,.11],rShin:[-1.72,0,0],rArm:[.49,-.23,.31],offset:[-.055,0,0]}],[1,{}]]);
install('stomp',guard,[[0,{}],[.29,{pelvis:[-.11,-.11,.14],spine:[-.20,.18,-.13],head:[-.32,0,0],rThigh:[1.66,0,.17],rShin:[-1.86,0,0],rFoot:[.39,0,0],lArm:[.65,.08,-.55],rArm:[.55,.07,.57],offset:[-.072,0,-.025]}],
  [.45,{pelvis:[-.16,-.13,.12],spine:[-.30,-.08,-.08],head:[-.32,.08,0],rThigh:[1.32,0,.07],rShin:[-1.42,0,0],rFoot:[.43,0,0],lArm:[.86,.15,-.51],rArm:[.78,-.12,.44],offset:[-.07,0,-.06]}],
  [.58,{pelvis:[-.26,-.18,.045],spine:[-.36,-.21,.08],head:[-.24,.17,0],rThigh:[.97,0,.07],rShin:[-1.02,0,0],rFoot:[.49,0,0],lThigh:[.56,0,-.14],lShin:[-.85,0,0],lArm:[.41,.05,-.39],rArm:[.28,-.12,.33],offset:[-.025,0,-.11]}],
  [.74,{pelvis:[-.18,-.11,.09],spine:[-.22,-.18,.05],head:[-.20,.10,0],rThigh:[1.10,0,.1],rShin:[-1.45,0,0],rFoot:[.33,0,0],offset:[-.05,0,-.065]}],[1,{}]]);
install('tackle',guard,[[0,{}],
  [.19,{pelvis:[-.30,.19,.10],spine:[-.43,.27,.10],head:[.28,-.16,-.05],lThigh:[.98,0,-.13],lShin:[-1.28,0,0],rThigh:[.44,0,.20],rShin:[-.99,0,0],lArm:[.57,.20,-.65],rArm:[.44,-.27,.68],offset:[.04,0,.04]}],
  [.42,{pelvis:[-.78,-.04,.12],spine:[-.49,-.21,.14],head:[.65,.13,-.11],lThigh:[.83,0,-.18],lShin:[-1.63,0,0],rThigh:[.02,0,.18],rShin:[-.51,0,0],lArm:[1.32,.10,-.58],rArm:[1.46,-.33,.35],lElbow:[.73,.41,-.16],rElbow:[1.04,-.49,.16],offset:[.04,0,-.21]}],
  [.67,{pelvis:[-.81,.12,.21],spine:[-.32,-.22,.20],head:[.42,.17,-.17],lThigh:[1.10,0,-.24],lShin:[-2.02,0,0],rThigh:[.55,0,.20],rShin:[-1.57,0,0],lArm:[.93,.32,-.53],rArm:[.91,-.22,.58],lElbow:[.87,.45,0],rElbow:[1.20,-.4,0],offset:[.07,0,-.23]}],
  [.84,{pelvis:[-.25,.13,.10],spine:[-.28,-.10,.11],lThigh:[.72,0,-.14],lShin:[-1.03,0,0],rThigh:[.48,0,.15],rShin:[-.85,0,0],offset:[.03,0,-.10]}],[1,{}]]);
install('stampLeft',guard,[[0,{}],
  [.24,{pelvis:[-.07,.20,-.15],spine:[-.11,-.15,.12],head:[-.20,.08,0],lThigh:[1.49,.12,-.13],lShin:[-1.54,0,0],lFoot:[.37,0,0],rThigh:[.28,0,.10],rShin:[-.56,0,0],lArm:[.87,.18,-.54],rArm:[.45,-.14,.41],offset:[.085,0,-.03]}],
  [.48,{pelvis:[-.19,.25,-.08],spine:[-.26,.22,-.13],head:[-.19,-.16,0],lThigh:[.75,.12,-.20],lShin:[-.74,0,0],lFoot:[.41,0,0],rThigh:[.42,0,.11],rShin:[-.73,0,0],lArm:[.35,.11,-.36],rArm:[.76,-.22,.53],offset:[.032,0,-.12]}],
  [.67,{pelvis:[-.14,.18,-.10],spine:[-.17,.13,-.07],lThigh:[.89,.08,-.16],lShin:[-1.10,0,0],rThigh:[.30,0,.12],rShin:[-.49,0,0],offset:[.053,0,-.065]}],[1,{}]]);
install('heelDrop',guard,[[0,{}],
  [.22,{pelvis:[.06,-.15,.15],spine:[.08,.16,-.12],rThigh:[1.45,0,.23],rShin:[-1.77,0,0],rArm:[.51,-.19,.58],lArm:[.95,.22,-.62],offset:[-.075,0,.02]}],
  [.42,{pelvis:[.12,-.24,.18],spine:[.17,.25,-.16],head:[-.36,-.08,.04],rThigh:[1.61,.12,.25],rShin:[-.28,0,0],rFoot:[.20,0,0],rArm:[1.09,-.15,.72],lArm:[.78,.17,-.60],lThigh:[.16,0,-.13],lShin:[-.38,0,0],offset:[-.09,0,-.04]}],
  [.62,{pelvis:[-.21,-.24,.07],spine:[-.35,-.30,.10],head:[-.31,.23,0],rThigh:[.66,.16,.16],rShin:[-.47,0,0],rFoot:[.50,0,0],lThigh:[.54,0,-.16],lShin:[-.82,0,0],rArm:[.38,-.15,.42],lArm:[.63,.20,-.48],offset:[-.04,0,-.15]}],
  [.79,{pelvis:[-.15,-.14,.10],spine:[-.23,-.16,.07],rThigh:[.91,.07,.13],rShin:[-.98,0,0],lThigh:[.29,0,-.09],lShin:[-.46,0,0],offset:[-.05,0,-.08]}],[1,{}]]);
install('hitFace',relaxed,[[0,{}],[.20,{pelvis:[.095,-.10,.07],spine:[.15,-.28,.14],head:[.38,-.62,.26],lArm:[.57,.26,-.43],rArm:[.33,-.22,.40],lElbow:[1.17,0,0],rElbow:[.71,0,0],offset:[0,0,.045]}],
  [.53,{pelvis:[.16,-.14,.06],spine:[.20,-.22,.09],head:[.16,-.37,.13],lArm:[.96,.47,-.09],lElbow:[1.78,0,0],lThigh:[-.27,0,-.07],rThigh:[.29,0,.10],rShin:[-.41,0,0],offset:[.02,0,.085]}],[1,guard]]);
install('hitBody',relaxed,[[0,{}],[.28,{pelvis:[-.25,.12,-.11],spine:[-.51,.20,-.16],head:[-.18,.19,.10],lArm:[.62,.64,-.10],rArm:[.53,-.63,.10],lElbow:[1.18,0,0],rElbow:[1.10,0,0],lThigh:[.66,0,-.18],rThigh:[.39,0,.14],lShin:[-.86,0,0],rShin:[-.61,0,0]}],
  [.60,{pelvis:[-.14,.06,-.06],spine:[-.40,.13,-.08],lArm:[.61,.78,-.11],rArm:[.60,-.84,.10],lElbow:[1.08,0,0],rElbow:[.99,0,0],lThigh:[.30,0,-.1],lShin:[-.42,0,0]}],[1,guard]]);
install('stagger',relaxed,[[0,{}],[.23,{pelvis:[.23,-.25,.19],spine:[.17,-.15,.24],head:[.30,-.42,.28],lArm:[.30,.06,-1.08],rArm:[.51,-.18,.91],lElbow:[.70,0,0],rElbow:[.47,0,0],lThigh:[.50,0,-.16],lShin:[-.91,0,0],offset:[.06,0,.07]}],
  [.61,{pelvis:[-.19,.07,-.13],spine:[-.16,.06,-.20],head:[-.11,.17,-.10],lArm:[.51,.13,-.60],rArm:[.29,-.14,.86],rThigh:[.58,0,.21],rShin:[-1.01,0,0],lThigh:[-.22,0,-.07],offset:[-.055,0,.11]}],[1,guard]]);

// Recreation clips share the articulated rig, so equipped weapons are stowed
// while the player shoots a basket or works through a bodyweight squat.
const basketballReady={
  lArm:[.69,.29,-.03],rArm:[.69,-.29,.03],lElbow:[1.03,0,0],rElbow:[1.03,0,0],
  lThigh:[.08,0,-.035],rThigh:[.08,0,.035],lShin:[-.12,0,0],rShin:[-.12,0,0]
};
install('basketball',basketballReady,[[0,{}],
  [.25,{pelvis:[-.08,0,0],spine:[-.05,0,0],lThigh:[.38,0,-.05],rThigh:[.38,0,.05],lShin:[-.64,0,0],rShin:[-.64,0,0],lArm:[.95,.19,-.06],rArm:[.95,-.19,.06],lElbow:[1.20,0,0],rElbow:[1.20,0,0]}],
  [.43,{lArm:[1.50,.12,-.10],rArm:[1.50,-.12,.10],lElbow:[1.17,0,0],rElbow:[1.17,0,0],head:[.14,0,0]}],
  [.61,{lArm:[2.47,.08,-.08],rArm:[2.54,-.08,.08],lElbow:[.15,0,0],rElbow:[.10,0,0],head:[.18,0,0],spine:[.035,0,0],lThigh:[.02,0,-.03],rThigh:[.02,0,.03],lShin:[-.03,0,0],rShin:[-.03,0,0]}],
  [.78,{lArm:[1.92,.16,-.14],rArm:[2.35,-.08,.06],lElbow:[.38,0,0],rElbow:[.16,0,0],head:[.14,0,0]}],[1,{}]]);
install('exercise',relaxed,[[0,{}],
  [.5,{pelvis:[-.10,0,0],spine:[-.12,0,0],head:[.20,0,0],lThigh:[1.10,0,-.10],rThigh:[1.10,0,.10],lShin:[-1.58,0,0],rShin:[-1.58,0,0],lFoot:[.46,0,0],rFoot:[.46,0,0],lArm:[1.40,.12,-.04],rArm:[1.40,-.12,.04],lElbow:[.16,0,0],rElbow:[.16,0,0]}],[1,{}]]);

// Four-step approach, pendulum backswing and a low slide to the foul line.
// The finger sockets drive the bowling ball until the release frame.
const bowlFinish={
  pelvis:[-.26,.03,-.09],spine:[-.28,.04,-.06],head:[.43,-.09,0],
  lThigh:[1.31,0,-.09],lShin:[-1.27,0,0],lFoot:[.21,0,0],
  rThigh:[-.21,.12,.32],rShin:[-.76,0,0],rFoot:[.19,0,0],
  lArm:[.63,.24,-1.19],lElbow:[.14,0,0],rArm:[.76,-.05,.04],rElbow:[.032,0,0]
};
install('bowl',relaxed,[
  [0,{lArm:[.38,.42,.12],rArm:[.24,-.22,-.04],lElbow:[1.36,0,0],rElbow:[1.25,0,0]}],
  [.19,{pelvis:[-.08,0,0],lThigh:[.32,0,-.04],lShin:[-.46,0,0],rThigh:[-.12,0,.04],rShin:[-.2,0,0],
    lArm:[.57,.07,-.55],rArm:[.39,-.1,.07],rElbow:[.18,0,0]}],
  [.42,{pelvis:[-.15,-.15,-.06],spine:[-.15,.02,-.06],head:[.24,.12,0],
    lThigh:[-.16,0,-.04],lShin:[-.48,0,0],rThigh:[.55,0,.04],rShin:[-.46,0,0],
    lArm:[1.03,.12,-.97],rArm:[-1.07,.04,.14],rElbow:[.06,0,0]}],
  [.61,{...bowlFinish,lThigh:[1.08,0,-.09],lShin:[-1.25,0,0],rArm:[-.32,-.07,.06]}],
  [.75,bowlFinish],
  [.92,{...bowlFinish,spine:[-.19,.11,-.02],rArm:[1.94,-.16,-.09],rElbow:[.36,0,0]}],
  [1,{...bowlFinish,pelvis:[-.19,.02,-.05],spine:[-.14,.14,-.03],rArm:[2.26,-.21,-.18],rElbow:[.32,0,0]}]
]);
const defense={
  pelvis:[-.16,0,0],spine:[-.07,0,0],head:[.18,0,0],
  lThigh:[.51,0,-.24],rThigh:[.51,0,.24],lShin:[-.74,0,0],rShin:[-.74,0,0],
  lArm:[.7,.1,-1.03],rArm:[.7,-.1,1.03],lElbow:[.31,0,0],rElbow:[.31,0,0]
};
const contest={lArm:[2.76,.08,-.11],rArm:[2.92,-.12,.1],rElbow:[.06,0,0],lElbow:[.18,0,0],head:[.25,0,0]};
install('contest',relaxed,[[0,defense],[.19,{...defense,lThigh:[.81,0,-.16],rThigh:[.79,0,.15],
  lShin:[-1.33,0,0],rShin:[-1.32,0,0]}],[.43,contest],[.64,{...contest,lArm:[2.32,.13,-.18]}],[.87,defense],[1,defense]]);
install('layup',relaxed,[[0,basketballReady],[.3,{...basketballReady,lThigh:[.34,0,0],lShin:[-.68,0,0],
  rThigh:[.91,0,.07],rShin:[-.88,0,0],rArm:[1.19,-.06,.08]}],
  [.61,{...contest,rThigh:[1.49,0,.06],rShin:[-1.55,0,0],lArm:[1.23,.18,-.75],rArm:[2.77,-.09,-.05]}],
  [.8,{...contest,rThigh:[.79,0,.07],rShin:[-.95,0,0],lArm:[.9,.15,-.4]}],[1,basketballReady]]);
install('chestPass',basketballReady,[[0,{}],[.38,{lArm:[1.45,.14,.09],rArm:[1.45,-.14,-.09],
  lElbow:[.07,0,0],rElbow:[.07,0,0],lThigh:[.52,0,-.08],lShin:[-.49,0,0]}],[1,{}]]);

// Offsets are laid out in the same order as actor-model's joint palette.
export const combatPoseNames=new Set([...clips.keys(),'collapse']);
export function combatRotations(name,time,out){
  const frames=clips.get(name);
  if(!frames)return null;
  let next=1;
  while(next+1<frames.length&&time>frames[next].time)next++;
  const a=frames[next-1],b=frames[next],span=b.time-a.time;
  let f=Math.min(1,Math.max(0,(time-a.time)/span));f*=f*(3-2*f);
  for(let i=0;i<size;i++)out[i]=a.data[i]+(b.data[i]-a.data[i])*f;
  return out;
}
export const combatChannelCount=size;
