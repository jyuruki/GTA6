// Fittings use the passage centreline's metre frame, including raised landings.
const cache=new WeakMap();
const stories=[
  ['At the shelf edge','MANTA RAY','#65b7bd'],
  ['Drifting with the tide','MOON JELLY','#ba9ec4'],
  ['A forest of blades','GIANT KELP','#99b888'],
  ['A reef after sunset','BRANCHING CORAL','#d9a58b']
];
function ink(c,kind,pale,accent){
  c.lineJoin='round';c.lineCap='round';c.strokeStyle=pale;c.fillStyle=accent;c.lineWidth=2;
  if(kind===0){
    c.beginPath();c.moveTo(-62,-13);c.bezierCurveTo(-49,-19,-21,-8,-7,-10);c.quadraticCurveTo(-1,-19,8,-8);
    c.bezierCurveTo(21,-7,45,-25,62,-23);c.quadraticCurveTo(35,-4,22,15);c.quadraticCurveTo(10,24,2,13);
    c.quadraticCurveTo(-5,26,-23,12);c.quadraticCurveTo(-45,-8,-62,-13);c.fill();c.stroke();
    c.beginPath();c.moveTo(2,10);c.quadraticCurveTo(3,32,19,44);c.stroke();
    for(const s of [-1,1])for(let i=0;i<3;i++){c.beginPath();c.moveTo(s*6,1+i*3);c.lineTo(s*(15-i),3+i*3);c.stroke();}
  }else if(kind===1){
    c.beginPath();c.moveTo(-35,5);c.bezierCurveTo(-37,-38,30,-47,36,1);c.bezierCurveTo(17,14,-17,17,-35,5);c.fill();c.stroke();
    for(let j=0;j<9;j++){const x=-29+j*7;c.beginPath();c.moveTo(x,6);c.bezierCurveTo(x+8,18,x-9,28,x+4*Math.sin(j),35+j%3*3);c.stroke();}
    for(let j=0;j<4;j++){const a=j*Math.PI/2;c.beginPath();c.ellipse(Math.cos(a)*6,-8+Math.sin(a)*6,5,3.4,a,0,7);c.stroke();}
  }else if(kind===2){
    for(let j=0;j<3;j++){
      const u=(j-1)*20;c.beginPath();c.moveTo(0,40);c.bezierCurveTo(u,20,u-8,-12,u+3,-34-j*3);c.stroke();
      for(let i=0;i<7;i++){const t=(i+1)/8,x=t*u,y=41-t*83,s=i%2?1:-1;
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+s*15,y-3,x+s*18,y-14);c.quadraticCurveTo(x+s*4,y-12,x,y);c.fill();}
    }
  }else{
    const twig=(x,y,a,l,d)=>{const u=x+l*Math.sin(a),v=y-l*Math.cos(a);c.lineWidth=1.3+d;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
      if(d){twig(u,v,a-.45,l*.70,d-1);twig(u,v,a+.40,l*.75,d-1);}};
    for(const a of [-.65,-.2,.31,.71])twig(0,35,a,23,4);
  }
}
function exhibitImage(atlas,kind,port){
  if(!atlas)return null;
  if(!cache.has(atlas))cache.set(atlas,new Map());
  const images=cache.get(atlas),key=kind+(port?4:0);if(images.has(key))return images.get(key);
  const [title,animal,accent]=stories[kind];
  const img=atlas(port?192:432,192,(c,w,h)=>{
    if(port){
      c.translate(96,96);c.fillStyle='#c4ad80';c.beginPath();c.arc(0,0,90,0,7);c.fill();
      c.fillStyle='#284952';c.beginPath();c.arc(0,0,82,0,7);c.fill();
      c.save();c.beginPath();c.arc(0,0,73,0,7);c.clip();
    }
    const grad=c.createLinearGradient(0,port?-75:0,0,port?75:h);grad.addColorStop(0,port?'#478f98':'#254754');grad.addColorStop(1,port?'#163d54':'#193641');
    c.fillStyle=grad;c.fillRect(port?-73:0,port?-73:0,port?146:w,port?146:h);
    for(let j=0;j<8;j++){c.beginPath();for(let i=0;i<=32;i++){
      const x=(port?-85:0)+i*(port?5.5:14),y=(port?28:102)+j*8+8*Math.sin(x*.033+j*.30)+3*Math.cos(x*.077);
      if(i)c.lineTo(x,y);else c.moveTo(x,y);
    }c.strokeStyle=port?'rgba(170,215,210,.19)':'rgba(153,205,198,.12)';c.lineWidth=1.4;c.stroke();}
    if(port){
      c.scale(.98,.98);ink(c,kind,'#c2dcd1',accent);c.restore();
      for(let i=0;i<8;i++){const a=i*Math.PI/4;c.beginPath();c.arc(86*Math.cos(a),86*Math.sin(a),1.7,0,7);c.fillStyle='#705f4c';c.fill();}
    }else{
      c.fillStyle=accent;c.fillRect(16,16,36,3);
      c.font='bold 15px sans-serif';c.fillStyle='#b8d4cf';c.fillText('BLUE CURRENT',16,42);
      c.font='bold 23px Georgia, serif';c.fillStyle='#f6ebd1';c.fillText(title,16,96);
      c.font='bold 13px sans-serif';c.fillStyle=accent;c.fillText(animal,16,121);
      c.translate(337,91);ink(c,kind,'#c4d4c3',accent);
    }
  });
  images.set(key,img);return img;
}
const material={emit:true,order:-1.2};
export function marinePanel(g,at,side,kind,port,atlas){
  const image=exhibitImage(atlas,kind,port),w=port?.91:1.72,h=port?.91:.79;
  // For text to read left-to-right, the local horizontal axis reverses on the opposing wall.
  const v=-side,point=(u,y,depth)=>at(side*(1.78-depth),y,u*v);
  const corners=(ww,hh,depth)=>[point(-ww,1.88+hh,depth),point(ww,1.88+hh,depth),point(ww,1.88-hh,depth),point(-ww,1.88-hh,depth)];
  if(!port)g.face(corners(w+.055,h+.055,.052),'#ae9775',{emit:true,order:-.8});
  if(image)g.face(corners(w,h,.073),'#fff',{...material,tex:image,uv:[[0,0],[1,0],[1,1],[0,1]]});
  else g.face(corners(w,h,.073),stories[kind][2],material);
}
export function landingDoors(g,at,up){
  const panels=[];
  const panel=(x0,x1,y0,y1,d,col,opt)=>g.face([at(x0,y0,d),at(x1,y0,d),at(x1,y1,d),at(x0,y1,d)],col,opt);
  panel(-1.74,1.74,0,3.47,-.18,'#37505a');
  panel(-1.18,1.18,.015,2.68,-.16,'#1a323c');
  for(const side of [-1,1]){
    panel(side*1.15,side*1.25,.03,2.70,-.07,'#beb5a0',material);
    const start=g.faces.length;
    const lo=side<0?-1.135:.014,hi=side<0?-.014:1.135;
    panel(lo,hi,.04,2.58,-.10,'#a3b4b1');panel(lo+.043,lo+.082,.10,2.51,-.092,'#c3d1c9');
    panel(lo+.15,hi-.15,1.42,1.78,-.085,'#536d72');
    panel(lo+.18,hi-.18,1.48,1.72,-.077,'#708a90');
    const origin=at(0,0,0),open=at(side*1.08,0,0);
    panels.push({dx:open[0]-origin[0],dz:open[2]-origin[2],faces:g.faces.slice(start)});
  }
  panel(-1.27,1.27,2.65,2.76,-.04,'#c1ae8c',material);
  panel(-.34,.34,2.85,3.20,-.09,'#223e48',material);
  const dir=up?1:-1,y=3.02;
  g.face([at(-.13,y-dir*.074,-.064),at(.13,y-dir*.074,-.064),at(0,y+dir*.091,-.064)],'#a2e1bb',material);
  panel(1.35,1.56,1.08,1.46,-.07,'#b9c2b8',material);panel(1.41,1.50,1.22,1.32,-.05,'#d2e3a9',material);
  const pos=at(0,0,0);let last=0;
  return p=>{
    const d=Math.hypot(p.x-pos[0],p.z-pos[2],(p.floorY||0)-pos[1]);
    const fraction=Math.max(0,Math.min(1,(3.5-d)/2.2)),change=fraction-last;
    if(Math.abs(change)<.002)return;last=fraction;
    for(const {dx,dz,faces} of panels)for(const face of faces){
      face.ctr[0]+=dx*change;face.ctr[2]+=dz*change;
      for(const v of face.pts){v[0]+=dx*change;v[2]+=dz*change;}
    }
  };
}
