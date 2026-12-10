import {buildRecreationSites} from './recreation-sites.js';
import {buildFieldSites} from './field-sites.js';
import {installCityFrontages} from './city-frontages.js';
import {installDistrictParking} from './municipal-parking.js';
import {campaignGunShop} from './venue-sites.js';
import {installRoadside} from './roadside.js';
import {paintLaneArrow} from './lane-arrow.js';

// A condensed, hand-laid interpretation of Leonida. Coordinates are metres, north is -Z.
export function buildWorld(g) {
  const roads = [], blocks = [], solids = [], raw = [], surfaces = [];
  const bounds = {minX:-485,maxX:385,minZ:-440,maxZ:485};
  let seed = 3762915;
  const random = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
  const range = (min,max) => min + (max-min)*random();
  const pick = a => a[Math.floor(random()*a.length)];
  const glazing = new Set(['#507883','#4d7081','#416d81','#67678a','#487981','#537980','#687994','#698394','#517e89','#726e89','#557c91','#6a8585','#625971','#415872','#91a9a2','#5b8494']);
  const glowing = new Set(['#ffe5be','#e8bf7e','#8cb9a1','#dd8b76','#ffe5b4','#fed3c1']);
  const B = (x,y,z,w,h,d,c,a=0) => g.box(x,y,z,w,h,d,c,a,glazing.has(c)?2:glowing.has(c)?4:0);
  const C = (x,y,z,rb,rt,h,c,n=8) => g.cyl(x,y,z,rb,rt,h,c,n);
  const T = (a,b,c,col,material=0) => g.tri(a,b,c,col,material);
  const rect = (x,y,z,w,d,col) => {
    const l=x-w/2,r=x+w/2,t=z-d/2,b=z+d/2;
    T([l,y,t],[l,y,b],[r,y,b],col); T([l,y,t],[r,y,b],[r,y,t],col);
  };
  const footprint = (x,z,w,d,h=5) => blocks.push({x,z,w,d,h});
  const inside = (x,z,poly) => {
    let hit=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
      const a=poly[i],b=poly[j];
      if ((a[1]>z)!==(b[1]>z) && x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]) hit=!hit;
    }
    return hit;
  };
  // Scan-convert the coastline into trapezoids so concave islands, bays and inlets stay open.
  const land = (poly,col,height=-.042,kind='land',solid=true) => {
    if(solid) surfaces.push({poly,kind});
    const zs=[...new Set(poly.map(p=>p[1]))].sort((a,b)=>a-b);
    for(let j=0;j<zs.length-1;j++){
      const a=zs[j],b=zs[j+1],mid=(b+a)/2;
      const edges=[];
      for(let i=0;i<poly.length;i++){
        const p=poly[i],q=poly[(i+1)%poly.length];
        if((p[1]>mid)===(q[1]>mid))continue;
        const getX=z=>p[0]+(z-p[1])*(q[0]-p[0])/(q[1]-p[1]);
        edges.push({middle:getX(mid),top:getX(a),bottom:getX(b)});
      }
      edges.sort((p,q)=>p.middle-q.middle);
      for(let i=0;i+1<edges.length;i+=2){
        const p=edges[i],q=edges[i+1];
        T([p.top,height,a],[p.bottom,height,b],[q.bottom,height,b],col);
        T([p.top,height,a],[q.bottom,height,b],[q.top,height,a],col);
      }
    }
  };
  const oval=(x,z,rx,rz,n=14)=>Array.from({length:n},(_,i)=>{
    const t=i*Math.PI*2/n,k=1+.055*Math.sin(i*3.94);
    return [x+Math.cos(t)*rx*k,z+Math.sin(t)*rz*k];
  });
  const mainland=[[-465,-337],[-409,-409],[-285,-429],[-180,-443],[-66,-430],[0,-404],[78,-393],[112,-361],[150,-314],[161,-255],[147,-214],[170,-175],[163,-115],[174,-76],[164,-37],[174,3],[167,52],[160,100],[164,131],[152,164],[161,220],[92,229],[63,199],[9,213],[-12,198],[-48,225],[-75,235],[-94,209],[-119,218],[-130,198],[-150,237],[-175,249],[-207,249],[-232,220],[-260,242],[-302,237],[-349,227],[-344,183],[-383,154],[-399,101],[-438,72],[-423,36],[-460,15],[-449,-35],[-465,-66],[-441,-99],[-449,-131],[-433,-172],[-465,-222],[-444,-257]];
  const barrier=[[234,-193],[257,-208],[283,-198],[304,-173],[312,-136],[314,-99],[319,-66],[320,-20],[328,12],[326,54],[333,81],[326,129],[332,151],[320,181],[293,196],[261,189],[235,173],[220,141],[224,97],[214,71],[226,49],[217,20],[222,-5],[214,-34],[223,-61],[215,-100],[224,-137]];
  const sand=[[292,-190],[303,-176],[312,-136],[314,-99],[319,-66],[320,-20],[328,12],[326,54],[333,81],[326,129],[332,151],[320,181],[293,196],[278,189],[291,168],[295,136],[298,84],[294,56],[300,14],[295,-42],[297,-87],[293,-127]];
  const islands=[[-28,323,47,50],[-119,392,43,39],[-247,422,82,42]];
  if(g.water)g.water(0,-.67,0,2900,2900,'#439da1');
  else B(0,-.71,0,2900,.08,2900,'#439da1');
  land(mainland,'#718865');
  land(barrier,'#9ba784');
  land(sand,'#efcda1',-.027,'sand');
  islands.forEach(([x,z,rx,rz])=>{land(oval(x,z,rx,rz),'#dac09b',-.042,'sand');land(oval(x,z,rx*.86,rz*.81),'#8ba480',-.031)});
  for(const p of [[-218,292,23,10],[-339,355,28,10],[-311,281,16,11],[185,-26,12,18],[183,-63,17,11],[-344,312,13,8]])land(oval(...p),'#95a782');
  const lake=oval(46,-230,73,53,18);
  land(lake,'#599989',-.020,'water');
  const smallMarshes=[[-261,166,27,10],[-192,166,16,14],[-162,207,14,25],[-286,198,18,15],[-202,229,15,8],[-273,102,25,8]];
  smallMarshes.forEach(p=>land(oval(...p),'#749990',-.023,'water'));
  const terrain=(x,z)=>{
    for(let i=surfaces.length-1;i>=0;i--)if(inside(x,z,surfaces[i].poly))return surfaces[i].kind;
    return 'water';
  };
  const dry=(x,z)=>terrain(x,z)!=='water';
  function road(x1,z1,x2,z2,w=12,type='urban'){
    if(x1===x2&&z1===z2)return;
    raw.push({x1:Math.min(x1,x2),z1:Math.min(z1,z2),x2:Math.max(x1,x2),z2:Math.max(z1,z2),w,type});
  }
  for(const x of [238,282])road(x,-155,x,152,x===282?15:11,'beach');
  for(const z of [-155,-100,-48,4,56,108,152])road(238,z,282,z,10.5,'beach');
  for(const x of [-28,28,84,140])road(x,-100,x,108,x===84?15:12);
  for(const z of [-100,-48,4,56,108])road(-28,z,140,z,z===4?15:12);
  for(const z of [-100,108])road(140,z,238,z,13,'causeway');
  road(84,108,84,204,10,'port'); road(140,108,140,204,13,'port');
  road(84,154,140,154,12,'port'); road(84,204,140,204,10,'port');
  road(-146,56,-28,56,13); road(-146,56,-146,124,13,'airport');
  road(-146,124,-92,124,9,'airport'); road(-92,56,-92,124,11,'airport');
  road(-92,108,-28,108,12);
  road(-28,108,-28,323,11,'causeway');road(-119,323,-28,323,10,'causeway');
  road(-119,323,-119,422,10,'causeway');road(-250,422,-119,422,10,'causeway');
  road(-250,399,-250,443,9,'keys');road(-250,399,-198,399,9,'keys');road(-198,399,-198,422,8,'keys');
  road(-65,308,-28,308,8,'keys');road(-65,308,-65,331,8,'keys');road(-65,331,-28,331,8,'keys');road(-28,323,-28,331,10,'keys');
  road(-318,4,-28,4,12,'highway'); road(-210,4,-210,208,10,'marsh');
  road(-318,4,-318,208,11,'marsh');road(-318,208,-210,208,9,'marsh');
  road(-318,135,-28,135,10,'marsh');road(-210,87,-146,87,10,'marsh');
  road(-318,-170,-318,4,12,'gellhorn');road(-398,-170,-318,-170,11,'gellhorn');
  road(-398,-170,-398,-78,11,'gellhorn');road(-398,-78,-318,-78,11,'gellhorn');
  road(-398,-123,-318,-123,12,'gellhorn');road(-357,-170,-357,-78,10,'gellhorn');
  road(-318,-123,-28,-123,12,'highway');road(-28,-123,-28,-100,13);
  road(-142,-286,-142,-123,11,'farm');road(-195,-216,-88,-216,10,'farm');
  road(-195,-216,-195,-170,9,'farm');road(-195,-170,-88,-170,10,'farm');road(-88,-216,-88,-170,9,'farm');
  road(-318,-286,-318,-170,10,'park');road(-318,-286,-142,-286,10,'park');
  road(-318,-353,-318,-286,9,'park');road(-318,-353,-69,-353,9,'park');
  road(-69,-353,-69,-286,9,'park');road(-142,-286,-69,-286,9,'park');
  const within=(v,a,b)=>v>=a&&v<=b;
  // Split graph geometry at each genuine junction. Routing and rendering share these segments.
  const seen=new Set();
  for(const r of raw){
    const hor=r.z1===r.z2;
    const from=hor?r.x1:r.z1,to=hor?r.x2:r.z2;
    const cuts=new Set([from,to]);
    for(const t of raw){
      const otherHorizontal=t.z1===t.z2;
      if(hor===otherHorizontal){
        if(hor?r.z1===t.z1:r.x1===t.x1){
          for(const v of (hor?[t.x1,t.x2]:[t.z1,t.z2]))if(within(v,from,to))cuts.add(v);
        }
      }else if(hor?within(t.x1,from,to)&&within(r.z1,t.z1,t.z2):within(t.z1,from,to)&&within(r.x1,t.x1,t.x2))cuts.add(hor?t.x1:t.z1);
    }
    const vals=[...cuts].sort((a,b)=>a-b);
    for(let j=0;j<vals.length-1;j++){
      const v=vals[j],u=vals[j+1],s=hor?{x1:v,z1:r.z1,x2:u,z2:r.z2}:{x1:r.x1,z1:v,x2:r.x2,z2:u};
      const key=[s.x1,s.z1,s.x2,s.z2].join(',');
      if(seen.has(key))continue;
      seen.add(key);
      // The story streets keep their original centerlines. Widen the two
      // cross-county highways and use the existing width of the main boulevards.
      const highway=r.type==='highway',bayBridge=r.type==='causeway'&&hor&&s.x1>=140;
      const arterial=(r.type==='urban'||r.type==='beach')&&r.w>=15;
      const lanes=highway||bayBridge||arterial?2:1;
      const roadClass=highway?'highway':lanes===2?'arterial':'local';
      const w=highway?17.8:bayBridge?16.8:r.w;
      const medianWidth=lanes===2?.55:0;
      const laneWidth=lanes===2?Math.min(3.55,(w-medianWidth-1.4)/4):Math.min(4.25,w*.42);
      roads.push({...s,w,type:r.type,roadClass,lanes,laneWidth,medianWidth,oneWay:false});
    }
  }
  const atRoad=(x,z,margin=0)=>roads.some(r=>x>=r.x1-r.w*.5-margin&&x<=r.x2+r.w*.5+margin&&z>=r.z1-r.w*.5-margin&&z<=r.z2+r.w*.5+margin);
  function ground(x,z){return dry(x,z)||atRoad(x,z)?'land':'water'}
  const nodeMap=new Map();
  for(const r of roads){
    for(const [x,z] of [[r.x1,r.z1],[r.x2,r.z2]]){
      const key=x+','+z;
      if(!nodeMap.has(key))nodeMap.set(key,{x,z,w:0,edges:[]});
      const n=nodeMap.get(key);n.w=Math.max(n.w,r.w);n.edges.push(r);
    }
  }
  const column=(x,z,r,h,col)=>{
    C(x,h*.5,z,r,r*.8,h,col,7);
    solids.push({x,z,r,h});
  };
  function surface(x,z){
    if(atRoad(x,z)){
      const parkRoad=roads.some(r=>r.type==='park'&&x>=r.x1-r.w/2&&x<=r.x2+r.w/2&&z>=r.z1-r.w/2&&z<=r.z2+r.w/2);
      return parkRoad?'dirt':'paved';
    }
    const t=terrain(x,z);
    return t==='land'?'grass':t;
  }
  for(const r of roads){
    const hori=r.z1===r.z2,len=(r.x2-r.x1)+(r.z2-r.z1);
    const x=(r.x2+r.x1)/2,z=(r.z2+r.z1)/2;
    const put=(along,across,y,l,w,col)=>{
      rect(hori?r.x1+along:x+across,y,hori?z+across:r.z1+along,hori?l:w,hori?w:l,col);
    };
    const pos=(t,offset)=>hori?[r.x1+t,z+offset]:[x+offset,r.z1+t];
    const city=['urban','beach','gellhorn','port'].includes(r.type);
    const asphalt=r.type==='park'?'#a58e74':r.type==='marsh'?'#6a716b':'#545767';
    put(len/2,0,.005,len, r.w+(city?5:1.8),city?'#bcada5':'#a89e84');
    put(len/2,0,.035,len,r.w,asphalt);
    if(city){
      for(const s of [-1,1]){
        put(len/2,s*(r.w/2+.2),.046,len,.33,'#e5cdba');
        for(let t=8;t<len-4;t+=5.4)put(t,s*(r.w/2+1.5),.024,.10,2.3,'#958d8e');
      }
    }
    const paved=r.type!=='park';
    if(paved){
      const start=nodeMap.get(r.x1+','+r.z1),end=nodeMap.get(r.x2+','+r.z2);
      const lo=start.edges.length>=3?start.w/2+2:0,hi=len-(end.edges.length>=3?end.w/2+2:0);
      if(hi>lo){
        const middle=(lo+hi)/2;
        if(r.lanes>1||r.type==='causeway'){
          for(const gap of [-.23,.23])put(middle,gap,.064,hi-lo,.14,'#efc778');
        }else for(let t=lo;t<hi;t+=8){
          const dash=Math.min(2.7,hi-t);
          put(t+dash/2,0,.064,dash,.14,'#e8cd8c');
        }
        for(const side of [-1,1]){
          put(middle,side*(r.w/2-.43),.063,hi-lo,.12,'#cecac0');
          if(r.lanes<2)continue;
          const divider=side*(r.medianWidth/2+r.laneWidth);
          for(let t=lo+1;t<hi;t+=9.5){
            const dash=Math.min(3.2,hi-t);
            put(t+dash/2,divider,.066,dash,.16,'#efece0');
          }
        }
      }
    }
    if(r.type==='causeway'){
      for(let t=1;t<len;t+=5.5){
        const [cx,cz]=pos(t,0); if(dry(cx,cz))continue;
        const crosses=(at,start)=>{
          const n=nodeMap.get(at.x+','+at.z);
          return n?.edges.some(e=>(e.z1===e.z2)!==hori) && start<n.w/2+3;
        };
        if(crosses({x:r.x1,z:r.z1},t)||crosses({x:r.x2,z:r.z2},len-t))continue;
        for(const s of [-1,1]){
          const [px,pz]=pos(t,s*(r.w/2+.4));
          const w=hori?5.6:.44,d=hori?.44:5.6;
          B(px,.35,pz,w,.77,d,'#c0b2a2');
          solids.push({x:px,z:pz,w,d,h:.74});
          if(Math.floor(t/5.5)%3===0) B(px,-2,pz,1.4,4.6,1.4,'#998f88');
        }
      }
    }
  }
  const crossings=[];
  for(const n of nodeMap.values()){
    rect(n.x,.058,n.z,n.w,n.w,n.edges.every(e=>e.type==='park')?'#a58e74':'#565967');
    const city=n.edges.every(r=>r.type==='urban'||r.type==='beach');
    if(!city||n.edges.length<3)continue;
    for(const r of n.edges){
      const hor=r.z1===r.z2,sgn=hor?(r.x1===n.x?1:-1):(r.z1===n.z?1:-1);
      const dis=sgn*(n.w/2+1.4);
      if(r.lanes>1){
        const dx=hor?-sgn:0,dz=hor?0:-sgn;
        const hasLeft=n.edges.some(e=>(e.x1+e.x2-2*n.x)*dz-(e.z1+e.z2-2*n.z)*dx>1);
        const hasRight=n.edges.some(e=>-(e.x1+e.x2-2*n.x)*dz+(e.z1+e.z2-2*n.z)*dx>1);
        const straight=n.edges.some(e=>(e.x1+e.x2-2*n.x)*dx+(e.z1+e.z2-2*n.z)*dz>1);
        for(let lane=0;lane<r.lanes;lane++){
          const lateral=r.medianWidth/2+(lane+.5)*r.laneWidth;
          const x=n.x-dx*(n.w/2+10.2)-dz*lateral,z=n.z-dz*(n.w/2+10.2)+dx*lateral;
          const bend=lane===0&&hasLeft?'left':lane===r.lanes-1&&hasRight?'right':'';
          if(straight||bend)paintLaneArrow(g,{x,z,dx,dz},straight?(bend?'straight-'+bend:'straight'):bend,()=>.035);
        }
      }
      crossings.push({n,r,hor,dis});
    }
  }
  const lettering={
    A:['010','101','111','101','101'],B:['110','101','110','101','110'],C:['011','100','100','100','011'],D:['110','101','101','101','110'],
    E:['111','100','110','100','111'],F:['111','100','110','100','100'],G:['011','100','101','101','011'],H:['101','101','111','101','101'],
    I:['111','010','010','010','111'],J:['001','001','001','101','010'],K:['101','101','110','101','101'],L:['100','100','100','100','111'],
    M:['10001','11011','10101','10001','10001'],N:['1001','1101','1111','1011','1001'],O:['010','101','101','101','010'],
    P:['110','101','110','100','100'],Q:['0110','1001','1001','1011','0111'],R:['110','101','110','101','101'],S:['011','100','010','001','110'],
    T:['111','010','010','010','010'],U:['101','101','101','101','011'],V:['101','101','101','101','010'],W:['10001','10001','10101','11011','10001'],
    X:['101','101','010','101','101'],Y:['101','101','010','010','010'],Z:['111','001','010','100','111'],'1':['010','110','010','010','111'],' ':['0','0','0','0','0']
  };
  function sign(x,y,z,caption,k,bg,ink,side='south'){
    const str=[...caption].map(c=>lettering[c]||lettering[' ']);
    const total=(str.reduce((a,ch)=>a+ch[0].length+1,0)-1)*k;
    const east=side==='east',width=total+1.7*k,height=6.5*k;
    if(bg)B(x,y,z,east?.24:width,height,east?width:.24,bg);
    const point=(u,v)=>east?[x+.14,v,z-u]:[x+u,v,z+.14];
    let left=-total/2;
    for(const ch of str){
      for(let row=0;row<5;row++){
        let col=0;
        while(col<ch[row].length){
          if(ch[row][col]!=='1'){col++;continue}
          const start=col;while(col<ch[row].length&&ch[row][col]==='1')col++;
          const x0=left+start*k,x1=left+col*k-.06*k,top=y+(2.5-row)*k,bot=top-k+.05*k;
          T(point(x0,bot),point(x1,bot),point(x1,top),ink,4);
          T(point(x0,bot),point(x1,top),point(x0,top),ink,4);
        }
      }
      left+=(ch[0].length+1)*k;
    }
  }
  function skewTrunk(x,z,h,dx,dz,rb,rt,col){
    solids.push({x,z,r:rb,h});
    const n=6;
    for(let i=0;i<n;i++){
      const t=i*2*Math.PI/n,u=(i+1)*2*Math.PI/n;
      const a=[x+rb*Math.cos(t),0,z+rb*Math.sin(t)],b=[x+rb*Math.cos(u),0,z+rb*Math.sin(u)];
      const c=[x+dx+rt*Math.cos(u),h,z+dz+rt*Math.sin(u)],d=[x+dx+rt*Math.cos(t),h,z+dz+rt*Math.sin(t)];
      T(a,d,c,col);T(a,c,b,col);
    }
  }
  function palm(x,z,h=9){
    if(atRoad(x,z,-.24))return;
    const dx=range(-.095,.095)*h,dz=range(-.08,.08)*h,top=[x+dx,h,z+dz];
    skewTrunk(x,z,h,dx,dz,.25*h/8,.16*h/8,'#866d57');
    const base=random()*6.28;
    for(let j=0;j<8;j++){
      const t=base+j*2.4,ux=Math.cos(t),uz=Math.sin(t),len=h*range(.46,.65);
      const dark=pick(['#286951','#317557','#407753','#32755b']),light=pick(['#559050','#669451','#4d8756','#709857']);
      const pt=(s,y,k=0)=>[top[0]+ux*s*len-uz*k,y*h,top[2]+uz*s*len+ux*k];
      const r=pt(.42,1.11),l=pt(.44,1.053,len*.084),m=pt(.44,1.053,-len*.084),e=pt(1,range(.79,.91));
      T(top,l,r,light);T(top,r,m,dark);T(l,e,r,light);T(r,e,m,dark);
      const l2=pt(.70,.985,len*.071),m2=pt(.70,.985,-len*.071);
      T(l,l2,e,light);T(e,m2,m,dark);
      for(let k=0;k<4;k++){
        const s=.15+k*.155,height=1.03+Math.sin(s*Math.PI)*.086-Math.pow(s,2)*.13;
        for(const side of [-1,1]){
          const start=pt(s,height),root=pt(s+.16,height-.028),tip=pt(s+.22,height-.074,side*len*(.115+.045*Math.sin(s*Math.PI)));
          T(start,root,tip,side===1?light:dark);
        }
      }
    }
  }
  function pine(x,z,h){
    column(x,z,.30,h*.54,'#755f50');
    C(x,h*.62,z,h*.25,0,h*.54,pick(['#3a6054','#426957','#4e7357']),7);
    C(x,h*.82,z,h*.16,0,h*.40,'#537760',7);
  }
  function tree(x,z,h=5){
    column(x,z,.24,h*.57,'#846952');
    for(let i=0;i<2;i++){
      const p=range(.24,.34)*h,y=h*(.60+i*.18),xx=x+i*.55;
      C(xx,y,z,p*1.04,p*.78,p*.90,pick(['#5c8658','#70965c','#658c60']),7);
      C(xx,y+p*.75,z,p*.78,p*.21,p*.60,'#7a9a60',7);
    }
  }
  function lamp(x,z,side=1){
    if(atRoad(x,z,-.14))return;
    column(x,z,.14,6.8,'#686a6d'); B(x-side*.56,6.75,z,1.28,.13,.16,'#65666b');
    B(x-side*.98,6.66,z,1.02,.15,.52,'#ead6ac');B(x-side*.98,6.57,z,.82,.035,.35,'#ffe5b4');
  }
  function streetRoomShell(x,z,w,d,h,color,doorW,doorH){
    // Perimeter walls leave the actual ground-floor entrance and room clear.
    const facade=z+d*.5,side=(w-doorW)*.5;
    for(const sign of [-1,1]){
      const xx=x+sign*(doorW*.5+side*.5);
      B(xx,doorH*.5,facade,side,doorH,.24,color);footprint(xx,facade,side,.24,h);
      B(x+sign*w*.5,doorH*.5,z,.24,doorH,d,color);footprint(x+sign*w*.5,z,.24,d,h);
    }
    B(x,doorH*.5,z-d*.5,w,doorH,.24,color);footprint(x,z-d*.5,w,.24,h);
    if(h>doorH)B(x,(h+doorH)*.5,z,w,h-doorH,d,color);
  }
  function vestibule(x,face,front,width,opening,height,trim,wall){
    const mid=(face+front)*.5,d=front-face,panel=(width-opening)/2;
    for(const side of [-1,1]){
      const edge=x+side*width/2,center=x+side*(width+opening)/4;
      B(edge,height/2,mid,.14,height,d,wall);footprint(edge,mid,.14,d,height);
      B(center,height/2,front,panel,height,.16,wall);footprint(center,front,panel,.16,height);
      B(x+side*opening/2,height/2,front,.14,height,.18,trim);
      B(center,1.63,front+.1,panel-.32,1.13,.09,'#687d86');
    }
    B(x,height+.09,mid,width+.38,.18,d+.40,trim);
    rect(x,.033,mid,width,d+.15,wall);
  }
  function deco(x,z,w,d,h,palette,title){
    const [cream,trim,glass]=palette;
    const club=title==='HEARTS';
    if(club)streetRoomShell(x,z,w,d,h,cream,16.8,5.58);
    else{B(x,h/2,z,w,h,d,cream);footprint(x,z,w,d,h)}
    const face=x+w/2;
    B(x,h+.15,z,w+.5,.30,d+.4,trim);
    B(x-1.2,h+.7,z,w*.78,1.15,d*.79,cream);
    // The east wall faces the ocean boulevard. Shallow blades divide the glazing into bays.
    if(title){
      for(const side of [-1,0,1]){
        const zz=z+side*d*.32;
        B(face+.21,h*.54,zz,.44,h*.88,.39,cream);
        B(face+.44,h*.52,zz,.13,h*.78,.11,trim);
      }
      for(const side of [-1,1]){
        const zz=z+side*d*.23;
        B(face+.83,2.82,zz,1.62,.19,d*.34,trim);
        for(let j=0;j<4;j++)B(face+.82,2.93,zz+(j-1.5)*d*.070,1.66,.045,d*.032,'#f8d7b4');
        B(face+.20,1.49,zz,.22,1.72,d*.29,glass);
      }
    }
    B(x-1.9,h+1.55,z,w*.53,.6,d*.59,cream);
    if(h>11) {
      B(x-1,h+2.35,z-1.2,2.7,1.05,1.7,'#94a7a3');
      for(let j=-1;j<=1;j++)B(x-1+j*.65,h+2.90,z-1.2,.12,.065,1.36,'#6c8280');
    }
    const floors=Math.max(2,Math.floor(h/3.05));
    for(let j=0;j<floors;j++){
      const y=1.8+j*(h-1.6)/floors;
      B(face+.04,y,z,.15,1.02,d*.82,glass);
      if(club&&j===0){for(const side of [-1,1])B(x+side*11.4,y,z+d*.5+.02,4.7,1.10,.09,glass)}
      else B(x,y,z+d*.5+.02,w*.80,1.10,.09,glass);
      if(j>=1 && (Math.round(z)+j*3)%4===0)B(face+.135,y,z-d*.26,.03,.84,1.16,'#ffe5b4');
      if(j===0||j===floors-1||j%2===1){
        B(face+.20,y-.65,z,.50,.22,d+.14,trim);
        if(!club||j>0)B(x,y-.65,z+d*.5+.11,w+.2,.22,.32,trim);
      }
      for(const s of [-1,1]) B(face+.13,y,z+s*d*.20,.20,1.22,.26,cream);
    }
    const finZ=z+d*.28;
    B(face+.24,h*.55,finZ,.68,h*1.10,1.02,cream);
    B(face+.55,h*.56,finZ,.14,h*1.05,.28,trim);
    B(face+.98,2.68,z,2.30,.38,d*.75,trim);
    B(face+.98,2.46,z,2.30,.08,d*.75,'#ffe5be');
    B(face+.1,1.04,z,.18,1.95,2.0,'#364b5d');
    if(title){
      const k=Math.min(.35,(d-1.2)/((title.length*4)+3));
      sign(face+.39,3.63,z,title,k,'#374e61','#ffe1ad','east');
      sign(x,Math.min(h+1.95,11),z+d/2+.37,title,.34,'#53475c','#ffc3b8');
    }
  }
  const decoColors=[
    ['#e9c8b6','#85c9bb','#507883'],['#e1aab4','#f9d8b3','#4d7081'],['#b0d8ce','#f3bd9c','#416d81'],
    ['#c1bada','#f1d0c4','#67678a'],['#f0dcb9','#75bbaf','#487981'],['#e7ad98','#b9d9c9','#537980']
  ];
  const edges=[-155,-100,-48,4,56,108,152];
  const titles=['RIVIERA','SURF','LUNA','FLAMINGO','PALM','SUNSET','ROYALE','PEARL','SOL','BAY','MARLIN','CORAL'];
  for(let j=0;j<edges.length-1;j++){
    const lo=edges[j]+7,hi=edges[j+1]-7,depth=(hi-lo)/2-1.5;
    for(let n=0;n<2;n++){
      deco(260,lo+(n+.5)*(hi-lo)/2,range(22,25),depth,range(8,16),decoColors[(j*2+n)%6],titles[n+j*2]);
    }
  }
  // A stepped oceanfront theatre frames the boulevard to the north.
  deco(271,-172,25,14,14.5,['#f0c2ae','#79c7ca','#687994'],'PARADISE');
  B(281,10.9,-164,1.25,21.8,1.7,'#f1d3b9');B(281,12.7,-163, .48,20.4,.23,'#ef8ca3');
  for(let i=0;i<3;i++)B(270,15+i*.6,-171,23-i*4,.45,12-i*2,'#f6d8c0');
  for(let z=-143;z<152;z+=16.9){
    if(edges.some(k=>Math.abs(z-k)<6))continue;
    palm(292.35,z,range(8.2,11));
    if(!atRoad(271.2,z,0))palm(272.20,z+1.3,range(7.1,8.8));
  }
  for(let z=-140;z<149;z+=32){
    lamp(292,z+4.3); if(!edges.some(k=>Math.abs(z-k)<7))lamp(272.7,z,-1);
  }
  rect(293.0,-.01,0,3.1,290,'#cfba9d');
  function parasol(x,z,k=1){
    solids.push({x,z,r:.055,h:2.5*k},{x:x+1.05*k,z:z+.40,w:.68*k,d:1.85*k,a:.13,h:.28});
    C(x,1.25*k,z,.045,.045,2.5*k,'#907a60',5);
    const a=pick(['#e4867d','#61aeb0','#eab265']);
    for(let i=0;i<8;i++){
      const t=i*.7854,e=t+.7854;
      T([x,2.87*k,z],[x+Math.cos(t)*1.65*k,2.28*k,z+Math.sin(t)*1.65*k],[x+Math.cos(e)*1.65*k,2.28*k,z+Math.sin(e)*1.65*k],i%2?a:'#f1e2c5');
    }
    B(x+1.05*k,.16,z+.40,.68*k,.24,1.85*k,'#eae0bf',.13);
  }
  for(let z=-144;z<170;z+=14){
    const x=range(302,312);parasol(x,z,range(.8,1.12));if(random()<.5)parasol(x+4,z+3,.86);
  }
  function lifeguard(x,z,col){
    solids.push({x,z,w:4.1,d:3.2,h:4.75},{x:x-2.4,z:z+3.1,w:1.12,d:1.58,h:1.6});
    for(const dx of [-1.6,1.6])for(const dz of [-1.2,1.2])B(x+dx,1.1,z+dz,.20,2.2,.20,'#a58574');
    B(x,2.08,z,6.5,.35,4.4,'#ddb19f'); B(x,3.34,z,4.1,2.35,3.2,col);
    B(x,3.74,z+1.61,3.7,.68,.14,'#415872');B(x+2.06,3.74,z,.14,.68,2.85,'#415872');
    B(x,4.69,z,5.4,.30,4.25,'#efd59e');B(x-2.60,2.55,z,.16,.15,4,'#f8c0bc');
    for(let i=0;i<4;i++)B(x-2.4,.27+i*.40,z+3.65-i*.37,1.12,.19,.46,'#bc9d83');
  }
  // Beach showers, blue bins and slatted benches lend the public promenade street scale.
  for(let z=-131;z<154;z+=37){
    solids.push({x:295.3,z,w:.97,d:.99,h:1.49},{x:294.4,z:z+2.3,w:.67,d:2,h:1.14});
    B(295.3,.72,z,.86,1.38,.87,'#68938e');B(295.3,1.43,z,.97,.12,.99,'#94b6a1');
    for(const zz of [-.64,.64])B(294.4,.28,z+2.3+zz,.44,.52,.18,'#79897c');
    for(const dx of [-.23,0,.23])B(294.4+dx,.60,z+2.3,.20,.11,2,'#b49779');
    B(294.08,.95,z+2.3,.11,.38,2,'#b99a7b');
  }
  lifeguard(306,76,'#ed928a');lifeguard(303,-68,'#76b8ab');
  function tower(x,z,w,d,h,pal,style=0,apartment=false){
    const [body,glass,trim]=pal;
    if(apartment)streetRoomShell(x,z,w+1,d+1,h,body,14.0,3.28);
    else{
      B(x,1.50,z,w+1,3,d+1,body);footprint(x,z,w+1,d+1,h+1);
      B(x,h*.5+1,z,w,h-1,d,body);
    }
    B(x,h+.22,z,w+.4,.42,d+.4,trim);
    const floors=Math.max(3,Math.round((h-3)/3));
    for(let i=0;i<floors;i++){
      const y=3.9+(h-4)*i/floors;
      if(style===1||i%2===0){
        B(x,y,z+d/2+.035,w*.87,1.14,.13,glass);
        B(x,y,z-d/2-.035,w*.87,1.14,.13,glass);
        B(x+w/2+.035,y,z,.13,1.14,d*.87,glass);
        B(x-w/2-.035,y,z,.13,1.14,d*.87,glass);
      }
      if(i>1 && style===1 && i%3===1) {
        B(x-w*.22,y,z+d*.5+.115,w*.065,.79,.035,'#ffe5b4');
      }
      if(style===2 && i%3===0) B(x,y-.69,z,w+.58,.27,d+.58,trim);
    }
    if(style===1)for(const s of [-1,0,1]){
      B(x+s*w*.30,h*.50,z+d*.5+.14,.28,h,.22,body);
      B(x+w*.50+.14,h*.50,z+s*d*.30,.22,h,.28,body);
    }
    if(h>25){B(x,h+1.1,z,w*.67,1.85,d*.68,body);B(x+w*.13,h+2.3,z-d*.1,w*.32,.62,d*.35,trim)}
    B(x+w*.18,.89,z+d*.5+.10,2.9,1.78,.15,'#455666');
  }
  const cityPal=[
    ['#c4bbb4','#698394','#d9cbba'],['#aac8c7','#517e89','#e3cebb'],['#c8b6c7','#726e89','#e0c4ba'],
    ['#afbbc1','#557c91','#c4d5ce'],['#cbbba9','#6a8585','#d6bb9e']
  ];
  const gz=[-100,-48,4,56,108],gx=[-28,28,84,140];
  for(let i=0;i<3;i++)for(let j=0;j<4;j++){
    const x=(gx[i]+gx[i+1])/2,z=(gz[j]+gz[j+1])/2;
    rect(x,-.013,z,43,39,pick(['#b2aa9c','#9faaa0','#bba89b']));
    if(i===0){
      for(const dx of [-9,10])for(const dz of [-10,9])deco(x+dx,z+dz,range(12,16),range(12,14),range(4,8),pick(decoColors),null);
    }else if(i===1 && j===2){
      deco(x,z,31,26,8,['#c59aaf','#f6b8a5','#625971'],'HEARTS');
      sign(x,7,z+13.50,'JACK OF HEARTS',.43,'#484359','#ffbbc6');
      vestibule(x,z+13,45.60,16.8,3.06,5.50,'#e896ae','#b08996');
      B(x,3.2,z+14,13,.55,3.4,'#e896ae');B(x,2.3,z+15.4,10,.18,.2,'#fed3c1');
    }else if(i===2 && j===0){
      tower(x,z,28,28,32,cityPal[1],2,true);vestibule(x,z+14.5,-57.75,14.0,1.94,3.20,'#d6c8b6','#a9b9ac');sign(x,9.0,z+14.30,'BAYSIDE',.45,'#3e6773','#e7dfba');
    }else if(i===2 && j===3){
      rect(x,-.005,z,36,40,'#94a179');
      for(const dx of [-11,0,11])for(const dz of [-10,9])palm(x+dx,z+dz,range(7,11));
      C(x,.24,z,5,5,.45,'#cab9ac',16);C(x,.48,z,4.5,4.5,.09,'#80b9b0',16);C(x,1.4,z,1.2,.35,2.5,'#d8b8aa',8);
    }else{
      const tall=(i===2||j<2);
      tower(x-7.1,z-4.7,range(15,22),range(18,24),tall?range(26,53):range(16,29),pick(cityPal),Math.floor(random()*3));
      if(i===1&&j===1){
        const lobby=blocks.at(-1);
        sign(lobby.x,3.65,lobby.z+lobby.d/2+.14,'VICE CITY POLICE',.33,'#355669','#e3e3cd');
        rect(61,.035,-4,14,5.6,'#a8a69a');
        for(const h of [55,61,67])rect(h,.045,-4,.12,5.3,'#e4d6a4');
      }
      if(j%2)deco(x+12.7,z+6.6,9,15,range(8,15),pick(decoColors),null);
      else {tower(x+12,z+9,10,12,tall?range(16,25):10,pick(cityPal),2);tree(x+12,z-10,5)}
    }
  }
  // A second waterfront skyline beyond the two causeways.
  for(const z of [-131,-174]){
    for(const x of [15,47,85,120,151]){
      const h=range(22,68);tower(x,z,range(12,18),range(13,21),h,pick(cityPal),Math.floor(random()*3));
      if(h>53)C(x,h+4,z,.14,.06,7,'#bfbbc1',5);
    }
  }
  for(let z=-126;z<142;z+=28){
    if(!atRoad(229,z,2))palm(229,z,range(7,10));
  }
  for(const z of [-127,-76,-22,30,82,130]){
    if(z===82){deco(232,z,3,18,2.7,decoColors[1],null);continue}
    const x=229;B(x,1.9,z,3.7,3.8,11,'#c7c5b5');footprint(x,z,3.7,11);
    B(x,4,z,4.8,.30,12,'#80bdb3');palm(223,z+12,7);
  }
  for(const x of [28,84,140])for(const z of [-100,-48,4,56]){
    palm(x-9.4,z+12.3,range(6.5,9));
  }
  for(const z of [-100,108]){
    for(let x=150;x<235;x+=18){
      lamp(x,z-9.45); if(!dry(x,z)){
        B(x,-1.02,z,1.9,1.75,15,'#a3a19a');
      }
    }
  }
  function shed(x,z,w,d,h,color,roof='#b3b0a5'){
    B(x,h*.5,z,w,h,d,color);footprint(x,z,w,d,h);
    B(x,h+.09,z,w+.56,.28,d+.56,roof);
    const front=z+d/2;
    B(x-w*.19,1.1,front+.04,w*.31,2.2,.12,'#637779');
    B(x+w*.24,1.62,front+.04,w*.20,.67,.12,'#9dbabc');
  }
  function crane(x,z,col){
    for(const offset of [-3.4,3.4]){
      B(x+offset,7.3,z,.76,14.6,.93,col);solids.push({x:x+offset,z,w:.76,d:.93,h:14.6});
      B(x+offset,15.1,z+1.6,.8,.9,10.8,col);
    }
    B(x,14.9,z+1.4,7.5,.78,1.1,col);
    B(x+1.8,16.4,z-4.7,3.7,2.4,3.8,'#ded0b5');
    B(x+1.8,16.6,z-2.72,3.2,.8,.1,'#5b8494');
    B(x,17.2,z-8,1.05,.85,19,col);
    B(x,13.4,z-16,.1,7.5,.1,'#636d72');
    B(x,9.4,z-16,3.8,.45,.6,col);
  }
  for(let i=0;i<3;i++)crane(153,119+i*34,'#db9777');
  for(let i=0;i<6;i++)for(let j=0;j<3;j++){
    const x=100+6.65*j,z=122+4.1*i;const col=pick(['#c8776c','#7e9fa1','#ab826e','#8490a0','#8d9081']);
    B(x,1.1,z,6.2,2.2,2.7,col);footprint(x,z,6.2,2.7);
    if(random()<.4) B(x,3.30,z,6.2,2.2,2.7,col);
  }
  shed(111,178,29,21,7,'#b1b4a4','#c7b7ae'); sign(111,6.1,188.7,'VC PORT',.40,'#456f80','#efe0bd');
  // Passenger ship on the other side of the cargo wharf.
  solids.push({x:185,z:183,w:10,d:39,h:9.6});
  B(185,1.25,183,10,3,39,'#6a7580');B(185,3.83,183,9.6,2.3,38,'#e5dbcb');
  for(let i=0;i<3;i++){
    B(185,5.38+i*1.35,182,8.4-i*.9,1.32,33-i*4,'#eee0cd');
    B(180.74+i*.45,5.4+i*1.35,182,.13,.43,31-i*4,'#648496');
  }
  C(185,9.7,188,1.15,.84,2.9,'#cc8b7f',8);
  rect(-120,-.012,91,40,48,'#939397');shed(-119,70,30,10,4.5,'#bccbc5','#92acad');
  solids.push({x:-101,z:80,r:1.5,h:17});
  C(-101,7.1,80,1.5,1.42,14.2,'#a4a19c',8);C(-101,15.3,80,2.8,2.45,2.3,'#69939c',8);C(-101,16.70,80,2.6,0,0.74,'#b3b4ae',8);
  rect(-79,-.012,88,12,65,'#737985');
  for(let z=64;z<117;z+=8)rect(-79,.008,z,.34,2.5,'#dadecf');
  for(const z of [70,100]){
    B(-79,1.13,z,1.30,1.12,7,'#e5ddc9');B(-79,1,z,8,.20,1.45,'#cdd9cc');B(-79,1.6,z+2.7,.16,1.5,1.8,'#829fac');
  }
  function cottage(x,z,w,d,col,roof){
    B(x,1.5,z,w,3,d,col);footprint(x,z,w,d,4.2);
    const x0=x-w*.56,x1=x+w*.56,z0=z-d*.56,z1=z+d*.56,y=3,top=4.25;
    const a=[x0,y,z0],b=[x1,y,z0],c=[x1,y,z1],e=[x0,y,z1],p=[x,top,z0],q=[x,top,z1];
    T(a,e,q,roof);T(a,q,p,roof);T(q,c,b,roof);T(q,b,p,roof);T(a,p,b,col);T(e,c,q,col);
    B(x,1,z+d/2+.045,1.22,2,.13,'#8a7c73');
    for(const s of [-1,1])B(x+s*w*.28,1.6,z+d*.5+.07,w*.18,1.02,.16,'#75979e');
  }
  for(const [x,z] of [[-45,316],[-45,338],[-13,305],[-12,327],[-226,408],[-270,430],[-221,437],[-133,382]]){
    cottage(x,z,range(6,11),range(5,8),pick(['#deb4a1','#a4c9bb','#debf9d','#b7bdc9']),'#a9907e');
    palm(x+6,z+3,range(6,10));
  }
  function skiff(x,z,col){
    const o=[x,-.14,z-2.7],l=[x-1,-.1,z-.8],r=[x+1,-.1,z-.8],l2=[x-.83,-.1,z+2.3],r2=[x+.83,-.1,z+2.3],u=[x,-.56,z];
    T(o,u,l,col);T(o,r,u,col);T(l,u,l2,col);T(u,r,r2,col);T(l2,u,r2,col);
    T(o,l,r,'#e1c9a9');T(l,l2,r2,'#d1bba0');T(l,r2,r,'#d1bba0');B(x,.18,z+.5,1.10,.49,.72,'#f0dbc0');
  }
  for(let j=0;j<3;j++){
    const x=-6+j*4;B(x,.16,338,1.1,.28,21,'#b79776');
    for(const a of [-.5,.5])for(const dz of [-8,8])B(x+a,-.22,338+dz,.2,1.45,.2,'#a38570');
  }
  for(let j=0;j<4;j++)skiff(-1.8+j*7,352+j*2,pick(['#7fa4a3','#db9784']));
  sign(-12,3.1,337,'KEY LENTO',.39,'#627f78','#ffe0b1');
  for(const [x,z] of [[-36,348],[-56,295],[-55,312],[-108,379],[-139,395],[-139,408],[-208,435],[-264,407],[-286,424],[-292,440]])palm(x,z,range(8,12));
  // Mangrove roots, sawgrass and a group of flamingos in the southwest wetlands.
  function mangrove(x,z,scale){
    skewTrunk(x-.55,z,2.48*scale,.55,0,.19,.3,'#846b55');
    skewTrunk(x+.9,z+.55,2.4*scale,-.9,-.55,.14,.26,'#806d56');
    C(x,3*scale,z,1.8*scale,2.2*scale,1.35*scale,'#658660',7);
    C(x,4.12*scale,z,2.21*scale,.65*scale,1.03*scale,'#81915d',7);
  }
  for(let i=0;i<120;i++){
    const x=range(-348,-153),z=range(63,244);
    if(atRoad(x,z,3)||!dry(x,z))continue;
    if(i%4===0){mangrove(x,z,range(.8,1.63));continue}
    for(let j=0;j<7;j++){
      const xx=x+range(-2,2),zz=z+range(-2,2);
      T([xx-.15,0,zz],[xx+range(-.4,.4),range(.64,1.55),zz+.10],[xx+.16,0,zz+.14],pick(['#859d64','#a5a266','#70865e']));
    }
  }
  for(let i=0;i<8;i++){
    const x=-243+range(-5,5),z=171+range(-2,2);
    B(x,.43,z,.064,.84,.064,'#b28276');C(x,.92,z,.36,.27,.4,'#e5a2a4',6);
    B(x+.15,1.24,z-.13,.1,.77,.1,'#e89a9e');B(x+.16,1.62,z-.24,.16,.12,.34,'#c78d8c');
  }
  for(const [x,z] of [[-229,147],[-241,144],[-221,196]])cottage(x,z,7.1,6.2,'#b2b5a0','#8c9787');
  // A backwater fishing camp beside the shoreline mission landing.
  cottage(-212,219,7,5,'#a9a78b','#8c8376');
  B(-208.7,2.9,221.2,5.1,.15,3.6,'#a99d77');B(-207,1.41,222.6,.10,2.82,.10,'#767461');
  for(const [x,z] of [[-215,224],[-214,226],[-215.5,226]])B(x,.48,z,1.1,.96,.8,'#aa8e69');
  B(-211, .42,224,1.35,.81,.73,'#91aaa1');
  for(let i=0;i<7;i++)B(-192,.13,242+i*.81,2.45,.22,.73,'#aa9175');
  for(const x of [-193.27,-190.69])for(const z of [242,246.8])B(x,.12,z,.18,1.65,.18,'#89745f');
  C(-83,-.12,313,.32,.22,.78,'#c67c6d',7);C(-83,.38,313,.20,.09,.5,'#f4c49c',7);
  // West-coast roadside motel and faded commercial strip.
  for(const [x,z] of [[-378,-146],[-337,-147],[-378,-101],[-338,-101],[-337,-57]]){
    shed(x,z,23,11,4.15,pick(['#a9b6aa','#c6ac9d','#c3b69f']));
    for(const j of [-1,0,1]) B(x+j*7,1.7,z+5.60,3.5,1.18,.15,'#789597');
  }
  B(-342,2.5,-186,36,5,9,'#e2b49d');footprint(-342,-186,36,9);
  for(let i=-2;i<=2;i++){
    B(-342+i*6.5,1.2,-181.4,1.05,2.4,.18,'#52878c');
    B(-340+i*6.5,2,-181.4,1.7,1.1,.18,'#91a9a2');
  }
  B(-342,5.1,-186,38,.35,10,'#9fbeb5');
  B(-321.6,4,-181,.58,8,.58,'#b4a288');sign(-322,7.1,-180.8,'STARLET',.42,'#c7837c','#ffe1a0');sign(-322,5,-180.8,'MOTEL',.28,'#5d8883','#ffdfa3');
  for(const [x,z] of [[-411,-150],[-375,-186],[-290,-193],[-370,-66],[-307,-104]])palm(x,z,range(7,11));
  // The mill and cane fields in central Leonida.
  shed(-171,-195,27,16,7.7,'#c8b7ad','#9d9a95');
  for(let i=0;i<3;i++){const x=-181+i*7;C(x,7,-188,2.65,2.65,14,'#b9b2a0',10);C(x,14.6,-188,2.65,.42,1.3,'#d1c2aa',10)}
  for(const [x,z,h] of [[-155,-197,26],[-162,-204,23]]){C(x,h*.50,z,1.72,1.15,h,'#b88b78',9);C(x,h*.90,z,1.36,1.33,1.16,'#e8c6a4',9)}
  sign(-172,6.1,-186.7,'ALLIED CRYSTAL',.39,'#5f7878','#e6d6a6');
  for(const [x,z,w,d] of [[-115,-191,33,27],[-213,-252,50,39],[-108,-251,44,36]]){
    rect(x,-.014,z,w,d,'#a39d66');
    for(let j=0;j<d/2.3;j++)rect(x,.003,z-d*.47+j*2.25,w*.96,.65,'#7b915b');
  }
  for(const [x,z] of [[-180,-150],[-114,-155],[-150,-228]])cottage(x,z,8,6,'#bfba9c','#84918b');
  // Folded ridgelines frame Mount Kalaga. Keep all tracked road coordinates clear.
  function hill(x,z,rx,rz,h){
    const colors=['#889781','#7d907c','#92a088','#9da091','#82978b','#99a293','#899588'];
    const n=13,rings=[];
    for(let j=0;j<3;j++){
      const pts=[];
      for(let i=0;i<n;i++){
        const t=i*2*Math.PI/n,rad=[1,.67,.30][j]*range(.85,1.05);
        pts.push([x+Math.cos(t)*rx*rad+j*.7,[.015,h*.42,h*.77][j]*(j?range(.90,1.06):1),z+Math.sin(t)*rz*rad]);
      }rings.push(pts);
    }
    for(let j=0;j<2;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n,a=rings[j][i],b=rings[j][k],c=rings[j+1][k],d=rings[j+1][i];
      T(a,c,b,pick(colors));T(a,d,c,pick(colors));
    }
    for(let i=0;i<n;i++)T(rings[2][i],[x+3,h,z-2],rings[2][(i+1)%n],pick(colors));
    footprint(x,z,rx*1.38,rz*1.38,h);
  }
  for(const p of [[-271,-401,62,33,49],[-207,-414,70,28,66],[-117,-399,55,30,46],[-27,-401,54,28,62],[63,-376,51,33,47],[-388,-358,49,39,35],[-215,-322,55,21,24],[-282,-246,27,26,18],[122,-267,24,52,26]])hill(...p);
  for(let j=0;j<155;j++){
    const x=range(-415,48),z=range(-404,-252);
    if(atRoad(x,z,3)||!dry(x,z)||blocks.some(b=>Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2))continue;
    pine(x,z,range(5,13));
  }
  cottage(-87,-365,11,7,'#ab9d80','#87917f');sign(-97,2.65,-361,'KALAGA',.39,'#5f7365','#e4d6ae');
  for(const x of [-101,-93])B(x,1.4,-361.1,.26,2.8,.26,'#8b7c62');
  // Low coastal scrub and farms fill the negative space between settlements.
  for(let j=0;j<190;j++){
    const x=range(-429,121),z=range(-236,135);
    if((x>-160&&z>35)||(x>-52&&z>-147)||(x<-303&&z<-63)||(x>-211&&x<-74&&z<-145)||atRoad(x,z,3)||!dry(x,z))continue;
    if(j%3===0)palm(x,z,range(5.8,9.7));else tree(x,z,range(4.2,8.1));
  }
  // Bayside transfer lot and roadside shade at the east end of the north causeway.
  rect(228,-.010,-79,9.7,20,'#919399');for(let i=0;i<5;i++)rect(228,.012,-87+i*3.85,8,.13,'#d9c9b3');
  sign(228,2.35,-88,'RIALTO',.28,'#527982','#f5d5a8');
  shed(-50,296,14,8,4.4,'#b8c4b7','#98aaa5');
  B(-50,3.35,301.5,13,.32,4,'#a4c8ba');
  sign(-50,4.2,300.22,'COASTAL AUTO',.23,'#406d75','#f4d69f');
  const gunshop=campaignGunShop(g,blocks,solids);
  const places=[
    ['beach','Ocean Beach',282,78],['downtown','Downtown Vice City',84,-15],['cuba','Little Cuba',-7,56],
    ['hearts','Jack of Hearts',56,56],['bayside','Bayside Apartments',112,-48],['rialto','Rialto transfer lot',238,-82],
    ['port','VC Port',140,169],['airport','Vice City International',-146,82],['keys','Leonida Keys',-250,422],
    ['marina','Key Lento Marina',-28,326],['tackle','Chuck’s Tackle & Shot',-57,331],['garage','Coastal Auto Care',-50,308],['marsh','Grassrivers',-210,172],['gellhorn','Port Gellhorn',-373,-123],
    ['motel','Starlet Motel',-340,-170],['sugar','Ambrosia',-167,-170],['park','Mount Kalaga National Park',-98,-353]
  ].map(([id,name,x,z])=>({id,name,x,z}));
  const obstacles=[...blocks,...solids];
  const compact={cadencedrivein:['gellhorn',-35,50],splicelibrary:['motel',55,25],tinearradio:['sugar',45,40]};
  const fixedSites=[];
  function clearParcel(x,z,r){
    if(atRoad(x,z,r+.8)||gunshop.site.reserved(x,z,r)||fixedSites.some(p=>Math.hypot(x-p.x,z-p.z)<2*r+5))return false;
    if(places.some(p=>Math.hypot(x-p.x,z-p.z)<r+10))return false;
    if([[0,0],[r,r],[-r,r],[r,-r],[-r,-r]].some(([u,v])=>!dry(x+u,z+v)))return false;
    return !obstacles.some(b=>Math.hypot(x-b.x,z-b.z)<r+(b.r||Math.hypot(b.w,b.d)/2)+.7);
  }
  const fieldPlaces=buildFieldSites(g,{places,roads,blocks,solids,obstacles,terrain,compact,
    landHeightAt:()=>0,markSite:(x,z)=>fixedSites.push({x,z}),clearSite:clearParcel});
  const recreation=buildRecreationSites(g,{places,roads,solids,obstacles:[...blocks,...solids],terrain,landHeightAt:()=>0,markSite:(x,z)=>fixedSites.push({x,z}),clearSite:clearParcel});
  const world=installRoadside(g,{kind:'campaign',venues:[gunshop.site],fieldSites:fieldPlaces.sites,recreationSites:recreation.sites,
    venuePeopleAt:fieldPlaces.peopleAt,venueReserved:(x,z,r)=>gunshop.site.reserved(x,z,r)||fieldPlaces.reserved(x,z,r)||recreation.reserved(x,z,r),siteLights:gunshop.lights,policeStations:[{id:'downtown-precinct',road:{x:61,z:4},door:{x:49,z:-18},bay:{x:61,z:-4,a:-Math.PI/2}}],storyDoors:{club:{x:56,z:45.60,y:.043,a:0},apartment:{x:112,z:-57.75,y:.043,a:0}},roads,blocks,solids,places,spawn:{x:285,z:90,a:0},bounds,ground,terrain,surface});
  for(const {n,r,hor,dis} of crossings){
    if(r.x1===n.x&&r.z1===n.z?r.signalAtStart:r.signalAtEnd)continue;
    for(let i=-r.w/2+1;i<r.w/2-.55;i+=1.35){
      rect(n.x+(hor?dis:i),.066,n.z+(hor?i:dis),hor?1.65:.63,hor?.63:1.65,'#d9d0c3');
    }
  }
  installDistrictParking(g,world);
  return installCityFrontages(world,(x,z,r)=>x-r< -60&&x+r> -155&&z+r>48&&z-r<122);
}
