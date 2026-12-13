// Shared between the kitchen camera and the Blender plating table.
// Positions are in metres. X is the cook's right, Y up, and -Z forward.
export const circle=Math.PI*2;
export const unit=v=>{
  const length=Math.hypot(...v)||1;
  return [v[0]/length,v[1]/length,v[2]/length];
};
export const add=(a,b,f=1)=>[a[0]+b[0]*f,a[1]+b[1]*f,a[2]+b[2]*f];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const upright=[0,1,0];
export function axes(yaw=0,tilt=0,roll=0){
  const c=Math.cos(yaw),s=Math.sin(yaw),t=Math.cos(tilt),r=Math.sin(tilt),a=Math.cos(roll),b=Math.sin(roll);
  return [[c*a-s*r*b,t*b,s*a+c*r*b],[-c*b-s*r*a,t*a,-s*b+c*r*a],[-s*t,-r,c*t]];
}
export function transform(basis,v){
  const [i,j,k]=basis;
  return [0,1,2].map(n=>i[n]*v[0]+j[n]*v[1]+k[n]*v[2]);
}
export function piece(model,pos,size=1,basis=axes()){
  return {model,pos,basis,scale:typeof size==='number'?[size,size,size]:size};
}
export function group(items,pos,basis=axes()){
  for(const obj of items){
    obj.pos=add(pos,transform(basis,obj.pos));
    obj.basis=obj.basis.map(v=>transform(basis,v));
  }
  return items;
}

// A handful is a reproducible spiral broken up by small differences in
// height, size and direction. Static portions never regenerate at random.
export function handful(items,n,name,x,y,z,r,size=1,h=0,angle=0){
  for(let i=0;i<n;i++){
    const a=angle+2.399963*i,d=r*Math.sqrt((i+.28)/n);
    const variation=.939+.096*Math.sin(22.84*i+angle);
    items.push(piece(typeof name==='string'?name:name[i%name.length],
      [x+d*Math.cos(a),y+h*(1-d/r),z+d*Math.sin(a)],size*variation,
      axes(a*1.595,.131*Math.sin(3.32*a),.096*Math.cos(a*4.72))));
  }
}

