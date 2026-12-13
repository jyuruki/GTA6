const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const cue=(t,a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)));
const arm=(power,reach,cross,roll,spread,bend)=>({power,reach,cross,roll,spread,bend});

// Time is local to a complete signal. Looking at the mark precedes the
// arm. The forearm opens on the way up and folds again on its return.
export function shoreSignal(kind,t,side=1){
  const a={arms:[null,null],lean:0,tilt:0,nod:0,yaw:0,pitch:0,brow:0,smile:0};
  const s=side?1:-1;
  if(kind==='welcome'){
    const meet=cue(t,.01,.24,1.81,2.29),raise=cue(t,.06,.467,1.343,1.86);
    const flick=Math.sin((t-.304)*10.92)*cue(t,.247,.475,1.342,1.602);
    a.arms[side]=arm(raise,.518+.124*flick,-.35,1.29+.245*flick,1.82+.268*flick,.788-.14*flick);
    a.nod=-.104*cue(t,.122,.266,.315,.485)-.039*cue(t,.448,.56,.58,.683);
    a.tilt=-s*.066*meet;a.lean=.063*meet;a.smile=.53*meet;a.brow=.263*raise;
  }
  if(kind==='turn'){
    const glance=cue(t,0,.348,1.264,1.87),indicate=cue(t,.211,.692,1.715,2.308);
    const extend=cue(t,.418,.815,1.526,1.961);
    a.arms[side]=arm(indicate,1.02+.459*extend,-.311,.512+.331*extend,.342+.7*extend,1.104-.941*extend);
    a.arms[1-side]=arm(.42*indicate,.28,.18,.817,.07,.72);
    a.nod=-.064*cue(t,.095,.307,.431,.595);
    a.yaw=.592*s*glance;a.pitch=.082*glance;a.lean=.047*indicate;
    a.smile=.17*indicate;a.brow=.119*glance;
  }
  if(kind==='count'){
    const hold=cue(t,.005,.383,1.814,2.234);
    const r=Math.cos((t-.364)*9.094);
    a.arms[side]=arm(hold,.387+.142*r,.072,.729,.151,1.016+.113*r);
    a.arms[1-side]=arm(hold,.452-.138*r,.024,.768,.113,.999-.141*r);
    a.lean=.088*hold;a.nod=(-.036-.037*r)*hold;a.brow=.22*hold;
  }
  if(kind==='watch'){
    const look=cue(t,.017,.641,1.971,2.636);
    const from=Math.cos((t+.09)*2.307);
    a.arms[side]=arm(look,.002,.013,.571,.117,.794);
    a.yaw=s*.584*from*look;a.tilt=-s*.034*look;a.pitch=.051*look;
    a.lean=.036*look;a.smile=.105*look;
  }
  return a;
}

export function directShore(p,kind,t,side=1,contact={yaw:0,pitch:0,distance:2}){
  const acting=shoreSignal(kind,t,side);
  p.acting=acting;
  p.eyeContact={...contact,yaw:contact.yaw+acting.yaw,pitch:contact.pitch+acting.pitch};
  return p;
}
