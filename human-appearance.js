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
  const jaw=[1.03,.89,1.09,.94][profile],noseLength=[.024,.022,.029,.026][profile];
  const darkSkin=tint(skin,.81),warmSkin=tint(skin,.92),lipLine=tint(skin,.44);
  const lipColor=k=>{
    const c=parseInt(skin.slice(1),16);
    const channel=(v,gain)=>Math.min(255,Math.round((v&255)*gain*k)).toString(16).padStart(2,'0');
    return '#'+channel(c>>16,1.13)+channel(c>>8,.87)+channel(c,.94);
  };
  const upperLip=lipColor(.71),lowerLip=lipColor(.84);
  const local=(x,y,d)=>[x*width,start+y,z+d];
  // Looking down on the head, the plane of the face is flatter than the
  // occiput. These longitudinal sections shape the chin, jaw angle and brow.
  const profileRows=[
    [.002,.049*jaw,-.089,.059,.012],[.038,.074*jaw,-.111,.088,.024],
    [.078,.094*jaw,-.119,.106,.022],[.116,.109,-.122,.120,.010],
    [.145,.108,-.112,.128,.005],[.165,.108,-.122,.128,.006],
    [.210,.110,-.119,.127,.007],[.245,.100,-.099,.113,.013],[.267,.078,-.064,.086,.012]
  ];
  // Build the bridge and tip into the face itself. Extra longitudinal
  // samples taper into the eye sockets with no separate triangular nose.
  const rows=detail?[
    [.001,.033*jaw,-.095,.047,.004],[.015,.052*jaw,-.111,.073,.014],
    profileRows[1],[.061,.084*jaw,-.121,.098,.026],profileRows[2],
    [.091,.098*(.4+.6*jaw),-.121,.111,.018,0],
    [.097,.100*(.55+.45*jaw),-.121,.114,.016,.30],
    [.105,.103*(.75+.25*jaw),-.121,.117,.014,.93],
    [.111,.105,-.121,.119,.012,1.01],
    [.123,.108,-.120,.122,.009,.78],
    [.136,.108,-.115,.125,.008,.51],
    [...profileRows[4],.33],[...profileRows[5],.06],
    [.184,.109,-.123,.129,.008],...profileRows.slice(6)
  ]:profileRows;
  const edge=detail?[[0,0],[.085,.002],[.16,.009],[.26,.018],[.41,.035],[.56,.067],[.72,.13],[.86,.27],[.945,.48],[.987,.77],[1,1],[.86,1.53],[.52,1.87],[0,2]]:
                    [[0,0],[.72,.15],[1,1],[.75,1.72],[0,2]];
  function halfDepth(k,front,back,temple){
    return k<=1?front+(temple-front)*k:temple+(back-temple)*(k-1);
  }
  function ring([y,rx,front,back,temple,bridge=0]){
    function sample([x,k],side){
      const nose=bridge*noseLength*Math.exp(-x*x*81);
      const wing=bridge*.008*Math.exp(-((x-.16)**2)*235)*Math.max(0,1-Math.abs(y-.103)*65);
      const cheek=.005*Math.exp(-((x-.66)**2)*26)*Math.exp(-((y-.117)**2)*1300);
      return local(side*x*rx,y,halfDepth(k,front,back,temple)-(k<1?nose+wing+cheek:0));
    }
    return [...edge.map(v=>sample(v,1)),...edge.slice(1,-1).reverse().map(v=>sample(v,-1))];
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
  function patch(points,col,joint=bone){
    const at=([x,y,lift=.002])=>local(x,y,depth(x,y)-lift);
    const pts=points.map(at);
    if(!detail||points.length===3){
      const area=pts.reduce((n,a,i)=>{const b=pts[(i+1)%pts.length];return n+a[0]*b[1]-b[0]*a[1]},0);
      face(area>0?pts.reverse():pts,col,joint);
      return;
    }
    const mid=points.reduce((m,[x,y,d=.002])=>[m[0]+x,m[1]+y,m[2]+d],[0,0,0]);
    const center=at(mid.map(n=>n/points.length));
    for(let i=0;i<pts.length;i++){
      const a=pts[i],b=pts[(i+1)%pts.length],dx=a[0]-center[0],dy=a[1]-center[1];
      const positive=dx*(b[1]-center[1])-dy*(b[0]-center[0])>0;
      face(positive?[center,b,a]:[center,a,b],col,joint);
    }

  }
  for(const side of [-1,1]){
    const browRise=[-.006,.002,-.003,.007][profile],browArch=[.006,.011,.002,.008][profile];
    const eye=(pts,col)=>patch(pts.map(([x,y,d])=>[x*side,y,d]),col);
    eye([[.022,.145,.003],[.036,.153,.004],[.051,.155,.004],[.070,.149,.003],[.053,.139,.003],[.038,.138,.003]],'#e2d3ba');
    if(detail){
      patch([[.021,.145,.010],[.036,.156,.017],[.054,.156,.018],[.071,.149,.010],[.054,.136,.017],[.039,.135,.017]].map(([x,y,d])=>[x*side,y,d]),warmSkin,37);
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
  if(!detail){
    patch([[0,.159,.004],[-.020,.104,.003],[0,.1,noseLength],[.020,.104,.003]],skin);
  }
  if(detail){
    for(const s of [-1,1])patch([[s*.008,.100,.019],[s*.014,.101,.014],[s*.019,.099,.011],[s*.014,.097,.012]],tint(skin,.56));
    patch([[-.037,.063,.001],[-.015,.072,.004],[0,.070,.003],[.014,.072,.004],[.036,.063,.001],[0,.062,.006]],upperLip);
    patch([[-.036,.063,.003],[0,.063,.007],[.036,.063,.003],[.012,.059,.006],[-.012,.059,.006]],lipLine);
    patch([[-.034,.062,.001],[0,.062,.006],[.035,.062,.001],[.016,.055,.004],[-.012,.054,.004]],lowerLip,38);
  }else patch([[-.031,.065,.003],[0,.069,.004],[.033,.065,.003],[0,.059,.004]],upperLip);
  if(stubble&&detail){
    const beard=tint(skin,.73),chin=tint(skin,.78);
    for(const s of [-1,1])patch([[s*.094,.112,.002],[s*.103,.096,.002],[s*.088,.054,.003],[s*.053,.020,.002],[s*.027,.020,.002],[s*.055,.040,.002],[s*.080,.064,.001]],beard);
    patch([[-.052,.028,.003],[-.022,.034,.002],[.023,.033,.002],[.053,.029,.003],[.026,.012,.003],[-.023,.012,.003]],chin);
  }
  const n=detail?22:8;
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
    if(waves||style==='part')v[1]+=.01*Math.sin(9*x)*Math.max(front,0);
    v[1]-=.026*Math.max(0,1-Math.abs(front-.25)*3.4);
  }
  const crown=hairRing(waves?.274:.258,.106,.114,.121),top=hairRing(waves?.292:.274,.067,.064,.076);
  if(style==='part')for(const p of top){p[0]-=.021*width;p[1]+=.007}
  if(waves)for(let i=0;i<crown.length;i++){crown[i][1]+=.007*Math.cos(i*2.2);top[i][1]+=.009*Math.cos(i*1.8)}
  loft([hairline,hairRing(.248,.118,.13,.136),crown,top],hair,bone);
  if(detail&&!cap){
    const sheen=tint(hair,1.16);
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
    if(closed){
      const bend=point(.066,-sign*.038,z);
      tube(point(.073,-sign*.02,z),bend,.013,.012,skin,bone,5);
      tube(bend,point(.038,-sign*.036,z+.002),.012,.010,skin,bone,5);
    }else{
      const bend=point(.077+len*.57,-sign*.006,z);
      tube(point(.076,0,z),bend,.0105,.0095,skin,bone,5);
      tube(bend,point(.077+len*.92,-sign*(.015+i*.002),z+.002),.0095,.007,skin,bone,5);
    }
  }
  tube(point(.021,-sign*.015,-.026),point(closed?.061:.068,-sign*(closed?.043:.032),closed?-.017:-.058),.017,.011,skin,bone,5);
}
