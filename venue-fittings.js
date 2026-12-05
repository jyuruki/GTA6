import {frontDoorWall} from './room-street.js';
import {actorGeometry,actorMovement,articulatePoint} from './actor-model.js';

const lit={emit:true},shell={shell:true},tau=Math.PI*2;
const sand='#e3d4b9',wood='#966d4a',walnut='#674839',white='#eee8d8';
const palettes={
  produce:['#bd503e','#ce9c46','#8baf58','#daa34f','#637e43','#9ba75b'],
  market:['#507b75','#c5a35e','#bd7358','#61879d','#d1c390','#997c97'],
  bakery:['#ca924d','#eaba77','#b9804c','#ccaa72','#dfb374','#91683d'],
  drinks:['#659881','#cc765d','#e0ba63','#798da2','#bba9c0','#88aeac'],
  books:['#6f8982','#cc9d6b','#a4544c','#d7bd89','#698294','#a38497'],
  vinyl:['#6b626e','#c3a866','#6a9590','#cb7962','#999db3','#bca982']
};
function signTexture(atlas,title,sub,bg,fg){
  return atlas(700,170,(c,w,h)=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h);c.strokeStyle=fg;c.globalAlpha=.52;c.lineWidth=3;c.strokeRect(10,10,w-20,h-20);c.globalAlpha=1;
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=fg;
    let fs=58;c.font='600 '+fs+'px Georgia';while(fs>22&&c.measureText(title).width>w-54)c.font='600 '+--fs+'px Georgia';
    c.fillText(title,w/2,sub?67:86);
    if(sub){c.font='600 22px system-ui';c.fillText(sub,w/2,119,w-42);}
  });
}
function backdrop(atlas,style){
  const windowColor=style==='police'?'#677f8a':style==='gas'?'#70909a':'#88a4a5';
  return atlas(800,280,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,windowColor);sky.addColorStop(.7,'#e2c79c');sky.addColorStop(1,'#c4b4a1');c.fillStyle=sky;c.fillRect(0,0,w,h);
    c.fillStyle='#f8dab1';c.beginPath();c.arc(570,88,23,0,tau);c.fill();
    for(let i=0;i<32;i++){const x=i*26,high=8+(i*43)%58;c.fillStyle=['#798d8b','#8d9990','#9faaa0'][i%3];c.fillRect(x,178-high,22,high);}
    c.fillStyle='#b3b4a3';c.fillRect(0,178,w,102);c.fillStyle='#9b9e99';c.fillRect(0,199,w,40);
    for(let i=0;i<9;i++){c.fillStyle='#dfd4ae';c.fillRect(i*100,217,41,1.5);}
    for(const x of [73,231,638,742]){
      const y=171+(x%19);c.strokeStyle='#726e59';c.lineWidth=4;c.beginPath();c.moveTo(x-8,y+19);c.quadraticCurveTo(x-3,y-6,x,y-40);c.stroke();
      for(let j=0;j<9;j++){const angle=j*tau/9,dx=25*Math.cos(angle),dy=11*Math.sin(angle);c.fillStyle=j%2?'#5f7a69':'#798d6e';c.beginPath();c.moveTo(x,y-40);c.quadraticCurveTo(x+dx*.65-2,y-40+dy-12,x+dx,y-33+dy);c.quadraticCurveTo(x+dx*.56,y-40+dy-6,x,y-40);c.fill();}
    }
    if(style==='gas'){
      c.fillStyle='#48766c';c.fillRect(244,119,308,9);c.fillStyle='#e2c399';c.fillRect(244,128,308,6);
      for(const x of [281,388,499]){c.fillStyle='#8e8574';c.fillRect(x,134,5,57);c.fillStyle='#507b70';c.fillRect(x-3,165,16,28);c.fillStyle='#eee0bb';c.fillRect(x-1,169,12,8);}
    }
  });
}
function goodsTexture(atlas,kind){
  const colors=palettes[kind]||palettes.market;
  return atlas(480,238,(c,w,h)=>{
    c.fillStyle=kind==='books'?'#534740':'#534f4a';c.fillRect(0,0,w,h);
    for(let j=0;j<3;j++){
      const y=(j+1)*76;
      for(let i=0;i<16;i++){
        const v=(i*31+j*19)%35,x=6+i*29;const top=y-43-v*.53,hh=y-top;
        c.fillStyle=colors[(i*3+j+Math.floor(v/7))%colors.length];
        if(kind==='drinks'){
          c.fillRect(x+7,top-6,8,7);c.fillRect(x+5,top-1,13,7);c.fillRect(x+2,top+4,19,hh-4);
          c.fillStyle='#e4d8bd';c.fillRect(x+2,top+17,19,9);
        }else if(kind==='bakery'){
          c.beginPath();c.ellipse(x+12,y-13,13,13+v*.16,0,Math.PI,tau);c.fill();c.fillRect(x-1,y-13,26,11);
          c.fillStyle='#e2bc7a';c.fillRect(x+3,y-18,12,2);
        }else{
          const bw=kind==='books'?13+v%10:22;c.fillRect(x,top,bw,hh-2);
          c.fillStyle='#e0cfaa';c.fillRect(x+2,top+8,bw-4,kind==='books'?3:8);c.fillRect(x+4,top+21,bw-8,2);
          if(kind==='vinyl'){c.fillStyle='#444755';c.beginPath();c.arc(x+11,top+26,7,0,tau);c.fill();}
        }
      }
      c.fillStyle='#c9b594';c.fillRect(0,y,w,6);c.fillStyle='#8e806e';c.fillRect(0,y+6,w,3);
    }
  });
}
export function venueFittings(g,atlas,style){
  const {box,wall,floor,block,tube,plaque,face}=g,anim=[],signs=new Map(),products=new Map(),panorama=backdrop(atlas,style);
  function sign(x,y,z,w,h,title,sub='',bg='#355c60',fg='#f5e7c9',side){
    const key=[title,sub,bg,fg].join('|');if(!signs.has(key))signs.set(key,signTexture(atlas,title,sub,bg,fg));
    plaque(x,y,z,w,h,signs.get(key),side?{side}:undefined);
  }
  function solid(x,z,w,d,h,col){box(x,h*.5,z,w,h,d,col);block(x,z,w,d);}
  function stripes(x,z,w,d,col){floor(x,z,w,d,.014,col,{order:160});}
  function enclosure(w,d,h,colors,doors={}){
    const [fl,wl,ce,trim]=colors;
    const cols=Math.ceil(w/12),rows=Math.ceil(d/12);
    for(let iz=0;iz<rows;iz++)for(let ix=0;ix<cols;ix++){
      const x=-w/2+(ix+.5)*w/cols,z=-d/2+(iz+.5)*d/rows;
      floor(x,z,w/cols,d/rows,0,fl,shell);floor(x,z,w/cols,d/rows,h,ce,shell);
    }
    for(const s of [-1,1]){
      const door=doors[s<0?'north':'south'];
      if(door){
        const opening=door.width||3.2,z=s*d/2;
        frontDoorWall(wall,z,w,h,.15,door.x,opening,2.85,wl);
        for(const edge of [-1,1]){
          const end=edge*w/2,jamb=door.x+edge*opening/2;
          wall((end+jamb)/2,.25,z-s*.10,Math.abs(end-jamb),.48,.09,trim);
          box(jamb+edge*.055,1.42,z-s*.11,.11,2.84,.17,trim);
        }
        box(door.x,2.91,z-s*.11,opening+.22,.12,.17,trim);
      }else{
        for(let ix=0;ix<cols;ix++)wall(-w/2+(ix+.5)*w/cols,h/2,s*d/2,w/cols+.025,h,.15,wl);
        wall(0,.25,s*(d/2-.10),w,.48,.09,trim);
      }
      for(let iz=0;iz<rows;iz++)wall(s*w/2,h/2,-d/2+(iz+.5)*d/rows,.15,h,d/rows+.025,wl);
      wall(s*(w/2-.10),.25,0,.09,.48,d,trim);
    }
    const grout=style==='hospital'?'#b8c3b6':style==='police'?'#acaea0':'#b4a88f';
    const spacing=style==='mall'?3.2:2;
    for(let x=-w/2+spacing;x<w/2-.3;x+=spacing)floor(x,0,.018,d-.18,.005,grout,{order:185});
    for(let z=-d/2+spacing;z<d/2-.3;z+=spacing)floor(0,z,w-.18,.018,.005,grout,{order:185});
    return [-w/2+.3,w/2-.3,-d/2+.3,d/2-.3];
  }
  function ceilingStrip(x,z,w,d,h){
    box(x,h-.09,z,w+.11,.13,d+.11,'#a3a8a0');box(x,h-.17,z,w,.035,d,'#fff1d4',lit);
  }
  function glazing(x,z,w,h,side){
    if(side==='left'){plaque(x,h*.55+.38,z,w,h,panorama,{side});for(let s=-w/2;s<=w/2+.01;s+=w/3)box(x+.03,h*.55+.38,z+s,.09,h+.07,.065,'#b4aaa0');}
    else{plaque(x,h*.55+.38,z,w,h,panorama);for(let s=-w/2;s<=w/2+.01;s+=w/3)box(x+s,h*.55+.38,z+.03,.06,h+.07,.09,'#b4aaa0');}
  }
  function seat(x,z,count=3,material='#719495',facing=1){
    const w=count*.8;box(x,.27,z,w*.91,.10,.23,'#655e55');
    for(const sx of [-1,1])box(x+sx*w*.35,.16,z,.10,.32,.42,'#7e7d70');
    for(let i=0;i<count;i++){
      const a=x+(i-(count-1)/2)*.8;box(a,.47,z,.69,.12,.64,material);box(a,.77,z-.26*facing,.69,.55,.10,material);
    }block(x,z,w,.65);
  }
  function desk(x,z,w=4,col='#618884'){
    solid(x,z,w,.95,1.00,col);box(x,1.03,z,w+.14,.11,1.08,'#d7c7a8');box(x,.23,z+.485,w-.2,.15,.035,'#8d8269');
    box(x+w*.23,1.27,z,.56,.33,.10,'#3f4b4d');box(x+w*.23,1.26,z+.053,.46,.23,.012,'#92aeac');box(x+w*.23,1.10,z,.10,.16,.13,'#6c7776');
  }
  function shelf(x,z,w,h,kind,side=false,both=false){
    if(!products.has(kind))products.set(kind,goodsTexture(atlas,kind));
    const depth=.92;
    solid(x,z,side?depth:w,side?w:depth,h,kind==='books'?wood:'#696f66');
    box(x,h+.03,z,side?depth+.11:w+.12,.10,side?w+.12:depth+.11,'#b8a484');
    if(side)plaque(x+depth*.51,h*.50,z,w-.13,h-.1,products.get(kind),{side:'left'});
    else plaque(x,h*.50,z+depth*.51,w-.13,h-.10,products.get(kind));
    if(both){
      if(side)plaque(x-depth*.51,h*.50,z,w-.13,h-.10,products.get(kind),{side:'right'});
      else plaque(x,h*.50,z-depth*.51,w-.13,h-.10,products.get(kind),{side:'back'});
    }
  }
  function node(x,z,label,message,action,zone,focus){
    g.node(x,z,1.25,'service',label);Object.assign(g.nodes.at(-1),{message,action,zone,focus:focus||{x,z:z-2,y:1.42}});
  }
  function actor(x,z,color,pose='talk',yaw=Math.PI,path=null,role='local'){
    const person={x,z,color,pose,officer:role==='officer',role},mesh=actorGeometry(person,false);
    const pts=mesh.vertices.map(()=>[0,0,0]),first=g.faces.length;
    const xf=(v,a,ox,oz,pt)=>{pt[0]=ox+Math.cos(a)*v[0]-Math.sin(a)*v[2];pt[1]=v[1];pt[2]=oz+Math.sin(a)*v[0]+Math.cos(a)*v[2];};
    mesh.vertices.forEach((v,i)=>xf(v,yaw,x,z,pts[i]));
    for(const f of mesh.faces)face(f.ids.map(i=>pts[i]),f.color);
    const batch=g.faces.slice(first);
    let last=-10;
    anim.push((t,p)=>{
      const wave=path?Math.sin(t*path.rate+(path.phase||0)):0,ox=x+(path?.dx||0)*wave,oz=z+(path?.dz||0)*wave;
      if(p&&Math.hypot(ox-p.x,oz-p.z)>65)return;
      if(t-last<(p&&Math.hypot(ox-p.x,oz-p.z)>22?.25:.095))return;
      last=t;const going=path?Math.cos(t*path.rate+(path.phase||0)):0,a=path?Math.atan2(path.dx,-path.dz)+(going<0?Math.PI:0):yaw;
      person.walk=path?t*6:0;const m=actorMovement(person,t);
      mesh.vertices.forEach((v,i)=>xf(articulatePoint(v,m,mesh.headZ),a,ox,oz,pts[i]));
      for(const f of batch){
        for(let i=0;i<3;i++)f.ctr[i]=f.pts.reduce((sum,v)=>sum+v[i],0)/f.pts.length;
      }
    });
  }
  return {g,atlas,anim,panorama,sign,solid,stripes,enclosure,ceilingStrip,glazing,seat,desk,shelf,node,actor,
    finish(bounds,spawn,visitOrder){
      const rank=new Map(visitOrder?.map((zone,i)=>[zone,i]));
      const tour=g.nodes.slice().sort((a,b)=>(rank.get(a.zone)??Infinity)-(rank.get(b.zone)??Infinity));
      return {...g,club:false,bounds,spawn,tour,panorama,animate(t,p){for(const f of anim)f(t,p)}};
    }};
}
export {lit,shell,sand,wood,walnut,white,tau};
