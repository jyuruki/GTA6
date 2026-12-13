// Prices and portions are in game dollars and single ingredient units.
// Each department is attached to a physical display inside both markets.
export const stores=['palmmarket','gellhornmarket'];
export const sections={
  fruit:'Fruit stand',garden:'Garden vegetables',pantry:'Pantry aisle',
  bakery:'Bakehouse',fridge:'Chiller case',deli:'Deli counter',register:'Checkout 01'
};
export const products=[
  ['avocado','Avocado','fruit',3],['orange','Orange','fruit',2],['lime','Lime','fruit',1],
  ['tomato','Tomato','garden',2],['onion','Red onion','garden',1],['pepper','Sweet pepper','garden',2],
  ['garlic','Garlic bulb','garden',1],['mushroom','Mushrooms','garden',3],
  ['rice','Long-grain rice','pantry',3],['beans','Black beans','pantry',2],
  ['pasta','Penne','pantry',3],['coconut','Coconut milk','pantry',3],
  ['bread','Country loaf','bakery',3],['tortilla','Corn tortillas','bakery',2],
  ['milk','Whole milk','fridge',3],['eggs','Island eggs','fridge',3],['cheese','White cheddar','fridge',4],
  ['yogurt','Plain yogurt','fridge',3],['chicken','Chicken','deli',6],
  ['shrimp','Gulf shrimp','deli',7],['snapper','Red snapper','deli',7]
].map(([id,name,section,price])=>({id,name,section,price}));
export const catalog=Object.fromEntries(products.map(p=>[p.id,p]));
export const recipes=[
  ['parfait','Citrus parfait','orange yogurt',16,'Peel the orange|Layer the yogurt|Finish with zest'],
  ['sunrise','Sunrise toast','bread avocado eggs',25,'Toast the bread|Mash the avocado|Slide on the egg'],
  ['melt','Market quesadilla','tortilla cheese tomato',25,'Dice the tomato|Fold the tortilla|Flip until golden'],
  ['ricebowl','Garden rice & beans','rice beans pepper garlic',34,'Soften the peppers|Simmer the rice|Fold in black beans'],
  ['omelet','Sweet pepper omelet','eggs cheese pepper onion',32,'Whisk the eggs|Sauté the peppers|Fold over cheddar'],
  ['tacos','Harbor fish tacos','tortilla snapper lime onion',41,'Pickle the onion|Sear the snapper|Top with lime'],
  ['island','Coconut chicken','coconut rice chicken lime',40,'Steam coconut rice|Grill the chicken|Plate with lime'],
  ['penne','Roasted tomato penne','pasta tomato garlic cheese',35,'Roast the garlic|Cook the pasta|Toss with tomato'],
  ['scampi','Gulf shrimp pasta','pasta shrimp garlic lime',42,'Chop the garlic|Sauté the shrimp|Toss with penne'],
  ['toast','Shrimp & avocado toast','bread shrimp avocado lime',40,'Toast the bread|Grill the shrimp|Garnish the toast'],
  ['soup','Cream of mushroom','mushroom milk garlic bread',33,'Brown the mushrooms|Stir in milk|Add garlic croutons'],
  ['grove','Orange grove chicken','orange chicken rice onion',37,'Caramelize the onion|Sear the chicken|Brush on orange glaze']
].map(([id,name,ingredients,health,method])=>({id,name,needs:ingredients.split(' '),health,steps:method.split('|')}));
export const cookbook=Object.fromEntries(recipes.map(p=>[p.id,p]));
export const basketLimit=15,pantryLimit=60,mealLimit=12;
const supplyPeriod=1060;
const count=(n,max)=>Number.isSafeInteger(n)&&n>=0?Math.min(n,max):0;
const known=(record,key)=>typeof key==='string'&&Object.hasOwn(record,key);
const total=items=>Object.values(items).reduce((n,v)=>n+v,0);
const stars=q=>q>=5?3:q>=3?2:1;
export const valueOfDish=meal=>cookbook[meal.id].health+6*(meal.stars-1);
export function cookBand(recipe,index){
  const n=recipes.indexOf(recipe)+1;
  const center=.36+((n*37+index*47)%38)*.01;
  const size=.156-.02*index;
  return [center-size,center+size];
}
export function cookHit(recipe,index,dial){
  if(dial!==null&&(!Number.isFinite(dial)||dial<0||dial>1))return null;
  const [lo,hi]=cookBand(recipe,index);
  return dial===null?1:dial>=lo&&dial<=hi?2:dial>=lo-.16&&dial<=hi+.16?1:0;
}
export const mealStars=results=>stars(results.reduce((a,b)=>a+b,0));
export const dialAt=(elapsed,index)=>1-Math.abs(1-(elapsed/(1560-110*index))%2);

function inventory(data,limit){
  const items={};
  for(const {id} of products){
    const n=count(data?.[id],Math.min(12,limit));
    if(n){items[id]=n;limit-=n}
  }
  return items;
}
function order(data){
  const items=inventory(data?.items,basketLimit);
  return {items,sold:inventory(data?.sold,12*products.length),period:count(data?.period,1000000)};
}

