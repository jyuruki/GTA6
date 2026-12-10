// Four bounded profile variants per shirt keep mesh reuse practical in traffic.
// Resident keys survive a save or a change of street pose.
export function appearanceVariant(p){
  if(p.lead==='Lucia')return 1;
  if(p.lead==='Jason')return 2;
  if(p.life)return (p.life.key>>>8)&3;
  // Identities stay stable when a resident walks or a driver leaves their car.
  const id=p.id||p.name;
  if(!id)return 0;
  const text=String(id);let hash=0;
  for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
  return (hash^(hash>>>9))&3;
}
export function tint(color,factor){
  const n=parseInt(color.slice(1),16);
  const c=shift=>Math.max(0,Math.min(255,Math.round(((n>>shift)&255)*factor))).toString(16).padStart(2,'0');
  return '#'+c(16)+c(8)+c(0);
}
export function sculptHead({face,loft,tube,detail,start,z,skin,hair,slim,profile,style,cap,shades,stubble}){
  const bone=32,width=(slim?.91:1)*[.97,1.0,1.02,.94][profile];
  const jaw=[1.03,.89,1.09,.94][profile],noseLength=[.029,.026,.035,.031][profile];
  const darkSkin=tint(skin,.81),warmSkin=tint(skin,.92),lightSkin=tint(skin,1.04);
  const upperLip=tint(skin,.81),lowerLip=tint(skin,.91);
  const local=(x,y,d)=>[x*width,start+y,z+d];
  // Looking down on the head, the plane of the face is flatter than the
  // occiput. These longitudinal sections shape the chin, jaw angle and brow.
  const rows=[
    [.002,.049*jaw,-.089,.059,.012],[.038,.080*jaw,-.111,.088,.024],
    [.078,.102*jaw,-.119,.106,.022],[.116,.109,-.122,.120,.010],
    [.145,.108,-.112,.128,.005],[.165,.108,-.122,.128,.006],
    [.210,.110,-.119,.127,.007],[.245,.100,-.099,.113,.013],[.267,.078,-.064,.086,.012]
  ];
  const edge=detail?[[0,0],[.53,.05],[.84,.25],[.98,.69],[1,1],[.86,1.53],[.52,1.87],[0,2]]:
                    [[0,0],[.72,.15],[1,1],[.75,1.72],[0,2]];
  function halfDepth(k,front,back,temple){
    return k<=1?front+(temple-front)*k:temple+(back-temple)*(k-1);
  }
  function ring(row){
    const [y,rx,front,back,temple]=row;
    const half=edge.map(([x,k])=>local(x*rx,y,halfDepth(k,front,back,temple)));
    return [...half,...edge.slice(1,-1).reverse().map(([x,k])=>local(-x*rx,y,halfDepth(k,front,back,temple)))];
  }
  const shell=detail?rows:[rows[0],rows[2],rows[5],rows[8]];
  loft(shell.map(ring),skin,bone);
  // Project eyes, mouth and hair onto the same surface used by both LODs.
  function depth(x,y){
    let r=1;
    while(r+1<shell.length&&y>shell[r][0])r++;
    const a=shell[r-1],b=shell[r],t=Math.min(1,Math.max(0,(y-a[0])/(b[0]-a[0])));
    const at=row=>{
      const fraction=Math.min(.997,Math.abs(x)/row[1]);
      let i=1;
      while(i+1<edge.length&&fraction>edge[i][0])i++;
      const u=(fraction-edge[i-1][0])/(edge[i][0]-edge[i-1][0]);
      const k=edge[i-1][1]+(edge[i][1]-edge[i-1][1])*u;
      return halfDepth(k,row[2],row[3],row[4]);
    };
    return at(a)+(at(b)-at(a))*t;
  }
  function patch(points,col){
    const at=([x,y,lift=.002])=>local(x,y,depth(x,y)-lift);
    const pts=points.map(at);
    if(!detail||points.length===3){
      const area=pts.reduce((n,a,i)=>{const b=pts[(i+1)%pts.length];return n+a[0]*b[1]-b[0]*a[1]},0);
      face(area>0?pts.reverse():pts,col,bone);
      return;
    }
    const mid=points.reduce((m,[x,y,d=.002])=>[m[0]+x,m[1]+y,m[2]+d],[0,0,0]);
    const center=at(mid.map(n=>n/points.length));
    for(let i=0;i<pts.length;i++){
      const a=pts[i],b=pts[(i+1)%pts.length],dx=a[0]-center[0],dy=a[1]-center[1];
      const positive=dx*(b[1]-center[1])-dy*(b[0]-center[0])>0;
      face(positive?[center,b,a]:[center,a,b],col,bone);
    }

  }
  for(const side of [-1,1]){
    const browRise=[-.006,.002,-.003,.007][profile],browArch=[.006,.011,.002,.008][profile];
    const eye=(pts,col)=>patch(pts.map(([x,y,d])=>[x*side,y,d]),col);
    eye([[.022,.145,.003],[.036,.153,.004],[.051,.155,.004],[.070,.149,.003],[.053,.139,.003],[.038,.138,.003]],'#e2d3ba');
    if(detail){
      eye([[.036,.150,.008],[.049,.153,.008],[.053,.147,.009],[.049,.138,.008],[.039,.138,.008],[.034,.144,.008]],['#514438','#514f39','#584437','#4c4b3a'][profile]);
      eye([[.040,.148,.012],[.047,.149,.012],[.048,.141,.012],[.040,.141,.012]],'#292729');
      // Small wet catchlights and a lower lid make the eye read at conversation
      // distance without enlarging the eyeball or adding separate meshes.
      eye([[.038,.150,.014],[.041,.150,.014],[.041,.147,.014],[.038,.147,.014]],'#e7ded0');
      eye([[.026,.139,.005],[.040,.136,.006],[.055,.138,.006],[.068,.146,.005],[.054,.140,.005],[.040,.138,.005]],tint(skin,.86));
      eye([[.021,.145,.008],[.037,.154,.008],[.052,.155,.008],[.070,.149,.008],[.053,.152,.009],[.038,.151,.009]],tint(hair,.81));
      eye([[.028,.137,.003],[.052,.136,.003],[.068,.144,.003],[.055,.131,.003]],warmSkin);
    }else eye([[.034,.149,.007],[.051,.149,.007],[.048,.138,.007],[.039,.138,.007]],'#443a33');
    eye([[.019,.167+browRise,.004],[.043,.168+browRise+browArch,.008],[.065,.167+browRise+browArch,.007],[.081,.165+browRise,.004],[.052,.162+browRise+browArch,.008],[.024,.161+browRise,.006]],tint(hair,1.13));
    if(detail){
      eye([[.047,.117,.002],[.082,.136,.003],[.095,.116,.003],[.075,.104,.002]],lightSkin);
      // Lobe and helix around a darker recessed concha.
      const ex=.111*width;
      function ear(x,y,d){return [side*x,start+y,z+d]}
      const earRim=[[ex-.008,.158,.027],[ex+.005,.171,.012],[ex+.014,.154,-.001],[ex+.013,.125,.004],[ex+.006,.100,.016],[ex-.006,.104,.029]];
      const dark=ear(ex+.014,.141,.018);
      for(let k=0;k<earRim.length;k++){
        const tri=[ear(...earRim[k]),ear(...earRim[(k+1)%earRim.length]),dark];
        face(side<0?tri.reverse():tri,k===1||k===2?warmSkin:skin,bone);
      }
      tube(ear(ex+.005,.154,.014),ear(ex+.008,.125,.013),.006,.003,darkSkin,bone,4);
    }
  }
  const nostril=.022*[.93,.95,1.08,1][profile];
  patch([[0,.165,.002],[-.013,.159,.006],[-.013,.119,noseLength*.69],[0,.105,noseLength*1.10]],lightSkin);
  patch([[0,.165,.002],[0,.105,noseLength*1.10],[.015,.120,noseLength*.75],[.013,.159,.006]],skin);
  patch([[-nostril,.105,.004],[-.013,.119,noseLength*.69],[0,.105,noseLength*1.10],[0,.095,.010],[-.015,.098,.009]],warmSkin);
  patch([[0,.105,noseLength*1.10],[.015,.120,noseLength*.75],[nostril,.104,.004],[.016,.098,.009],[0,.095,.010]],warmSkin);
  if(detail){
    for(const s of [-1,1])patch([[s*.009,.100,.014],[s*.015,.103,.015],[s*.020,.100,.009],[s*.015,.098,.012]],darkSkin);
    patch([[-.037,.063,.001],[-.015,.072,.004],[0,.070,.003],[.014,.072,.004],[.036,.063,.001],[0,.062,.006]],upperLip);
    patch([[-.034,.062,.001],[0,.062,.006],[.035,.062,.001],[.016,.055,.004],[-.012,.054,.004]],lowerLip);
  }else patch([[-.031,.065,.003],[0,.069,.004],[.033,.065,.003],[0,.059,.004]],upperLip);
  if(stubble&&detail){
    const beard=tint(skin,.73),chin=tint(skin,.78);
    for(const s of [-1,1])patch([[s*.094,.112,.002],[s*.103,.096,.002],[s*.088,.054,.003],[s*.053,.020,.002],[s*.027,.020,.002],[s*.055,.040,.002],[s*.080,.064,.001]],beard);
    patch([[-.052,.028,.003],[-.022,.034,.002],[.023,.033,.002],[.053,.029,.003],[.026,.012,.003],[-.023,.012,.003]],chin);
  }
  const n=detail?14:8;
  function hairRing(y,rx,front,back){
    return Array.from({length:n},(_,i)=>{
      const angle=2*Math.PI*i/n,cs=Math.cos(angle),sn=Math.sin(angle);
      return local(sn*rx,y,-cs*(cs>0?front:back)+.006);
    });
  }
  const bob=style==='bob',waves=style==='waves',fade=style==='fade'||style==='crop';
  const hairline=hairRing(.176,.117,.130,.135);
  for(const v of hairline){
    const x=(v[0]/width)/.115,front=Math.max(-1,Math.min(1,(z-v[2])/.124));
    v[1]+=front*(bob?.102:fade?.051:.070)+(style==='part'?x*.018:Math.abs(x)*-.009);
    if(bob)v[1]-=.038;
  }
  const crown=hairRing(waves?.274:.258,.106,.114,.121),top=hairRing(waves?.292:.274,.067,.064,.076);
  if(style==='part')for(const p of top){p[0]-=.021*width;p[1]+=.007}
  if(waves)for(let i=0;i<crown.length;i++){crown[i][1]+=.007*Math.cos(i*2.2);top[i][1]+=.009*Math.cos(i*1.8)}
  loft([hairline,hairRing(.248,.118,.13,.136),crown,top],hair,bone);
  if(detail&&!cap){
    const sheen=tint(hair,1.25);
    for(let k=0;k<n;k+=2){
      const side=hairline[k],mid=crown[(k+1)%n],high=top[(k+2)%n];
      const out=v=>[v[0]*1.017,v[1]+.001,z+(v[2]-z)*1.016];
      const rim=out(side);rim[1]+=.010;
      face([rim,out(mid),out(high),out(crown[k])],sheen,bone);
    }
    if(style==='tie'||bob)for(const s of [-1,1]){
      const lock=[[.055,.237,-.103],[.093,.224,-.092],[.113,.177,-.058],[.103,.105,-.060],[.098,.162,-.080]].map(([x,y,d])=>local(s*x,y,d));
      face(s<0?lock:lock.reverse(),tint(hair,1.12),bone);
    }
  }
  if(style==='tie'){
    tube(local(0,.189,.099),local(.004,.178,.149),.044,.048,hair,bone);
    tube(local(.003,.181,.143),local(.007,.168,.160),.047,.044,tint(hair,1.38),bone);
    tube(local(.006,.168,.153),local(.024,.094,.162),.048,.051,hair,bone);
    tube(local(.024,.094,.162),local(.038,-.010,.119),.050,.016,hair,bone);
  }
  if(cap){
    const band=hairRing(.207,.124,.145,.141);
    loft([band,hairRing(.227,.126,.147,.141)],tint(cap,.82),bone,false);
    loft([hairRing(.225,.126,.148,.141),hairRing(.273,.110,.116,.124),hairRing(.288,.062,.061,.077)],cap,bone);
    const bill=[[-.120,.220,-.097],[-.105,.214,-.163],[-.074,.203,-.195],[0,.197,-.210],[.074,.203,-.195],[.105,.214,-.163],[.120,.220,-.097]];
    const bottom=bill.map(([x,y,d])=>local(x,y-.006,d)),upper=bill.map(([x,y,d])=>local(x,y,d));
    face(upper,cap,bone);face(bottom.reverse(),tint(cap,.73),bone);
    if(detail){
      for(let i=0;i<bill.length-1;i++)face([upper[i],local(bill[i][0],bill[i][1]-.006,bill[i][2]),local(bill[i+1][0],bill[i+1][1]-.006,bill[i+1][2]),upper[i+1]],tint(cap,1.18),bone);
      const patch=[[-.021,.244,-.138],[0,.257,-.135],[.021,.244,-.138],[0,.232,-.142]].map(v=>local(...v));
      face(patch,'#bea979',bone);
    }
  }
  if(shades)for(const s of [-1,1]){
    patch([[s*.010,.156,.012],[s*.085,.160,.014],[s*.092,.146,.012],[s*.073,.130,.012],[s*.036,.131,.016]],'#403d40');
  }
}

