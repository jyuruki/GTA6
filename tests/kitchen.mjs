import test from 'node:test';
import assert from 'node:assert/strict';
import {createCityServices} from '../city-services.js';
import {products,recipes,catalog,cookbook,stores,sections,cookBand,dialAt,pantryLimit,basketLimit,mealLimit} from '../kitchen.js';
import {geometry} from '../interior.js';
import {buildCivicVenue} from '../civic-venues.js';
import {openFloor,routeToNode} from '../venue-routes.js';
import {previewFood} from '../market-art.js';
import {packDisplay,roomColor} from '../room-mesh.js';
import {buildStateWorld} from '../state-world.js';
import {createGame} from '../sim.js';
import {progressSaveKey} from '../save-slots.js';

const [palm,port]=stores;
function rig(){
  const state={cash:500,health:57,elapsedSeconds:0};
  let writes=0;
  const services=createCityServices(state,()=>null,()=>writes++);
  return {g:state,k:services.kitchen,services,get saved(){return writes}};
}
function buy(k,store,keys){
  for(const item of keys)assert.equal(k.change(store,item,1),'');
  const bill=k.basket(store);
  assert.deepEqual(k.pay(store),bill);
  return bill.total;
}

test('each ingredient has a physical, walkable counter and a use in a recipe',()=>{
  const atlas=(width,height)=>({width,height,getContext:()=>null});
  for(const id of stores){
    const room=buildCivicVenue('grocery',geometry(false),atlas,{id,name:'Store'});
    const displays=new Set(room.nodes.map(n=>n.department));
    assert.deepEqual(displays,new Set(Object.keys(sections)));
    for(const n of room.nodes){
      assert.equal(n.zone,sections[n.department]);
      assert(openFloor(room,n.x,n.z));
      for(const m of room.nodes)if(n!==m)assert(routeToNode(room,n,m));
    }
    for(const p of products){
      assert(displays.has(p.section),p.name);
      assert(recipes.some(r=>r.needs.includes(p.id)),p.name);
    }
  }
});

test('the shopping list follows a recipe across departments, with separate local baskets and discounts',()=>{
  const r=rig(),{g,k}=r;
  assert(k.track('parfait'));assert.deepEqual(k.missing('parfait'),['orange','yogurt']);
  const cash=g.cash;
  for(const store of stores){
    for(const id of cookbook.parfait.needs){
      assert(k.display(store,id).listed);
      assert.equal(k.change(store,id,1),'');
      assert(!k.display(store,id).listed);
    }
    assert.deepEqual(k.missing('parfait',store),[]);
    assert.equal(k.missing('parfait').length,2);
    assert(k.start('parfait'));assert(!k.data.batch);
  }
  assert.equal(g.cash,cash);
  assert.equal(k.basket(palm).total,4);
  assert.equal(k.basket(port).total,5);
  assert(k.display(port,'snapper').price<k.display(palm,'snapper').price);
  const original=structuredClone(k.data);
  g.cash=3;
  const writes=r.saved;
  assert.match(k.pay(palm).error,/need/);
  assert.equal(r.saved,writes);
  assert.equal(g.cash,3);
  assert.deepEqual(k.data,original);
  g.cash=50;
  assert.equal(k.pay(palm).total,4);assert(k.pay(palm).error);
  assert.equal(g.cash,46);
  assert.equal(k.basket(port).count,2);
  k.discard(port);
  assert.equal(k.pantryCount,2);
  assert.equal(k.data.spent,4);
  assert(!k.track('__proto__'));
  assert(k.change(palm,'constructor',1));
  assert(k.change(palm,'eggs',Infinity));
  assert(k.change('outside','eggs',1));
  assert.equal(k.basket('outside'),null);
});

