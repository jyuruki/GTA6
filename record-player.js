// One turntable shared by Sol's booth and the apartment. It borrows the game
// audio context, master volume and decoded-clip cache. New selections supersede
// any pending decode, even if the previous request happens to finish last.
import records from './record-sides.js';
import pressing from './keeper-side.js';

const sides=[...records,pressing];
export const recordShelf=unlocked=>unlocked?sides:records;

export function createRecordPlayer({context,master,clips,now=()=>performance.now()/1000}){
  let active=null,generation=0,running=false,audible=false,duck=false;
  const clock=()=>context()?.currentTime??now();
  const seconds=()=>active?Math.min(active.side.duration,active.played+(running?Math.max(0,clock()-active.start):0)):0;
  function lift(){
    generation++;
    if(!active)return;
    const node=active.node;
    active.pending=false;active.node=null;
    if(node){
      const t=node.source.context.currentTime;
      node.gain.gain.setTargetAtTime(0,t,.013);
      try{node.source.stop(t+.096)}catch{}
    }
  }
  function stop(){
    lift();running=false;active=null;
  }
  function volume(){return duck?.127:.684}
  async function drop(){
    const record=active,ac=context();
    if(!record||!ac||!audible||!running||record.node||record.pending||record.failed)return;
    const id=++generation;
    record.pending=true;
    try{
      const pcm=await clips.get(record.side.clip);
      if(id!==generation||active!==record)return;
      const offset=seconds();
      if(offset>=Math.min(record.side.duration,pcm.duration)){stop();return}
      const source=ac.createBufferSource(),gain=ac.createGain();
      source.buffer=pcm;source.connect(gain);gain.connect(master());
      gain.gain.value=0;
      gain.gain.setTargetAtTime(volume(),ac.currentTime,.017);
      const node={source,gain};
      source.onended=()=>{
        if(active?.node===node)record.node=null;
        source.disconnect();gain.disconnect();
      };
      source.start(ac.currentTime,offset);
      record.node=node;
    }catch{
      if(id===generation)record.failed=true;
    }finally{
      if(id===generation)record.pending=false;
    }
  }
  function update(play,hear,speaking=false){
    if(!active)return;
    if(seconds()>=active.side.duration){stop();return}
    if(!play&&running){active.played=seconds();running=false;lift()}
    if(play&&!running){running=true;active.start=clock()}
    if(!hear&&audible)lift();
    audible=hear;
    if(duck!==speaking){
      duck=speaking;
      const node=active.node;
      if(node)node.gain.gain.setTargetAtTime(volume(),clock(),.067);
    }
    if(!active.failed&&!active.pending&&!active.node&&hear&&play)drop();
  }
  function select(i,hear=true){
    const side=Number.isInteger(i)&&sides[i];
    stop();
    if(!side)return;
    active={side,start:clock(),played:0,node:null,pending:false,failed:false};
    running=true;audible=hear;
    if(hear)drop();
    return side;
  }
  return {select,update,stop,get side(){return active?.side||null},get seconds(){return seconds()},
    get failed(){return !!active?.failed}};
}
