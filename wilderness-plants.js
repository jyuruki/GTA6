// Short-range habitat detail. One clump is shared by several fronds or reeds;
// distant tiles only keep silhouettes large enough to survive minification.
const tau=Math.PI*2;
export function vegetationDetail(g,p,lod){
  if(!lod&&g.plant?.(p))return;
  const {x,z,a,size:r,kind}=p,y=p.y-(p.buried||0);
  const pos=(angle,out,side,up)=>[x+r*(out*Math.cos(angle)-side*Math.sin(angle)),y+up*r,z+r*(out*Math.sin(angle)+side*Math.cos(angle))];
  if(kind==='rock'){
    const n=lod?4:6,base=[],mid=[];
    for(let i=0;i<n;i++){
      const t=a+i*tau/n,l=.79+.2*Math.sin(3*t+1);
      base.push(pos(t,l,0,-.18-(p.fall||0)));mid.push(pos(t,l*.75,0,.34+.16*Math.cos(2*t)));
    }
    const top=pos(a,.21,0,.67);
    for(let i=0;i<n;i++){
      const k=(i+1)%n;g.quad(base[i],mid[i],mid[k],base[k],'#928e7e');
      g.tri(mid[k],mid[i],top,(i%3===0)?'#b7b09a':'#a5a18c');
    }
    return;
  }
  if(lod)return;
  if(kind==='palmetto'){
    for(let i=0;i<5;i++){
      const th=a+i*2.40,h=.49+.13*Math.sin(i),stem=pos(th,.44,0,h*.76),hub=pos(th,.56,0,h);
      g.tri(pos(th,0,0,.03),pos(th,.46,.039,h*.76),stem,'#776f46');
      for(let j=-2;j<=2;j++){
        const tip=pos(th,.90-.045*j*j,j*.17,h+.13-.06*j*j);
        g.tri(hub,tip,pos(th,.79,j*.127-.08,h+.075),'#75905a');
        g.tri(hub,pos(th,.79,j*.127-.08,h+.075),stem,'#536e48');
      }
    }
  }else if(kind==='reed'){
    for(let i=0;i<8;i++){
      const th=a+i*2.4,shift=.07+.065*(i%4);
      g.tri(pos(th,shift,-.045,-.03),pos(th,shift,.045,.0),pos(th,.32+.09*(i%3),.04,.63+.18*(i%4)),i%3?'#83915d':'#9c9c64');
    }
  }else if(kind==='fern'){
    for(let i=0;i<6;i++){
      const th=a+i*tau/6,tip=pos(th,1,0,.18),crest=pos(th,.47,0,.56);
      g.tri(pos(th,.02,0,.02),pos(th,.43,-.14,.40),crest,'#597c51');
      g.tri(crest,pos(th,.48,.17,.39),tip,'#709058');
      if(i%2===0)g.tri(crest,tip,pos(th,.68,-.11,.31),'#7d965e');
    }
  }else if(kind==='flowers'){
    const petals=Math.sin(a)>.3?'#d2ae58':'#ad94b5';
    for(let i=0;i<6;i++){
      const th=a+i*2.4,d=.20+i*.083,h=.32+.16*Math.cos(th*1.2);
      g.tri(pos(th,d-.10,0,0),pos(th,d+.036,0,h),pos(th,d-.026,0,h),'#637445');
      g.tri(pos(th,d-.08,0,h*.34),pos(th,d+.17,.05,h*.56),pos(th,d,0,h*.28),'#77894e');
      const center=pos(th,d,0,h);
      for(let petal=0;petal<4;petal++){
        const r=petal*Math.PI*.5,c=Math.cos(r),s=Math.sin(r);
        g.tri(center,pos(th,d+.10*c,.10*s,h+.038),pos(th,d+.072*c-.05*s,.072*s+.05*c,h+.053),petals);
      }
    }
  }else if(kind==='knees'){
    for(let i=0;i<4;i++){
      const th=a+i*2.4,ox=.24+.22*i,top=pos(th,ox,0,.27+.12*i);
      g.tri(pos(th,ox-.12,-.13,-.05),pos(th,ox+.15,0,-.05),top,'#7c745d');
      g.tri(pos(th,ox+.15,0,-.05),pos(th,ox-.12,.13,-.05),top,'#96876d');
    }
  }else{
    const shades=kind==='heath'?['#85895d','#9f9f73']:['#737d43','#8b9954'];
    for(let i=0;i<6;i++){
      const th=a+i*2.4;g.tri(pos(th,.05,-.08,-.04),pos(th,.24,.13,.21),pos(th,.63,0,.40+.13*Math.cos(th)),shades[i%2]);
    }
  }
}

