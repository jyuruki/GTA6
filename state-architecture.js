function model(g,c){
  const ca=Math.cos(c.a),sa=Math.sin(c.a),base=c.baseY;
  const point=(u,v,t)=>[c.x+u*ca-t*sa,base+v,c.z+u*sa+t*ca];
  return {
    box(u,y,t,w,h,d,col,mat=0){const p=point(u,y,t);g.box(...p,w,h,d,col,c.a,mat);},
    quad(...args){const col=args.pop();g.quad(...args.map(p=>point(...p)),col);},
    tri(...args){const col=args.pop();g.tri(...args.map(p=>point(...p)),col);}
  };
}
const pink=['#e2bcb4','#a7c7bb','#eacfac','#b6c5d0','#d2c3d3'];
const sheet=['#879c9e','#a5b3a5','#bf9285','#70999a'];
export function townStyle(u,v){
  if((u>141&&u<191&&v>689&&v<744)||(u>300&&u<379&&v>445&&v<514)||(u>153&&u<184&&v>341&&v<382))return 'airfield';
  if(v>663)return 'keys';
  if(v>539&&u<379)return 'marsh';
  if(u<226&&v>241&&v<382)return 'gellhorn';
  if((u>306&&u<364&&v>264&&v<341)||(u>370&&u<413&&v>316&&v<355))return 'ambrosia';
  if(v<244)return 'upland';
  if(u>380&&u<452&&v>392&&v<474)return 'downtown';
  if(u>458&&v>337&&v<484)return 'beach';
  return 'town';
}
export function drawTownBuilding(g,c,details=false){
  const m=model(g,c),{w,d,h,district,variant}=c,i=variant;
  if(district==='airfield'){
    const roof='#aeb9b3',metal=['#9aaba6','#b2b4a3','#8e9b9b'][i%3];
    if(!details){
      m.box(0,h*.44,0,w,.88*h,d,metal);
      const e=h*.88,up=e+1.65;
      for(const sign of [-1,1]){
        m.quad([0,up,-d*.52],[0,up,d*.52],[sign*w*.52,e,d*.52],[sign*w*.52,e,-d*.52],roof);
      }
      m.tri([-w*.5,e,d*.50],[0,up,d*.5],[w*.5,e,d*.5],metal);
      m.tri([-w*.5,e,-d*.50],[w*.5,e,-d*.5],[0,up,-d*.5],metal);
      m.box(0,h*.32,d*.5+.035,w*.82,h*.63,.10,'#505c62');
      m.box(w*.275,h*.33,d*.50+.13,w*.28,h*.61,.15,'#95a49c');
    }else{
      for(let j=-3;j<=3;j++)m.box(w*.122*j,h*.33,d*.51+.08,.065,h*.63,.095,'#7f8d89');
      m.box(0,h*.67,d*.50+.20,w*.89,.20,.38,'#b1b8ad');
      for(const side of [-1,1])m.box(side*w*.501,h*.64,0,.14,.62,d*.71,'#63818a',2);
      m.box(w*.31,.91,-d*.51,.94,1.82,.14,'#647674');
    }
    return;
  }
  const pier=district==='keys'||district==='marsh',shed=district==='gellhorn'||district==='ambrosia';
  const lodge=district==='upland',top=pier?1.6:0,roofColor=sheet[i%4];
  const paint=lodge?'#96775b':shed?['#9ca9a4','#b3b2a2','#bba894'][i%3]:pink[i%5];
  if(!details){
    // The plinth embeds into the slope while keeping the floor and roof level.
    if(c.skirt>.1)m.box(0,-c.skirt*.5,0,w,c.skirt,d,'#8b8880');
    if(pier){
      for(const x of [-.39,.39])for(const z of [-.39,.39])m.box(x*w,.79,z*d,.41,1.6,.41,'#9a8c71');
      m.box(0,1.52,.28,w+.7,.23,d+.8,'#d6c6aa');
    }
    m.box(0,top+h*.5,0,w,h,d,paint);
    if(shed||pier||lodge){
      const ridge=h+top+(shed?1.4:pier?1.8:2.65);
      const wall=h+top;
      const a=[-w*.53,wall,-d*.52],b=[w*.53,wall,-d*.52],l=[-w*.53,wall,d*.52],r=[w*.53,wall,d*.52],
        f=[0,ridge,-d*.52],t=[0,ridge,d*.52];
      m.quad(a,l,t,f,roofColor);m.quad(f,t,r,b,roofColor);m.tri(a,f,b,paint);m.tri(l,r,t,paint);
    }else{
      m.box(0,h+.18,0,w+.35,.36,d+.35,'#c1c8bc');
      if(h>20)m.box(0,h+1.6,0,w*.65,3.2,d*.63,paint);
    }
    if(h>13&&!shed){
      m.box(0,h*.53,d*.50+.04,w*.81,h*.77,.14,'#4a7484',2);
      m.box(w*.50+.04,h*.53,0,.14,h*.77,d*.78,'#456879',2);
    }
    return;
  }
  if(shed){
    for(const side of [-1,1]){
      m.box(side*w*.24,h*.29,d*.503,w*.36,h*.57,.21,'#626b70');
      for(let j=1;j<=3;j++)m.box(side*w*.24,h*.13*j,d*.509,w*.36,.09,.21,'#a0a69c');
    }
    if(district==='ambrosia'&&i%4===0)m.box(w*.28,h+2.4,-d*.27,.66,5.1,.7,'#99857a');
  }else if(pier||lodge){
    for(const x of [-.30,.31]){
      m.box(w*x,top+h*.59,d/2+.06,w*.21,1.05,.17,'#4f7377',2);
      m.box(w*x,top+h*.59,-d/2-.06,w*.21,1.02,.17,'#57717b',2);
    }
    m.box(0,top+1.05,d*.51,1.08,2.1,.19,'#576664');
    m.box(0,top+.06,d*.52,3.6,.18,1.3,'#bdab91');
    if(pier){
      m.box(0,top+2.38,d*.51,4,.16,1.7,roofColor);
      for(const side of [-1,1])m.box(side*1.7,top+1.2,d*.52+.7,.14,2.38,.14,'#d0c9b8');
    }
  }else{
    m.box(0,1.62,d*.5+.04,w*.78,2.12,.15,'#456475',2);
    m.box(0,2.94,d*.5+.58,w*.85,.18,1.45,district==='beach'?'#d99d92':'#98a89c');
    for(const side of [-1,1]){
      m.box(side*w*.37,1.46,d*.5+.19,.24,2.88,.44,'#dfdac6');
      m.box(side*.72,1.27,d*.5+.15,.075,2.47,.12,'#b8c1b5');
    }
    if(h>13){
      for(let y=5.6;y<h-1;y+=4.8){
        m.box(0,y,d*.5+.12,w*.89,.24,.48,'#bdc5ba');
        m.box(w*.5+.12,y,0,.48,.24,d*.85,'#bdc5ba');
      }
      for(let k=-2;k<=2;k++){
        m.box(k*w*.157,h*.53,d*.5+.14,.12,h*.78,.16,'#a1b4b3');
        m.box(w*.5+.14,h*.53,k*d*.151,.16,h*.78,.12,'#a1b4b3');
      }
    }else for(let y=4.5;y<h-.8;y+=3.05){
      for(const side of [-1,1]){
        m.box(side*w*.24,y,d*.5+.05,w*.31,1.35,.14,'#507883',2);
        m.box(side*w*.24,y-.72,d*.5+.13,w*.35,.12,.36,'#e2d9bc');
        m.box(side*w*.24,y,d*.5+.15,.09,1.35,.081,'#d4d6c8');
      }
    }
  }
}