export function platter(id){
  const out=[];
  const lay=(name,x,y,z,a=0,s=1,tilt=0,roll=0)=>out.push(piece(name,[x,y,z],s,axes(a,tilt,roll)));
  const sprinkle=(...args)=>handful(out,...args);
  const leaf=(x,y,z,s=1,a=0)=>lay('Dill',x,y,z,a,s);
  const lime=(x,y,z,a=0)=>lay('LimeWheel',x,y,z,a,1,.19);
  const bowl=id==='ricebowl'||id==='parfait'||id==='soup';
  lay('Stoneware',0,0,0);
  if(bowl){
    lay('BlueBowl',0,.0156,0);
    if(id==='parfait'){
      lay('Crema',0,.042,0);
      for(let i=0;i<6;i++){
        const a=i*circle/6;
        lay('OrangeSlice',.062*Math.cos(a),.094,.062*Math.sin(a),a+1.39,.922,.36,-.16);
      }
      lay('Yogurt',0,.093,0);
      sprinkle(13,['Flake','Flake','Crumb'],0,.112,0,.069,.88,.012,.23);
      leaf(.007,.127,0,.79);
    }else if(id==='ricebowl'){
      lay('Porridge',0,.036,0,0,[.823,2.26,.823]);
      sprinkle(26,'RiceGrains',0,.092,0,.08,1.07,.014,.59);
      sprinkle(44,['Bean','Bean','Bean','Chunk'],.027,.103,0,.059,.988,.009,.839);
      for(let i=0;i<5;i++)lay('PepperStrip',-.048+.004*Math.sin(i),.102+i*.0009,(i-2)*.023,i*.115-.3,.97,-.14);
      leaf(-.012,.119,.015);
      lime(-.019,.105,-.06,-.36);
    }else{
      lay('Soup',0,.038,0);
      sprinkle(7,'Crouton',.004,.092,-.006,.052,.924,.006,.315);
      lay('ButtonCap',.023,.100,.04,1,.79,.81);
      lay('ButtonCap',-.015,.099,.042,.64,.77,.93);
      sprinkle(9,'Crumb',.034,.098,.018,.044,.606);
      leaf(-.043,.105,-.019,.99);
    }
  }else if(id==='sunrise'||id==='toast'){
    lay('Toast',0,.017,0);
    sprinkle(17,'Mash',0,.039,0,.045,.856,.008,.2);
    for(const sign of [-1,1])sprinkle(4,'Mash',sign*.054,.04,0,.021,.92,.008);
    if(id==='sunrise'){
      lay('Sunny',.014,.058,0,-.155);
      leaf(-.052,.057,.007,.92);
    }else{
      for(let j=0;j<3;j++)lay('Prawn',(j-1)*.052,.057,(j-1)*.006,j*.65-.84,1.15,.306,-.274);
      sprinkle(7,['Flake','Crumb'],.014,.079,-.012,.052,.58);
      leaf(.035,.077,.028,.87);
      lime(-.02,.024,.092,.46);
    }
  }else if(id==='omelet'||id==='melt'){
    const name=id==='melt'?'Wrap':'Omelette';
    lay(name,0,.017,-.045);
    for(let i=0;i<10;i++){
      lay(i%3?'Cheddar':'Chunk',.021*(i-4.5),.026,-.044,i*.67,1.13);
      if(i%2===0)lay(name==='Wrap'?'Chunk':'PepperStrip',.02*(i-4.5),.038,-.047,1,.648);
    }
    lay(name,0,.048,-.048,0,1,.163);
    lay('OnionArc',.047,.05,-.011,.416,.97);
    leaf(-.01,.051,.003);
    lime(.061,.021,-.092,-.48);
    sprinkle(4,'Chunk',-.044,.02,-.093,.021,.74);
  }else if(id==='tacos'){
    for(const j of [-1,0,1]){
      const x=j*.074;
      lay('TacoShell',x,.02,0,0,.964);
      lay('Snapper',x,.037,0,0,[.79,.944,.811]);
      for(let i=0;i<4;i++)lay(i%2?'Chunk':'Mash',x,.071,(i-1.5)*.023,i*.52,.65);
      lay('OnionArc',x,.082,0,-.781);
      leaf(x-.005,.087,-.027,.72);
    }
    lime(-.03,.023,.096,.36);lime(.022,.024,.096,-.215);
  }else if(id==='island'||id==='grove'){
    lay('Porridge',-.06,.019,0,0,[.475,1.02,.462]);
    sprinkle(20,'RiceGrains',-.06,.044,0,.045,.96,.013);
    sprinkle(9,'RiceGrains',-.06,.053,0,.033,.99,.014,.37);
    for(let j=-1;j<=1;j++)lay('Chicken',.047+j*.036,.025-Math.abs(j)*.003,.007+j*.006,
      -.275,[.81,1.05,.86],.102,-.63);
    leaf(-.06,.066,-.017);
    if(id==='island'){
      lime(.02,.023,-.098,-.316);lime(.065,.027,-.08,-.61);
    }else{
      lay('OrangeWheel',.019,.024,-.081,-.524,.978,.127);
      sprinkle(9,'OnionArc',-.021,.023,.079,.036,.63,.021);
    }
  }else if(id==='penne'||id==='scampi'){
    if(id==='penne')lay('Tomato',0,.017,0,0,[.908,.64,.91]);
    sprinkle(34,'Penne',0,.031,0,.094,.901,.032);
    sprinkle(19,'Penne',0,.047,0,.064,.98,.024,.584);
    if(id==='penne'){
      sprinkle(19,['Chunk','Cheddar','Chunk'],0,.064,.004,.07,.76,.017);
      leaf(.035,.081,-.026);
    }else{
      for(let i=0;i<4;i++){
        const a=1.57*i+.294;
        lay('Prawn',.045*Math.cos(a),.068,.045*Math.sin(a),a+.792,.994,.14,.15);
      }
      leaf(0,.081,0,.972);lime(-.035,.029,.097,.385);
    }
  }
  return out;
}
