// Shared by staged conversations and interactive scenic views. Keep
// gamepad focus, captions and touch buttons in the same order.
export function dialogueBox(shell,ui,respond){
  let selected=0;
  shell.className='keeperTalk';
  shell.innerHTML=`<section class="keeperBubble">
    <div class="keeperHeading"><span></span><small>Lantern Key</small></div>
    <p aria-live="polite"></p><div class="keeperReplies"></div>
    </section><button class="keeperLeave" aria-label="Leave conversation">×</button>`;
  const one=s=>shell.querySelector(s);
  one('.keeperLeave').onclick=ui.close;
  function update(current,caption,choices){
    selected=0;
    one('.keeperHeading span').textContent=current.speaker;
    one('.keeperHeading small').textContent=caption;
    one('p').textContent=current.text;
    const replies=one('.keeperReplies');replies.replaceChildren();
    for(const [label,id] of choices){
      const b=document.createElement('button');
      b.textContent=label;b.onclick=()=>respond(id);replies.append(b);
    }
    setFocus(0);
  }
  function setFocus(step){
    const buttons=one('.keeperReplies').children;
    selected=(selected+buttons.length+step)%buttons.length;
    for(const [i,b] of Array.from(buttons).entries())b.classList.toggle('replyCurrent',i===selected);
    if(step)buttons[selected].focus({preventScroll:true});
  }
  function choose(){
    const replies=one('.keeperReplies');
    if(replies.contains(document.activeElement))document.activeElement.click();
    else replies.children[selected].click();
  }
  function key(k){
    if(['arrowright','arrowdown','d','s'].includes(k))setFocus(1);
    if(['arrowleft','arrowup','a','w'].includes(k))setFocus(-1);
    if([' ','e','enter'].includes(k))choose();
  }
  function pad(input){
    if(input.pressed('east')||input.pressed('menu'))return ui.close();
    if(input.pressed('south'))return choose();
    if(input.pressed('down')||input.pressed('right'))setFocus(1);
    if(input.pressed('up')||input.pressed('left'))setFocus(-1);
  }
  return {update,key,pad};
}

export function sceneOverlay(game,world,audio,close,label,live,screen,recording){
  const shell=document.createElement('div');
  shell.id='keepersBook';
  shell.setAttribute('role','dialog');shell.setAttribute('aria-modal','true');
  shell.setAttribute('aria-label',label);
  document.getElementById('app').append(shell);
  const ui={height:world.walkHeightAt,floor:world.heightAt,audio,close,
    play(speaker,text){
      const line=recording(speaker,text);
      audio.stopVoice();if(line)audio.speak(line.clip,line.take);
    }
  };
  const view=screen(game,shell,ui);
  if(view.resize)window.addEventListener('resize',view.resize);
  if(view.blur)window.addEventListener('blur',view.blur);
  function dispose(){
    audio.stopVoice();
    if(view.resize)window.removeEventListener('resize',view.resize);
    if(view.blur)window.removeEventListener('blur',view.blur);
    shell.remove();
  }
  return {live,dispose,camera:view.camera,controller:view.pad,
    key(event,k,down=true){
      if(k==='Tab'||k==='tab')return;
      event.preventDefault();
      if(event.repeat)return;
      if(k==='escape'){if(down)close();return}
      if(down&&event.target?.tagName==='BUTTON'&&['enter',' '].includes(k)&&
        document.activeElement?.matches(':focus-visible')&&shell.contains(event.target)){
        event.target.click();return;
      }
      if(down||live)view.key(k,down);
    },
    dress(frame){
      frame.target=null;frame.items=[];frame.fx=[];frame.airUnits=[];
      view.dress(frame);
    }
  };
}
