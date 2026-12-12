import {lettering} from './guide-lettering.js';

const tau=Math.PI*2;
const trim='#9ccbbb',ivory='#f4dfbf',brass='#bb9862',coral='#d89782',glass='#537d83',ink='#304e53';
const textWidth=(text,size)=>[...text].reduce((n,c)=>n+(c===' '?3.4:6),-1)*size;

// u increases across the boulevard towards the ocean, v south along traffic.
function siteFrame(g,site,blocks,solids,lights){
  const {x,z,a}=site,c=Math.cos(a),s=Math.sin(a);
  const at=(u,v,yaw=a+Math.PI)=>({x:x+c*u-s*v,z:z+s*u+c*v,a:yaw});
  const pt=(u,h,v)=>[x+c*u-s*v,h,z+s*u+c*v];
  const local=(px,pz)=>[(px-x)*c+(pz-z)*s,(pz-z)*c-(px-x)*s];
  const box=(u,h,v,w,b,d,col,m=0)=>g.box(...pt(u,h,v),w,b,d,col,a,m);
  const pipe=(u,h,v,r,rt,b,col,n=8,m=0)=>g.cyl(...pt(u,h,v),r,rt,b,col,n,m);
  const solid=(u,v,w,d,h)=>blocks.push({...at(u,v,a),w,d,h});
  const post=(u,v,r,h)=>solids.push({...at(u,v),r,h});
  const quad=(A,B,C,D,col,m=0)=>g.quad(pt(...A),pt(...B),pt(...C),pt(...D),col,m);
  const tri=(A,B,C,col,m=0)=>g.tri(pt(...A),pt(...B),pt(...C),col,m);
  function floor(u,v,w,d,col,y=.085){
    const corners=[[u-w/2,y,v-d/2],[u-w/2,y,v+d/2],[u+w/2,y,v+d/2],[u+w/2,y,v-d/2]];
    quad(...corners,col);
    if(w>=1.1&&d>=1.1)g.pave?.(...corners.map(p=>pt(...p)));
  }
  function sign(u,y,v,text,w,h,bg,fg,size,side='east',glow=false){
    const left=-textWidth(text,size)/2;
    const p=(t,H)=>side==='east'?[u+.25,H,v-t]:side==='north'?[u-t,H,v-.25]:[u+t,H,v+.25];
    box(u,y,v,side==='east'?.15:w,h,side==='east'?w:.15,bg);
    lettering((l,b,r,t,col)=>quad(p(l,b),p(r,b),p(r,t),p(l,t),col,glow?4:0),text,left,y+3.5*size,size,fg);
  }
  function light(u,h,v){const q=pt(u,h,v);lights.push({x:q[0],y:q[1],z:q[2]});}
  function lamp(u,v,h=3.65){
    pipe(u,.20,v,.22,.18,.4,ink);pipe(u,h*.48,v,.077,.058,h*.95,ink);
    pipe(u,h-.08,v,.22,.17,.18,brass);pipe(u,h+.12,v,.15,.19,.30,'#ffdfac',8,4);
    pipe(u,h+.31,v,.26,.055,.13,ink);post(u,v,.15,h+.3);light(u,h+.14,v);
  }
  function palm(u,v,h){
    pipe(u,.28,v,1.2,1.09,.58,'#c4a58b',10);pipe(u,.58,v,1.01,.98,.07,'#716b50',10);
    post(u,v,1.10,.66);
    const point=at(u,v);
    if(g.plant?.({kind:'palm',...point,h:h*1.16,baseY:.55,phase:a+v*.6}))return;
    pipe(u,h*.49,v,.27,.16,h,'#9b8768',7);
    for(let i=0;i<11;i++){
      const a=i*tau/11+.46,dx=Math.cos(a),dz=Math.sin(a);
      const p=(t,w,up)=>[u+dx*t-dz*w,h+up,v+dz*t+dx*w],len=h*(.46+(i%3)*.037);
      for(let j=0;j<4;j++){
        const lo=j/4,hi=(j+1)/4;
        const row=t=>Math.sin(t*3.8)*h*.12-h*.10*t;
        const w=t=>t>=1?.015:.42*Math.sin(.2+t*2.85);
        const mid=t=>p(t*len,0,row(t));
        for(const side of [-1,1])quad(mid(lo),mid(hi),p(hi*len,side*w(hi),row(hi)-.15),p(lo*len,side*w(lo),row(lo)-.15),side<0?'#427458':'#6d925d');
      }
    }
  }
  return {a,at,local,pt,box,pipe,solid,post,quad,tri,floor,sign,light,lamp,palm};
}