export function restoreKitchen(data){
  const active=data?.batch,valid=known(cookbook,active?.id)&&Array.isArray(active.results)&&
    active.results.length<3&&active.results.every(n=>[0,1,2].includes(n));
  const meals=Array.isArray(data?.meals)?data.meals.filter(m=>known(cookbook,m?.id)&&[1,2,3].includes(m.stars))
    .slice(0,mealLimit).map(({id,stars})=>({id,stars})):[];
  return {
    orders:Object.fromEntries(stores.map(s=>[s,order(data?.orders?.[s])])),
    pantry:inventory(data?.pantry,pantryLimit),meals,
    batch:valid&&meals.length<mealLimit?{id:active.id,results:[...active.results]}:null,
    list:known(cookbook,data?.list)?data.list:null,
    cooked:count(data?.cooked,999999),spent:count(data?.spent,99999999),
    best:Object.fromEntries(recipes.filter(r=>count(data?.best?.[r.id],3)).map(r=>[r.id,count(data.best[r.id],3)]))
  };
}

export function createKitchen(game,record,save){
  const data=()=>record().food;
  function ensureStore(id){
    if(!stores.includes(id))return null;
    const o=data().orders[id];
    const period=Math.floor((game.elapsedSeconds||0)/supplyPeriod);
    if(o.period!==period){o.period=period;o.sold={}}
    return o;
  }
  function display(id,item){
    const order=ensureStore(id);
    if(!order||!known(catalog,item))return null;
    const product=catalog[item],k=products.indexOf(product);
    const local=id===stores[1]?product.section==='deli':product.section==='fruit';
    const price=Math.max(1,product.price-Number(local)-Number((k+order.period)%5===0));
    const quantity=order.items[item]||0,atHome=data().pantry[item]||0;
    const left=Math.max(0,4+(k*7+order.period*3+stores.indexOf(id))%5-(order.sold[item]||0)-quantity);
    const listed=!!cookbook[data().list]?.needs.includes(item)&&!atHome&&!quantity;
    return {product,price,quantity,atHome,left,listed};
  }
  function basket(id){
    const order=ensureStore(id);
    if(!order)return null;
    const rows=Object.keys(order.items).map(k=>display(id,k));
    return {rows,count:total(order.items),total:rows.reduce((n,r)=>n+r.price*r.quantity,0)};
  }
  function change(id,item,delta){
    const order=ensureStore(id),info=display(id,item);
    if(!info||![1,-1].includes(delta))return 'Choose a product first.';
    if(delta>0&&total(order.items)>=basketLimit)return 'The basket is full.';
    if(delta>0&&!info.left)return 'Sold out until the next delivery.';
    if(delta<0&&!info.quantity)return 'This item is not in your basket.';
    const n=info.quantity+delta;
    if(n)order.items[item]=n;
    else delete order.items[item];
    save();return '';
  }
  function discard(id){
    const o=ensureStore(id);
    if(o){o.items={};save()}
  }
  function pay(id){
    const ticket=basket(id);
    if(!ticket?.count)return {error:'Your basket is empty.'};
    if(!(game.cash>=ticket.total))return {error:'You need $'+(ticket.total-Math.floor(game.cash))+' more.'};
    const d=data();
    if(total(d.pantry)+ticket.count>pantryLimit)return {error:'The pantry holds '+pantryLimit+' items. Use some ingredients first.'};
    const excess=ticket.rows.find(r=>r.quantity+r.atHome>12);
    if(excess)return {error:'The pantry holds 12 of each product. Remove some '+excess.product.name.toLowerCase()+'.'};
    const o=ensureStore(id);
    for(const r of ticket.rows){
      const k=r.product.id;
      d.pantry[k]=r.quantity+r.atHome;
      o.sold[k]=(o.sold[k]||0)+r.quantity;
    }
    game.cash-=ticket.total;d.spent+=ticket.total;
    o.items={};save();
    return ticket;
  }
  function track(id){
    if(id!==null&&!known(cookbook,id))return false;
    data().list=id;save();return true;
  }
  function missing(id,store){
    if(!known(cookbook,id))return [];
    const cart=ensureStore(store);
    return cookbook[id].needs.filter(k=>!data().pantry[k]&&!cart?.items[k]);
  }
  function start(id){
    const d=data();
    if(!known(cookbook,id))return 'Choose a recipe.';
    if(d.batch)return 'Finish the dish on the stove first.';
    if(d.meals.length>=mealLimit)return 'The fridge is full. Eat a meal to make room.';
    if(missing(id).length)return 'Pick up the remaining ingredients at a market.';
    for(const k of cookbook[id].needs)if(!--d.pantry[k])delete d.pantry[k];
    if(d.list===id)d.list=null;
    d.batch={id,results:[]};save();return '';
  }
  function step(index,dial){
    const d=data(),b=d.batch;
    if(!b||index!==b.results.length)return null;
    const hit=cookHit(cookbook[b.id],index,dial);
    if(hit===null)return null;
    b.results.push(hit);
    let meal=null;
    if(b.results.length===3){
      meal={id:b.id,stars:mealStars(b.results)};
      d.meals.push(meal);d.cooked++;d.batch=null;
      d.best[meal.id]=Math.max(meal.stars,d.best[meal.id]||0);
    }
    save();return {meal,hit};
  }
  function eat(index){
    const d=data(),m=d.meals[index];
    if(!Number.isInteger(index)||!m)return 'Choose a meal.';
    if(game.health>=100)return 'You are full. The meal will keep in the fridge.';
    const before=game.health;
    game.health=Math.min(100,before+valueOfDish(m));
    d.meals.splice(index,1);save();
    return cookbook[m.id].name+' · +'+Math.round(game.health-before)+' health';
  }
  return {display,basket,change,pay,discard,track,missing,start,step,eat,
    get pantryCount(){return total(data().pantry)},get data(){return data()}};
}
