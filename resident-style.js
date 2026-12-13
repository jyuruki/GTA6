import {clubLook} from './shore-team.js';
import {companyCast} from './company-cast.js';
import {appearanceVariant,tint} from './human-appearance.js';

// Face order matches the studio contact sheet. Eight skin palettes, in order
// from deepest to lightest. A palette moves the lip tones, ears and eyelids
// together, including through changes of clothing and animation.
const skins=[
  ['#653e32','#844e3e','#4d302a','#3f2523','#512d25','#593131','#81463f'],
  ['#824c36','#a66149','#6a392b','#482827','#663529','#703835','#8d4742'],
  ['#965f45','#b97252','#774632','#55302c','#794732','#82413c','#a35b50'],
  ['#ae6d50','#c98966','#92553b','#643629','#854634','#95453f','#b25e52'],
  ['#bd835e','#d69978','#a16a47','#713c30','#985835','#99554c','#b9675a'],
  ['#cf9273','#e9a07f','#ae755c','#7b4234','#af634f','#ae534d','#c97565'],
  ['#dda57e','#eeae90','#bf855f','#904e38','#b97553','#b16154','#d67d6a'],
  ['#e5b698','#f1bea0','#ca9171','#934d40','#b58060','#bd655d','#db8578']
];
const cuts=['Yvette','Sora','Paloma','Lin','Andre','Gil','Victor','Emil'];
const hairstyles=[['Twists','Puff','Knot','Braids','Coils'],['Waves','Bob','Knot','Shag','Silver'],
  ['Braids','Bob','Coils','Twists','Crop'],['Shag','Knot','Bob','Waves','Braids'],
  ['Coils','Fade','Crop','Twists','Waves'],['Crop','Silver','Fade','Waves','Shag'],
  ['Silver','Waves','Crop','Fade','Shag'],['Fade','Twists','Coils','Crop','Knot']];
