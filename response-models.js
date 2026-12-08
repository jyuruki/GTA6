// The aircraft is drawn in the same world-space triangle batch as moving
// wildlife, on both renderers. Model coordinates are metres; -Z is forward.
function helicopterHull(){
  const parts=[];
  const face=(points,col,mat=0)=>{for(let i=1;i<points.length-1;i++)parts.push([points[0],points[i],points[i+1],col,mat])};
  const tube=(a,b,r,color)=>{
    const d=b.map((n,i)=>n-a[i]),len=Math.hypot(...d)||1;
    const side=Math.hypot(d[0],d[2]),x=side?[-d[2]/side,0,d[0]/side]:[1,0,0];
    const y=[d[1]*x[2]-d[2]*x[1],d[2]*x[0]-d[0]*x[2],d[0]*x[1]-d[1]*x[0]].map(n=>n/len);
    const ring=p=>Array.from({length:5},(_,i)=>p.map((n,j)=>n+r*(x[j]*Math.cos(i*1.257)+y[j]*Math.sin(i*1.257))));
    const aa=ring(a),bb=ring(b);
    for(let i=0;i<5;i++){const j=(i+1)%5;face([aa[i],aa[j],bb[j],bb[i]],color)}
  };
  // Ribbed oval cabin with wrap-around glazing, silver waist and navy belly.
  const rings=[[-3.25,.18,.79,.30],[-2.68,.84,1.16,.75],[-1.53,1.19,1.29,1.02],[.84,1.15,1.30,1.03],[1.86,.86,1.43,.70],[2.62,.40,1.56,.36]];
  const ring=([z,w,y,h])=>[[-w*.63,y-h,z],[-w,y-h*.43,z],[-w*1.02,y+.16*h,z],[-w*.76,y+.82*h,z],[-w*.38,y+h,z],[w*.38,y+h,z],[w*.76,y+.82*h,z],[w*1.02,y+.16*h,z],[w,y-h*.43,z],[w*.63,y-h,z]];
  const body=rings.map(ring);
  face(body[0].slice().reverse(),'#39474e');
  for(let i=0;i<body.length-1;i++)for(let j=0;j<10;j++){
    const k=(j+1)%10,isGlass=i>=1&&i<=2&&[2,3,5,6].includes(j);
    const color=isGlass?['#648891','#4e7281','#719ba2'][i%3]:j===1||j===7?'#d4ddda':j===4?'#e0e5db':'#304757';
    face([body[i][j],body[i+1][j],body[i+1][k],body[i][k]],color,isGlass?2:1);
  }
  for(const side of [-1,1]){
    tube([side*.86,1.58,-2.55],[side*.79,1.98,-1.50],.058,'#ccd5cf');
    tube([side*1.20,1.48,-1.50],[side*.87,2.13,-1.50],.064,'#d4ddd7');
    tube([side*1.16,1.48,.32],[side*.87,2.14,.32],.065,'#2a3845');
    tube([side*1.22,.025,-1.80],[side*1.22,.025,1.54],.071,'#bac5bf');
    tube([side*1.22,.025,-1.80],[side*1.22,.20,-2.22],.072,'#bac5bf');
    for(const z of [-1.22,1.05])tube([side*.65,.55,z],[side*1.22,.045,z],.061,'#536772');
  }
  // The tail boom tapers into a vertical fin with a high-visibility tip.
  const boom=(z,y,w,h)=>[[-w,y-h,z],[w,y-h,z],[w*.8,y+h,z],[-w*.8,y+h,z]];
  const aa=boom(2.45,1.57,.45,.36),bb=boom(6.22,2.16,.12,.14);
  for(let j=0;j<4;j++)face([aa[j],bb[j],bb[(j+1)%4],aa[(j+1)%4]],j===2?'#d5ded9':'#435867');
  for(const s of [-1,1]){
    face([[s*.085,2.08,5.48],[s*.08,3.54,6.36],[s*.065,3.57,6.87],[s*.09,1.88,6.15]],'#395565');
    face([[s*.08,3.30,6.21],[s*.08,3.54,6.36],[s*.065,3.57,6.87],[s*.07,3.29,6.74]],'#f2c873');
    face([[0,1.89,4.49],[s*1.36,1.84,4.93],[s*1.42,1.89,5.27],[0,2.04,4.98]],'#c4d1d2');
    tube([s*.44,2.15,-.38],[s*.38,2.52,.93],.22,'#455767');
    tube([s*.38,2.48,1.06],[s*.36,2.45,1.51],.13,'#222f37');
  }
  tube([0,2.26,-.27],[0,2.89,-.27],.123,'#aeb8b5');
  tube([0,.71,-2.18],[0,.42,-2.30],.24,'#253747');
  face([[-.18,.41,-2.41],[.18,.41,-2.41],[.12,.32,-2.18],[-.12,.32,-2.18]],'#fff7cb',4);
  return parts;
}
const hull=helicopterHull();
const far=370,period=Math.PI*2;
export function visitAirSupport(units,eye,triangle){
  for(const u of units||[]){
    const pad=u.base;
    if(Math.hypot(pad.x-eye[0],pad.z-eye[2])<190){
      const at=(x,z,h=0)=>[pad.x+x,pad.y+h,pad.z+z];
      const flat=(points,col)=>{for(let i=1;i<points.length-1;i++)triangle(points[0],points[i+1],points[i],col)};
      const deck=Array.from({length:16},(_,i)=>at(6.3*Math.cos(i*period/16),6.3*Math.sin(i*period/16),-.035));
      flat(deck,'#52605b');
      for(let i=0;i<20;i++){
        const a=i*period/20,b=(i+1)*period/20;
        flat([at(5.58*Math.cos(a),5.58*Math.sin(a)),at(5.58*Math.cos(b),5.58*Math.sin(b)),at(5.30*Math.cos(b),5.30*Math.sin(b)),at(5.30*Math.cos(a),5.30*Math.sin(a))],'#f0e6b6');
      }
      for(const [x,z,w,d] of [[-1.13,0,.36,3.55],[1.13,0,.36,3.55],[0,0,2.34,.37]])
        flat([at(x-w/2,z-d/2),at(x+w/2,z-d/2),at(x+w/2,z+d/2),at(x-w/2,z+d/2)],'#f6edcd');
    }
    if(Math.hypot(u.x-eye[0],u.y-eye[1],u.z-eye[2])>far)continue;
    const c=Math.cos(u.a),s=Math.sin(u.a);
    const cr=Math.cos(u.roll||0),sr=Math.sin(u.roll||0);
    const p=([x,y,z])=>{const right=cr*x-sr*y;return [u.x+c*right-s*z,u.y+sr*x+cr*y+.09,u.z+s*right+c*z]};
    for(const [a,b,c,col,mat] of hull)triangle(p(a),p(b),p(c),col,mat);
    const blade=(a,b,c,d,col)=>{const vs=[a,b,c,d].map(p);triangle(vs[0],vs[2],vs[1],col);triangle(vs[0],vs[3],vs[2],col);triangle(vs[0],vs[1],vs[2],col);triangle(vs[0],vs[2],vs[3],col)};
    for(let i=0;i<4;i++){
      const r=u.rotor+i*Math.PI/2,rot=(span,width)=>[span*Math.cos(r)-width*Math.sin(r),2.93-span*.009,span*Math.sin(r)+width*Math.cos(r)-.27];
      blade(rot(.12,-.085),rot(4.89,-.08),rot(4.82,.20),rot(.12,.15),'#343f42');
      blade(rot(4.85,-.08),rot(5.07,-.06),rot(5.02,.19),rot(4.81,.20),'#e4d68d');
    }
    for(let i=0;i<3;i++){
      const a=-u.rotor*1.97+i*period/3,rot=(span,w)=>[-.19,2.62+span*Math.sin(a)+w*Math.cos(a),6.27+span*Math.cos(a)-w*Math.sin(a)];
      blade(rot(.05,-.045),rot(.72,-.08),rot(.78,.035),rot(.05,.07),'#5a696c');
    }
  }
}
export function addSwatLivery(g){
  const bar='#263238',slat='#718381',letters='#e4e8d9';
  g.box(0,2.135,-.55,1.30,.106,.32,bar);
  g.box(-.34,2.218,-.55,.54,.115,.26,'#ed3a4f',0,6);
  g.box(.34,2.218,-.55,.54,.115,.26,'#559df7',0,7);
  for(const s of [-1,1]){
    g.box(s*1.055,.79,.94,.032,.058,1.96,slat);
    for(let i=0;i<4;i++)g.box(s*.91,1.62,.68+i*.245,.038,.48,.078,bar);
    for(let i=0;i<2;i++)g.box(s*1.03,.51,1.15+i*.35,.051,.16,.24,bar);
  }
  // Raised rear-door lettering stays readable when the van passes the camera.
  const letters5=['111101010101111','101101111111101','010101111101101','111010010010010'];
  letters5.forEach((glyph,l)=>{for(let i=0;i<15;i++)if(glyph[i]==='1')
    g.box((l*4+i%3-7)*.075,1.64-Math.floor(i/3)*.076,2.025,.070,.068,.085,letters)});
}
