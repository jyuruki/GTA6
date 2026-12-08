// The URL selects the slot before the world, its venues and its inventory open.
export const freePlaySlot=new URLSearchParams(globalThis.location?.search||'').get('mode')==='free';
export const progressSaveKey=freePlaySlot?'leonida-drive.freeroam.1':'leonida-drive.world.1';
const part=progressSaveKey+'.progress.';
const initializedKey='leonida-drive.world.1.initialized';

export const progressKeys={
  garageDone:part+'garage.done',
  garageActive:part+'garage.active',
  album:part+'photos',
  publicRoom:part+'room',
  tour:id=>part+'tour.'+id,
  loadout:owner=>part+'loadout.'+owner
};
export function resetStampKey(){return progressSaveKey+'.reset'}
export function readResetStamp(){
  try{return globalThis.localStorage?.getItem(resetStampKey())||''}catch{return ''}
}
const stamp=()=>globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random();

function removePrefix(storage,prefix){
  for(let i=storage.length-1;i>=0;i--){
    const key=storage.key(i);
    if(key?.startsWith(prefix))storage.removeItem(key);
  }
}

// Run before any subsystem opens its save. A failed cleanup can retry on the
// next launch. Every key touched here belongs to the retired pair of worlds.
export function initializeWorldProgress(storage){
  try{
    storage??=globalThis.localStorage;
    if(!storage)return false;
    if(storage.getItem(initializedKey)==='1')return true;
    const retired=['leonida-drive.campaign.3','leonida-drive.state.1'];
    for(const key of retired)storage.removeItem(key);
    for(const key of ['ld-garageDone','ld-garageActive','ld-public-room','ld-storm-watch-photos-v1'])storage.removeItem(key);
    for(const base of ['leonida-drive.loadout.1','leonida-drive.state-loadout.1']){
      for(const suffix of ['', '.migrated','.Jason','.Lucia'])storage.removeItem(base+suffix);
    }
    removePrefix(storage,'ld-campus-tour-');
    // Older tabs check these tokens before writing their main save. Free the
    // retired data first so setting the tokens works on a full browser store.
    const generation=stamp();
    for(const key of retired)storage.setItem(key+'.reset',generation);
    storage.setItem(initializedKey,'1');
    return true;
  }catch{return false}
}

// A suspended tab can receive pagehide before the reset notification. Its
// album, room and inventory must observe the same generation as its simulation.
export function openProgressStorage(){
  const opened=readResetStamp();
  return {
    getItem(key){return globalThis.localStorage?.getItem(key)??null},
    setItem(key,value){if(readResetStamp()===opened)globalThis.localStorage?.setItem(key,value)},
    removeItem(key){if(readResetStamp()===opened)globalThis.localStorage?.removeItem(key)}
  };
}

export function clearWorldProgress(storage){
  storage.setItem(resetStampKey(),stamp());
  storage.removeItem(progressSaveKey);
  removePrefix(storage,part);
}