// Regional silhouettes anchor the atlas towns even outside the storefront LOD.
export function drawRegionalLandmark(g,site,type){
  const m=model(g,site);
  const ca=Math.cos(site.a),sa=Math.sin(site.a);
  function cyl(u,y,v,rb,rt,h,col,n=10){
    g.cyl(site.x+u*ca-v*sa,site.baseY+y,site.z+u*sa+v*ca,rb,rt,h,col,n);
  }
  function strut(ax,ay,az,bx,by,bz,w,col){
    // Two crossing strips keep diagonal lattice braces visible from both sides.
    m.quad([ax-w,ay,az],[ax+w,ay,az],[bx+w,by,bz],[bx-w,by,bz],col);
    m.quad([ax,ay,az-w],[ax,ay,az+w],[bx,by,bz+w],[bx,by,bz-w],col);
  }
  if(type==='gantry'){
    for(const x of [-6,6])for(const z of [-4,4])m.box(x,8,z,.83,16,1,'#a96348');
    for(const x of [-6,6]){m.box(x,15.5,0,1,1.5,9.8,'#b46b4d');strut(x,2,-4,x,13,4,.23,'#bc7b5a');}
    m.box(0,16.5,0,21,1.6,2.1,'#be7654');
    m.box(-8,13.6,0,2.3,4.5,2.3,'#bdad88');m.box(-8,14.6,1.18,1.85,1.44,.1,'#466477',2);
    m.box(6.6,11.8,0,.14,8.5,.14,'#514e4b');m.box(6.6,7.5,0,3.2,.35,1,'#546469');
  }else if(type==='mill'){
    for(const x of [-4,4]){
      cyl(x,6.5,-1.4,3.7,3.7,13,'#c9c8b2');cyl(x,13.8,-1.4,3.9,.7,1.6,'#8e9c94');
      cyl(x,5,-1.4,3.78,3.78,.2,'#95a098');cyl(x,10,-1.4,3.78,3.78,.2,'#95a098');
    }
    m.box(.4,6.5,3.3,3.8,13,3.1,'#ac997d');m.box(.4,14.1,.4,10.4,1,2.2,'#919a8e');
  }else if(type==='packing'){
    // Three loading doors share a raised apron below the corrugated shed roof.
    m.box(0,.54,.02,17.5,1.08,14.8,'#a89f8c');
    m.box(0,3.12,-.66,17.2,4.15,13.15,'#c7c4ad');
    for(const x of [-5.48,0,5.48]){
      m.box(x,2.45,5.95,3.85,2.74,.13,'#71877c');
      for(let i=0;i<5;i++)m.box(x,1.43+i*.47,6.026,3.81,.08,.03,'#a4aea0');
      for(const side of [-1,1])m.box(x+side*1.9,.82,7.47,.35,.49,.19,'#555a56');
    }
    for(const side of [-1,1]){
      m.quad([-9,5.20,side*7.75],[9,5.20,side*7.75],[9,6.6,-.55],[-9,6.6,-.55],'#84988b');
      m.tri([side*8.6,5.15,-7.22],[side*8.6,5.15,5.91],[side*8.6,6.53,-.55],'#c4c6b2');
    }
  }else if(type==='lighthouse'){
    cyl(0,5,0,2.2,1.65,10,'#e3dbbc');cyl(0,11.0,0,1.65,1.43,2,'#aa6a52');
    cyl(0,12.6,0,2.05,2.05,.52,'#526766');cyl(0,13.65,0,1.39,1.39,1.7,'#b4d3c8');
    cyl(0,14.96,0,2,.2,1.02,'#b76d5d');m.box(3,1.82,0,4.4,3.6,5.5,'#d6ccc0');
  }else if(type==='air'){
    m.box(0,4.7,0,4.7,9.4,4.4,'#c9c5ad');m.box(0,9.5,0,7.7,.6,7.2,'#677b7b');
    m.box(0,10.9,0,7,2.35,6.7,'#547980',2);m.box(0,12.3,0,7.8,.44,7.4,'#d5cbb7');
    m.box(1.1,14.05,0,.09,3.1,.09,'#7a8b88');
  }else if(type==='lookout'){
    for(const x of [-2.7,2.7])for(const z of [-2.7,2.7])m.box(x,5.5,z,.5,11,.5,'#8d7760');
    for(const z of [-2.7,2.7]){strut(-2.7,1,z,2.7,9,z,.15,'#86735c');strut(2.7,1,z,-2.7,9,z,.15,'#86735c');}
    m.box(0,10.8,0,7.6,.44,7.6,'#927759');m.box(0,11.65,0,7.4,1.35,7.4,'#a89470');
    m.box(0,13.06,0,6.35,1.44,6.35,'#78948d',2);
    m.box(0,14,0,7.4,.41,7.4,'#667a6c');
  }else{
    m.box(0,2.7,0,9.8,5.4,5.4,'#cfab83');m.box(0,5.66,0,10.6,.44,6.2,'#74968e');
    for(const x of [-3,0,3])m.box(x,2.4,2.76,2.2,2.5,.16,'#537780',2);
    m.box(0,3.65,3.18,10,.21,1.45,'#b47e61');
    cyl(4.6,5,0,.20,.13,9.9,'#827b68');m.tri([4.6,9.7,0],[4.6,8.6,0],[7.2,9.34,.2],'#dca076');
  }
}
