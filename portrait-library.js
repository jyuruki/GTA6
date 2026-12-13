import street from './studio-residents-street.js';
import stage from './studio-company-street.js';
import {castKey} from './crew-names.js';

// Include the final eye axes and handset clearance in the street book.
// No joints, held props or collision points depend on a network request.
export function portraitBook(models,name,open,now=()=>performance.now()){
  const library={...models};
  let pending,loaded=false,tries=0,next=0;
  async function read(){
    if(!tries)return open();
    // Retry a failed browser module import under a fresh URL, preserving
    // the release digest selected by the import map.
    const target=new URL(import.meta.resolve?.(name)||name,import.meta.url);
    target.searchParams.set('retry',String(tries));
    return open(target.href);
  }
  function load(){
    if(pending)return pending;
    if(tries&&now()<next)return;
    pending=read().then(({default:close})=>{
      // Publish the entire book at once. A partial or mismatched release
      // always falls back to the known set of street models.
      for(const key of Object.keys(models)){
        if(key.endsWith('Md')&&!models[key.slice(0,-2)]&&!close?.[key.slice(0,-2)]?.parts?.length)throw Error('Missing portrait '+key);
      }
      Object.assign(library,close);
      return loaded=true;
    }).catch(()=>{
      next=now()+Math.min(60000,2000*2**Math.min(5,tries++));
      pending=null;
      return false;
    });
    return pending;
  }
  return {library,get ready(){return loaded},load};
}

const island=portraitBook(street,'./studio-residents-close.js',
  url=>url?import(url):import('./studio-residents-close.js'));
const principals=portraitBook(stage,'./studio-company-close.js',
  url=>url?import(url):import('./studio-company-close.js'));
export const residents=island.library,company=principals.library;

export function preparePortraits(){
  return Promise.all([island.load(),principals.load()]).then(ok=>ok.every(Boolean));
}

// Blender samplers and command-line exporters need all detail levels
// synchronously from their first pose. Play can begin on the street kit.
if(typeof document==='undefined'&&!await preparePortraits())throw Error('Missing portrait library');

export function portraitDetail(person,detail,request=true){
  if(!detail||castKey(person.lead))return detail;
  // Story characters also wear the local hair and glasses.
  const story=!!person.company;
  if(island.ready&&(!story||principals.ready))return detail;
  if(request){
    if(!island.ready)island.load();
    if(story&&!principals.ready)principals.load();
  }
  return 'mid';
}
