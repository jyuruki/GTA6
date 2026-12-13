import test from 'node:test';
import assert from 'node:assert/strict';
import {createGamepadUI} from '../gamepad-ui.js';

const bounds = {left:30,top:24,width:600,height:350};

function fixture(t) {
  const old = globalThis.document;
  const doc = {activeElement:null};
  globalThis.document = doc;
  t.after(() => { if (old) globalThis.document = old; else delete globalThis.document; });

  const nodes = new Map();
  function element(id,tagName='BUTTON',parent=null) {
    const el = {
      id, tagName, parent, items:[], isConnected:true, hidden:false, style:{},
      classList:{add(){},remove(){}}, setAttribute(){}, scrollIntoView(){},
      getBoundingClientRect(){ return bounds; },
      append(child){ child.parent=this; this.items.push(child); },
      closest(){ return this.hidden ? this : this.parent?.closest(); },
      contains(other){ return other===this || this.items.some(child=>child.contains(other)); },
      focus(){ doc.activeElement=this; }, click(){ this.onclick?.(); }, dispatchEvent(){ this.onchange?.(); },
      querySelectorAll(selector) {
        if (selector.includes(',')) {
          if (selector.includes('#menuTitle')) return [];
          return [...nodes.values()].filter(n=>n!==this && this.contains(n) && (n.tagName==='BUTTON'||n.tagName==='SELECT'||n.id==='bigmap'));
        }
        const found=nodes.get(selector.slice(1));
        return found && this.contains(found) ? [found] : [];
      },
      querySelector(selector){ return this.querySelectorAll(selector)[0] || null; }
    };
    if (id) nodes.set(id,el);
    parent?.append(el);
    return el;
  }
  doc.querySelector = selector => nodes.get(selector.slice(1)) || null;
  doc.createElement = () => element('','SPAN');
  const calls=[];
  const ui=createGamepadUI({back:()=>calls.push('back'),panMap:(...p)=>calls.push(['pan',...p]),
    pickMap:(...p)=>calls.push(['pin',...p]),lookPhoto:(...p)=>calls.push(['look',...p])});
  const tick=(screen,key,extra={})=>ui.update({pressed:k=>k===key,held:k=>k===key,moveX:0,moveY:0,lookX:0,lookY:0,...extra},1/60,screen);
  return {doc,element,calls,tick};
}

test('a controller moves the atlas cursor independently of D-pad focus and uses the same map coordinates as a tap',t=>{
  const {doc,element,calls,tick}=fixture(t),map=element('atlas','SECTION');
  const browse=element('mapBrowse','BUTTON',map),canvas=element('bigmap','CANVAS',map);
  const drawer=element('mapPlaces','DIV',map);drawer.hidden=true;
  const filter=element('venueMapFilter','SELECT',drawer);filter.options=[{},{}];filter.selectedIndex=0;
  element('hidden-place','BUTTON',drawer).hidden=true;
  const place=element('visible-place','BUTTON',drawer);
  browse.onclick=()=>{drawer.hidden=!drawer.hidden};
  place.onclick=()=>{calls.push('place');drawer.hidden=true};

  tick('atlas');assert.equal(doc.activeElement,canvas);
  tick('atlas','',{moveX:.7,nav:'right',lookY:.6});assert.equal(doc.activeElement,canvas);
  assert.equal(calls.at(-1)[0],'pan');
  tick('atlas','south');const [,x,y]=calls.at(-1);assert(x>bounds.width/2);assert.equal(y,bounds.height/2);
  tick('atlas','right',{nav:'right'});assert.equal(doc.activeElement,browse);
  tick('atlas','south');tick('atlas');assert.equal(doc.activeElement,filter);
  tick('atlas','right',{nav:'right'});assert.equal(filter.selectedIndex,1);
  tick('atlas','down',{nav:'down'});assert.equal(doc.activeElement,place);
  tick('atlas','south');assert.equal(calls.at(-1),'place');tick('atlas');assert.equal(doc.activeElement,canvas);
});

test('a focused Keep playing button takes precedence when opening a reset confirmation',t=>{
  const {doc,element,calls,tick}=fixture(t),menu=element('menu','SECTION');
  const keep=element('keep','BUTTON',menu),reset=element('erase','BUTTON',menu);
  keep.onclick=()=>calls.push('keep');reset.onclick=()=>calls.push('erase');
  keep.focus();tick('sub','south');assert.equal(calls.at(-1),'keep');
  tick('sub','down',{nav:'down'});assert.equal(doc.activeElement,reset);
  tick('sub','east');assert.equal(calls.at(-1),'back');
  assert(!tick(''));assert(!calls.includes('erase'));
});

test('conversation replies take focus ahead of the exit button and the D-pad confirms just one choice',t=>{
  const {doc,element,calls,tick}=fixture(t);
  const scene=element('scene','DIV'),leave=element('skipScene','BUTTON',scene);
  const a=element('choiceA','BUTTON',scene),b=element('choiceB','BUTTON',scene);
  const next=element('next','BUTTON',scene);next.hidden=true;
  a.dataset={reply:'a'};b.dataset={reply:'b'};
  a.onclick=()=>calls.push('a');b.onclick=()=>calls.push('b');next.onclick=()=>calls.push('next');
  leave.onclick=()=>calls.push('leave');
  tick('scene');assert.equal(doc.activeElement,a);
  tick('scene',null,{nav:'down'});assert.equal(doc.activeElement,b);
  tick('scene','south');assert.deepEqual(calls,['b']);
  a.hidden=b.hidden=true;next.hidden=false;
  tick('scene','south');tick('scene','north');assert.deepEqual(calls,['b','next','back']);
});
