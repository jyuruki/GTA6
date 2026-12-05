// A five-wave timing cabinet. Play and hit detection share the same displayed buoy position.
const lanes=[
  {center:.56,width:.23,period:2.25},{center:.38,width:.21,period:2.04},
  {center:.69,width:.185,period:1.90},{center:.45,width:.165,period:1.72},
  {center:.61,width:.145,period:1.55}
];
const css=`
.mall-arcade{position:absolute;inset:0;z-index:60;padding:max(14px,env(safe-area-inset-top)) max(18px,env(safe-area-inset-right)) max(15px,env(safe-area-inset-bottom)) max(18px,env(safe-area-inset-left));display:grid;place-items:center;background:#111424dc;color:#fff4d9;touch-action:none;-webkit-user-select:none;user-select:none}
.mall-arcade .cabinet{width:min(100%,590px);max-height:100%;overflow:auto;padding:clamp(15px,3vw,25px);border:2px solid #9bafb0;border-radius:14px;background:linear-gradient(#253644,#162633)}
.mall-arcade .cabhead,.mall-arcade .cabfoot{display:flex;align-items:center;justify-content:space-between;gap:12px}
.mall-arcade h2{margin:0;color:#f1d39f;font:italic 700 clamp(25px,5.4vw,40px)/1 Georgia,serif}.mall-arcade p{margin:10px 0;font:14px/1.4 system-ui}
.mall-arcade .wave{position:relative;height:clamp(95px,27vh,175px);overflow:hidden;border:1px solid #688b94;border-radius:7px;background:linear-gradient(#4b6b82,#c49a93 47%,#aec0b2 48%,#448383 51%,#285964 80%,#204957)}
.mall-arcade .wave:before{content:'';position:absolute;top:13%;left:12%;width:27px;height:27px;background:#ffde9e;border-radius:50%}
.mall-arcade .wave .waterlines{position:absolute;inset:53% 0 0;background:repeating-linear-gradient(170deg,transparent 0 16px,#9bd8cf44 17px 18px,transparent 19px 30px)}
.mall-arcade .zone{position:absolute;top:7%;height:86%;border-inline:2px solid #ffe7a7;background:#ffca682f}.mall-arcade .buoy{position:absolute;top:49%;height:24px;width:22px;transform:translate(-50%,-50%);border:2px solid #fff1c9;border-radius:5px 5px 9px 9px;background:linear-gradient(#ba655d 0 30%,#f4d1a4 31% 51%,#b25c54 52%);box-shadow:0 2px 5px #263747}
.mall-arcade .buoy:before{content:'';position:absolute;bottom:100%;height:13px;width:3px;left:8px;background:#f9d69b}
.mall-arcade button{touch-action:manipulation;border-radius:7px;min-height:42px;padding:8px 15px;font:700 14px system-ui;color:#fff4d9;background:#273e4c;border:1px solid #a1aca4}
.mall-arcade .cabfoot button{min-width:120px;color:#302d2f;background:#edcd8e}.mall-arcade output{font:600 14px system-ui;color:#a6dfd0}
@media(orientation:landscape) and (max-height:430px){.mall-arcade .cabinet{padding:12px 18px}.mall-arcade p{margin:6px 0}.mall-arcade .wave{height:93px}}
`;
export function openMallArcade(app,onFinish){
  const root=document.createElement('section');root.className='mall-arcade';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Tide Runner arcade');
  root.innerHTML='<style>'+css+'</style><div class="cabinet"><div class="cabhead"><h2>Tide Runner</h2><button type="button" class="cabexit">Leave</button></div><p>Tap when the buoy is inside the gold channel.</p><div class="wave" aria-hidden="true"><i class="waterlines"></i><i class="zone"></i><i class="buoy"></i></div><p class="standing"></p><div class="cabfoot"><output aria-live="polite"></output><button class="cabtap" type="button">Start</button></div></div>';
  const q=s=>root.querySelector(s),zone=q('.zone'),buoy=q('.buoy'),tap=q('.cabtap'),standing=q('.standing'),output=q('output');
  let stage=0,score=0,begun=false,now=.04,elapsed=0,last=0,raf=0,closed=false,freeze=0;
  function settings(){
    const lane=lanes[Math.min(stage,4)];zone.style.left=(lane.center-lane.width*.5)*100+'%';zone.style.width=lane.width*100+'%';
    standing.textContent=stage===5?'Final score · '+score+' of 5':'Wave '+(stage+1)+' of 5 · '+score+' hits';
  }
  function finish(result){if(closed)return;closed=true;cancelAnimationFrame(raf);root.remove();document.removeEventListener('visibilitychange',reset);window.removeEventListener('keydown',key,true);onFinish?.(result);}
  function reset(){last=0}
  function frame(ms){
    if(closed)return;
    if(!document.hidden&&begun&&stage<5){
      const dt=last?Math.min(.06,(ms-last)/1000):0;
      if(freeze>0)freeze=Math.max(0,freeze-dt);
      else{
        elapsed+=dt;const phase=elapsed/lanes[stage].period%1;
        now=.05+.90*(1-Math.cos(phase*Math.PI*2))*.5;buoy.style.left=now*100+'%';
      }
    }
    last=ms;raf=requestAnimationFrame(frame);
  }
  function press(){
    if(closed||document.hidden||freeze>0)return;
    if(stage===5){finish(score);return}
    if(!begun){begun=true;tap.textContent='Tap';output.textContent='Watch the buoy';return}
    const lane=lanes[stage],hit=Math.abs(now-lane.center)<=lane.width/2;
    if(hit)score++;stage++;output.textContent=hit?'On target':'Outside the channel';settings();
    if(stage===5)tap.textContent='Finish';
    else{elapsed=0;now=.05;buoy.style.left='5%';freeze=.42;}
  }
  function key(e){
    if(e.metaKey||e.ctrlKey||e.altKey||closed)return;const k=e.key.toLowerCase();
    if(k==='tab')return;
    e.stopImmediatePropagation();e.preventDefault();if(e.repeat)return;
    if(k==='escape')finish(null);else if(k===' '||k==='enter'){if(document.activeElement===q('.cabexit'))finish(null);else press()}
  }
  tap.onclick=press;q('.wave').onclick=press;q('.cabexit').onclick=()=>finish(stage===5?score:null);
  app.append(root);tap.focus({preventScroll:true});settings();buoy.style.left='5%';
  window.addEventListener('keydown',key,true);document.addEventListener('visibilitychange',reset);
  raf=requestAnimationFrame(frame);return ()=>finish(null);
}
