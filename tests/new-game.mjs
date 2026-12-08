import assert from 'node:assert/strict';
import test from 'node:test';
import {clearWorldProgress,initializeWorldProgress,openProgressStorage,progressKeys,progressSaveKey,resetStampKey} from '../save-slots.js';

function browserStorage(t){
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),data=new Map();
  const storage={get length(){return data.size},key:i=>Array.from(data.keys())[i],getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,writable:true,value:storage});
  t.after(()=>{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete globalThis.localStorage});
  return storage;
}

test('the first statewide launch wipes both retired saves and their side progress exactly once',t=>{
  const storage=browserStorage(t),old=['leonida-drive.campaign.3','leonida-drive.state.1','ld-public-room',
    'ld-garageDone','ld-garageActive','ld-storm-watch-photos-v1','ld-campus-tour-tackle','ld-campus-tour-bluecurrent'];
  for(const base of ['leonida-drive.loadout.1','leonida-drive.state-loadout.1']){
    old.push(...['','.migrated','.Jason','.Lucia'].map(suffix=>base+suffix));
  }
  for(const key of old)storage.setItem(key,'old progress');
  const keep=['ld-muted','ld-radio','ld-look-horizontal','leonida-drive.minimap-scale','another-game.save'];
  for(const key of keep)storage.setItem(key,'preference');
  assert.equal(initializeWorldProgress(),true);
  for(const key of old)assert.equal(storage.getItem(key),null,key);
  for(const key of keep)assert.equal(storage.getItem(key),'preference',key);
  assert.ok(storage.getItem('leonida-drive.state.1.reset'));
  assert.ok(storage.getItem('leonida-drive.campaign.3.reset'));
  const remove=storage.removeItem;storage.removeItem=()=>{throw Error('cleanup already ran')};
  storage.setItem(progressSaveKey,'current game');storage.setItem(progressKeys.album,'new pictures');
  assert.equal(initializeWorldProgress(),true);
  assert.equal(storage.getItem(progressSaveKey),'current game');assert.equal(storage.getItem(progressKeys.album),'new pictures');
  storage.removeItem=remove;
});

test('New game removes the unified save, both inventories, room, tours, photos and garage progress',t=>{
  const storage=browserStorage(t);initializeWorldProgress();
  const keys=[progressSaveKey,progressKeys.garageDone,progressKeys.garageActive,progressKeys.publicRoom,progressKeys.album,
    progressKeys.tour('tackle'),progressKeys.tour('bluecurrent'),progressKeys.loadout('Lucia'),progressKeys.loadout('Jason')];
  const older=openProgressStorage();
  for(const key of keys)storage.setItem(key,'saved');
  storage.setItem('ld-radio','2');storage.setItem('another-game.save','keep');
  clearWorldProgress(storage);
  assert.ok(storage.getItem(resetStampKey()));
  for(const key of keys)assert.equal(storage.getItem(key),null,key);
  assert.equal(storage.getItem('ld-radio'),'2');assert.equal(storage.getItem('another-game.save'),'keep');
  const fresh=openProgressStorage();fresh.setItem(progressKeys.album,'new photo');
  older.setItem(progressKeys.garageActive,'1');older.removeItem(progressKeys.album);
  assert.equal(storage.getItem(progressKeys.garageActive),null);
  assert.equal(storage.getItem(progressKeys.album),'new photo');
});

test('storage denial does not prevent game startup and an interrupted cutover can retry',t=>{
  const storage=browserStorage(t);
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('denied')}});
  assert.equal(initializeWorldProgress(),false);assert.doesNotThrow(openProgressStorage);
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage});
  storage.setItem('ld-campus-tour-tackle','old tour');
  const set=storage.setItem;
  storage.setItem=()=>{throw Error('quota')};
  assert.equal(initializeWorldProgress(),false);
  storage.setItem=set;
  assert.equal(initializeWorldProgress(),true);
  assert.equal(storage.getItem('ld-campus-tour-tackle'),null);
});

test('a campaign open in another tab cannot save over a fresh start',async t=>{
  const {buildWorld}=await import('../world.js'),{createGame}=await import('../sim.js');
  const world=buildWorld({box(){},tri(){},quad(){},cyl(){},water(){}});
  const storage=browserStorage(t);initializeWorldProgress(storage);
  const older=createGame(world);older.start('story');older.act('skip');
  clearWorldProgress(storage);older.save();assert.equal(storage.getItem(progressSaveKey),null);
  const fresh=createGame(world);fresh.start('story');const saved=storage.getItem(progressSaveKey);assert.ok(saved);
  older.destroy();assert.equal(storage.getItem(progressSaveKey),saved);fresh.destroy();
});
