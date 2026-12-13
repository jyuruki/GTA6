// Short, interruptible free-roam activities. The same action button works on touch,
// keyboard and controller; simulation time controls every timing window.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const clean=n=>Number.isFinite(n)?Math.max(0,Math.floor(n)):0;
export function createRecreation(sites=[],io){
  let run=null,flight=null,clock=0,record={baskets:0,bestRound:0,fish:0,biggest:0,workouts:0};
  const available=()=>io.available()&&io.onFoot();
  const nearby=()=>available()?sites.find(s=>s.kind!=='bowling'&&distance(io.player(),s.point)<(s.kind==='basketball'?7:2.6)):null;
  const allowed=()=>run&&available()&&distance(io.player(),run.site.point)<(run.site.kind==='basketball'?10:3.8);
  function say(text,time=4){io.notify(text,time)}
  function cancel(quiet=false){if(run&&!quiet)say('Activity ended. Come back whenever you like.');run=null;flight=null}
  function label(){
    if(run&&!allowed())return '';
    if(run?.site.kind==='basketball'){
      if(flight)return 'Shot in the air';
      return run.phase==='charge'?'Release · '+Math.round(power()*100)+'% · aim for 70%':'Shoot basket · '+run.made+' / '+run.shots;
    }
    if(run?.site.kind==='fishing')return run.phase==='wait'?'Waiting for a bite…':run.phase==='bite'?'Bite! Hook fish':
      'Reel · '+Math.round(run.progress*100)+'% · tension '+Math.round(run.tension*100)+'%';
    if(run)return 'Next rep · '+run.reps+' / 6';
    const s=nearby();return s?({basketball:'Play basketball',fishing:'Cast fishing line',workout:'Start workout'}[s.kind]):'';
  }
  const power=()=>run?.phase==='charge'?(Math.sin(run.charge*2.6-Math.PI/2)+1)/2:0;
  function start(site){
    run={site,phase:site.kind==='basketball'?'ready':site.kind==='fishing'?'wait':'reps',shots:0,made:0,charge:0,reps:0,lastRep:clock-.85,
      wait:3+(record.fish%4)*.9,progress:0,tension:.12};
    say(site.kind==='basketball'?'Tap Shoot, then Release near 70%. Five shots per round. Walk away to stop.':
      site.kind==='fishing'?'Watch for a bite, then tap Hook. Reel in short bursts; let tension fall between taps.':
      'Six controlled reps. Tap roughly once each second; rushing does not count.');
  }
  function interact(){
    if(!run){const s=nearby();if(!s)return false;start(s);return true}
    if(!allowed()){cancel();return false}
    if(run.site.kind==='basketball'){
      if(flight)return true;
      if(run.phase==='ready'){run.phase='charge';run.charge=0;return true}
      const aim=power(),made=Math.abs(aim-.70)<=.105,p=io.player(),hoop=run.site.hoop;
      run.phase='ready';run.shots++;
      flight={from:{x:p.x,z:p.z,y:run.site.baseY+1.95},to:{...hoop,x:hoop.x+(made?0:.58),y:run.site.baseY+3.05},age:0,made};
      return true;
    }
    if(run.site.kind==='fishing'){
      if(run.phase==='wait'){say('Keep the float still. Wait for “Bite!” before hooking.');return true}
      if(run.phase==='bite'){run.phase='reel';run.tension=.15;say('Hooked! Tap Reel, then pause to ease the line.');return true}
      run.tension+=.27;
      if(run.tension>1){say('The line snapped. Ease off between reel taps.');cancel(true);return true}
      run.progress=clamp(run.progress+.19,0,1);
      if(run.progress>=1){
        const species=['Mangrove snapper','Spotted seatrout','Redfish','Snook'][record.fish%4],kg=+(1.2+(record.fish*17%37)/10).toFixed(1);
        record.fish++;record.biggest=Math.max(record.biggest,kg);io.event?.('collect');io.save?.();
        say(species+' · '+kg+' kg · caught and released. Fish caught: '+record.fish,6);cancel(true);
      }
      return true;
    }
    const elapsed=clock-run.lastRep;
    if(elapsed<.70){say('Slow down. Give each rep a moment.',1);return true}
    run.lastRep=clock;run.reps++;io.event?.('checkpoint');
    if(run.reps===6){record.workouts++;io.recover?.(8);io.save?.();say('Workout complete · +8 health · '+record.workouts+' sessions');cancel(true)}
    return true;
  }
  function update(dt){
    dt=clamp(dt||0,0,.2);clock+=dt;
    if(!run)return;
    if(!allowed()){cancel();return}
    if(run.phase==='charge')run.charge+=dt;
    if(flight){
      flight.age+=dt;
      if(flight.age>=1.2){
        if(flight.made){run.made++;record.baskets++;io.event?.('collect')}
        const result=flight.made?'Swish!':'Off the rim.';flight=null;
        if(run.shots===5){record.bestRound=Math.max(record.bestRound,run.made);io.save?.();say('Round complete · '+run.made+' / 5 · personal best '+record.bestRound+' / 5',6);cancel(true)}
        else say(result+' '+run.made+' / '+run.shots+' · '+(5-run.shots)+' shots left.',2);
      }
    }
    if(run?.phase==='wait'){
      run.wait-=dt;if(run.wait<=0){run.phase='bite';run.bite=1.35;say('Bite! Tap Hook fish now!',1.4);io.event?.('checkpoint')}
    }else if(run?.phase==='bite'){
      run.bite-=dt;if(run.bite<=0){say('The fish slipped away. Cast again.');cancel(true)}
    }else if(run?.phase==='reel')run.tension=Math.max(.04,run.tension-dt*.23);
  }
  function items(){
    if(flight){const t=clamp(flight.age/1.2,0,1),{from:a,to:b}=flight;return [{type:'recreation-ball',spin:flight.age*8,x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:a.y+(b.y-a.y)*t+Math.sin(t*Math.PI)*2.3,r:.12,color:'#d97732'}]}
    if(run?.site.kind==='fishing')return [{type:'fishing-float',...run.site.water,y:-.48+(run.phase==='bite'?Math.sin(clock*22)*.07:Math.sin(clock*2)*.025),r:.055,color:'#e95c4a'}];
    return [];
  }
  function finishPractice(made){
    const n=Math.min(clean(made),5);
    record.baskets+=n;
    record.bestRound=Math.max(n,record.bestRound);
  }
  return {sites,interact,update,items,cancel,finishPractice,get active(){return !!run},get label(){return label()},get record(){return {...record}},
    get performance(){
      if(!run)return null;
      const p=io.player(),target=run.site.kind==='fishing'?run.site.water:run.site.kind==='basketball'?run.site.hoop:null;
      const a=target?Math.atan2(target.x-p.x,p.z-target.z):p.a;
      if(run.site.kind==='fishing')return {pose:'fish',actionT:0,a};
      if(run.site.kind==='workout')return {pose:'exercise',actionT:clamp((clock-run.lastRep)/.70,0,1),a};
      return {pose:'basketball',actionT:flight?.age<.65?.61+flight.age*.60:run.phase==='charge'?.4*power():0,a};
    },
    get objective(){return run?label()+' · walk away to stop.':''},
    snapshot:()=>({...record}),restore(data){cancel(true);record={baskets:clean(data?.baskets),bestRound:clamp(clean(data?.bestRound),0,5),fish:clean(data?.fish),biggest:clamp(+data?.biggest||0,0,100),workouts:clean(data?.workouts)}}};
}