test('limited stock, delivery, basket and pantry capacity cannot cause a partial charge',()=>{
  const {k,g,services}=rig();
  const qty=k.display(port,'lime').left;
  buy(k,port,Array(qty).fill('lime'));
  assert.equal(k.display(port,'lime').left,0);
  assert(k.change(port,'lime',1));
  g.elapsedSeconds+=1060;
  assert(k.display(port,'lime').left>0);
  for(const p of products.slice(0,basketLimit))assert.equal(k.change(port,p.id,1),'');
  assert(k.change(port,'cheese',1));
  assert.equal(k.basket(port).count,basketLimit);
  assert.equal(k.change(port,'orange',-1),'');
  assert.equal(k.basket(port).count,basketLimit-1);
  assert(k.change(port,'orange',-1));
  services.restore({food:{pantry:Object.fromEntries(products.map(p=>[p.id,12]))}});
  assert.equal(k.pantryCount,pantryLimit);
  const cash=g.cash;
  k.change(palm,'pasta',1);
  assert(k.pay(palm).error);assert.equal(k.basket(palm).count,1);assert.equal(g.cash,cash);
  services.restore({food:{pantry:{pasta:12}}});
  k.change(port,'pasta',1);k.change(port,'cheese',1);
  assert(k.pay(port).error);assert(!k.data.pantry.cheese);
  assert.equal(g.cash,cash);
});

test('every dish supports a timed three-step cook, reload at each step, quality scoring and eating',()=>{
  for(const recipe of recipes){
    const {g,k,services}=rig(),cash=g.cash;
    const price=buy(k,palm,recipe.needs);
    assert(k.track(recipe.id));
    assert.equal(k.start(recipe.id),'');
    assert.equal(k.pantryCount,0);
    assert(k.start(recipe.id));
    assert.equal(k.data.list,null);
    assert.equal(k.step(1,.45),null);
    for(let index=0;index<3;index++){
      const previous=structuredClone(services.record);
      services.restore(JSON.parse(JSON.stringify(previous)));
      assert.deepEqual(services.record,previous);
      assert.equal(k.data.batch.results.length,index);
      const [a,b]=cookBand(recipe,index);
      assert(a>0&&b<1&&b>a);
      assert.equal(k.step(index,NaN),null);
      const result=k.step(index,(a+b)/2);
      assert.equal(result.hit,2);
      assert.equal(k.step(index,.6),null);
      if(index<2)assert.equal(result.meal,null);
      else assert.deepEqual(result.meal,{id:recipe.id,stars:3});
    }
    assert.equal(k.data.batch,null);assert.equal(k.data.best[recipe.id],3);
    assert.equal(g.cash,cash-price);assert.equal(k.data.cooked,1);
    g.health=100;k.eat(0);assert.equal(k.data.meals.length,1);
    g.health=13;k.eat(0);
    assert.equal(g.health,13+recipe.health+12);
    assert.equal(k.data.meals.length,0);
    k.eat(0);assert.equal(g.health,13+recipe.health+12);
  }
});

test('imprecise or assisted timing still yields an edible dish and saved data is sanitized',()=>{
  const {k,services}=rig();
  for(const [dial,stars] of [[null,2],[0,1]]){
    buy(k,port,cookbook.parfait.needs);
    assert(!k.start('parfait'));
    for(let i=0;i<3;i++)k.step(i,dial);
    assert.equal(k.data.meals.at(-1).stars,stars);
    assert.equal(k.data.best.parfait,2);
  }
  for(let i=0;i<300;i++){
    const value=dialAt(i*39,i%3);assert(value>=0&&value<=1);
  }
  const first=k.data.meals[0];
  services.restore({food:{batch:{id:'constructor',results:[99]},list:'bad',
    spent:-1,pantry:{garlic:Infinity,eggs:4.2,unknown:99,yogurt:19,orange:1},
    meals:[{id:'bad',stars:1},{id:'melt',stars:4},null,...Array(55).fill(first)]}});
  assert.equal(k.data.batch,null);assert.equal(k.data.list,null);
  assert.deepEqual(k.data.pantry,{yogurt:12,orange:1});assert.equal(k.data.spent,0);
  assert.equal(k.data.meals.length,mealLimit);assert(k.start('parfait'));
  assert.equal(k.pantryCount,13);
  services.restore({});
  assert.equal(k.pantryCount,0);assert.equal(k.data.meals.length,0);
});