const hair=['#251f25','#332224','#482828','#674131','#955637','#aa8152','#645655','#34282a'];
const eyes=['#5d4029','#684736','#775239','#64836d','#648690','#724123'];
const denim=['#38465c','#554b4a','#48534f','#796e5c','#485f73','#473e4d','#283845','#a28c73'];
const soles=['#ba9063','#f6e5cd','#3b3743','#4a3932','#696d74','#efe4db'];
const uniforms={
  gateAgent:['blazer','wings'],concierge:['blazer'],porter:['blazer'],
  officer:['polo','field'],keeper:['polo','field'],paramedic:['polo','clinic'],
  worker:['polo','utility'],deckhand:['polo','utility'],owner:['polo','apron'],
  cook:['polo','apron'],deli:['polo','apron'],dispatcher:['polo','wings'],cashier:['polo','apron'],
  performer:['crew','marina'],athlete:['crew','marina']
};
const mix=(a,b,t)=>{
  const A=parseInt(a.slice(1),16),B=parseInt(b.slice(1),16);
  const c=k=>Math.round(((A>>k)&255)*(1-t)+((B>>k)&255)*t).toString(16).padStart(2,'0');
  return '#'+c(16)+c(8)+c(0);
};
export function residentIdentity(p){
  if(p.shoreKit&&clubLook(p))return 'coast/'+p.shoreKit;
  if(p.company&&Object.hasOwn(companyCast,p.company))return 'stage/'+p.company;
  const role=p.officer?'officer':p.role||'guest';
  return [role,p.swat?1:0,p.color||'#ca8074',appearanceVariant(p),p.portrait||''].join('/');
}
const costumes=new Map();
export function residentStyle(p){
  const key=residentIdentity(p);
  let look=costumes.get(key);
  if(look)return look;
  const beach=clubLook(p);
  const cast=beach||(p.company&&Object.hasOwn(companyCast,p.company)?companyCast[p.company]:null);
  const role=cast?'company':p.officer?'officer':p.role||'guest',profile=cast?0:appearanceVariant(p);
  const color=cast?cast.coat:/^#[a-f\d]{6}$/i.test(p.color)?p.color:'#ca8074';
  const seed=Math.imul(parseInt(color.slice(1),16),0x45d9f3b)>>>0;
  const spec=uniforms[role];
  const layers=spec?[...spec]:[...['crew/sunset','polo','crew/marina','crew','blazer','crew/sunset'][(seed+profile*5)%6].split('/')];
  if(cast)layers.splice(0,layers.length,...cast.layers);
  const long=layers.includes('blazer')||role==='officer'||role==='dispatcher'||role==='worker';
  const shorts=role==='athlete'||(!cast&&!spec&&!long&&((seed>>>8)+profile)%3===1);
  if(!cast)layers.push(long?'jacket':'tee');
  // A fixed portrait can be shared by named contacts and cinematic casts.
  const fixed=cuts.indexOf(p.portrait);
  const face=fixed<0?((seed>>>12)+profile*3)%cuts.length:fixed;
  const slim=cast?cast.slim:face<4;
  const tintId=cast?cast.skin:((seed>>>5)+profile*5)%skins.length;
  let cut=hairstyles[face][((seed>>>17)+profile*3)%5];
  if(role==='keeper')cut='Field';
  else if(['officer','deckhand','worker'].includes(role))cut='Ballcap';
  else if(['cashier','cook','deli'].includes(role)||role==='owner'&&profile<2)cut='Visor';
  else if(role==='gateAgent')cut=slim?['Bob','Knot'][profile%2]:['Crop','Fade'][profile%2];
  if(cast)cut=cast.cut;
  const frame=cast?cast.frame:role==='performer'?'Sun':!spec&&((seed>>>9)+profile)%6===1?'Sun':
    role!=='athlete'&&((seed>>>15)+profile)%5===1?'Round':null;
  const [skin,blush,shade,nostril,freckle,lip,rose]=skins[tintId];
  const gray=cut==='Silver'||cast?.name==='Birdie'||cast?.name==='Pearl'||cast?.name==='Captain Ward',base=cast?cast.hair:gray?'#8e8983':hair[((seed>>>21)+profile*7)%hair.length];
  const coat=p.swat?'#47545a':p.officer?'#364e64':role==='paramedic'?'#266462':
    role==='keeper'?'#9b9264':color;
  const pants=cast?cast.pants:role==='officer'?'#303b4f':role==='paramedic'?'#293f48':
    role==='gateAgent'||role==='concierge'?'#2d3948':denim[((seed>>>10)+profile)%denim.length];
  const hem=tint(coat,.71),panel=mix(coat,'#fff1cf',layers.includes('blazer')?.16:.23);
  const stripe=role==='officer'?'#ebc369':role==='gateAgent'?'#ef8449':
    layers.includes('utility')?'#ecac3a':((seed>>>14)+profile)%2?'#ebb066':'#ff8d6b';
  const colors={skin,blush,shade,nostril,freckle,lip,rose,iris:eyes[cast?cast.iris:(seed+face)%eyes.length],
    hair:base,brow:mix(base,'#36201d',.6),lock:mix(base,'#ba8d73',gray?.10:.14),
    shine:mix(base,gray?'#f9eadc':'#cd9471',gray?.43:.22),beard:mix(skin,base,.76),stubble:mix(skin,base,.63),
    coat,tee:'#f4ead5',hem,panel,stripe,pants,wash:tint(pants,1.11),seam:tint(pants,.85),
    apron:mix('#173638',coat,.38),cap:hem,cuff:shorts?stripe:tint(pants,.94),
    sleeve:long?coat:skin,knee:shorts?skin:pants,sock:shorts?'#efe1ca':pants,
    frame:frame==='Sun'?'#c69458':'#493634',shoe:spec&&role!=='athlete'?'#453732':soles[(seed+profile)%soles.length]};
  if(beach)Object.assign(colors,beach.colors);
  look={face:cast?.face||cuts[face],build:cast?.build||builds[face],body:beach?.body||(slim?'Slim':'Classic'),slim,cut,frame,layers,colors};
  if(costumes.size>=160)costumes.delete(costumes.keys().next().value);
  costumes.set(key,look);
  return look;
}

// Values are a height offset in metres, a width ratio and an abdominal
// volume change. Keep the skull, glasses, hands and shoes anatomically sized.
const builds=[
  [-.025,1.01,.06],[-.101,.93,-.06],[.046,1.05,.09],[-.077,.984,.14],
  [.110,1.060,.02],[.038,.93,-.08],[-.028,1.103,.29],[.069,.962,-.015]
];
export function fitResident(v,bone,base,[height,width,waist]){
  const head=bone===32||bone===37||bone===38||bone>=47;
  const y=v[1]-base;
  if(head){v[1]+=height;return}
  const lower=bone===10||bone===11||bone===14||bone===15||bone===34||bone===35;
  const bulk=bone===33||bone===0?waist*Math.max(0,1-Math.abs(y-1.105)*3.6):0;
  const legs=1+.54*(width-1);
  const breadth=lower?legs:legs+(width-legs)*Math.min(1,Math.max(0,(y-.78)/.25));
  v[0]*=breadth+bulk*.6;
  v[1]+=height*Math.min(1,Math.max(0,(v[1]-.1)/(1.418+base)));
  if(bulk)v[2]=v[2]*(1+bulk)-.046*bulk;
}