export function broadleafCrown(g,t,lod){
  const {x,z,baseY:y,h,kind,phase:a,variant}=t,wet=kind==='mangrove';
  const shade=wet?['#4d7051','#638253','#708854','#557957']:['#486e4b','#648454','#739058','#5b7a49'];
  const spread=h*(wet?.62:.47),n=lod?4:5,clumps=lod?3:5;
  for(let k=0;k<clumps;k++){
    const th=a+k*2.399,r=k?spread*(.32+.16*(k%2)):0;
    const ox=x+Math.cos(th)*r,oz=z+Math.sin(th)*r,ht=h*(k?.76+.07*(k%2):.95),rad=spread*(k?.62:.71);
    const rim=[],crest=[];
    for(let j=0;j<n;j++){
      const angle=th+j*tau/n,dx=Math.cos(angle),dz=Math.sin(angle);
      rim.push([ox+dx*rad,y+ht-h*.16,oz+dz*rad]);
      crest.push([ox+dx*rad*.57,y+ht+h*.037,oz+dz*rad*.57]);
    }
    for(let j=0;j<n;j++){
      const m=(j+1)%n;g.quad(rim[j],crest[j],crest[m],rim[m],shade[(variant+k)%4]);
      g.tri(crest[m],crest[j],[ox+rad*.068,y+ht+h*.09,oz],shade[(variant+k+1)%4]);
      if(!lod)g.tri(rim[j],rim[m],[ox,y+ht-h*.29,oz],shade[0]);
    }
    if(!lod&&k>0){
      const v=h*.029,from=[x,y+h*.31,z],to=[ox,y+ht-h*.27,oz];
      g.quad([from[0]-v,from[1],from[2]],to,[to[0]+v,to[1],to[2]],[from[0]+v,from[1],from[2]],'#716652');
      if(k===1&&!wet&&variant%2===0){
        for(let j=0;j<4;j++)g.tri([ox+v*j*2,y+ht-h*.15,oz],[ox+v*(j*2+1),y+ht-h*.15,oz],[ox+v*j*2,y+ht-h*(.25+.035*j),oz+.08],'#8d9c7b');
      }
    }
  }
  if(!lod&&wet)for(let i=0;i<5;i++){
    const th=a+i*tau/5,dx=Math.cos(th),dz=Math.sin(th);
    const inner=[x,y+h*.54,z],arch=[x+dx*h*.17,y+h*.35,z+dz*h*.17],toe=[x+dx*h*.33,y-.09,z+dz*h*.33];
    g.tri(inner,arch,[arch[0]+dz*.17,arch[1]-.18,arch[2]-dx*.17],'#796e54');
    g.tri(arch,toe,[arch[0]+dz*.17,arch[1]-.18,arch[2]-dx*.17],'#72674f');
  }
}

