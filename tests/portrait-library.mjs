import {test} from 'node:test';
import assert from 'node:assert/strict';
import street from '../studio-residents-street.js';
import stage from '../studio-company-street.js';
import {residents,company,portraitBook,preparePortraits} from '../portrait-library.js';
import {earWidth} from '../handset.js';
import {shoreModels,loadShoreTeam} from '../shore-team.js';

test('the street set keeps the full pivots, fits and shoe samples without the close portraits',async()=>{
  assert.ok(await preparePortraits());
  assert.ok(await loadShoreTeam());
  const heads=[];
  for(const [small,full] of [[street,residents],[stage,company]]){
    for(const [name,model] of Object.entries(full)){
      if(!model.meta?.iris||model.meta.name!==name)continue;
      const middle=small[name+'Md'];
      assert.equal(small[name],undefined);
      assert.equal(middle.meta.panel,model.meta.panel);
      assert.equal(middle.meta.height,model.meta.height);
      assert.equal(middle.meta.width,model.meta.width);
      assert.deepEqual(middle.meta.iris,model.meta.iris);
      assert.equal(earWidth(middle),earWidth(model));
      heads.push(model);
    }
  }
  for(const body of ['Classic','Slim'])assert.equal(street[body],residents[body]);
  for(const [name,model] of Object.entries(shoreModels)){
    if(model.meta?.iris&&model.meta.name===name)heads.push(model);
  }
  assert.equal(heads.length,28);
  const cuts=Object.keys(residents).filter(k=>!residents[k].meta&&residents[k+'Lo']);
  assert.equal(cuts.length,14);
  for(const cut of cuts){
    assert.equal(street[cut],undefined);
    for(const {meta:{width,height,name}} of heads){
      assert.ok(height>=.9&&height<=1.1&&Math.round(height*1000)/1000===height);
      assert.equal(earWidth(street[cut+'Md'],width,height),earWidth(residents[cut],width,height),cut+' on '+name);
    }
  }
});

test('a missing or incomplete download keeps the street library usable and retries only after backoff',async()=>{
  let time=0;
  const urls=[],small={LinMd:street.LinMd,GilMd:street.GilMd,Slim:street.Slim,SlimMd:street.SlimMd};
  const book=portraitBook(small,'./faces.js?v=4',async url=>{
    urls.push(url);
    if(urls.length===1)throw Error('connection lost');
    if(urls.length===2)return {default:{Lin:residents.Lin}};
    return {default:{Lin:residents.Lin,Gil:residents.Gil}};
  },()=>time);
  const first=book.load();
  assert.equal(book.load(),first);
  assert.equal(await first,false);
  assert.equal(book.ready,false);
  time=1999;
  for(let i=0;i<180;i++)book.load();
  assert.equal(urls.length,1);
  time++;
  assert.equal(await book.load(),false);
  assert.equal(book.ready,false);
  assert.deepEqual(book.library,small);
  time+=3999;
  book.load();
  assert.equal(urls.length,2);
  time++;
  assert.equal(await book.load(),true);
  assert.equal(book.ready,true);
  assert.equal(book.library.Gil,residents.Gil);
  assert.equal(book.library.LinMd,small.LinMd);
  assert.equal(small.Gil,undefined);
  await book.load();
  assert.equal(urls.length,3);
  assert.match(urls[1],/faces\.js\?v=4&retry=1$/);
  assert.match(urls[2],/faces\.js\?v=4&retry=2$/);
});
