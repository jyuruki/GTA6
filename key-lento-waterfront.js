import {lettering} from './guide-lettering.js';

const tau=Math.PI*2;

// The quay's local coordinates are metres. v points out to sea, u points
// starboard. Attractions, seating, pathways and hull spawns share this frame.
export function buildKeyLentoWaterfront(g,dock,{blocks,solids,index}){
  const {x,z,fx,fz,rx,rz}=dock,heading=Math.atan2(fx,-fz),rotation=Math.atan2(-fx,fz);
  const at=(u,v,a=heading)=>({x:x+rx*u+fx*v,z:z+rz*u+fz*v,a});
  const pt=(u,h,v)=>[x+rx*u+fx*v,h,z+rz*u+fz*v];
  const box=(u,h,v,w,high,long,col,mat=0)=>g.box(...pt(u,h,v),w,high,long,col,rotation,mat);
  const cylinder=(u,h,v,rb,rt,high,col,sides=8,mat=0)=>g.cyl(...pt(u,h,v),rb,rt,high,col,sides,mat);
  const solid=(u,v,w,d,h)=>blocks.push({...at(u,v,rotation),w,d,h});
  const pole=(u,v,r,h)=>solids.push({...at(u,v),r,h});
  const q=(a,b,c,d,col,mat=0)=>g.quad(pt(...a),pt(...b),pt(...c),pt(...d),col,mat);
  const tri=(a,b,c,col,m=0)=>g.tri(pt(...a),pt(...b),pt(...c),col,m);
  const ground=(u,v,w,d,col,h=.038)=>q([u-w/2,h,v-d/2],[u+w/2,h,v-d/2],[u+w/2,h,v+d/2],[u-w/2,h,v+d/2],col);
  const lights=[];
  const light=(u,h,v)=>{const [x,y,z]=pt(u,h,v);lights.push({x,y,z});};
  function board(u,y,v,w,h,bg,text,size,fg='#fcf0cc'){
    box(u,y,v,w,h,.16,bg);
    const width=Array.from(text).reduce((len,c)=>len+(c===' '?3.4:6),-1)*size;
    lettering((a,b,c,d,color)=>q([u+a,b,v-.095],[u+c,b,v-.095],[u+c,d,v-.095],[u+a,d,v-.095],color,4),
      text,-width/2,y+size*3.5,size,fg);
  }
  function leg(u,v,h,r,col){cylinder(u,h/2,v,r,r*.84,h,col);pole(u,v,r,h);}
  function roof(u,v,w,d,eave,rise,col){
    const a=u-w/2,b=u+w/2,f=v-d/2,r=v+d/2,top=eave+rise;
    q([a,eave,f],[u,top,f],[u,top,r],[a,eave,r],col);
    q([u,top,f],[b,eave,f],[b,eave,r],[u,top,r],col);
    tri([a,eave,f],[u,top,f],[b,eave,f],'#e1d7ac');tri([b,eave,r],[u,top,r],[a,eave,r],'#ced2ac');
    box(u,top+.025,v,.13,.12,d+.12,'#d1ded2');
    for(const s of [-1,1]){
      box(u+s*w/2,eave-.045,v,.16,.21,d+.09,'#e2ddbe');
      for(let du=.51;du<w/2;du+=.58)box(u+s*du,eave+rise*(1-du/(w/2))+.017,v,.04,.045,d,col==='#538985'?'#80a5a0':'#b2bdb2');
    }
  }
  function crate(u,v,y,w=.89){
    box(u,y+.23,v,w,.46,.73,'#a58056');
    for(const h of [y+.08,y+.36])box(u,h,v,w+.045,.065,.77,'#d4aa77');
    for(const s of [-1,1])box(u+s*w*.25,y+.46,v,.055,.024,.75,'#6a735d');
  }
  function cooler(u,v,w=1.1){
    box(u,.34,v,w,.65,.69,'#467875');box(u,.70,v,w+.08,.095,.77,'#dce7d3');
    for(const k of [-1,1])box(u+k*w*.30,.60,v-.355,.07,.13,.055,'#b6b9aa');
  }
  function shadePalm(u,v,h,tilt,phase){
    const edges=(k,r)=>Array.from({length:7},(_,i)=>[u+tilt*k*k+Math.cos(i*tau/7)*r,h*k,v+Math.sin(i*tau/7)*r]);
    let last=edges(0,.25);
    for(let j=1;j<=6;j++){
      const ring=edges(j/6,.25-j*.014);
      for(let i=0;i<7;i++)q(last[i],last[(i+1)%7],ring[(i+1)%7],ring[i],j%2?'#987857':'#a68d70');
      last=ring;
    }
    pole(u,v,.24,h);
    for(let j=0;j<10;j++){
      const a=phase+j*2.399,dx=Math.cos(a),dz=Math.sin(a);
      const leaf=(r,t,y)=>[u+tilt+dx*r-dz*t,y,v+dz*r+dx*t];
      const col=['#467b59','#70934e','#497748','#648e5d'][j%4];
      const f=j%3===0?.72:1,reach=(3.0+(j%4)*.29)*f;
      const crown=leaf(0,0,h),mid=leaf(reach*.44,0,h+.64*f),tip=leaf(reach,0,h-.74*f);
      tri(crown,leaf(reach*.38,.38,h+.52*f),mid,col);tri(mid,leaf(reach*.45,-.37,h+.48*f),crown,col);
      for(let l=1;l<=6;l++){
        const t=l/8,rr=reach*t,level=h+f*Math.sin(Math.PI*t)*.83-f*t*t;
        const breadth=(.48+.25*Math.sin(Math.PI*t))*(1-t*.45);
        for(const side of [-1,1])tri(leaf(rr,0,level),leaf(rr+.38,side*breadth,level-.29),leaf(rr+.43,0,level-.065),col);
      }
      tri(leaf(reach*.68,.14,h+.14*f),tip,leaf(reach*.68,-.14,h+.14*f),col);
    }
  }

  // The road meets this shell drive at the head of the island. Keep the main
  // route open all the way to the boardwalk and the door unobstructed.
  ground(1.8,-47.6,6.4,17,'#bfb398',.074);
  ground(1.4,-25.2,30,30.2,'#bdb295',.043);
  ground(1.1,-7.9,6,16.3,'#c9b797',.052);
  for(let i=0;i<5;i++)ground(7.8+i*2.6,-30,.10,5.7,'#eee3ba',.064);
  for(const u of [8.95,11.55,14.15,16.75]){
    box(u,.145,-26.6,1.65,.26,.23,'#d8cec0');
  }
  const asphaltSign=(u,v)=>{
    for(const s of [-1,1])leg(u+s*2.42,v,4.66,.125,'#876744');
    box(u,3.05,v,5.25,2.48,.24,'#e6d4aa');
    board(u,3.59,v-.16,5.0,.98,'#214e55','KEY LENTO',.093);
    board(u,2.56,v-.16,5.0,.93,'#aa4f3e','MARINA',.117);
    box(u,1.81,v,4.96,.23,.24,'#b8d2c8');
    box(u,4.54,v,5.63,.22,.52,'#5a827b');
  };
  asphaltSign(9,-46.5);

  // Open door in the clapboard office. Its original interior remains visible
  // from the porch, as do its shelves, the counter and the posted tide chart.
  const ou=-9.4,front=-19.8,back=-10.80,depth=back-front,ov=(front+back)/2;
  box(ou,.08,ov,11,.15,depth,'#9a8971');
  for(const s of [-1,1]){
    box(ou+s*5.4,1.69,ov,.23,3.25,depth,'#81afa4');solid(ou+s*5.4,ov,.23,depth,3.25);
  }
  box(ou,1.69,back,10.85,3.25,.23,'#81afa4');solid(ou,back,10.85,.23,3.25);
  for(const [u,w] of [[-12.42,4.75],[-6.36,4.72]]){
    box(u,.59,front,w,1.05,.24,'#8db5a7');box(u,2.93,front,w,.75,.24,'#8db5a7');
    box(u,1.84,front+.015,w-.20,1.45,.05,'#83a9a5',2);solid(u,front,w,.24,3.3);
    for(const k of [-1,0,1])box(u+k*(w/2-.10),1.87,front-.13,.09,1.54,.11,'#f2dfba');
    for(const y of [1.11,1.83,2.57])box(u,y,front-.13,w,.09,.15,'#eee1bb');
  }
  for(let v=back-.4;v>front+.2;v-=.48){
    for(const s of [-1,1])box(ou+s*5.54,1.49,v,.09,2.77,.06,'#709d92');
  }
  for(const u of [-10.03,-8.76])box(u,1.31,front,.12,2.43,.31,'#eee4bf');
  box(ou,2.55,front,1.48,.17,.31,'#eee4bf');
  box(ou,.10,front-1.30,11.7,.19,2.7,'#a98d69');
  box(ou,2.81,front-1.31,11.9,.17,3.1,'#547d74');
  for(const s of [-1,1]){
    const u=ou+5.42*s;
    leg(u,front-2.62,2.77,.11,'#e0d7b3');
    box(u,1.08,front-1.2,.10,.11,2.65,'#e8dfbc');
  }
  roof(ou,ov,11.89,depth+1.09,3.48,1.57,'#538985');
  board(ou,3.49,front-.87,8.8,1.08,'#335b61','HARBOR OFFICE',.103);
  // Header letters are lit at night. Two warm lamps also light the ground.
  for(const u of [ou-3.8,ou+3.8]){
    cylinder(u,2.68,front-1.9,.19,.09,.18,'#f3ddaf',8,4);light(u,2.7,front-1.9);
  }
  const counter=front+4.27+1.45;
  box(ou+.55,.65,counter,4.00,.98,.91,'#507a76');box(ou+.55,1.18,counter,4.13,.11,1.04,'#d3b58c');
  solid(ou+.55,counter,4.15,1.06,1.25);
  box(ou-2.4,1.82,back-.19,2.68,1.62,.11,'#805f4a');
  box(ou-2.4,1.82,back-.27,2.42,1.37,.07,'#e4d4a4');
  for(let i=0;i<7;i++)box(ou-3.38+i*.33,1.77+.21*Math.sin(i),back-.32,.30,.055,.035,'#548486');
  for(const u of [ou-4.55,ou+4.08]){
    for(const h of [.78,1.46,2.15]){
      box(u,h,ov+2.95,1.95,.09,.63,'#916b4e');
      for(let j=0;j<4;j++)cylinder(u-.65+j*.4,h+.19,ov+2.9,.12,.11,.28,j%2?'#b98863':'#7b9e86',6);
    }
  }
  board(-2.7,1.55,-16.8,2.45,.52,'#385a60','DOCKS',.062);
  leg(-2.7,-16.8,1.84,.07,'#8e846c');
  // Shell-paved side path guides arrivals from the porch around to the water.
  ground(-6.05,-23.7,9,1.55,'#d7c9ae',.072);
  ground(-1.84,-14.1,1.55,20.6,'#d7c9ae',.075);
  cooler(ou-4.2,front-1.55);crate(ou+4.1,front-1.55,0);
  // Tall waterfront canopies and a striped awning frame the low office door.
  for(const u of [7.6,16.3])for(const v of [-16.5,-9])leg(u,v,3.42,.11,'#917754');
  for(let j=0;j<9;j++){
    const u=7.04+j*1.14,col=j%2?'#e7d3a7':'#cc735c';
    q([u,3.22,-17.18],[u+1.15,3.22,-17.18],[u+1.15,3.96,-12.6],[u,3.96,-12.6],col);
    q([u,3.96,-12.6],[u+1.15,3.96,-12.6],[u+1.15,3.22,-8.45],[u,3.22,-8.45],col);
    box(u+.56,3.11,-17.17,1.14,.22,.06,col);
  }
  box(11.95,.79,-10.55,5.8,.15,1.32,'#b1906e');
  for(const u of [9.38,14.5])box(u,.42,-10.55,.20,.8,1.12,'#85735f');
  solid(11.95,-10.55,5.8,1.32,.87);
  for(let j=0;j<5;j++){
    const u=9.9+j*.94;box(u,.96,-10.58,.85,.18,.83,'#698886');
    for(let k=0;k<3;k++)box(u-.23+k*.22,1.072,-10.56,.15,.08,.53,k%2?'#bdbaa1':'#98a69d');
  }
  board(11.95,2.58,-16.63,4.9,.69,'#3e6866','FRESH CATCH',.062);
  cooler(7.92,-10.66);crate(14.8,-12.44,0);crate(14.9,-12.43,.47);
  // Timber bench and ice chest beside the loading apron.
  for(const u of [5.25,18.0]){
    for(const v of [-6.9,-5.35])box(u,.27,v,.62,.47,.13,'#586c64');
    for(let k=0;k<4;k++)box(u-.24+k*.16,.54,-6.1,.13,.08,2.1,'#b38e66');
    for(const h of [.72,.91])box(u+.32,h,-6.1,.085,.15,2.1,'#bc9a72');
    solid(u,-6.1,.69,2.1,.95);
  }
  for(let i=0;i<3;i++)crate(-7.3+i*1.02,-3.4,0);
  crate(-6.85,-3.41,.47);cooler(-7.1,-5.0,1.33);cooler(16.6,-12.01);
  for(const [u,v,h,lean,phase] of [[-21,-27,7.1,.86,.42],[22,-18,5.9,-.88,2],[-17,-5,7.5,1.38,4.3],[18,.8,6.7,-.94,2.7],[-24,4.4,6.2,1.13,3.1]])shadePalm(u,v,h,lean,phase);

  // A crosswalk to the floatplane slip is flat and supported even over water.
  const addDeck=(u,v,w,len,forward,right)=>{
    const pos=at(u,v);
    index({...pos,w,len,fx:forward[0],fz:forward[1],rx:right[0],rz:right[1],y:.60,flat:true});
  };
  addDeck(-17.6,20.8,2.85,17.6,[rx,rz],[fx,fz]);
  addDeck(-16.4,19.41,2.78,21,[fx,fz],[rx,rz]);
  box(-8.8,.35,20.8,17.6,.50,2.85,'#a99072');
  box(-16.4,.35,30,2.78,.50,20.81,'#ac957a');
  const plank=(u,v,w,d)=>ground(u,v,w,d,'#8a7761',.606);
  for(let u=-17.3;u<=-1.8;u+=.64)plank(u,20.8,.025,2.84);
  for(let v=22.2;v<40.4;v+=.63)plank(-16.40,v,2.77,.026);
  for(let v=6.2;v<27;v+=.62)plank(0,v,3.69,.022);
  for(const [u,v] of [[-17.65,21.0],[-15.15,29.4],[-15.12,40.1],[-11,22.1],[-5.0,22.1]]){
    cylinder(u,.15,v,.21,.18,1.9,'#85755e',7);pole(u,v,.20,1.15);
    cylinder(u,1.12,v,.20,.20,.095,'#dac5a0');
  }
  for(const [u,v] of [[1.82,25.2],[-1.82,12.6],[-16.9,39.3]]){
    box(u,.66,v,.15,.13,.40,'#3c5052');box(u,.76,v,.16,.09,.53,'#445858');
  }
  leg(-1.9,3.1,3.25,.13,'#8b775c');box(-1.90,3.18,3.1,.66,.13,.56,'#445c5d');
  cylinder(-1.9,2.99,3.1,.185,.14,.22,'#ffe0a4',8,4);light(-1.85,3.05,3.1);
  const slipSign={...at(-3,3.1),y:1.83};
  board(-3,slipSign.y,3.1,2.9,.59,'#395b5a','SLIP 1',.063);
  for(const [u,v,red] of [[-6,63,false],[17,64,true],[-7,149,false],[24,151,true],[22,194,true]]){
    const trim=red?'#c86550':'#548a6e';
    cylinder(u,-.31,v,.48,.62,.66,'#7c7765');cylinder(u,.16,v,.53,.34,.65,trim);
    cylinder(u,.91,v,.12,.12,1.02,'#d9d1b2');cylinder(u,1.42,v,.27,red?0:.27,.42,trim);
    cylinder(u,1.74,v,.088,.075,.13,red?'#ffad84':'#c3ffb0',6,4);
    solids.push({...at(u,v),r:.49,baseY:-.63,h:2.51});
  }
  // Skiffs stored upside down, an icehouse and the loading tray identify
  // this as a working marina from the water as well as from the road.
  box(-24.2,1.49,-1.7,8.1,2.94,6.4,'#c98173');
  solid(-24.2,-1.7,8.1,6.4,3.55);
  roof(-24.2,-1.7,9.34,7.52,3.1,1.06,'#829492');
  for(let j=0;j<8;j++)box(-24.2,.27+j*.33,-4.94,8.06,.036,.085,'#dc9c83');
  box(-23.3,1.25,-5.0,2.25,2.50,.15,'#e3cdb0');
  for(let j=0;j<10;j++)box(-23.3,.22+j*.22,-5.092,2.07,.025,.052,'#ada48c');
  board(-26.7,2.06,-5.05,2.5,.78,'#665f5a','ICE',.077);
  for(let row=0;row<2;row++)for(let j=0;j<3-row;j++)crate(-27+j*.95,-6.21,row*.47);
  for(const v of [-4.6,-.65]){
    for(const u of [-14.4,-12])leg(u,v,2.03,.075,'#76634d');
    for(const h of [.62,1.42])box(-13.2,h,v,2.84,.12,.14,'#9a7d57');
  }
  for(let i=0;i<2;i++){
    const h=.71+i*.80,col=i?'#c35d47':'#70a29b',u=-13.22,v=-2.5;
    const ring=[[u,h,v-3.30],[u+.64,h,v-2.15],[u+.82,h,v+.88],[u+.63,h,v+2.39],
      [u,h,v+2.90],[u-.63,h,v+2.39],[u-.82,h,v+.88],[u-.64,h,v-2.15]];
    for(let j=0;j<ring.length;j++){
      const a=ring[j],b=ring[(j+1)%ring.length],v1=(a[2]+b[2])/2;
      tri(a,b,[u,h+.31,v1],col);tri([u,h+.31,v1],b,[u,h+.31,b[2]],col);
    }
    box(u,h+.28,v,.06,.10,5.34,'#ddd6b2');
  }
  function rope(u,v,h,r){
    for(let k=0;k<3;k++)for(let i=0;i<14;i++){
      const a=tau*i/14,b=a+tau/14,rad=r+k*.066;
      const ring=(a,off)=>[u+Math.cos(a)*(rad+off),h+k*.025,v+Math.sin(a)*(rad+off)];
      q(ring(a,-.034),ring(a,.034),ring(b,.034),ring(b,-.034),'#cbad78');
    }
  }
  rope(-5.1,-3.80,.097,.41);rope(-.98,16.7,.623,.34);rope(-16.52,30.45,.63,.40);
  // A hand truck has a sloped handle and two contrasting little rubber wheels.
  box(6.42,.17,-5.52,.62,.08,.74,'#a65444');
  for(const u of [6.17,6.67]){
    box(u,.72,-5.26,.06,1.26,.08,'#a65c4c');
    box(u+.04,1.35,-5.24,.13,.09,.14,'#545e57');
    box(u,.18,-5.26,.14,.29,.32,'#394549');
  }
  crate(6.42,-5.56,.21,.55);
  // Benji's crew cottage and the field camp are part of the same coastline.
  // The field camp sits beside the natural inlet the rescue boat can reach.
  const camp={landing:at(155,8),mate:at(155,-3),plane:at(166,27)};
  for(const [u,v] of [[148,-4],[164,-8]]){
    const peak=2.26,d=3.5,w=3.55;
    q([u-w/2,.04,v-d/2],[u,peak,v-d/2],[u,peak,v+d/2],[u-w/2,.04,v+d/2],'#837f59');
    q([u,peak,v-d/2],[u+w/2,.04,v-d/2],[u+w/2,.04,v+d/2],[u,peak,v+d/2],'#ab9863');
    tri([u-w/2,.04,v+d/2],[u,peak,v+d/2],[u+w/2,.04,v+d/2],'#5c644c');
    cylinder(u,.94,v-d/2,.035,.035,1.84,'#a79979',5);
    solid(u,v,w,d,peak);
  }
  shadePalm(145,-8.6,7.30,-.9,1.8);shadePalm(165,-14,6.23,1.35,3.7);
  const chair=(u,v)=>{
    box(u,.44,v,.62,.10,.53,'#ae8e65');box(u,.76,v+.21,.61,.64,.11,'#ae8e65');
    for(const x of [-.23,.23])for(const z of [-.18,.18])box(u+x,.2,v+z,.065,.4,.065,'#7e6b52');
  };
  chair(151.4,-7.2);chair(153.2,-9);cooler(158.2,-8.6);
  for(let j=0;j<9;j++){const a=tau*j/9;cylinder(153+.77*Math.cos(a),.12,-7.1+.77*Math.sin(a),.22,.16,.25,'#807f73',5)}
  rope(156,7,.09,.42);crate(159,4.3,0);
  for(const s of [-1,1])leg(155+s*2.15,11.5,1.45,.09,'#a89d76');
  box(-22,1.64,-16.3,6.4,3.17,6,'#c9b38d');solid(-22,-16.3,6.4,6,3.5);
  roof(-22,-16.3,7.6,7.1,3.29,1.06,'#688b86');
  for(const u of [-23.85,-20.1])box(u,1.97,-19.35,1.25,1.36,.10,'#758e94',2);
  box(-22,1.22,-19.36,1.14,2.36,.1,'#52776e');box(-21.59,1.11,-19.44,.07,.1,.06,'#d5c691');
  board(-22,2.96,-19.56,4.5,.63,'#547069','CREW QUARTERS',.05);light(-20.7,2.60,-19.65);
  box(-20.7,2.64,-19.56,.30,.22,.20,'#ffe2ab',4);
  const fishingRoute={start:at(4.9,34),campLanding:camp.landing,safehouse:at(-22,-21.1),stages:[
    at(9,77),at(76,129),at(144,90),at(155,27),camp.mate,camp.plane,at(116,238),at(-11,52)
  ]};
  const office=at(ou,-21.78),boarding=at(1.05,24),berth=at(4.30,24),pickup=at(12,192);
  function isReserved(px,pz,r=0){
    const du=(px-x)*rx+(pz-z)*rz,dv=(px-x)*fx+(pz-z)*fz;
    return Math.abs(du-156)<18+r&&dv>-18-r&&dv<32+r || Math.abs(du)<28+r && dv>-47-r&&dv<44+r || Math.abs(du-1.5)<8+r&&dv>-67-r&&dv<-39+r;
  }
  function peopleAt(time,busy=false){
    const people=[];
    const put=(id,u,v,a,color,pose,walk=0)=>people.push({...at(u,v,a),id:'marina-'+id,role:id==='owner'?'owner':id==='hand'||id==='skipper'?'deckhand':id,color,pose,walk});
    const trip=(id,start,end,travel,wait,phase,color,moving,rest)=>{
      const period=2*(travel+wait),t=(time+phase)%period,reverse=t>=travel+wait;
      const step=t%(travel+wait),f=Math.min(1,step/travel),t0=reverse?end:start,t1=reverse?start:end;
      const du=t1[0]-t0[0],dv=t1[1]-t0[1],u=t0[0]+du*f,v=t0[1]+dv*f;
      const a=Math.atan2(rx*du+fx*dv,-rz*du-fz*dv);
      put(id,u,v,a,color,step<travel?moving:rest,step<travel?(time+phase)*5:0);
    };
    put('owner',-7.35,-21.26,heading+Math.PI*.92,'#eeb685','talk');
    trip('hand',[-6.3,-2.2],[5.7,-3.1],10,4,2.6,'#6ca59b','carry','line');
    put('angler',-.8,25.7,heading-.37,'#c4ad72','fish');
    put('vendor',12.6,-9.35,heading+Math.PI,'#d78367','talk');
    if(busy){
      put('skipper',-15.65,34.6,heading-1.41,'#97b4aa','line');
      put('guest',18.0,-6.25,heading-1.57,'#d6a6b5','sit');
      trip('customer',[9.7,-20.3],[10.2,-12.4],7,6,1.4,'#dfbd67','walk','talk');
      trip('runner',[1.0,-12.2],[.12,7.2],13,5,3.5,'#c67460','carry','line');
    }
    return people;
  }
  return {fishingRoute,office,slipSign,threshold:{...at(ou,front),y:.16},door:office,owner:at(-7.35,-21.26),parking:at(9.1,-30),
    boardwalk:at(0,2),officeWalk:[at(ou,-23.8),at(-1.55,-23.8),at(-1.55,-5.3),at(0,2)],berth,boarding,pickup,channel:[berth,at(6.4,77),at(9.5,135),pickup],
    plane:at(-24.1,37),planeBoarding:at(-16.9,37),lights,isReserved,peopleAt};
}
