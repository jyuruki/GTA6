// Distances are stations on the same surveyed centerline used for the tread,
// grade and road connection. The guide only steers normal on-foot movement.
export function trailPoint(trail,meters){
  const line=trail.points;
  let a=0,b=line.length-1;
  if(meters<=0)return line[0];
  if(meters>=trail.length)return line[b];
  while(b-a>1){
    const i=(a+b)>>1;
    if(line[i].s<=meters)a=i;else b=i;
  }
  const p=line[a],q=line[b],t=(meters-p.s)/(q.s-p.s);
  return {x:p.x+t*(q.x-p.x),z:p.z+t*(q.z-p.z),y:p.y+t*(q.y-p.y),s:meters};
}
export const noteStops=[.22,.51,.79];
export const fieldNotes={
  'kalaga-summit':[
    'On the lower slope, the air smells like pine needles warming in the sun.',
    'Above the forest, low shrubs hold on where a tall crown would catch the wind.',
    'From here the ridges appear blue. A longer stretch of air lies between you and each distant slope.'
  ],
  'sawtooth-ridge':[
    'Pine bark breaks into plates. The deep grooves give beetles a place to hide.',
    'Listen for a hollow knock. Woodpeckers drum to carry a message through the trees.',
    'Look back along the spine of Sawtooth. Each little saddle was a dip on the way up.'
  ],
  'cedar-falls':[
    'A fallen trunk can hold its weight in water. After a shower, the moss stays wet for days.',
    'A gap in the canopy lets ferns and seedlings crowd the sunny edge of the trail.',
    'Look along the crowns for a sudden ripple. A gust of wind reaches the tallest leaves first.'
  ],
  'grassriver-walk':[
    'The water under the planks is moving. A shallow sheet of it flows slowly through the grass.',
    'Watch the open patches between reeds. A heron can stand still long enough to disappear.',
    'A line of higher ground is enough to grow a little island of trees in the slough.'
  ],
  'keys-hammock':[
    'Here a hammock is a patch of broadleaf forest growing a little higher than the tide.',
    'Leaves closest to the shore get a daily dusting of salt from the spray.',
    'Mangrove roots slow the water at the edge of the key. Small fish shelter in the gaps.'
  ],
  'red-bluff':[
    'The first turn takes the long way around the slope. Follow the orange marks through the pines.',
    'Iron in the soil weathers to a rusty shade. It gave this bluff its name.',
    'The road below wraps around the hill. Trace your way back to the first bend from the lookout.'
  ]
};
const limit=(n,max)=>Number.isFinite(n)?Math.max(0,Math.min(max,n)):0;
const fresh=()=>({furthest:0,elapsed:0,visits:0,best:0,notes:0});
export function createHiking(world,state,ctx){
  const trails=world.trails||[];
  let records={},guide=null,stuck=0;
  const who=()=>state.protagonist;
  const record=t=>((records[who()]??={})[t.id]??=fresh());
  const available=()=>trails.length&&ctx.available();
  const near=(margin=1.35)=>available()?world.trailProgress(state.player.x,state.player.z,margin):null;
  function atShelter(t){
    return available()&&ctx.shuttle?.()?.trail===t;
  }
  function stop(){
    guide=null;stuck=0;
  }
  function begin(t,back=false){
    const pos=near();
    const approach=!back&&!pos&&atShelter(t)?ctx.shuttle().access.corners.slice(1):null;
    if(!approach&&(!pos||pos.trail!==t||(back?pos.meters<1:pos.meters>=t.length-1)))return false;
    guide={key:who(),trail:t,back,approach};stuck=0;
    return true;
  }
  function controls(dt,input){
    if(!guide)return input;
    const {key,trail,back}=guide,p=state.player;
    if(who()!==key||Math.hypot(input.moveX||0,input.moveY||0)>.12||input.cancelGuide){
      stop();return input;
    }
    const at=near(),to=back?trail.trailhead:trail.lookout;
    if(guide.approach){
      if(!available()||Math.hypot(trail.trailhead.x-p.x,trail.trailhead.z-p.z)>8){stop();return input}
      let start;
      while((start=guide.approach[0])&&Math.hypot(start.x-p.x,start.z-p.z)<.48){
        guide.approach.shift();
      }
      if(start){
        // Take normal, cancellable walking steps from the shuttle. The
        // unmarked approach cannot increment the trail's passport.
        const a=Math.atan2(start.x-p.x,p.z-start.z);
        return {...input,moveX:0,moveY:2.36/5.7,viewAngle:a,sprint:false};
      }
      guide.approach=null;
    }
    if(!at||at.trail!==trail){stop();return input}
    if(Math.hypot(p.x-to.x,p.z-to.z)<.46||!back&&at.deck){
      if(back)ctx.notify('Trailhead · '+trail.name,3);
      stop();return input;
    }
    const next=trailPoint(trail,at.meters+(back?-1:1)*.94);
    const a=Math.atan2(next.x-p.x,p.z-next.z);
    // Shorten the stride on grades. Leave the normal collision response
    // intact and hand control back if a temporary obstacle blocks the tread.
    const speed=(input.sprint?3.93:2.32)/(1+.80*Math.abs(next.y-at.y));
    return {...input,moveX:0,moveY:speed/5.7,viewAngle:a,sprint:false};
  }
  function step(dt){
    if(!available()){if(guide)stop();return}
    if(guide){
      stuck=state.player.speed<.2?stuck+dt:0;
      if(stuck>1.3){stop();ctx.notify('Path blocked · walk around to resume the guide.',3)}
    }
    if(state.player.speed<.03||guide?.approach)return;
    const pos=near(.85);
    if(!pos)return;
    const {trail,meters}=pos;
    const log=record(trail);
    // Strolling in at the top or driving across a switchback must not
    // count as a through hike. Keep earned field notes across return trips.
    if(log.furthest===trail.length){
      if(meters>5)return;
      log.furthest=0;log.elapsed=0;
    }
    if(meters>(log.furthest===0?16:log.furthest+4.5))return;
    log.elapsed+=dt;
    if(meters<=log.furthest)return;
    log.furthest=meters;
    const notes=noteStops.filter(n=>meters>=trail.length*n).length;
    if(notes>log.notes){
      log.notes=notes;
      ctx.notify('Field note '+notes+' / 3 · '+fieldNotes[trail.id][notes-1],7);
      ctx.sound('collect');ctx.save();
    }
    if(meters>=trail.length-1.15){
      log.furthest=trail.length;log.visits++;
      log.best=log.best?Math.min(log.elapsed,log.best):log.elapsed;
      ctx.notify('Trail stamp · '+trail.name+' · '+Math.round(trail.ascent)+' m climbed',5);
      ctx.sound('collect');ctx.save();
    }
  }
  function restore(data){
    records={};stop();
    for(const name of ['Lucia','Jason']){
      if(!data?.[name])continue;
      const log=records[name]={};
      for(const t of trails){
        const r=data[name][t.id];if(!r)continue;
        const visits=Math.floor(limit(r.visits,99999));
        const high=limit(r.furthest,t.length);
        log[t.id]={furthest:high>=t.length-1.15?(visits?t.length:0):high,
          visits,best:visits?limit(r.best,1e6):0,elapsed:limit(r.elapsed,1e6),notes:Math.floor(limit(r.notes,3))};
      }
    }
  }
  return {trails,near,begin,atShelter,record,controls,step,restore,stop,
    snapshot:()=>records,
    get guide(){return guide&&who()===guide.key?guide:null},
    get label(){return near()?'Trail guide':''}
  };
}
