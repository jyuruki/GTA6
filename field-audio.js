// Timings match print_score() in scripts/music/supper.py. This is a separate
// source from speech so a field recording never drives an actor's mouth.
export const fieldTakes={
  'Ticket punch':[0,3],
  'Dock chorus':[3.3,5],
  'Junior orchestra':[8.6,5],
  'Little Cuba':[13.9,4]
};
export function createFieldMonitor(context,bus,clips){
  let active=null;
  function stop(){
    const old=active;active=null;
    if(old?.source){try{old.source.stop()}catch{}}
  }
  function play(handle,buffer){
    if(handle!==active)return;
    const [offset,length]=handle.take;
    if(handle.at>=length)return;
    const src=context.createBufferSource();
    src.buffer=buffer;src.connect(bus);
    handle.start=context.currentTime-handle.at;
    handle.source=src;
    src.onended=()=>src.disconnect();
    src.start(context.currentTime,offset+handle.at,length-handle.at);
  }
  function update(record){
    const take=record&&fieldTakes[record.name];
    if(!take){if(active)stop();return}
    const at=record.elapsed;
    if(active&&active.take===take&&at>=active.at){
      active.at=at;
      if(!active.source||Math.abs(context.currentTime-active.start-at)<.33)return;
    }
    stop();
    const handle=active={take,at};
    // Do not block the mission on the network. If decoding is late, join
    // the take in progress. A cancelled request cannot start a stale source.
    clips.get('supper-live').then(data=>play(handle,data)).catch(()=>{});
  }
  return {update,stop};
}
