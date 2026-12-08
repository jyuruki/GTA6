// One triangle stream for WebGL and Canvas. Local aircraft nose is -Z.
function displayPlane(p,tri){
  const c=Math.cos(p.a),s=Math.sin(p.a),cr=Math.cos(p.roll),sr=Math.sin(p.roll),ct=Math.cos(p.tilt),st=Math.sin(p.tilt);
  const at=([x,y,z])=>{
    const u=cr*x-sr*y,v=sr*x+cr*y,w=z*ct+v*st;
    return [p.x+c*u-s*w,p.y+v*ct-z*st,p.z+s*u+c*w];
  };
  const face=(vs,color,mat=0)=>{
    const points=vs.map(at);
    for(let i=1;i<points.length-1;i++){
      tri(points[0],points[i],points[i+1],color,mat);
      tri(points[0],points[i+1],points[i],color,mat);
    }
  };
  const ring=(z,w,h)=>[[-w*.7,-h*.65,z],[-w,h*.22,z],[-w*.58,h,z],[w*.58,h,z],[w,h*.22,z],[w*.7,-h*.65,z]];
  const hull=[ring(-3.5,.13,.20),ring(-2.45,.51,.50),ring(-1.42,.69,.77),ring(.72,.62,.59),ring(3.40,.16,.22)];
  for(let i=0;i<hull.length-1;i++)for(let j=0;j<6;j++){
    const k=(j+1)%6;
    const color=i===0?p.paint:i===1&&j>0&&j<4?'#526c78':j===5?'#e8cf91':i===2?p.paint:'#f6e3b5';
    face([hull[i][j],hull[i+1][j],hull[i+1][k],hull[i][k]],color);
  }
  for(const side of [-1,1]){
    const wing=(a,b,col)=>face([[side*a,.02,-1.18+a*.17],[side*b,.02,-1.18+b*.17],[side*b,.02,1.0+b*.035],[side*a,.02,1.0+a*.035]],col);
    wing(.42,2.0,p.paint);wing(2.0,2.42,'#fff0cb');wing(2.42,4.18,p.paint);wing(4.18,4.7,'#e8bd6b');
    face([[side*.13,.16,2.20],[side*1.64,.22,2.86],[side*1.77,.22,3.37],[side*.1,.17,3.13]],p.paint);
  }
  face([[0,.12,1.77],[0,1.29,2.90],[0,1.32,3.34],[0,.16,3.44]],'#bc803f');
}
function projectile(r,tri){
  const d=r.d,h=Math.hypot(d.x,d.z),side=h>1e-5?[d.z/h,0,-d.x/h]:[1,0,0];
  const up=[d.y*side[2],d.z*side[0]-d.x*side[2],-d.y*side[0]];
  const at=(l,x,y)=>[r.x+d.x*l+side[0]*x+up[0]*y,r.y+d.y*l+up[1]*y,r.z+d.z*l+side[2]*x+up[2]*y];
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,b=(i+1)*Math.PI/3,ra=at(-.40,.14*Math.cos(a),.14*Math.sin(a)),rb=at(-.40,.14*Math.cos(b),.14*Math.sin(b));
    tri(ra,rb,at(.67,0,0),'#eee1ae',1);
    tri(rb,ra,at(-2.20,0,0),'#ffae53',4);
  }
}
function flare(p,tri){
  const t=Math.min(1,p.age/(p.duration||.62)),scale=p.scale||1;
  const at=(ang,r,y)=>[p.x+Math.cos(ang)*r*scale,p.y+y*scale,p.z+Math.sin(ang)*r*scale];
  for(let i=0;i<9;i++){
    const a=i*2.399+.23,ring=(.28+t*2.2)*(1+i%3*.25),lift=t*(1.5+i%4*.41),size=(1-t)*(.72+i%4*.18);
    const top=at(a,ring,lift+size),bottom=at(a,ring,lift-size*.7);
    const color=t<.32?i%2?'#ff9a3d':'#fff2bd':i%2?'#777779':'#575b64';
    const mid=at(a,ring,lift);
    for(let j=0;j<4;j++){
      const left=j*Math.PI/2,right=(j+1)*Math.PI/2;
      const b=[mid[0]+Math.cos(left)*size*scale,mid[1],mid[2]+Math.sin(left)*size*scale],c=[mid[0]+Math.cos(right)*size*scale,mid[1],mid[2]+Math.sin(right)*size*scale];
      tri(top,c,b,color,t<.32?4:0);tri(bottom,b,c,color,t<.32?4:0);
    }
  }
}
export function visitSkyTraffic(scene,eye,tri){
  if(!scene)return;
  const near=p=>(p.x-eye[0])**2+(p.y-eye[1])**2+(p.z-eye[2])**2<440**2;
  for(const p of scene.planes)if(p.state!=='away'&&near(p))displayPlane(p,tri);
  for(const r of scene.rockets)if(near(r))projectile(r,tri);
  for(const p of scene.bursts)if(near(p))flare(p,tri);
}