function hotelBuilding(f){
  const {box,pipe,solid,post,quad,sign,floor,lamp,light,palm}=f;
  floor(-28,-8,40,86,'#cba996',.094);
  floor(-16,-1,14.5,64,'#958785',.10);
  floor(-20.5,-.55,4.9,33,'#ddbaa3',.12);
  // Pavement changes at the entry mouth, with ribbed tile and a flush curb.
  for(const v of [-14,-10,-6,-2,2,6,10,14])floor(-20.75,v,4.8,.05,'#b39582',.132);
  for(const v of [-9,8.5])for(let j=0;j<6;j++)floor(-15.5+j*.74,v,.40,2.1,'#e9d9bc',.13);
  floor(-12.2,1,.14,10.8,'#efe0c4',.14);floor(-18.6,1,.14,10.8,'#efe0c4',.14);
  for(const v of [-4.45,6.45])floor(-15.4,v,6.45,.14,'#efe0c4',.14);
  // Flanking suites step back around the central lantern. Wraparound bands are visible from the roadway.
  for(const side of [-1,1]){
    const v=side*11.4;
    box(-33.15,9.74,v,18.4,10.71,11.1,coral);
    for(const u of [-42.24,-24.06]){
      box(u,2.2,v,.22,4.4,11.1,coral);solid(u,v,.22,11.1,15.45);
    }
    box(-33.15,2.2,v+side*5.44,18.4,4.4,.22,coral);
    solid(-33.15,v+side*5.44,18.4,.22,15.45);
    box(-34,16.15,v,16.4,2.2,9.5,'#e8c0a2');
    box(-34.2,17.47,v,16.9,.46,9.92,trim);
    // Ground-floor lounge windows face the pavement beneath a shallow cream hood.
    box(-23.86,2.04,v,.22,2.65,8.91,'#466b70',2);
    box(-23.61,.68,v,.62,.17,9.30,ivory);
    box(-23.47,3.50,v,1.00,.23,9.66,trim);
    for(const j of [-4.46,-2.22,0,2.22,4.46])box(-23.69,2.08,v+j,.18,2.71,.11,brass);
    box(-23.67,2.71,v,.17,.10,8.99,brass);
    for(let k=0;k<4;k++){
      const y=4.92+k*2.85;
      box(-23.91,y,v,.14,1.58,9.8,glass,2);
      box(-33.3,y,v+side*5.58,15.6,1.48,.15,glass,2);
      for(const j of [-3,-1,1,3])box(-23.79,y,v+j,.14,1.7,.14,ivory);
      box(-23.75,y-.92,v,.56,.20,11.46,ivory);
      box(-33.1,y-.92,v+side*5.55,18.15,.20,.61,ivory);
      box(-23.58,y-.94,v,.15,.075,11.40,trim);
    }
  }
  box(-34.75,11.36,0,18.02,14.40,12.5,ivory);
  box(-42.12,2.08,0,3.28,4.16,12.5,ivory);solid(-42.12,0,3.28,12.5,18.6);
  // Ground-floor suites flank the lobby and terrace; only their outer
  // walls form barriers at pedestrian height.
  for(const side of [-1,1]){
    box(-34.75,2.08,side*9.1,18.02,4.16,.22,ivory);solid(-34.75,side*9.1,18.02,.22,18.6);
    box(-25.24,1.85,side*4.52,.20,3.70,2.74,ivory);solid(-25.24,side*4.52,.20,2.74,3.70);
  }
  box(-31.8,19.43,0,13.5,1.82,10.42,coral);box(-31.6,20.56,0,13.97,.46,10.89,trim);
  for(const s of [-1,1]){
    box(-24.80,13.4,s*3.20,.89,12.06,.78,trim);
    box(-24.23,13.2,s*3.20,.27,12.3,.19,'#fbd9a1',4);
  }
  box(-26.26,13.16,0,3.45,14.3,4.4,'#b5caba');
  for(let j=-1;j<=1;j++)box(-24.36,13.5,j*.87,.32,13.09,.36,'#698c89');
  box(-26.26,20.83,0,4.1,1.2,4.0,ivory);
  box(-26.26,21.58,0,3.1,.47,3.2,trim);
  pipe(-26.26,23.2,0,.095,.052,3.05,brass,7);pipe(-26.26,24.79,0,.15,.015,.28,'#ffda9c',8,4);
  // A recessed, open portal with opaque walls only to its left and right.
  for(const side of [-1,1])box(-25.24,1.86,side*2.24,.16,3.7,1.52,glass,2);
  for(const v of [-2.95,-1.49,1.49,2.95])box(-25.1,1.87,v,.14,3.57,.078,brass);
  for(const v of [-1.59,1.59])box(-24.97,1.19,v,.09,.61,.07,'#f1d3a3');
  for(const v of [-3.13,3.13]){box(-25.28,1.96,v,1.19,3.89,.22,trim);solid(-25.28,v,1.19,.22,3.89);}
  // A slender cantilevered canopy clears the entire marked parking bay.
  box(-19.14,4.22,0,11.3,.38,16.1,'#a87d77');
  box(-19.14,4.48,0,11.52,.17,16.3,trim);
  box(-13.40,4.31,0,.08,.075,15.89,'#ffdfa2',4);
  for(const v of [-7.85,7.85]){
    pipe(-20.05,1.99,v,.13,.10,4.0,brass,8);post(-20.05,v,.13,4);
    box(-18.7,4.007,v*.52,6.65,.046,.119,'#ffe6b1',4);light(-18.5,4.0,v*.52);
  }
  sign(-23.72,7.03,0,'PALM COURT',11.9,2.12,ink,'#ffdf9d',.179,'east',true);
  sign(-13.27,4.58,0,'HOTEL',3.04,.89,ink,'#ffe4b1',.094,'east',true);
  // Twin-sided fin sign faces approaching drivers, with smaller curb-level wayfinding.
  for(const side of ['north','south']){
    sign(-20.6,9.35,12.53,'PALM',4.7,1.37,ink,'#f5d598',.174,side,true);
    sign(-20.6,8.22,12.53,'COURT',4.7,.97,trim,ink,.130,side);
  }
  box(-21.4,8.73,12.54,5.35,.15,.31,brass);
  for(const y of [7.9,9.85])box(-22.31,y,12.54,4.20,.13,.17,brass);
  box(-20.2,.53,5.55,1.01,1.05,1.54,'#52665f');box(-20.18,1.09,5.55,1.12,.09,1.68,'#b4936c');solid(-20.2,5.55,1.01,1.54,1.11);
  sign(-19.64,.72,5.55,'VALET',1.43,.44,ink,'#ebcf9d',.043);
  // The luggage trolley is reachable from the clear strip between the curb and vestibule.
  box(-21.68,.29,-4.12,.87,.13,1.19,'#907340');
  for(const v of [-4.64,-3.60])for(const u of [-22.03,-21.33])pipe(u,.82,v,.041,.041,1.12,brass,6);
  box(-21.68,1.40,-4.12,.79,.07,1.14,brass);solid(-21.68,-4.12,.91,1.2,1.42);
  for(const v of [-15,16.2])palm(-20.65,v,7.5);
  for(const v of [-24,23])lamp(-24,v);
  // Short-stay lot, three striped bays and a painted route back to the porte cochère.
  floor(-29,-34.8,35.9,23.6,'#85878a',.102);
  for(const u of [-37.5,-33.3,-29.1,-24.9])floor(u,-38,.14,8.52,'#e1dfce',.13);
  for(const [i,u] of [-35.4,-31.2,-27].entries()){
    const no='0'+(i+1),pixel=.14;
    lettering((l,b,r,t,col)=>quad([u+l,.17,-32.78-b],[u+r,.17,-32.78-b],[u+r,.17,-32.78-t],[u+l,.17,-32.78-t],col),
      no,-textWidth(no,pixel)/2,.49,pixel,'#eee0ba');
  }
  floor(-31.2,-42.33,12.7,.13,'#e1dfce',.13);
  for(const u of [-35.4,-31.2,-27]){box(u,.10,-41.60,2.15,.17,.29,'#d4bd89');solid(u,-41.60,2.15,.29,.18);}
  for(const u of [-39.1,-18.0])lamp(u,-44);
  for(const s of ['north','south'])sign(-21.60,2.22,-42.28,'VALET LOT',4.64,.94,ink,'#f4dfae',.085,s);
  for(const u of [-23.5,-19.7]){pipe(u,1.09,-42.28,.065,.065,2.18,brass,6);post(u,-42.28,.09,2.18);}
  for(const v of [-27.3,-18.2,19.5]){
    floor(-16.0,v,.19,1.50,'#e7d7ae',.143);
    quad([-16.53,.145,v+.45],[-15.47,.145,v+.45],[-16,.145,v+1.18],[-16.53,.145,v+.45],'#e7d7ae');
  }
}

