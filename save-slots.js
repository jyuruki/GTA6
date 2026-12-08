// Progress is split between the two playable worlds. Sound, control settings and
// unrelated saves can share this origin, so reset only the selected world’s keys.
export const storySaveKey='leonida-drive.campaign.3';
export const stateSaveKey='leonida-drive.state.1';

export function resetStampKey(statewide){
  return (statewide?stateSaveKey:storySaveKey)+'.reset';
}
export function readResetStamp(statewide){
  try{return globalThis.localStorage?.getItem(resetStampKey(statewide))||''}catch{return ''}
}
export function clearWorldProgress(storage, scope){
  if(!['story','state','both'].includes(scope))throw new Error('Unknown save slot');
  const story=scope!=='state',state=scope!=='story',keys=new Set();
  function addLoadout(base){
    for(const suffix of ['', '.migrated','.Jason','.Lucia'])keys.add(base+suffix);
  }
  if(story){
    keys.add(storySaveKey);
    keys.add('ld-garageDone');keys.add('ld-garageActive');
    addLoadout('leonida-drive.loadout.1');
  }
  if(state){
    keys.add(stateSaveKey);keys.add('ld-storm-watch-photos-v1');
    addLoadout('leonida-drive.state-loadout.1');
  }
  // The compact city's only public campus is Chuck's Tackle & Shot.
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i);
    if(key?.startsWith('ld-campus-tour-')&&(key==='ld-campus-tour-tackle'?story:state))keys.add(key);
  }
  const room=storage.getItem('ld-public-room');
  if(room){
    let id;
    try{id=JSON.parse(room)?.id}catch{}
    if(scope==='both'||(id==='tackle'?story:state))keys.add('ld-public-room');
  }
  const stamp=globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random();
  if(story)storage.setItem(resetStampKey(false),stamp);
  if(state)storage.setItem(resetStampKey(true),stamp);
  for(const key of keys)storage.removeItem(key);
}
