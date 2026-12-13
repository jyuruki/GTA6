import {buildingAt,streetDesign} from './building-models.js';
import shops from './studio-arcade.js';
import {frontagePoint} from './frontage-interior.js';

// The trade, furniture layout and collision model share a single variant.
const inventory={
  office:['Music','Books','Bakery','Fabric','Books','Supply'],
  market:['Bakery','Supply','Flowers','Bakery','Bakery','Flowers'],
  deco:['Supply','Bakery','Flowers','Flowers','Bakery','Music'],
  port:['Supply','Fabric','Bakery','Supply','Supply','Fabric']
};
export function fixture(g,name,point,y,a,band,paint,w,h,d){
  const meta=shops[name].meta;
  g.architecture(buildingAt({x:point.x,z:point.z,baseY:y,a,band,paint,
    w:w??meta.width,h:h??meta.height,d:d??meta.depth},name));
}
export function storefront(g,b,name,paint,band){
  const {a,w,h,d,baseY,style}=b;
  const design=streetDesign(b);
  if(b.back){
    g.architecture(buildingAt({...b,paint,band},design));
    return;
  }
  const at=(u,v)=>frontagePoint(b,u,v),front=d*.5;
  const inside={architecture(site){site.shop=b;g.architecture(site)}};
  const portal=buildingAt({...b,paint,band,h:5.18},'Arcade-'+style);
  inside.architecture(portal);
  // The full-width header ends at 5.18 m. The linked tier template starts
  // at 3.30 m, so its datum is 1.88 m above the sidewalk.
  if(h>5.19){
    portal.upper=buildingAt({...b,baseY:baseY+1.88,h:h-1.88,paint,band},design,true);
    g.architecture(portal.upper);
  }else fixture(g,'Parapet',b,baseY+5.18,a,band,paint,w,.475,d);
  fixture(g,'Sign-'+name,at(0,front+.391),baseY+3.733,a,band,band,Math.min(w*.746,1.26+name.length*.679));
  for(const part of b.interior.furniture){
    const {u,v,w,h,d,kind}=part,p=at(u,v),y=baseY+.105;
    if(kind==='island'){
      fixture(inside,'Island-'+part.product,p,y,a+Math.sign(u)*Math.PI*.5,band,paint,d,h,w);
    }else if(kind==='shelf'){
      const stock=inventory[style][b.variant%6];
      fixture(inside,'Rack-'+stock,p,y,a+Math.sign(u)*Math.PI*.5,band,paint,d,h,w);
    }else{
      const model={table:'Bistro',bench:'Settee',counter:'Register',display:'Display'}[kind];
      fixture(inside,model,p,y,a,band,paint,w,h,d);
    }
  }
  if(b.variant%5===0){
    const side=b.variant%2?-1:1;
    fixture(g,'Planter',at(side*w*.33,front+.83),baseY+.105,a,band,paint);
  }
}

export function beachHotel(g,site,w,d,h,i,paint,band){
  const a=site.a-Math.PI*.5;
  const at=(u,v)=>({x:site.x+Math.cos(a)*u-Math.sin(a)*v,z:site.z+Math.sin(a)*u+Math.cos(a)*v});
  const style=['Crescent','Breakwater','Mariner','Houseboat','Alameda'][i%5];
  g.architecture(buildingAt({x:site.x,z:site.z,w:d,d:w,h,a,variant:i,paint,band,district:'beach'},style));
  const name=['PALM','SURF','LUNA','CORAL','SOL'][i%5];
  fixture(g,'Hotel-'+name,at(0,w*.5+1.976),3.119,a,band,paint);
  g.rainRoof?.(site.x,h+.27,site.z,w,d,site.a);
  const p=at(0,w*.588);
  g.rainRoof?.(p.x,3.091,p.z,d*.55,2.55,a);
}
