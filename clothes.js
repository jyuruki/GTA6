import {loadShoreTeam} from './shore-team.js';

// Stable short IDs are also used by existing two-lead saves.
const classics=[
  {id:'coast',name:'Harbour jacket',layer:'jacket',colors:{}},
  {id:'court',name:'Court whites',layer:'tee',colors:{coat:'#ece4ce',hem:'#307777',stripe:'#de7034',pants:'#31444b',wash:'#3c5458',seam:'#242b38',shoe:'#dedacf'}},
  {id:'surf',name:'Reef tee',layer:'tee',colors:{coat:'#4b9996',hem:'#24545a',stripe:'#ffcb77',pants:'#d3b486',wash:'#dfbf8d',seam:'#a78466',shoe:'#364457'}},
  {id:'berry',name:'Cranberry club',layer:'jacket',colors:{coat:'#9f3c52',panel:'#d3ac80',hem:'#692f46',stripe:'#eeaf5a',tee:'#f0d7bb',pants:'#374049',wash:'#525764',shoe:'#382b35'}},
  {id:'night',name:'Night shift',layer:'jacket',colors:{coat:'#333742',panel:'#747786',hem:'#242630',stripe:'#7cd8c5',tee:'#a5b6b3',pants:'#34353c',wash:'#494950',seam:'#252629',shoe:'#3a3a43'}},
  {id:'mango',name:'Mango sunset',layer:'tee',colors:{coat:'#e18b42',hem:'#9f4b2e',stripe:'#eece8b',pants:'#496378',wash:'#688597',seam:'#2e4150',shoe:'#fff3d0'}}
];

const names=[
  ['Harbour jacket','Indigo jeans','Original court'],
  ['Court tee','Slate jeans','Stone court'],
  ['Reef tee','Sand jeans','Graphite court'],
  ['Cranberry jacket','Steel jeans','Cocoa court'],
  ['Night jacket','Ink jeans','Night court'],
  ['Mango tee','Washed jeans','Chalk court']
];
const frames=['none','Round','Pilot','Shades'];
export const glasses=[
  {id:'none',name:'No glasses',color:'#bba48d'},
  {id:'Round',name:'Wire frames',color:'#bd8565'},
  {id:'Pilot',name:'Gold aviators',color:'#eac478'},
  {id:'Shades',name:'Smoke shades',color:'#3b455b'}
];

