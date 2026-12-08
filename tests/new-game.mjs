import assert from 'node:assert/strict';
import test from 'node:test';
import {clearWorldProgress,storySaveKey,stateSaveKey} from '../save-slots.js';

for(const scope of ['story','state','both']){
  test('starting over clears all progress for '+scope+' and preserves settings',()=>{
    const story=[storySaveKey,'ld-garageDone','ld-garageActive','ld-campus-tour-tackle',
      'leonida-drive.loadout.1','leonida-drive.loadout.1.migrated','leonida-drive.loadout.1.Lucia','leonida-drive.loadout.1.Jason'];
    const state=[stateSaveKey,'ld-storm-watch-photos-v1','ld-campus-tour-bluecurrent',
      'leonida-drive.state-loadout.1','leonida-drive.state-loadout.1.migrated','leonida-drive.state-loadout.1.Jason'];
    const settings=['ld-muted','ld-radio','ld-look-horizontal','leonida-drive.minimap-scale','another-game.save'];
    for(const roomId of ['tackle','bluecurrent']){
      const data=new Map([...story,...state,...settings].map(k=>[k,'saved']));
      data.set('ld-public-room',JSON.stringify({id:roomId}));
      const store={get length(){return data.size},key:i=>Array.from(data.keys())[i],getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
      clearWorldProgress(store,scope);
      for(const key of story)assert.equal(data.has(key),scope==='state',key);
      for(const key of state)assert.equal(data.has(key),scope==='story',key);
      for(const key of settings)assert.ok(data.has(key),key);
      assert.equal(data.has('ld-public-room'),roomId==='tackle'?scope==='state':scope==='story');
    }
  });
}

test('a campaign open in another tab cannot save over a fresh start',async t=>{
  const {buildWorld}=await import('../world.js'),{createGame}=await import('../sim.js');
  const world=buildWorld({box(){},tri(){},quad(){},cyl(){},water(){}});
  const data=new Map(),previous=globalThis.localStorage;
  const storage={get length(){return data.size},key:i=>Array.from(data.keys())[i],getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  globalThis.localStorage=storage;
  t.after(()=>{if(previous)globalThis.localStorage=previous;else delete globalThis.localStorage});
  const older=createGame(world);older.start('story');older.act('skip');
  clearWorldProgress(storage,'story');older.save();assert.equal(data.has(storySaveKey),false);
  const fresh=createGame(world);fresh.start('story');const saved=storage.getItem(storySaveKey);
  older.destroy();assert.equal(storage.getItem(storySaveKey),saved);fresh.destroy();
});