function terminal(f,shore){
  const {box,pipe,solid,post,quad,sign,floor,lamp,light}=f;
  floor(-21.8,0,26.8,46.0,'#b8afa0',.092);floor(-14.2,0,10.9,44.0,'#888789',.11);
  for(const v of [-6,6])floor(-14.6,v,6.2,.16,'#eaddbb',.14);
  floor(-17.7,0,.13,12.1,'#eaddbb',.14);
  // Ticket pavilion, steel fins and a front row of blue enamel platform seats.
  box(-27.3,2.45,0,11.0,4.9,16.8,'#e4c8a3');solid(-27.3,0,11.0,16.8,5.25);
  box(-21.68,2.42,0,.22,3.12,14.5,'#536e75',2);
  for(const v of [-6.8,-4.2,-1.5,1.5,4.2,6.8])box(-21.50,2.46,v,.13,3.2,.11,'#f2ddaf');
  box(-23.17,5.18,0,16.4,.33,18.6,'#507674');box(-23.17,5.42,0,16.5,.14,18.73,ivory);
  sign(-21.45,4.25,0,'PELICAN PIER',12.4,1.29,'#2c5764','#fff0c6',.146,'east');
  sign(-15.1,4.75,0,'FERRY',5.73,1.23,'#2e6070','#ffe0aa',.164,'north',true);
  pipe(-17.8,2.24,0,.13,.096,4.55,'#526765');post(-17.8,0,.13,4.55);
  for(const v of [-7.4,7.4]){box(-19.40,.54,v,.81,.16,1.88,'#6b9696');box(-19.70,.88,v,.16,.64,1.88,'#76a29b');solid(-19.45,v,.81,1.88,1.07);}
  for(const v of [-11.5,11.5])lamp(-18.8,v,4.3);
  // A marked crossing connects the ticket hall directly to the ocean pier.
  for(let u=-8;u<8.4;u+=1.12)floor(u,16,.53,2.9,'#ded8bf',.112);
  for(const u of [-10.8,11.0]){
    pipe(u,1.44,18.5,.075,.075,2.84,'#738585');post(u,18.5,.095,2.9);
    box(u,2.55,18.5,.61,.65,.12,'#d6aa64');box(u,2.55,18.42,.27,.10,.065,'#4a5658');
  }
  floor((15+shore)/2,16,shore-15,4.9,'#c6af8e',.085);
  for(let u=17;u<shore-1;u+=3)floor(u,16,.075,4.86,'#aa967b',.10);
  for(let u=28;u<shore-1;u+=27){
    lamp(u,18.65,3.20);box(u,.48,13.36,2.35,.14,.7,'#a78568');solid(u,13.36,2.35,.72,.55);
  }
  // The floating pontoon takes over exactly at the shoreline and supports walkers.
  const begin=shore-4,end=shore+21;
  for(let u=begin;u<end;u+=1.0){
    const q=Math.min(end,u+1.0),e=x=>.09+.57*Math.min(1,(x-begin)/7);
    quad([u,e(u),13.5],[u,e(u),18.5],[q,e(q),18.5],[q,e(q),13.5],Math.floor(u)%2?'#af9470':'#b49d7f');
  }
  for(const u of [shore+2,shore+10,shore+18])for(const v of [13.45,18.55]){
    pipe(u,.095,v,.19,.18,2.53,'#716e61');post(u,v,.18,1.38);
  }
  const u=shore+12,v=22.16;
  // Moored passenger catamaran, with twin hull chine lines, open upper deck and wheelhouse.
  for(const side of [-1,1]){
    const z=v+side*1.32;
    const ring=[[u-6.8,z-.65],[u+4.65,z-.65],[u+7.2,z-.03],[u+4.65,z+.65],[u-6.8,z+.65]];
    for(let i=0;i<5;i++){const a=ring[i],b=ring[(i+1)%5];quad([a[0],-.55,a[1]],[b[0],-.55,b[1]],[b[0],.56,b[1]],[a[0],.56,a[1]],'#365d69');}
  }
  box(u,.65,v,12.4,.28,4.36,'#e1d6b4');
  box(u-.4,1.69,v,10.35,1.84,4.1,'#e6dcc4');box(u-.4,1.92,v,10.4,.85,4.14,'#527a84',2);
  for(let k=0;k<7;k++)for(const side of [-1,1])box(u-4.76+k*1.48,1.94,v+side*2.085,.13,.87,.08,'#efe5cb');
  box(u-.46,2.69,v,11.7,.22,4.8,'#659a95');
  box(u+3.25,3.32,v,3.8,1.22,3.3,'#e5dcc6');box(u+3.30,3.43,v,3.82,.58,3.34,'#547789',2);
  pipe(u+3.85,4.53,v,.045,.026,1.48,ink,6);
  solid(u-.1,v,13.4,4.4,4.00);
  for(const side of [-1,1])for(let i=0;i<5;i++)pipe(u-5.3+i*1.55,3.13,v+side*2.22,.031,.031,.83,'#c7c6ae',5);
  light(u+2.7,3.5,v-1.48);
  const center=f.at((begin+end)/2,16);
  return (x,z)=>{
    if(Math.abs(x-center.x)>16||Math.abs(z-center.z)>16)return 0;
    const [u,v]=f.local(x,z);
    if(Math.abs(v-16)>2.50||u<begin||u>end)return 0;
    return .09+.57*Math.min(1,(u-begin)/7);
  };
}

