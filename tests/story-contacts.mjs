import test from 'node:test';
import assert from 'node:assert/strict';
import {buildWorld} from '../world.js';
import {buildStateWorld} from '../state-world.js';
import {createCollisionWorld} from '../physics.js';
import {locateStoryContact, storyContactActor} from '../story-contacts.js';
import {createMaps} from '../maps.js';

const geometry = {box(){},quad(){},tri(){},cyl(){},water(){}};

test('story contacts stand on accessible dry land a short walk from their GPS approach in both worlds', () => {
  for (const [build, ids] of [
    [buildWorld, ['hearts','beach','cuba','marina','gellhorn','port','garage']],
    [buildStateWorld, ['cuba','packinghouse','cypresssquare']]
  ]) {
    const world = build(geometry), spatial = createCollisionWorld(world);
    for (const id of ids) {
      const place = world.places.find(p => p.id === id);
      const contact = locateStoryContact(world, spatial, place, {id, name:'Alma', title:'The Last Broadcast', color:'#bd9147'});
      assert.ok(contact, `${world.kind}/${id} needs a meeting point`);
      assert.equal(contact.placeName, place.name);
      const roadDistance = Math.hypot(contact.x-contact.road.x,contact.z-contact.road.z);
      assert.ok(roadDistance > 4 && roadDistance < 22, `${id}: curb to contact ${roadDistance} m`);
      for (let t=0;t<=1;t+=.05) {
        const x=contact.x*(1-t)+contact.road.x*t, z=contact.z*(1-t)+contact.road.z*t;
        assert.notEqual(world.terrain(x,z), 'water');
        assert.equal(spatial.hit({x,z},.45), false);
      }
      const actor = storyContactActor(contact,contact.road);
      assert.ok(actor.protected && actor.storyContact);
      assert.equal(actor.name, 'Alma');
      assert.equal(storyContactActor(contact,{x:contact.x+1,z:contact.z}), actor);
      assert.equal(actor.pose, 'talk');
      assert.equal(actor.a, Math.PI/2);
    }
  }
});

// Record the actual painted glyphs so a hit is checked in phone canvas pixels,
// after the marker layout has separated the player, contact and venue symbols.
function canvas(width=200, height=160) {
  const lettering = [];
  const context = new Proxy({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    measureText:t=>({width:t.length*6}),
    clearRect(){lettering.length=0},
    fillText(t,x,y){lettering.push({t,x,y})}
  }, {get:(o,k)=>k in o ? o[k] : ()=>{}});
  return {width,height,clientWidth:width,clientHeight:height,lettering,getContext:()=>context};
}

test('atlas and radar contact glyphs resolve to the person or the chosen finale stop', () => {
  const previousDocument=globalThis.document, previousDpr=globalThis.devicePixelRatio;
  try {
    globalThis.document={createElement:()=>canvas()};globalThis.devicePixelRatio=1;
    const world={bounds:{minX:-100,minZ:-100,maxX:100,maxZ:100},roads:[],blocks:[],places:[],ground:()=> 'land',
      venues:[{id:'g',type:'grocery',door:{x:-20,z:10}}]};
    const mini=canvas(130,110),big=canvas(260,170),maps=createMaps(world,mini,big);
    const game={player:{x:-20,z:10,a:0},cars:[],people:[],time:0,
      storyContact:{id:'lastbroadcast',name:'Alma',initial:'A',title:'The Last Broadcast',x:-20,z:10}};
    const glyph=(map,letter)=>{const hit=map.lettering.find(v=>v.t===letter);assert.ok(hit,`missing glyph ${letter}`);return hit};
    maps.drawBig(game,[],null);
    const label=glyph(big,'Alma · The Last Broadcast');assert.equal(maps.contactAt(label.x+2,label.y).name,'Alma');
    const a=glyph(big,'A');assert.equal(maps.contactAt(a.x,a.y).name,'Alma');assert.equal(maps.venueAt(a.x,a.y),null);
    maps.setRadar(true);maps.drawMini(game,[],null);
    const b=glyph(mini,'A');assert.equal(maps.radarContactAt(b.x,b.y).title,'The Last Broadcast');
    maps.setRadar(false);assert.equal(maps.radarContactAt(b.x,b.y),null);
    maps.drawMini(game,[],null);glyph(mini,'A');
    game.storyContact=null;game.target={id:'pier',name:'Pier crew',x:55,z:20};
    game.storyAlternates=[{id:'farm',name:'Farm order',x:53,z:22}];maps.drawBig(game,[],null);
    for(const [letter,id] of [['A','pier'],['B','farm']]){
      const g=glyph(big,letter),hit=maps.contactAt(g.x,g.y);assert.equal(hit.kind,'storyChoice');assert.equal(hit.id,id);
    }
    game.storyAlternates=[];maps.drawBig(game,[],null);assert.equal(maps.contactAt(a.x,a.y),null);
    assert.equal(big.lettering.some(x=>x.t==='A'||x.t==='B'),false);
  } finally {
    if(previousDocument===undefined)delete globalThis.document;else globalThis.document=previousDocument;
    if(previousDpr===undefined)delete globalThis.devicePixelRatio;else globalThis.devicePixelRatio=previousDpr;
  }
});