export function sabalCrown(g,t,lod){
  const {x,z,h,baseY:y,phase}=t;
  const tilt=h*.095,cx=x+Math.cos(phase)*tilt,cz=z+Math.sin(phase)*tilt;
  const rings=[];
  for(let k=0;k<3;k++){
    const f=k*.5,reach=k===2?.18:t.r*(1-.26*f);
    rings.push(Array.from({length:5},(_,i)=>[x+(cx-x)*f*f+reach*Math.cos(i*tau/5),y+h*.78*f,z+(cz-z)*f*f+reach*Math.sin(i*tau/5)]));
  }
  for(let k=0;k<2;k++)for(let i=0;i<5;i++){const j=(i+1)%5;g.quad(rings[k][i],rings[k+1][i],rings[k+1][j],rings[k][j],'#93816a');}
  for(let i=0;i<(lod?6:10);i++){
    const a=phase+i*2.4,dx=Math.cos(a),dz=Math.sin(a),len=h*(.36+.065*Math.sin(i));
    const pt=(run,off,up)=>[cx+dx*run*len-dz*off,y+up*h,cz+dz*run*len+dx*off];
    const stem=pt(0,0,.79),hub=pt(.52,0,.94),tip=pt(1,0,.72);
    g.tri(stem,pt(.47,-.13,.91),hub,'#687b49');
    const n=lod?2:4;
    for(let k=-n;k<n;k++){
      const leaf=j=>pt(.9-.032*j*j,j*h*.038,.78+.046*Math.cos(j));
      g.tri(hub,leaf(k),leaf(k+.73),k%2?'#688a57':'#78915b');
    }
    g.tri(hub,tip,pt(.84,.06,.78),'#536f49');
  }
}
export function baldCypress(g,t,lod){
  const {x,z,baseY:y,h,phase:a}=t,shade=['#566a4e','#627a55','#718462','#85916a'];
  // Bald cypress has a tall central shaft, flat sprays on lateral boughs,
  // and a light irregular crown. Branches remain visible under the foliage.
  const count=lod?8:13;
  for(let i=0;i<count;i++){
    const th=a+i*2.40,dx=Math.cos(th),dz=Math.sin(th),tier=i/(count-1);
    const reach=h*(.28-.17*tier)*(.76+.24*Math.cos(i+a)),base=.42+tier*.48;
    const pt=(run,side,rise)=>[x+dx*run*reach-dz*side*reach,y+h*(base+rise),z+dz*run*reach+dx*side*reach];
    const hub=pt(.62,0,.12),left=pt(.80,-.39,.055),right=pt(.79,.43,.069),tip=pt(1.19,0,.046);
    g.tri(hub,right,tip,shade[(i+1)%4]);g.tri(hub,tip,left,shade[(i+2)%4]);
    g.tri(hub,left,pt(.06,0,.02),shade[i%4]);g.tri(hub,pt(.06,0,.02),right,shade[(i+1)%4]);
    if(!lod){
      g.tri(pt(0,0,0),pt(.58,.052,.081),hub,'#837c61');
      if(i%3===1)g.tri(tip,pt(1.07,.054,.055),pt(1.11,.035,-.058),'#9caa84');
    }
  }
  const sx=x+Math.cos(a)*.18,sz=z+Math.sin(a)*.18;
  for(let j=0;j<4;j++){
    const a1=j*tau/4,a2=(j+1)*tau/4,r=h*.047;
    g.tri([sx+Math.cos(a2)*r,y+h*.86,sz+Math.sin(a2)*r],[sx+Math.cos(a1)*r,y+h*.86,sz+Math.sin(a1)*r],[sx,y+h*1.015,sz],shade[2]);
  }
}

// Fold the two halves of each frond along a curved central rib. Varying
// elevation by age gives the crown an upright heart and drooping outer skirt.
export function coastalPalm(g,x,z,h,phase){
  if(g.plant?.({kind:'palm',x,z,h,phase,baseY:0}))return;
  const ring=(t,r)=>Array.from({length:9},(_,i)=>{
    const a=phase+i*tau/9;
    return [x+r*Math.cos(a)+.034*h*t*t*Math.cos(phase),h*t,z+r*Math.sin(a)+.034*h*t*t*Math.sin(phase)];
  });
  let base=ring(0,.29);
  for(const [t,r,color] of [[.1,.225,'#806650'],[.48,.173,'#9e8062'],[.89,.14,'#af9370'],[.94,.19,'#807653'],[1,.15,'#667645']]){
    const top=ring(t,r);
    for(let i=0;i<9;i++){
      const j=(i+1)%9;
      g.quad(base[i],top[i],top[j],base[j],color);
    }
    base=top;
  }
  const cx=x+.034*h*Math.cos(phase),cz=z+.034*h*Math.sin(phase);
  const greens=['#386d50','#528747','#6e994a','#77a654'];
  for(let i=0;i<13;i++){
    const a=phase+i*2.39996,dx=Math.cos(a),dz=Math.sin(a);
    const tier=i/12,len=h*(.52-.31*tier*tier+.046*Math.sin(a*4));
    const point=(t,s,drop=0)=>{
      const reach=t*len,bend=.42*t-(.69-.56*tier)*t*t;
      const offset=s+t*t*.28*Math.sin(phase+i);
      return [cx+dx*reach-dz*offset,h*(.984+bend)-drop,cz+dz*reach+dx*offset];
    };
    const n=7,shade=Math.floor(tier*2.99);
    for(let j=0;j<n;j++){
      const t=j/n,next=(j+1)/n,w=.095+len*.096*Math.sin(Math.PI*(t+.045));
      const start=point(t,0),end=point(next,0);
      for(const side of [-1,1]){
        const tip=point(Math.min(1,t+.26),w*side,w*.83);
        const edge=point(Math.min(1,t+.12),w*side*.87,w*.57);
        const color=greens[shade+(side>0?1:0)];
        g.tri(start,edge,end,color,28);
        if(j<n-1)g.tri(edge,tip,end,color,28);
      }
    }
  }
}