function peopleAtSite(f,time,descriptors,actors){
  for(const {id,role,color,pose,route,period,offset=0} of descriptors){
    const t=((time+offset)%period+period)%period/period;
    let idx=route.findIndex(p=>t<p[0]);if(idx<0)idx=route.length-1;
    const current=route[idx],last=route[(idx+route.length-1)%route.length],start=idx?last[0]:0;
    const phase=(t-start)/(current[0]-start),du=current[1]-last[1],dv=current[2]-last[2],moving=Math.hypot(du,dv)>.01;
    const q=f.at(last[1]+du*phase,last[2]+dv*phase,moving?f.a+Math.atan2(du,-dv):f.a+(current[3]||0));
    actors.push({...q,id,role,color,walk:moving?time*5.9:0,pose:moving?pose:current[4]||'watch'});
  }
}

const lobbyPeople=[
  {id:'palm-porter',role:'worker',color:'#798f93',pose:'luggage',period:46,route:[[.22,-22.92,-.78],[.35,-22.92,-.78,1.6,'talk'],[.55,-22.92,-9.8],[.72,-19.45,-12.7],[.84,-19.45,-12.7,.2,'watch'],[1,-22.92,-9.8]]},
  {id:'palm-patio',role:'guest',color:'#cc9c84',pose:'idle',period:20,route:[[1,-21.1,13.3,2.6,'talk']]},
  {id:'palm-valet',role:'worker',color:'#66787d',pose:'idle',period:44,route:[[.38,-21.69,5.5,-1.4,'talk'],[.63,-21.69,11.75],[.77,-21.69,11.75,1.65,'watch'],[1,-21.69,5.5]]},
  {id:'palm-holidaymaker',role:'guest',color:'#81a4a6',pose:'luggage',period:47,offset:14,route:[[.25,-23.5,.25],[.36,-23.5,.25,1.6,'talk'],[.60,-22.45,10.3],[.85,-22.65,16.8],[1,-22.65,16.8,2.3,'watch']]}
];
const pierPeople=[
  {id:'pier-agent',role:'worker',color:'#8faba3',pose:'idle',period:22,route:[[1,-20.65,-2.25,1.45,'talk']]},
  {id:'pier-traveler',role:'guest',color:'#bd965e',pose:'luggage',period:55,route:[[.33,-20.38,5.76],[.48,-20.38,5.76,-1.45,'talk'],[.78,-20.3,14.0],[1,-20.3,14.0,1.38,'watch']]}
];

