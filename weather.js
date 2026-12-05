// Durations are active play seconds. A longer clear spell follows the first squall.
// These fronts use their own clock, so changing time of day never advances the weather.
const fronts=[
  ['clear',96],['cloudy',46],['rain',84],['storm',64],['rain',40],['cloudy',54],
  ['clear',165],['cloudy',37],['rain',62],['cloudy',43],['clear',117],['cloudy',65]
];
const targets={
  clear:{cloud:.07,rain:0,wind:.12},
  cloudy:{cloud:.74,rain:0,wind:.39},
  rain:{cloud:.84,rain:.61,wind:.52},
  storm:{cloud:1,rain:1,wind:.92}
};
const modes=['auto','clear','rain','storm'];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const bounded=(n,lo,hi,fallback)=>Number.isFinite(n)?clamp(n,lo,hi):fallback;
const slide=(value,goal,seconds,dt)=>goal+(value-goal)*Math.exp(-dt/seconds);

export function createWeather(){
  const state={mode:'auto',kind:'clear',...targets.clear,wetness:0,lightning:0,lightningId:0,forecast:{kind:'cloudy',seconds:96}};
  let index=0,remaining=fronts[0][1],flashIn=6,flashAge=1;
  function forecast(){
    const auto=state.mode==='auto';
    state.forecast.kind=auto?fronts[(index+1)%fronts.length][0]:state.kind;
    state.forecast.seconds=auto?Math.ceil(remaining):null;
  }
  function setMode(mode,immediate=false){
    if(!modes.includes(mode))return false;
    const wasStorm=state.kind==='storm';
    state.mode=mode;
    state.kind=mode==='auto'?fronts[index][0]:mode;
    if(!wasStorm&&state.kind==='storm')flashIn=5.6;
    if(immediate){
      Object.assign(state,targets[state.kind]);
      state.wetness=state.rain;
      state.lightning=0;flashAge=1;
    }
    forecast();return true;
  }
  function advance(dt){
    const to=targets[state.kind];
    state.cloud=slide(state.cloud,to.cloud,4.4,dt);
    state.wind=slide(state.wind,to.wind,5.3,dt);
    // Roads retain water after the shower ends. Integrate a two-stage
    // response exactly, so grip and rain are independent of frame cadence.
    const rainBefore=state.rain,rainTime=4.8;
    const wetTime=to.rain>=state.wetness?20:85;
    const rainDecay=Math.exp(-dt/rainTime),wetDecay=Math.exp(-dt/wetTime);
    state.rain=to.rain+(rainBefore-to.rain)*rainDecay;
    state.wetness=clamp(to.rain+(state.wetness-to.rain)*wetDecay+
      (rainBefore-to.rain)*rainTime/(rainTime-wetTime)*(rainDecay-wetDecay),0,1);
    flashAge+=dt;
    if(state.kind==='storm'){
      flashIn-=dt;
      while(flashIn<=0){
        state.lightningId++;
        flashAge=-flashIn;
        // Vary the interval deterministically so a restored storm stays in sync.
        const n=Math.imul(state.lightningId,2654435761)>>>0;
        flashIn+=14+n/4294967296*16;
      }
    }
    const t=clamp(flashAge/.58,0,1);
    state.lightning=t===1?0:Math.sin(t*Math.PI)*Math.exp(-2*t)*1.95;
  }
  function update(dt){
    if(!Number.isFinite(dt)||dt<=0)return;
    if(state.mode!=='auto'){advance(dt);return;}
    let left=dt;
    while(left>0){
      const step=Math.min(remaining,left);
      advance(step);remaining-=step;left-=step;
      if(remaining<1e-7){
        index=(index+1)%fronts.length;remaining=fronts[index][1];state.kind=fronts[index][0];
        if(state.kind==='storm')flashIn=5.6;
      }
    }
    forecast();
  }
  function save(){
    const {mode,rain,cloud,wind,wetness,lightningId}=state;
    return {mode,index,remaining,rain,cloud,wind,wetness,lightningId,flashIn,flashAge:Math.min(1,flashAge)};
  }
  function restore(data){
    const d=data||{};
    index=Number.isInteger(d.index)&&d.index>=0&&d.index<fronts.length?d.index:0;
    remaining=bounded(d.remaining,.001,fronts[index][1],fronts[index][1]);
    setMode(modes.includes(d.mode)?d.mode:'auto',true);
    for(const key of ['cloud','wind','rain','wetness'])state[key]=bounded(d[key],0,1,state[key]);
    state.lightningId=Math.floor(bounded(d.lightningId,0,Number.MAX_SAFE_INTEGER,0));
    flashIn=bounded(d.flashIn,.001,31,5.6);
    flashAge=bounded(d.flashAge,0,1,1);
    advance(0);forecast();
  }
  return {state,setMode,update,save,restore};
}
