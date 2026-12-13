// Shared inputs for the two walk-up games. Press/release are separate events
// so short taps also work on a browser running below the display refresh rate.
import {fitPatterns} from './clothes.js';
import {covers} from './lane-finish.js';
const $=id=>document.getElementById(id);
const clamp=n=>Math.max(-1,Math.min(n,1));
function put(el,str){if(el.textContent!==String(str))el.textContent=str}
const keyMap={' ':'primary',q:'move',e:'pass',r:'reset',shift:'run'};

export function bindSportControls(get,pause){
  const hud=$('sportHud'),stick=$('sportStick'),dot=stick.firstElementChild;
  const actions=[...hud.querySelectorAll('[data-sport]')],pressed=new Map();
  let x=0,z=0,thumb=null,cards='',old=null;
  function command(key,down){
    const sport=get();
    if(!sport?.current)return;
    if(key==='pause'){if(down)pause();return}
    if(sport.current.phase==='final'){
      if(!down)return;
      if(key==='primary')sport.replay();
      if(key==='exit'||key==='move')sport.leave();
      return;
    }
    if(down)sport.press(key);else sport.release(key);
  }
  function track(e){
    if(e.pointerId!==thumb)return;
    const b=stick.getBoundingClientRect();
    x=clamp((e.clientX-b.left-b.width/2)/(b.width*.36));
    z=clamp((b.top+b.height/2-e.clientY)/(b.height*.36));
    dot.style.transform='translate('+x*80+'%,'+(-z)*80+'%)';
  }
  function lift(){x=z=0;thumb=null;dot.style.transform=''}
  stick.onpointerdown=e=>{
    if(thumb!==null)return;
    e.preventDefault();thumb=e.pointerId;stick.setPointerCapture(thumb);track(e);
  };
  stick.onpointermove=track;
  stick.onlostpointercapture=lift;
  for(const button of actions){
    const key=button.dataset.sport;
    button.onpointerdown=e=>{
      if(pressed.has(key))return;
      e.preventDefault();pressed.set(key,e.pointerId);
      button.setPointerCapture(e.pointerId);button.classList.add('down');command(key,true);
    };
    button.onlostpointercapture=button.onpointerup=e=>{
      if(pressed.get(key)!==e.pointerId)return;
      pressed.delete(key);button.classList.remove('down');command(key,false);
    };
    button.onclick=e=>{if(e.detail===0){command(key,true);command(key,false)}};
  }
  $('sportPause').onclick=pause;
  function key(k,down){
    const bowling=get()?.current?.kind==='bowling';
    const which=bowling&&k==='q'?'left':bowling&&k==='e'?'right':keyMap[k];
    if(which)command(which,down);
  }
  function controller(pad){
    const bowling=get().current.kind==='bowling';
    for(const [a,b] of [['south','primary'],['west',bowling?'left':'move'],['east',bowling?'right':'pass'],['north','reset']]){
      if(pad.pressed(a))command(a,true);
      if(pad.released(a))command(a,false);
    }
    if(pad.pressed('view'))command('exit',true);
  }
  function input(keys,pad){
    const axis=(a,b)=>Number(keys.has(a)||keys.has(b));
    return {moveX:clamp(x+axis('d','arrowright')-axis('a','arrowleft')+(pad?.moveX||0)),
      moveY:clamp(z+axis('w','arrowup')-axis('s','arrowdown')+(pad?.moveY||0)),
      sprint:keys.has('shift')||pressed.has('run')||!!pad?.held('lb')};
  }
  function clear(){
    lift();pressed.clear();for(const b of actions)b.classList.remove('down');
  }
  function drawCards(data){
    const fingerprint=data.players.map(p=>p.rolls.join()).join('|')+'/'+data.index;
    if(cards!==fingerprint){
      cards=fingerprint;
      const sheet=$('sportFrames');sheet.replaceChildren();
      for(const [i,p] of data.players.entries()){
        const row=document.createElement('div');
        row.className='cardPlayer'+(i===data.index?' current':'');
        const name=document.createElement('strong');name.textContent=p.name;row.append(name);
        for(let n=0;n<10;n++){
          const b=document.createElement('span'),frame=p.score.frames[n];
          const text=document.createElement('small'),value=document.createElement('b');
          text.textContent=frame?.symbols.join(' ')||String(n+1);
          value.textContent=frame?.total??'';
          if(frame&&!frame.done)b.className='playing';
          b.append(text,value);row.append(b);
        }
        const total=document.createElement('strong');total.textContent=p.score.total;row.append(total);
        sheet.append(row);
      }
    }
    for(const [i,pin] of [...$('lanePins').children].entries())pin.classList.toggle('down',!data.pins.includes(i+1));
  }
  function draw(){
    const game=get()?.current;
    if(!game)return;
    if(old!==game){old=game;clear();cards=''}
    const d=game.hud(),bowling=d.kind==='bowling';
    hud.dataset.game=d.kind;
    const follow=bowling&&!d.canAim&&!d.done;
    hud.classList.toggle('following',follow);
    hud.dataset.away=String(!!d.coral);
    hud.classList.toggle('finished',d.done);
    hud.classList.toggle('powerOn',d.active);
    put($('sportHint'),d.hint);
    put($('sportTitle'),d.title);
    const tally=follow?d.players.map(p=>p.name+' '+p.score.total).join('  ·  '):null;
    put($('sportDetail'),tally??d.detail??(d.team?'Visitors’ ball':'Home ball'));
    if(bowling)drawCards(d);
    else{
      put($('homeLabel'),d.practice?'MADE':'HOME');
      put($('awayLabel'),d.practice?'MISSED':'AWAY');
      put($('homePoints'),d.score[0]);put($('awayPoints'),d.score[1]);
      put($('shotClock'),Math.ceil(d.time));$('shotClock').classList.toggle('short',!d.practice&&d.time<4);
      $('sportEnergy').style.transform='scaleX('+d.energy+')';
    }
    const meter=$('releaseZone');
    meter.style.left=d.band[0]*100+'%';meter.style.width=(d.band[1]-d.band[0])*100+'%';
    $('releaseMark').style.left=d.power*100+'%';
    for(const b of actions){
      const key=b.dataset.sport;
      const txt=d.done?({primary:'Play again',exit:'Leave'})[key]:d.controls[key];
      b.hidden=!txt;
      if(!txt)continue;
      put(b,txt);
      b.disabled=!d.done&&bowling&&!d.canAim;
    }
    if(d.done){
      const r=d.result;
      put($('sportResult'),r.label);
      put($('sportFinal'),d.practice?r.score+' / 5':r.opponent===undefined?r.score+' points':r.score+' – '+r.opponent);
      put($('sportStats'),d.practice?r.twos+' inside  ·  '+r.threes+' beyond the arc':bowling?r.strikes+' strikes  ·  '+r.spares+' spares':
        r.threes+' threes  ·  '+r.rebounds+' rebounds  ·  '+r.assists+' assists  ·  '+r.blocks+' blocks');
    }
  }
  return {input,key,controller,draw,clear};
}

