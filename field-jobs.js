// Free-roam work is offered at a person in the world. Road goals guide driving;
// the smaller prop and contact markers are used for the on-foot interactions.
const scripts={
  matinee:{title:'The Last Matinee',start:'cadencedrivein',stops:['splicelibrary','tinearradio','cadencedrivein'],payout:290,
    intro:'Delia: We promised the neighborhood one more picture. Bring the rust-red feature can from Splice House. The blue one is just trailers.'},
  water:{title:'High Water Mark',start:'highwateroffice',stops:['reedfloat','houndweir','highwateroffice'],payout:235,
    intro:'Imani: Reed Cut and Hound Creek both need a reading. Start at either staff. Let the float settle before you write it down.'},
  rally:{title:'Even Split',start:'splittime',stops:['splittime','citrusarch','claykiln','splittime'],payout:260,
    intro:'Kit: Bring a car to the start clock. You get two time checks. Match the posted times and there’s a precision bonus.'}
};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const capped=(value,max)=>Number.isFinite(value)?Math.min(max,Math.max(0,value)):0;
const timeLabel=s=>Math.floor(s/60)+'m '+Math.floor(s%60)+'s';

export function createFieldJobs(sites=[],trip,io){
  const byId=new Map(sites.map(s=>[s.id,s]));
  const offers=Object.entries(scripts).filter(([,s])=>[s.start,...s.stops].every(id=>byId.has(id))).map(([id,s])=>{
    const site=byId.get(s.start);
    return {id,title:s.title,name:site.name,contact:site.contact,road:site.road,point:site.point,payout:s.payout,completions:0};
  });
  let run=null,sampling=null,lastPay=0;
  const spec=()=>scripts[run?.id];
  const siteForStep=()=>run&&byId.get(spec().stops[run.phase]);
  function marker(){
    const site=siteForStep();
    if(!site)return null;
    if(run.id==='matinee')return run.phase===0?{...site.point,name:'Splice House film cans'}:site.task;
    if(run.id==='rally')return run.phase===3?site.point:site.road;
    return run.phase===2?site.point:site.task;
  }
  function legPar(index){
    const stops=scripts.rally.stops,points=trip(byId.get(stops[index-1]).road,byId.get(stops[index]).road);
    let meters=0;
    for(let i=1;i<points.length;i++)meters+=distance(points[i-1],points[i]);
    // Allow for the standing start and a turn onto each county road.
    return Math.max(12,Math.round(meters/12+6));
  }
  function objective(){
    if(!run)return '';
    if(run.id==='matinee')return [
      'At Splice House, find the feature reel. June keeps features in rust-red cans and trailers in blue.',
      'Pick up Sal’s restored amplifier from the outdoor bench at Tin Ear Radio.',
      'Return to Cadence and thread the feature into the small projector by the speaker posts.'
    ][run.phase];
    if(run.id==='water'){
      if(sampling)return 'Keep still by the gauge · '+Math.min(4,Math.floor(sampling.time))+' / 4 seconds.';
      if(run.phase===2)return 'Bring both readings to Imani at the High Water Field Office.';
      return run.samples.length?'Take the second reading at '+siteForStep().name+'.':
        'Read the staffs at Reed Cut and Hound Creek in either order. Walk up and start the float reading.';
    }
    if(run.phase===0)return 'Bring a road car to the Split Time starting clock. Stop in the marker and punch in.';
    if(run.phase===3)return 'Park at the motor club and collect your stamped timecard from Kit. Precision bonus · $'+bonus()+'.';
    return 'Drive through '+siteForStep().name+' at '+timeLabel(run.par)+'. Leg clock · '+timeLabel(run.clock)+'.';
  }
  function nearbyOffer(){
    if(!io.available()||!io.onFoot())return null;
    const p=io.player();
    return offers.find(o=>distance(p,o.point)<3.4&&!io.unavailable(scripts[o.id].start+'-host'))||null;
  }
  function availableGauge(){
    if(!io.onFoot()||sampling)return null;
    return scripts.water.stops.slice(0,2).map(id=>byId.get(id)).find(s=>!run.samples.includes(s.id)&&distance(io.player(),s.task)<2.8);
  }
  function reelAtPlayer(){
    const s=siteForStep(),p=io.player();
    return distance(p,s.red)<2.5?'red':distance(p,s.blue)<2.5?'blue':null;
  }
  function label(){
    if(!offers.length||io.blocked())return '';
    if(!run){const o=nearbyOffer();return o?'Meet '+o.contact:''}
    const p=io.player(),site=siteForStep();
    if(run.id==='rally'&&run.phase<3)return run.phase===0&&io.roadCar()&&Math.abs(p.speed||0)<.8&&distance(p,site.road)<9?'Punch start clock':'';
    if(!io.onFoot())return '';
    if(run.id==='matinee'&&run.phase===0){
      const can=reelAtPlayer();
      return can==='red'?'Open rust-red can':can==='blue'?'Open blue can':'';
    }
    if(run.id==='water'&&run.phase<2)return availableGauge()?'Read gauge':'';
    if(distance(p,marker())>3.2)return '';
    if(run.id==='matinee')return run.phase===1?'Collect amplifier':'Thread the projector';
    return io.unavailable(site.id+'-host')?'':run.id==='water'?'File both readings':'Collect timecard';
  }
  function bonus(){return run?.errors.reduce((sum,e)=>sum+Math.max(0,65-Math.round(e)*3),0)||0}
  function finish(message){
    const offer=offers.find(o=>o.id===run.id);
    lastPay=offer.payout+bonus();offer.completions++;run=sampling=null;
    io.pay(lastPay);io.signal('reward');io.changed();io.notify(message+' · +$'+lastPay,5);
  }
  function step(message){
    io.signal('checkpoint');io.changed();io.notify(message||objective(),5);
  }
  function interact(){
    const action=label();
    if(!action)return false;
    if(!run){
      const o=nearbyOffer();
      run={id:o.id,phase:0,samples:[],errors:[],clock:0,par:0};
      step(spec().intro);return true;
    }
    if(run.id==='matinee'){
      if(run.phase===0&&reelAtPlayer()==='blue'){io.notify('The leader reads COMING ATTRACTIONS. June nods toward the rust-red can.',4);return true}
      if(run.phase===2)finish('The projector catches. Delia lifts the shutter for the neighborhood');
      else{run.phase++;step(run.phase===1?'The original feature. Sal has its amplifier waiting at Tin Ear.':'Sal hands over the amp. Delia is waiting beside the projector.')}
    }else if(run.id==='water'){
      if(run.phase===2)finish('Imani pins both readings on the flood board');
      else{sampling={id:availableGauge().id,time:0};io.notify('Hold still while the float settles.',3)}
    }else if(run.phase===0){
      run.phase=1;run.par=legPar(1);step('Clock started · '+siteForStep().name+' in '+timeLabel(run.par)+'.');
    }else finish('Kit stamps your timecard');
    return true;
  }
  function tick(dt){
    if(!run)return;
    if(sampling){
      const site=byId.get(sampling.id);
      if(!io.onFoot()||io.blocked()||distance(io.player(),site.task)>2.8||Math.abs(io.player().speed||0)>.5){
        sampling=null;io.notify('The float moved. Start a fresh reading at the staff.',3);return;
      }
      sampling.time+=dt;
      if(sampling.time>=4){
        run.samples.push(site.id);sampling=null;
        run.phase=run.samples.length===2?2:site.id==='reedfloat'?1:0;
        step(site.name+' · '+(site.id==='reedfloat'?'2.4 ft':'1.7 ft')+' entered. '+objective());
      }
    }
    if(run?.id==='rally'&&run.phase>0&&run.phase<3){
      run.clock+=dt;
      if(!io.roadCar()||io.blocked()||distance(io.player(),siteForStep().road)>9)return;
      const delta=run.clock-run.par;
      run.errors.push(Math.abs(delta));run.clock=0;run.phase++;
      run.par=run.phase===2?legPar(2):0;
      step('Time check · '+Math.round(Math.abs(delta))+'s '+(delta>=0?'late':'early')+'. '+objective());
    }
  }
  function restore(data,canResume=true){
    run=sampling=null;lastPay=capped(data?.lastPay,390);
    for(const o of offers)o.completions=Math.floor(capped(data?.completed?.[o.id],999999));
    const rec=data?.run,job=rec&&scripts[rec.id];
    if(!canResume||!job||!offers.some(o=>o.id===rec.id)||!Number.isInteger(rec.phase)||rec.phase<0||rec.phase>=job.stops.length)return;
    const samples=[...new Set((Array.isArray(rec.samples)?rec.samples:[]).filter(id=>scripts.water.stops.slice(0,2).includes(id)))];
    const errors=(Array.isArray(rec.errors)?rec.errors:[]).slice(0,2).map(v=>capped(v,1e6));
    if(rec.id==='water'&&(samples.length===2)!==(rec.phase===2))return;
    if(rec.id==='rally'&&errors.length!==Math.max(0,rec.phase-1))return;
    run={id:rec.id,phase:rec.phase,samples,errors,clock:capped(rec.clock,1e6),par:0};
    if(rec.id==='rally'&&rec.phase>0&&rec.phase<3)run.par=legPar(rec.phase);
  }
  return {offers,interact,tick,restore,cancel(){run=sampling=null},
    items(player,time){
      const site=byId.get('cadencedrivein');
      if(!offers.find(o=>o.id==='matinee')?.completions||distance(player,site)>165)return [];
      return [{...site.at(0,3.69),y:0,a:site.a,type:'matinee-screen',frame:Math.floor(time*2.5)%20}];
    },
    snapshot:()=>({run:run&&{...run,samples:[...run.samples],errors:[...run.errors]},lastPay,completed:Object.fromEntries(offers.map(o=>[o.id,o.completions]))}),
    get active(){return !!run},get title(){return spec()?.title},get objective(){return objective()},get label(){return label()},
    get target(){return marker()},get road(){return siteForStep()?.road},get lastPay(){return lastPay},
    get progress(){return run?(run.id==='water'?Math.min(3,run.samples.length+1):run.phase+1)+' / '+spec().stops.length:''}
  };
}
