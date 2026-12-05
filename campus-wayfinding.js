import {frame} from './campus-fixtures.js';

function directory(atlas,def,venue,tone){
  return atlas(320,494,(c,w,h)=>{
    c.fillStyle='#ede4ce';c.fillRect(0,0,w,h);c.fillStyle=tone;c.fillRect(0,0,w,93);
    c.fillStyle='#f4e9cd';c.font='600 14px system-ui';c.fillText(venue.name.toUpperCase(),15,24,w-30);
    c.font='600 29px Georgia';c.fillText(def.name,15,60,w-30);
    c.font='600 12px system-ui';c.fillText('DIRECTORY    /    LEVEL 0'+def.level,16,81);
    c.fillStyle='#d4ceba';c.fillRect(13,103,294,150);c.fillStyle='#9a9e8e';c.fillRect(40,124,240,106);
    c.fillStyle='#efe6cc';c.fillRect(55,136,210,82);c.fillStyle='#b3bca6';c.fillRect(64,145,192,63);
    c.fillStyle=tone;c.fillRect(65,165,191,8);c.fillRect(149,145,7,63);c.fillStyle='#9fb1a0';c.fillRect(126,152,55,33);
    const marks=[[32,191],[32,147],[96,117],[197,117],[266,146],[266,192],[198,221],[100,221]];
    c.textAlign='center';c.textBaseline='middle';c.font='700 11px system-ui';
    marks.forEach(([x,y],i)=>{c.fillStyle=tone;c.fillRect(x,y,25,12);c.fillStyle='#f4dfb6';c.fillText(String(i+1),x+12,y+7);});
    c.fillStyle='#b96653';c.beginPath();c.arc(52,218,6.6,0,Math.PI*2);c.fill();
    c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle='#435354';c.font='600 14px system-ui';c.fillText('PUBLIC ENTRANCES',15,274);
    def.rooms.forEach((s,i)=>{const name=s.split(':')[0],y=298+i*23;
      c.fillStyle=tone;c.fillRect(15,y-13,21,16);c.fillStyle='#f3e9cf';c.font='700 11px system-ui';c.fillText(String(i+1).padStart(2,'0'),19,y-1);
      c.fillStyle='#3f5251';c.font='16px Georgia';c.fillText(name,46,y,250);});
    c.fillStyle=tone;c.fillRect(0,470,w,24);c.fillStyle='#eadabb';c.font='600 11px system-ui';c.fillText('CENTRAL COURT   •   PUBLIC LIFTS   •   PROMENADE',15,487);
  });
}
function wheelchair(f,x,z){
  f.box(x,.47,z,.58,.12,.59,'#546c74');f.box(x,.80,z+.24,.56,.63,.10,'#496775');
  for(const s of [-1,1]){
    const u=x+s*.41;
    // Full tire rings and handrims rotate in the plane of a chair wheel.
    for(let i=0;i<12;i++){
      const a=Math.PI*i/6,b=a+Math.PI/6;
      const vertex=(r,t)=>{const p=f.point(u,z+r*Math.cos(t));return [p.x,.47+r*Math.sin(t),p.z];};
      f.g.face([vertex(.45,a),vertex(.45,b),vertex(.37,b),vertex(.37,a)],'#4a575a');
      if(i%2===0)f.g.face([vertex(.035,a),vertex(.37,a),vertex(.37,a+.047)],'#b3b9b2');
    }
    f.box(u-s*.04,.72,z-.02,.09,.10,.50,'#8d9c9d');f.box(u-s*.06,.30,z-.41,.07,.48,.12,'#a3adab');
    f.box(u-s*.09,.10,z-.54,.20,.055,.24,'#65777a');
  }
  f.block(x,z,.95,1.02);
}
function entryAmenity(k,f,venue,color){
  const x=4.52,z=1.5;
  if(venue.type==='mall'){
    f.solid(x,z,2.5,1.14,.91,'#b08c6c');f.box(x,.98,z,2.77,.12,1.34,'#dec398');
    for(const s of [-1,1])f.box(x+s*1.08,1.64,z+.36,.07,1.59,.07,'#9b805b');
    for(let i=-2;i<=2;i++)f.box(x+i*.54,2.42,z+.01,.54,.13,1.77,i%2?'#ad796c':'#d9c8a0');
    for(const s of [-1,0,1]){f.tube(x+s*.69,1.05,z,.19,.28,'#b18a62',8);f.tube(x+s*.69,1.33,z,.22,.23,s?'#c99480':'#9ab494',7);}
    f.sign(x,.62,z-.59,2.13,.43,'Flower cart','',color);
  }else if(venue.type==='hospital'){
    wheelchair(f,x-.28,z+.08);wheelchair(f,x+1.0,z+.37);
    f.solid(x-1.62,z+.09,.68,.61,1.04,'#809e98');f.box(x-1.62,1.30,z+.08,.81,.70,.10,'#577478');
    f.sign(x-1.62,1.32,z+.015,.73,.52,'Check-in','PATIENT SERVICES',color);
  }else{
    f.solid(x,z,2.45,.89,.92,'#8a8b76');f.box(x,.98,z,2.6,.10,1.0,'#c6b393');
    f.box(x,1.51,z+.35,2.33,.96,.18,'#626f70');f.sign(x,1.52,z+.23,2.18,.83,'Public notices','VISITOR SERVICES',color);
    for(let i=-2;i<=2;i++)f.box(x+i*.39,1.07,z-.17,.31,.06,.32,i%2?'#e3d7af':'#b7c8bb');
  }
  const a=f.point(x+.33,z+1.03);k.actor(a.x,a.z,venue.type==='hospital'?'#719b9e':venue.type==='police'?'#50677b':'#b18572','watch',Math.PI,null,venue.type==='police'?'officer':'local');
}
function floorMaterial(atlas,base,seed){
  return atlas(256,160,(c,w,h)=>{
    c.fillStyle=base;c.fillRect(0,0,w,h);
    let rand=(seed+18)*317;const r=()=>{rand=(Math.imul(rand,1664525)+1013904223)>>>0;return rand/4294967296;};
    for(let i=0;i<650;i++){c.fillStyle=i%3===0?'#f0e8d4':'#817d6e';c.globalAlpha=.14+r()*.19;const x=r()*w,y=r()*h;c.fillRect(x,y,.8+r()*1.9,.7+r()*1.4);}
    c.globalAlpha=.36;c.fillStyle='#8b8a7c';for(const x of [0,64,128,192])c.fillRect(x,0,1,h);for(const y of [0,80])c.fillRect(0,y,w,1);c.globalAlpha=1;
  });
}
export function furnishPromenade(k,tex,venue,def,sides,w,h,seed,tone,base){
  const {g,atlas}=k,map=directory(atlas,def,venue,tone),tile=floorMaterial(atlas,base,seed);
  const intro=frame(g,tex,{x:-w+1.9,z:h-11.9}),reveal=venue.type==='mall'?'PROMENADE':venue.type==='hospital'?'PATIENT SERVICES':'PUBLIC SERVICES';
  // The main directory sits on the far side of the landing with legible text in the arrival view.
  intro.solid(0,0,1.58,.43,.23,'#9b917d');intro.box(0,1.45,0,1.39,2.58,.31,tone);intro.block(0,0,1.48,.43);
  intro.mark(0,1.43,-.172,1.28,2.11,map);intro.box(0,2.82,0,1.49,.10,.41,'#caaa78');
  entryAmenity(k,intro,venue,tone);
  const visitor=intro.point(-.9,-2.6);k.actor(visitor.x,visitor.z,'#a4826c','watch',-.18);
  const passenger=intro.point(6.8,-3.6);k.actor(passenger.x,passenger.z,'#81958d','idle',0,{dx:.35,dz:2.3,rate:.18,phase:seed});
  for(const side of sides){
    if(!side.count)continue;
    const f=frame(g,tex,side.a,side.dx,side.dz),count=Math.ceil(side.len/6.5),len=side.len/count;
    for(let i=0;i<count;i++){
      const u=(i+.5)*len;
      // The tile is a repeatable world-scale material. Four grout lines represent real individual slabs.
      for(const [a,b] of [[-3.00,3.00],[-7.65,-3.45],[3.45,6.87]]){
        const xy=[[u-len*.5,a],[u+len*.5,a],[u+len*.5,b],[u-len*.5,b]].map(([q,r])=>{const p=f.point(q,r);return [p.x,.031,p.z]});
        g.face(xy,base,{tex:tile,uv:[[0,0],[1,0],[1,1],[0,1]],emit:true,order:105});
      }
      if((i+seed)%4===1&&i>0&&i<count-1){
        // Suspended banners form visible landmarks across each promenade.
        const z=-7.34,ht=3.55;
        f.box(u,ht+1.22,z,.13,2.58,.13,'#a29880');f.box(u,ht,z,1.44,1.83,.11,tone);
        f.sign(u,ht,z-.066,1.31,1.68,'0'+def.level,reveal,tone);
        f.box(u,ht+.89,z,1.56,.10,.19,'#c8b38b');
      }
      if(i%3===1){
        f.box(u,5.24,0,.15,.20,12.9,'#b3a894');f.box(u,5.09,-.8,.13,.06,5.55,'#fff0c9',{emit:true});
      }
    }
  }
  for(const [x,z,yaw] of [[-w+2,-h+3,0],[w-6,h-1,Math.PI],[5,-h+5,Math.PI]]){
    const f=frame(g,tex,{x,z},Math.cos(yaw),0);
    f.solid(0,0,.46,.49,1.06,'#898976');f.box(0,1.47,0,1.51,.91,.17,tone);
    f.sign(0,1.48,-.10,1.41,.79,def.landmark.replace(/^The /,''),'CENTRAL COURT',tone);
  }
  // A framed hanging board faces the new arrival near the nearest branch of the axial walk.
  const board=frame(g,tex,{x:-w+1.15,z:h-20.2});
  board.box(0,3.63,0,5.03,.78,.20,tone);board.sign(0,3.64,-.115,4.91,.67,def.rooms[0].split(':')[0]+'  ↑',def.rooms[1].split(':')[0]+'    •    COURT',tone);
  for(const s of [-1,1])board.box(s*1.86,4.72,0,.05,1.48,.055,'#b3a289');
  // Leave the directional entrance, shop doors and the center crosswalk clear at walking height.
}