test('food previews use valid Blender triangles and the packed interior buffer preserves positions and colours',()=>{
  for(const name of [...products.map(p=>p.id),...recipes.map(r=>'dish-'+r.id),'Checkout','Basket','Board','Skillet']){
    const model=previewFood(name);
    assert(model.points.length>25&&model.faces.length>22);
    assert(model.size.every(n=>n>0&&n<1));
    for(const f of model.faces){
      assert.match(f.color,/^#[0-9a-f]{6}$/i);
      assert(f.ids.length===3||f.ids.length===4);
      for(const i of f.ids)assert(model.points[i].every(Number.isFinite));
    }
  }
  const atlas=(w,h)=>({width:w,height:h});
  const room=buildCivicVenue('grocery',geometry(false,true),atlas,{id:palm,name:'Market'});
  const data=[];
  for(const f of room.faces.filter(f=>f.display))for(let j=1;j<f.pts.length-1;j++){
    for(const i of [0,j,j+1])data.push(...f.pts[i],...roomColor(f.col).rgba,0,0);
  }
  const {vertices,indices}=packDisplay(data);
  const xyz=new Float32Array(vertices.buffer,0,vertices.byteLength/4);
  assert(vertices.byteLength+indices.byteLength<data.length*4*.55);
  for(let i=0;i<indices.length;i++){
    const src=i*9,k=indices[i]*5;
    for(let j=0;j<3;j++)assert.equal(xyz[k+j],Math.fround(data[src+j]));
    for(let j=0;j<4;j++)assert.equal(vertices[k*4+12+j],Math.round(data[src+3+j]*255));
  }
});

test('the game persists grocery orders, stock, the shopping list, food and a partial batch',t=>{
  const w=buildStateWorld({tri(){},box(){},cyl(){},quad(){},water(){},material(){}});
  const saved=new Map(),before=globalThis.localStorage;
  globalThis.localStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
  t.after(()=>globalThis.localStorage=before);
  let g=createGame(w);
  t.after(()=>g.destroy(true));
  g.start('free');
  g.city.kitchen.change(palm,'pepper',1);
  buy(g.city.kitchen,port,cookbook.tacos.needs);
  g.city.kitchen.start('tacos');g.city.kitchen.step(0,null);g.city.kitchen.track('grove');
  const copy=JSON.parse(saved.get(progressSaveKey));
  g.destroy();g=createGame(w);g.start('free');
  assert.deepEqual(g.city.kitchen.data,copy.city.food);
  assert.equal(g.city.kitchen.basket(palm).count,1);
  const k=g.city.kitchen;
  k.step(1,.5);k.step(2,.5);
  assert.equal(k.data.meals[0].id,'tacos');
  assert.equal(JSON.parse(saved.get(progressSaveKey)).city.food.meals.length,1);
});

test('shoppers stop to browse, turn without a jump and stay in clear aisles for the whole cycle',()=>{
  const room=buildCivicVenue('grocery',geometry(false,true),(width,height)=>({width,height}),{id:port,name:'Harbor Fresh'});
  const browsers=room.liveActors.filter(a=>a.route);
  assert.equal(browsers.length,3);
  for(const person of browsers){
    const poses=new Set();
    let prev=person.route(0);
    for(let t=.05;t<52;t+=.05){
      const at=person.route(t);poses.add(at.pose);
      assert(openFloor(room,at.x,at.z));
      assert(Math.hypot(at.x-prev.x,at.z-prev.z)<.1);
      assert(Math.abs(at.a-prev.a)<.21);
      prev=at;
    }
    assert.deepEqual(poses,new Set(['walk','watch','phone']));
  }
  for(const recipe of recipes){
    assert(previewFood('prep-'+recipe.id).faces.length>previewFood('Board').faces.length);
    assert(previewFood('pan-'+recipe.id).faces.length>previewFood('Skillet').faces.length);
  }
});
