// A full set of portraits and fitted suits is useful only by the shore.
// Keep both the compressed meshes and the roster off the startup path.
let pending=null,tries=0;
export let team=null,shoreModels=null;
export function loadShoreTeam(){
  if(shoreModels)return Promise.resolve(true);
  if(!pending){
    const read=(name,normal)=>{
      if(!tries)return normal();
      const path=new URL(import.meta.resolve?.(name)||name,import.meta.url);
      path.searchParams.set('retry',String(tries));return import(path.href);
    };
    pending=Promise.all([
      read('./studio-shore-team.js',()=>import('./studio-shore-team.js')),
      read('./shore-roster.js',()=>import('./shore-roster.js'))
    ]).then(([models,profiles])=>{
      shoreModels=models.default;team=profiles.roster;
      return true;
    }).catch(()=>{tries++;return false}).finally(()=>{pending=null});
  }
  return pending;
}
export function clubLook(p){
  return p?.shoreKit&&team&&Object.hasOwn(team,p.shoreKit)?team[p.shoreKit]:null;
}
