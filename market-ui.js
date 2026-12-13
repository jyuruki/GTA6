import {sections,products,catalog,recipes,cookbook,pantryLimit,mealLimit,valueOfDish,cookBand,dialAt} from './kitchen.js';
import {previewFood} from './market-art.js';
import {cookCamera,prepareStove} from './stove-view.js';
import {drawPreview} from './wardrobe.js';

const thumbs=new Map();
function tag(root,type,cls='',text=''){
  const item=document.createElement(type);
  item.className=cls;item.textContent=text;root.append(item);return item;
}
export function preview(root,name){
  const dish=/^(dish|pan|prep)-/.test(name);
  const out=tag(root,'canvas','foodImage');
  out.setAttribute('aria-hidden','true');
  out.width=224;out.height=176;
  if(thumbs.has(name)){
    out.getContext('2d').drawImage(thumbs.get(name),0,0);return;
  }
  const {points,faces,size:[x,y,z]}=previewFood(name);
  const a=dish?-.34:-.45,pitch=dish?.87:.39;
  const w=Math.cos(a)*x-Math.sin(a)*z,h=Math.cos(pitch)*y+Math.sin(pitch)*(z*Math.cos(a)-x*Math.sin(a));
  drawPreview(out,points,faces,a,Math.min(218/w,170/h)*(dish?1.14:1.01),90,pitch);
  const copy=document.createElement('canvas');
  copy.width=out.width;copy.height=out.height;copy.getContext('2d').drawImage(out,0,0);
  thumbs.set(name,copy);
}
const listNames=ids=>ids.map(id=>catalog[id].name).join(', ');
const marks=n=>'★'.repeat(n)+'☆'.repeat(3-n);
export function foodPages(game,{page,button,refresh,close,routeHome,routeShop,markets,notify,sound,paid,showFilm}){
  const kitchen=game.city.kitchen;
  const {data}=kitchen;
  const balance=()=>'$'+Math.floor(game.cash);
  const status=msg=>{document.getElementById('menuStatus').textContent=msg};
  function sheet(title,message,back){
    const row=page(title,message,back);
    const el=document.getElementById('menu');
    el.dataset.page='food';
    row.parentElement.scrollTop=0;
    return row;
  }
  function end(row,back,txt='Back'){
    button(row,txt,back,'menuBack');refresh();
  }
  function caption(row,txt){return tag(row,'p','foodCaption',txt)}
  function select(row,label,fn,primary=false){
    return button(row,label,fn,'foodAction'+(primary?' strong':''));
  }
  function hero(row,id,title,detail){
    const block=tag(row,'div','foodHero');preview(block,id);
    const text=tag(block,'div');tag(text,'b','',title);tag(text,'p','',detail);return text;
  }
  function pick(id,venue,guide,back){
    const r=cookbook[id],cart=venue?.id;
    const row=sheet(r.name,'Restores '+r.health+' to '+(r.health+12)+' health',back);
    const missing=kitchen.missing(id,cart);
    hero(row,'dish-'+id,data.best[id]?marks(data.best[id])+'  Personal best':'Bayside kitchen',
      r.steps.join(' · '));
    const names=tag(row,'div','foodChecklist');
    for(const key of r.needs){
      const product=catalog[key],owned=data.pantry[key],inCart=kitchen.display(cart,key)?.quantity;
      const title=product.name+' · '+(owned?'Pantry':inCart?'Basket':sections[product.section]);
      if(!owned&&!inCart&&guide)button(names,'Walk to '+title,()=>guide(product.section));
      else tag(names,'span',owned||inCart?'checked':'',title);
    }
    if(!missing.length&&cart&&kitchen.missing(id).length)select(row,'Walk to checkout',()=>guide('register'),true);
    const tracked=data.list===id;
    select(row,tracked?'Remove from shopping list':'Track ingredients',()=>{kitchen.track(tracked?null:id);back()},!tracked);
    if(!venue&&!game.interior){
      if(!missing.length)select(row,'Mark Bayside kitchen',routeHome);
      else for(const s of markets)select(row,'Shop at '+s.name,()=>routeShop(s));
    }
    if(!venue&&game.interior?.id==='apartment'&&!missing.length)caption(row,'Use the kitchen counter to cook this recipe.');
    end(row,back);
  }
  function cards(row,choose,store){
    const grid=tag(row,'div','recipeCards');
    for(const recipe of recipes){
      const missing=kitchen.missing(recipe.id,store);
      const card=button(grid,'',()=>choose(recipe));
      preview(card,'dish-'+recipe.id);
      const block=tag(card,'span');
      tag(block,'b','',recipe.name);
      tag(block,'small',!missing.length?'ready':'',data.list===recipe.id?'On your list':missing.length?
        'Need '+missing.length+' more':kitchen.missing(recipe.id).length?'In basket':'Ready to cook');
    }
  }
  function book(back,venue,guide){
    const row=sheet('Recipe book',data.cooked+' cooked · '+Object.keys(data.best).length+' of '+recipes.length+' recipes tried',back);
    const reopen=()=>book(back,venue,guide);
    if(data.list)select(row,'Shopping list · '+cookbook[data.list].name,()=>pick(data.list,venue,guide,reopen),true);
    cards(row,r=>pick(r.id,venue,guide,reopen),venue?.id);end(row,back);
  }
  function marketShort(row,back){
    if(showFilm)select(row,'Watch Half a Dozen',()=>showFilm('half-a-dozen',back));
  }
  function inventory(back,message){
    const reopen=msg=>inventory(back,msg);
    const row=sheet('Food & pantry',message||kitchen.pantryCount+' / '+pantryLimit+' ingredients · '+data.meals.length+' / '+mealLimit+' meals',back);
    select(row,'Recipe book',()=>book(reopen),true);
    marketShort(row,reopen);
    if(!game.interior){
      for(const venue of markets)select(row,venue.name+' · '+kitchen.basket(venue.id).count+' in basket',()=>routeShop(venue));
      select(row,'Mark Bayside kitchen',routeHome);
    }
    if(data.list){
      const missing=kitchen.missing(data.list);
      const detail=missing.length?'Still need '+listNames(missing):'Ready to cook';
      hero(row,'dish-'+data.list,cookbook[data.list].name,detail);
    }
    if(data.meals.length)caption(row,'Prepared meals');
    data.meals.forEach((m,i)=>{
      const card=button(row,'',()=>reopen(kitchen.eat(i)),'foodMeal');
      preview(card,'dish-'+m.id);
      const block=tag(card,'span');
      tag(block,'b','',cookbook[m.id].name);tag(block,'small','',marks(m.stars)+'  ·  Eat for +'+valueOfDish(m));
    });
    if(kitchen.pantryCount){
      caption(row,'Ingredients at home');
      const grid=tag(row,'div','foodChecklist');
      for(const p of products)if(data.pantry[p.id])tag(grid,'span','checked',p.name+' × '+data.pantry[p.id]);
    }else caption(row,'Walk to a market display to fill your basket. Pay at Checkout 01 to stock the pantry.');
    end(row,back);
  }

  function counter(venue,node,guide){
    const store=venue.id,department=node.department,register=department==='register';
    const queue=()=>kitchen.basket(store);
    const quantities=[];
    const context=()=>venue.name+' · '+balance();
    const row=sheet(sections[department],context(),close);
    const reopen=()=>counter(venue,node,guide);
    const summary=tag(row,'div','basketBill');
    summary.setAttribute('aria-live','polite');
    const basketTotal=tag(summary,'strong');
    const detail=tag(summary,'span');
    const values=tag(row,'div','foodProducts');
    function adjust(key,n){
      const error=kitchen.change(store,key,n);
      status(error||context());
      if(!error)sound('checkpoint');
      redraw();
    }
    const range=register?queue().rows.map(r=>r.product):products.filter(p=>p.section===department);
    for(const p of range){
      const card=tag(values,'div','foodProduct');
      preview(card,p.id);
      const info=tag(card,'div'),label=tag(info,'b'),sub=tag(info,'small');
      const controls=tag(card,'div','foodCount');
      const minus=button(controls,'−',()=>adjust(p.id,-1));
      minus.setAttribute('aria-label','Remove '+p.name);
      const n=tag(controls,'strong');
      const plus=button(controls,'+',()=>adjust(p.id,1));
      plus.setAttribute('aria-label','Add '+p.name);
      quantities.push(()=>{
        const {price,quantity,left,atHome,listed}=kitchen.display(store,p.id);
        label.textContent=p.name+'  ·  $'+price;
        sub.textContent=listed?'On your list':(left?left+' left':'Sold out')+' · '+atHome+' at home';
        sub.className=listed?'listed':'';
        n.textContent=quantity;minus.disabled=quantity===0;plus.disabled=left===0||register;
        plus.hidden=register;
      });
    }
    if(register&&!range.length)caption(row,'No items in your basket yet. Shop a department or buy the grocery pack below.');
    let pay,empty;
    function redraw(){
      for(const update of quantities)update();
      const bill=queue();
      basketTotal.textContent='Basket  ·  '+bill.count+'  ·  $'+bill.total;
      const missing=kitchen.missing(data.list,store);
      detail.textContent=data.list?missing.length?listNames(missing)+' needed':'Shopping list complete':
        store==='palmmarket'?'Local fruit special':'Harbor deli special';
      if(pay){pay.disabled=!bill.count;pay.textContent='Pay $'+bill.total+' at Checkout 01'}
      if(empty)empty.disabled=!bill.count;
    }
    if(register&&range.length){
      pay=select(row,'Pay',()=>{
        const receipt=kitchen.pay(store);
        if(receipt.error){status(receipt.error);return}
        paid?.(receipt);sound('collect');
        const count=receipt.count;
        const r=sheet('Groceries packed',venue.name+' · '+balance()+' left',close);
        hero(r,'Basket',count+' item'+(count===1?'':'s')+' · $'+receipt.total,'Your ingredients are in the pantry at Bayside.');
        const recap=tag(r,'div','foodChecklist');
        for(const {product,quantity,price} of receipt.rows)tag(recap,'span','',product.name+' × '+quantity+'  ·  $'+quantity*price);
        select(r,'View pantry',()=>inventory(close));select(r,'Mark Bayside kitchen',routeHome,true);
        end(r,close,'Keep shopping');
      },true);
      empty=select(row,'Put everything back',()=>{kitchen.discard(store);reopen()});
    }
    if(!register)select(row,'Walk to checkout',()=>guide('register'),true);
    const remaining=kitchen.missing(data.list,store);
    const next=remaining.find(k=>catalog[k].section!==department);
    if(next)select(row,'Find '+catalog[next].name,()=>guide(catalog[next].section));
    select(row,'Browse departments',()=>{
      const places=sheet('Departments',venue.name,reopen);
      for(const [id,name] of Object.entries(sections))select(places,'Walk to '+name,()=>guide(id));
      end(places,reopen);
    });
    select(row,'Plan a meal',()=>book(reopen,venue,guide));
    if(store==='palmmarket'&&(department==='fruit'||register))marketShort(row,reopen);
    if(node.action){
      const txt={snack:'Bakery snack',groceries:'Grocery pack · 3 servings',drink:'Chilled drink',meal:'Deli lunch'}[node.action];
      select(row,txt+' · $'+game.city.price(node.action,venue),()=>{
        const msg=game.city.use(node.action,venue);
        close();notify(msg);
      });
    }
    redraw();end(row,close,'Keep shopping');
  }

  function liveHero(row,img,title,subtitle){
    document.getElementById('menu').dataset.page='stove';
    const screen=tag(row,'div','cookFocus');preview(screen,img);
    const text=tag(row,'div','cookInfo');
    tag(text,'b','',title);tag(text,'p','',subtitle);
    return {text,screen};
  }
  function stove(last){
    const b=data.batch;
    if(!b){home();return}
    const recipe=cookbook[b.id],index=b.results.length;
    const row=sheet(recipe.name,'Step '+(index+1)+' of 3  ·  '+(last||'Ingredients ready'),home);
    const [lo,hi]=cookBand(recipe,index);
    const stages=recipe.id==='parfait'?['orange','yogurt','dish-parfait']:['prep-'+recipe.id,'pan-'+recipe.id,'dish-'+recipe.id];
    const {text,screen}=liveHero(row,stages[index],
      recipe.steps[index],'Press in the green band or use Assist.');
    const progress=tag(text,'div','cookSteps');
    for(let i=0;i<3;i++){
      const tick=tag(progress,'i');
      if(index>i)tick.dataset.hit=b.results[i];
      else if(index===i)tick.className='current';
    }
    const dial=tag(row,'div','cookDial');
    const band=tag(dial,'div');band.style.left=lo*100+'%';band.style.width=(hi-lo)*100+'%';
    const marker=tag(dial,'i');
    let frame=0,position=0,elapsed=0,previous=performance.now();
    function animate(t){
      if(!row.isConnected||!dial.isConnected||document.getElementById('menu').hidden)return;
      if(!document.hidden)elapsed+=Math.max(0,Math.min(t-previous,160));
      previous=t;position=dialAt(elapsed,index);
      marker.style.left=position*100+'%';
      frame=requestAnimationFrame(animate);
    }
    frame=requestAnimationFrame(animate);
    function cook(auto){
      if(!dial.isConnected)return;
      const result=kitchen.step(index,auto?null:position);
      if(!result)return;
      cancelAnimationFrame(frame);
      sound(result.meal?'reward':'checkpoint');
      if(result.meal){plate(result.meal);return}
      stove(auto?'Assisted step':['Off the mark','Good timing','Perfect timing'][result.hit]);
    }
    const submit=select(row,recipe.steps[index],()=>cook(false),true);
    submit.dataset.cook='timed';
    select(row,'Assist this step',()=>cook(true));
    const camera=button(row,'View',null,'cookView');
    cookCamera(screen,game,recipe,index,camera,{effect:sound,elapsed:()=>elapsed*.001});
    end(row,home,'Save for later');
  }
  function plate(meal){
    const recipe=cookbook[meal.id];
    const row=sheet('Ready to serve','Bayside kitchen · '+data.cooked+(data.cooked===1?' meal cooked':' meals cooked'),home);
    const {screen}=liveHero(row,'dish-'+meal.id,recipe.name,marks(meal.stars)+'  ·  +'+valueOfDish(meal)+' health');
    select(row,'Eat now',()=>{const response=kitchen.eat(data.meals.indexOf(meal));close();notify(response)},true);
    select(row,'Save in fridge',()=>{close();notify('Saved '+recipe.name+' in Food & pantry.')});
    const camera=button(row,'View',null,'cookView'),start=performance.now();
    cookCamera(screen,game,recipe,3,camera,{elapsed:()=>(performance.now()-start)*.001});
    end(row,home,'Cook another dish');
  }
  function home(){
    prepareStove();
    const row=sheet('Bayside kitchen',kitchen.pantryCount+' ingredients · '+data.meals.length+' meals · '+balance(),close);
    if(data.batch){
      const recipe=cookbook[data.batch.id];
      select(row,'Resume '+recipe.name,()=>stove('Welcome back'),true);
    }
    const reopen=()=>home();
    select(row,'Food & pantry',()=>inventory(reopen));
    select(row,'Quick meal · $8',()=>{
      if(game.cash<8){status('You need $8 for a quick meal.');return}
      if(game.health>=100){status('You are already well fed.');return}
      const restored=Math.min(30,100-game.health);
      game.cash-=8;game.health+=restored;game.save();close();
      notify('Home-cooked meal · +'+Math.round(restored)+' health · $8 groceries');
    });
    caption(row,'Choose a dish to cook or add its ingredients to your shopping list.');
    cards(row,recipe=>{
      if(kitchen.missing(recipe.id).length){pick(recipe.id,null,null,reopen);return}
      const details=sheet(recipe.name,'Bayside kitchen',reopen);
      hero(details,'dish-'+recipe.id,'Ingredients',listNames(recipe.needs));
      caption(details,recipe.steps.join(' · '));
      select(details,'Start cooking',()=>{
        const error=kitchen.start(recipe.id);
        if(error){status(error);return}
        stove();
      },true);
      end(details,reopen);
    });
    end(row,close,'Leave kitchen');
  }
  return {counter,home,inventory};
}