export function buildOceanHotel(g,{hotel,ferry,blocks,solids,terrain}){
  const lights=[];
  const h=siteFrame(g,hotel,blocks,solids,lights),f=siteFrame(g,ferry,blocks,solids,lights);
  let shore=20;
  while(shore<430){const q=f.at(shore,16);if(terrain(q.x,q.z)==='water')break;shore+=2;}
  hotelBuilding(h);
  const pierHeight=terminal(f,shore);
  const door=h.at(-23.72,0),curb=h.at(-15.44,1.4),cart=h.at(-20.13,-3.6),
    garage=h.at(-31.20,-36.7),guest=h.at(-20.00,2.9),dropoff=f.at(-14.40,-.95);
  function near(u,v,l,r,n,s,rad){return u>l-rad&&u<r+rad&&v>n-rad&&v<s+rad;}
  function reserved(x,z,rad=0){
    if(Math.abs(z-hotel.z)<75+rad&&Math.abs(x-hotel.x)<67+rad){
      const [u,v]=h.local(x,z);if(near(u,v,-49,-8.15,-48,28,rad))return true;
    }
    if(Math.abs(z-ferry.z)<44+rad&&x>ferry.x-58-rad&&x<ferry.x+shore+40+rad){
      const [u,v]=f.local(x,z);
      if(near(u,v,-38,-8.15,-25,23,rad)||near(u,v,8.15,shore+28,10,27,rad))return true;
    }
    return false;
  }
  function pavement(x,z){
    if(Math.abs(z-hotel.z)<53&&Math.abs(x-hotel.x)<54){const [u,v]=h.local(x,z);if(near(u,v,-47,-8.1,-47,25,0))return true;}
    if(Math.abs(z-ferry.z)<25&&x>=ferry.x-36&&x<=ferry.x+shore+22){
      const [u,v]=f.local(x,z);return near(u,v,-35,-8,-23,23,0)||near(u,v,9,shore+21,13.50,18.50,0);
    }return false;
  }
  return {name:'Palm Court Hotel',destination:'Pelican Pier Ferry',threshold:{...h.at(-25.2,0,h.a-Math.PI/2),y:.13},door,curb,cart,garage,guest,dropoff,
    cases:{...h.at(-21.68,-4.12,h.a+Math.PI/2),y:.36},ferryDoor:f.at(-20.57,-4.65),
    lobbyWalk:[h.at(-17.5,.30)],
    garageWalk:[h.at(-18.55,-5.45),h.at(-18.55,-20.2),h.at(-23,-27),h.at(-30,-33.5)],
    curbRoad:h.at(-5.35,25),dropRoad:f.at(-5.3,-16.8),road:h.at(0,27),parking:h.at(-13.65,20.5),ferryRoad:f.at(0,-16.8),
    approach:h.at(-11,-22),garageExit:h.at(-17.8,-24.5),dropGuest:f.at(-20.5,1.2),pierHead:f.at(shore+16,16),
    lights,reserved,pavement,pierHeight,
    peopleAt(time,phase,player){
      const actors=[];
      if(!player||Math.hypot(player.x-door.x,player.z-door.z)<135)peopleAtSite(h,time,lobbyPeople,actors);
      if(!player||Math.hypot(player.x-dropoff.x,player.z-dropoff.z)<132)peopleAtSite(f,time,pierPeople,actors);
      return actors;
    }
  };
}