const definitions=[
  // The coat palette includes the visible lining, facings and trim.
  // A separate palette per zone lets shoes keep their own accent colours.
  ['squall','Storm warning','Shell','Saffron shell','de6b2d 273e4a 26495a f3d379 ece8d4',
    'Track','Coastal joggers','25405a 3c6376 172d39 efaa4b','Boot','Honey boots','a46432 734730 4e3020 ddaa68 eac899','none'],
  ['linen','Check in','Blazer','Pearl blazer','eed8ad c9a77f dcc198 3e6869 fbf2d8',
    'Slacks','Pearl slacks','e4cda8 c4aa84 855c38 f5d791','Brogue','Cognac brogues','814631 643220 3f2c27 b57444 392d25','Pilot'],
  ['home','Home court','Hoops','Bay teal jersey','1b7071 0f484d e8a352 faf2d4 f6e7c9',
    'Shorts','Bay teal shorts','17686f f6b35e efe2bb 1f4446','Trainer','Home high-tops','eee5cb e3b064 f1e1bf 1d7974 eed9aa','none'],
  ['breeze','Café terrace','Camp','Mint guayabera','83beb1 478682 9ccbc1 eedcb4 eee4cb',
    'Chinos','Cream chinos','e6d6b3 cfaa7e 5c4137 80473a','Slip','Woven loafers','ae6539 8f452d e6cf98 743722 f3dfb1','Round'],
  ['dock','Night ferry','Knit','Navy roll neck','243757 455d81 d5c5a8 c66045 ddc7ad',
    'Chinos','Tobacco chinos','a96840 845033 382e2d 715c42','Boot','Charcoal boots','4a4342 312e31 302b2e c78841 b19b88','none'],
  ['gala','After hours','Blazer','Midnight blazer','202535 131824 323749 bb4c4c ece2ce',
    'Slacks','Midnight slacks','272d40 33374a 191d29 282538','Brogue','Patent brogues','242029 332d36 161620 413844 231f28','Round'],
  ['trail','Lookout','Shell','Moss shell','456445 1d3931 233e35 ecc367 d6bb87',
    'Track','Clay joggers','865647 c48d59 553c37 e2b878','Boot','Trail boots','705039 543b33 4a3830 a97746 f2c057','Shades'],
  ['away','Away game','Hoops','Flamingo jersey','af4156 532b45 f2a05c fdebd0 fcedce',
    'Shorts','Flamingo shorts','af4156 f59c53 682940 f4dfc7','Trainer','Away high-tops','aa4450 602f44 f2e2bd f09462 f7e6cf','none'],
  ['havana','Sunset supper','Camp','Coral guayabera','c65248 76353c d5765f f0c08c f9edce',
    'Chinos','Sage chinos','667967 576959 5f4334 496457','Slip','Canvas loafers','d4bf93 b9a47f e4d5be 4c6a5f f1e3cb','Shades'],
  ['pine','Salt air','Knit','Alpine roll neck','30554e 1e4441 dba74b ecd6aa e4d1b2',
    'Track','Fog joggers','939896 d8d5c1 465557 f5d8a3','Trainer','Forest high-tops','436650 2c5149 b8b997 e0a441 fcf0d7','none'],
  ['tide','Morning tide','Rash','Citrus rash vest','133443 121f32 17868b ff963f ffe7bc',
    'Dive','Lagoon leggings','142839 18586a 101f2e f59853','Reef','Coral reef boots','176871 16283c 1c2830 ff7433 fff6ce','none'],
  ['breaker','Breakwater','Rash','Vermilion rash vest','942f3d 261e30 e64a35 ffd055 fff1db',
    'Dive','Reef leggings','262335 572639 1a1c2a ffaf3e','Reef','Sunset reef boots','922638 282438 1b1c25 ffb342 fff3bf','none'],
  ['relay','First Shift','Relay','Club gold','f6a32a 153743 ef6c31 ffd671 ffead1',
    'Board','Signal trunks','1f3450 2d6477 9a4531 f4ac2f','Reef','Relay reef boots','294250 d16a36 1c2632 f7af3e ffdeb9','none']
];

const tint=(keys,list)=>{
  const rgb=list.split(' ');
  return Object.fromEntries(keys.split(' ').map((slot,i)=>[slot,'#'+rgb[i]]));
};
const items=[
  ...classics.map(({id,name,layer,colors},i)=>({id,name,
    top:{name:names[i][0],cut:layer,colors},bottom:{name:names[i][1],cut:null,colors},
    shoes:{name:names[i][2],cut:null,colors},frames:'none'})),
  ...definitions.map(([id,name,cut,title,upper,leg,label,bottom,foot,shoe,lower,eyes])=>({
    id,name,frames:eyes,
    top:{name:title,cut,colors:tint('coat hem panel stripe tee',upper)},
    bottom:{name:label,cut:leg,colors:tint('pants wash seam band',bottom)},
    shoes:{name:shoe,cut:foot,colors:tint('shoe toe sole foxing lace',lower)}
  }))
];
const pieces=new Map(items.map(p=>[p.id,p]));
const current=new Map();
const same=(top,bottom,shoes,eyes)=>top===bottom&&bottom===shoes&&top.frames===eyes;
const volume=cut=>!cut?0:cut==='Relay'||cut==='Board'?4:cut==='Rash'||cut==='Dive'||cut==='Reef'?2:1;
function assemble(top,bottom,shoes,eyes){
  const matching=same(top,bottom,shoes,eyes);
  const id=matching?top.id:[top.id,bottom.id,shoes.id,eyes].join('~');
  if(current.has(id))return current.get(id);
  const layer=top.top.cut;
  const custom=layer!=='jacket'&&layer!=='tee';
  const parts={top:top.id,bottom:bottom.id,shoes:shoes.id,eyes};
  const result={id,parts,club:Object.values(parts).includes('relay'),name:matching?top.name:'Custom outfit',layer,
    top:custom?layer:null,bottom:bottom.bottom.cut,shoe:shoes.shoes.cut,eyes:eyes==='none'?null:eyes,
    colors:top.top.colors,trousers:bottom.bottom.colors,footwear:shoes.shoes.colors,
    patterns:!!(custom||bottom.bottom.cut||shoes.shoes.cut||eyes!=='none')};
  result.bundles=volume(result.top)|volume(result.bottom)|volume(result.shoe)|volume(result.eyes);
  if(current.size>=128)current.delete(current.keys().next().value);
  current.set(id,result);
  return result;
}
export const outfits=items.map(item=>assemble(item,item,item,item.frames));
const presets=new Map(outfits.map(o=>[o.id,o]));
export const clothesBySlot=Object.fromEntries(['top','bottom','shoes'].map(slot=>[
  slot,items.map(p=>({id:p.id,...p[slot]}))
]));

