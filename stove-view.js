// The normal recipe book uses small stills. Only entering the kitchen
// requests the high detail cookware, animation and portrait renderers.
let session=null,ready=null;
export function prepareStove(){
  if(!ready)ready=import('./galley-screen.js').catch(()=>{ready=null;return null});
  return ready;
}
export function leaveStove(){
  if(session){
    cancelAnimationFrame(session.next);
    session.stop?.();
    session=null;
  }
}
export function cookCamera(host,game,recipe,step,change,{effect,elapsed}){
  leaveStove();
  const state=session={next:0,stop:null};
  let view=step===3?1:step;
  const tag=['Cook','Overhead','Counter'];
  change.disabled=true;
  change.title='Change kitchen camera';
  function label(){change.textContent='View · '+tag[view]}
  label();
  change.onclick=()=>{view=(view+1)%3;label()};
  const present=()=>state===session&&host.isConnected&&!host.closest('[hidden]');
  const done=()=>{if(session===state)leaveStove()};
  prepareStove().then(studio=>{
    if(!studio||!present()){done();return}
    try{
      const shoot=studio.cookScene(host,game,recipe.id,step,effect);
      state.stop=shoot.stop;
      function tick(t){
        if(!present()){done();return}
        if(!document.hidden)try{
          shoot.draw(t,elapsed(),view);
          change.disabled=false;
        }catch{
          host.classList.remove('live');change.disabled=true;done();return;
        }
        state.next=requestAnimationFrame(tick);
      }
      state.next=requestAnimationFrame(tick);
    }catch{done()}
  });
}