export function buildHand({hand,elbow,sign,closed,skin,bone,detail,loft,tube}){
  const along=hand.map((v,i)=>v-elbow[i]);
  const length=Math.hypot(...along);
  for(let i=0;i<3;i++)along[i]/=length;
  const across=[0,along[2],-along[1]],span=Math.hypot(...across)||1;
  for(let i=0;i<3;i++)across[i]/=span;
  const normal=[across[1]*along[2]-across[2]*along[1],across[2]*along[0],-across[1]*along[0]];
  const point=(out,x,z)=>hand.map((v,i)=>v+along[i]*out+normal[i]*x+across[i]*z);
  function ring(out,thick,wide,fold=0){
    const n=detail?6:4;
    return Array.from({length:n},(_,i)=>{
      const a=(i+.5)*2*Math.PI/n;
      return point(out,fold+thick*Math.cos(a),wide*Math.sin(a));
    });
  }
  const knuckles=ring(closed?.077:.083,closed?.033:.020,.044);
  if(!detail){
    loft([ring(-.004,.026,.031),knuckles],skin,bone);
    return;
  }
  loft([ring(-.004,.026,.031),ring(closed?.047:.061,closed?.036:.025,.046),knuckles],skin,bone);
  // The four fingertips make a relaxed, rounded fan. Curl them against the
  // palm for a fist and keep the thumb wrapped across the index knuckle.
  for(let i=0;i<4;i++){
    const z=-.030+i*.020,len=[.046,.054,.051,.037][i];
    tube(point(closed?.060:.077,closed?-sign*.027:0,z),
      point(closed?.038:.077+len,closed?-sign*.036:-sign*.014,z+.002),closed?.013:.010,closed?.011:.008,skin,bone,4);
  }
  tube(point(.021,-sign*.015,-.026),point(closed?.061:.068,-sign*(closed?.043:.032),closed?-.017:-.058),.017,.011,skin,bone,5);
}