export function outfitFor(id){
  if(!id)return outfits[0];
  if(presets.has(id))return presets.get(id);
  if(current.has(id))return current.get(id);
  if(typeof id!=='string'||id.length>48)return outfits[0];
  const fields=id.split('~');
  if(fields.length!==4||!frames.includes(fields[3]))return outfits[0];
  const [top,bottom,shoes]=fields.map(k=>pieces.get(k));
  return top&&bottom&&shoes?assemble(top,bottom,shoes,fields[3]):outfits[0];
}

export function changeItem(id,slot,value){
  const p={...outfitFor(id).parts,[slot]:value};
  return outfitFor([p.top,p.bottom,p.shoes,p.eyes].join('~'));
}

// Saves request just the patterns being worn. The fitting room can
// browse the regular collections without fetching the club models.
export let patternLibrary=null;
const books=[
  {mask:1,path:'./studio-patterns.js',open:()=>import('./studio-patterns.js')},
  {mask:2,path:'./studio-swimwear.js',open:()=>import('./studio-swimwear.js')}
];
let loaded=0,tried=0;
export const patternsReady=look=>((look?.bundles??3)&~loaded)===0;

async function collection(book){
  if(!book.attempts)return book.open();
  // A browser remembers a rejected module URL. Keep the version from
  // the import map while giving the failed request a fresh address.
  const url=new URL(import.meta.resolve?.(book.path)||book.path,import.meta.url);
  url.searchParams.set('retry',String(book.attempts));
  return import(url.href);
}
function request(mask){
  const jobs=[];
  if(mask&4&&!(loaded&4)){
    tried|=4;
    jobs.push(loadShoreTeam().then(ok=>{if(ok)loaded|=4;return ok}));
  }
  for(const book of books){
    if(!(mask&book.mask)||loaded&book.mask)continue;
    if(!book.pending){
      tried|=book.mask;
      book.pending=collection(book).then(data=>{
        patternLibrary=Object.assign(patternLibrary||{},data.default);
        loaded|=book.mask;
        return true;
      }).catch(()=>{
        book.attempts=(book.attempts||0)+1;
        return false;
      }).finally(()=>{book.pending=null});
    }
    jobs.push(book.pending);
  }
  return Promise.all(jobs).then(results=>results.every(Boolean));
}

export function fitPatterns(id){
  return request(id==null?3:outfitFor(id).bundles);
}
export function drawingOutfit(id){
  const look=outfitFor(id);
  if(patternsReady(look))return look;
  if(look.bundles&~tried)void request(look.bundles&~tried);
  // Fallback and finished meshes are distinct GPU cache entries.
  return outfits[0];
}
if(typeof document==='undefined'&&!await request(7))throw new Error('Missing clothing collection');