export function playMenu(game,ui,selection){
  const {page,button,closeAll,refresh,start,showFilm}=ui;
  const site=game.sports.here();if(!site){closeAll();return}
  const basket=site.kind==='basketball',record=game.sports.record;
  const row=page(basket?'Pickup basketball':'Palm Lanes',site.name,closeAll);
  const text=document.createElement('p');text.className='playInstructions';
  text.textContent=basket?
    'First to 11, win by two. Clear the arc after a steal or defensive rebound. Hold Shoot, then release inside the green. Jump to block or rebound. Press Cross to switch hands.':
    'Ten frames. Move left or right to aim, up or down for hook. Step to change your starting position. Hold Bowl and release for power. A strike earns the next two rolls, a spare the next one.';
  row.append(text);
  if(basket){
    const options=[['home','Teal jersey'],['away','Coral jersey'],[null,'Street clothes']];
    let choice=selection??(game.outfit()==='away'?1:0);
    const ready=fitPatterns('home');
    const play=async mode=>{
      // This match can borrow a jersey. Leaving the park never changes
      // the saved wardrobe. Let the first uniform finish loading before
      // either player appears, even on a slow connection.
      const kit=options[choice][0];
      await ready;
      if(uniform.isConnected&&game.status==='pause')start(mode,kit);
    };
    button(row,'1 on 1',()=>play('duel'),'strong');
    button(row,'2 on 2',()=>play('doubles'));
    const uniform=button(row,options[choice][1],()=>{
      choice=(choice+1)%options.length;
      uniform.textContent=options[choice][1];
    });
    uniform.title='Change your outfit for this game';
    button(row,'Five-shot practice',()=>play('practice'));
    if(showFilm)button(row,'Watch Last Possession',()=>showFilm('last-possession',()=>playMenu(game,ui,choice)));
  }else{
    let dye=selection??0;
    button(row,'Solo game',()=>start('solo',dye),'strong');
    button(row,'Bowl against Sam',()=>start('versus',dye));
    const ball=button(row,'',()=>{dye=(dye+1)%covers.length;sample()});
    ball.classList.add('coverChoice');
    ball.title='Choose a bowling ball';
    function sample(){
      const [name,dark,ink,veil,lilac]=covers[dye];
      ball.textContent=name+' ball';
      ball.style.setProperty('--shell','radial-gradient(circle at 33% 24%,white,transparent 20%),'+
        'radial-gradient(ellipse at 71% 33%,'+lilac+','+veil+' 25%,'+ink+' 42%,'+dark+' 79%)');
    }
    sample();
    if(showFilm)button(row,'Watch League Night',()=>showFilm('league-night',()=>playMenu(game,ui,dye)));
  }
  const stats=document.createElement('p');stats.className='playRecord';
  stats.textContent=basket?record.wins+' wins in '+record.games+' games  ·  '+record.threes+' threes':
    'High score '+record.bowlingBest+'  ·  '+record.strikes+' strikes  ·  '+record.spares+' spares';
  row.append(stats);button(row,'Back to street',closeAll,'menuBack');
  refresh();
}
