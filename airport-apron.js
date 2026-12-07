import {shellWall} from './world-campus-exterior.js';

const steel='#637e88',ivory='#d7dfd8',ink='#294b5a',gold='#dbab62',apron='#a5a8a1';
export const apronParcel={l:-49,r:49,n:36,s:158};

function aircraft(f,u,v,a,scale,livery){
  const c=Math.cos(a),s=Math.sin(a);
  const at=([x,y,z])=>[u+(c*x-s*z)*scale,y*scale,v+(s*x+c*z)*scale];
  const face=(points,color)=>f.face(points.map(at),color);
  const rings=[[-11.8,.10,2.05],[-11.15,.64,2.12],[-9.55,1.14,2.30],[-7.95,1.24,2.38],[5.45,1.24,2.38],[8.80,.86,2.54],[11.2,.21,2.98]];
  const vertex=([z,r,h],i)=>[Math.cos(i*Math.PI/5)*r,h+Math.sin(i*Math.PI/5)*r,z];
  for(let j=1;j<rings.length;j++)for(let i=0;i<10;i++){
    const pts=[vertex(rings[j-1],i),vertex(rings[j],i),vertex(rings[j],i+1),vertex(rings[j-1],i+1)];
    face(pts,i>4?'#a9b8b9':ivory);
  }
  for(const side of [-1,1]){
    const mir=points=>points.map(([x,y,z])=>[x*side,y,z]);
    face(mir([[1.14,2.14,-3.58],[8.98,1.80,2.92],[8.41,1.72,3.93],[1.03,2.03,.79]]),'#a9b8bd');
    face(mir([[8.97,1.80,2.92],[9.22,2.60,3.55],[8.43,1.72,3.93]]),livery);
    // A second livery band on the rear fuselage turns toward the fin.
    face(mir([[1.20,2.45,3.88],[1.18,2.63,5.43],[.96,2.76,7.32],[1.04,2.58,7.1]]),livery);
    face(mir([[.59,2.75,7.44],[4.11,2.61,9.67],[3.97,2.59,10.56],[.39,2.74,9.19]]),'#a7b7b8');
    face(mir([[.43,2.86,-10.42],[.83,2.79,-9.91],[1.06,2.59,-8.82],[.81,2.9,-9.41]]),'#355364');
    for(let j=0;j<14;j++){
      const z=-7.47+j*.89;
      face(mir([[1.16,2.70,z],[1.16,2.70,z+.30],[1.09,2.94,z+.31],[1.09,2.94,z]]),'#466978');
    }
    face(mir([[1.19,2.40,-7.5],[1.19,2.40,5.42],[1.20,2.56,5.42],[1.20,2.56,-7.5]]),livery);
    // Engine nacelle with a separate intake and visible fan hub.
    for(let i=0;i<9;i++){
      const pt=(j,z,r)=>[3.38*side+Math.cos(j/9*Math.PI*2)*r,1.24+Math.sin(j/9*Math.PI*2)*r,z];
      face([pt(i,-2.67,.52),pt(i+1,-2.67,.52),pt(i+1,-.75,.42),pt(i,-.75,.42)],ivory);
      face([pt(i,-2.676,.48),pt(i+1,-2.676,.48),[3.38*side,1.24,-2.68]],'#40515a');
    }
    for(const z of [-7,1.09]){
      const l=z<0?.27:1.10,loc=at([l*side,.45,z]);
      f.box(loc[0],loc[1],loc[2],.33*scale,.81*scale,.35*scale,'#44545a');
    }
  }
  face([[0,3.17,6.74],[0,6.33,9.70],[0,6.38,10.9],[0,3.07,10.62]],livery);
  for(const side of [-1,1]){
    const x=side*.058;
    face([[x,4.02,8.44],[x,4.71,8.83],[x,5.35,10.60],[x,4.79,10.62]],'#eddfb7');
  }
  face([[.05,3.11,10.65],[.05,6.38,10.9],[.05,6.33,9.7],[.05,3.17,6.74]],livery);
  f.block(u,v,Math.abs(c)*2.5*scale+Math.abs(s)*22*scale,Math.abs(s)*2.5*scale+Math.abs(c)*22*scale,3.4*scale);
}
function paintedStand(f,u,v,side){
  f.floor(u,v,18,19,apron,.078);
  f.floor(u,v,13,.13,gold,.105);f.floor(u-side*5.6,v, .15,4.1,gold,.11);
  for(const z of [-6.2,6.2])for(let i=0;i<4;i++)f.floor(u-5.2+i*2.7,v+z,1.19,.09,'#f2e4bc',.104);
}
function tug(f,u,v){
  f.box(u,.60,v,1.5,.86,2.42,'#ce9b57');f.box(u,1.04,v+.63,1.34,.70,.83,'#e9cd91');
  for(let i=0;i<3;i++){
    const z=v-2.9-i*2.1;
    f.box(u,.52,z,1.37,.19,1.59,steel);f.box(u,.89,z,.97,.60,1.15,['#9f8472','#69878a','#bd9676'][i]);f.box(u,.36,z+1.0,.09,.09,.54,steel);
  }
  for(const z of [v-.68,v+.72,v-2.9,v-5,v-7.1])for(const side of [-1,1])f.box(u+side*.66,.33,z,.22,.50,.42,'#404f50');
}
function serviceOverpass(f,v){
  // The terminal passage runs beneath a transverse apron service road.
  const half=2.6,height=4.28,segments=[[-29,.12],[-7.5,height],[7.5,height],[29,.12]];
  for(let i=1;i<segments.length;i++){
    const [x0,y0]=segments[i-1],[x1,y1]=segments[i];
    const surface=(a,b,lift,color)=>f.face([[x0,y0+lift,v+a],[x0,y0+lift,v+b],[x1,y1+lift,v+b],[x1,y1+lift,v+a]],color);
    surface(-half,half,0,'#696f6e');
    for(const side of [-1,1]){
      const edge=v+side*half,base=i===2?height-.25:.11;
      f.face([[x0,base,edge],[x1,base,edge],[x1,y1+.22,edge],[x0,y0+.22,edge]],'#96a5a1');
      surface(side*(half-.31),side*(half-.22),.012,'#ece2bf');
    }
  }
  for(const x of [-29.5,29.5])f.floor(x,v,1.5,5.3,apron,.114);
}
export function airportFrontage(f,site){
  const {fore:v,w}=site;
  f.floor(0,v-4.9,w+.9,7.2,'#c9c6b7',.112);
  f.box(0,4.38,v-2.75,w+.4,.24,5.63,'#758c8f');
  for(const x of [-16,-8,8,16]){
    f.pipe(x,2.14,v-5.28,.15,.13,4.28,steel,8);f.pole(x,v-5.28,.16,4.28);
    f.box(x,4.19,v-3.50,3.64,.07,.38,'#f2e1ac',4);
  }
  f.sign(0,5.35,v-.46,'VICE CITY INTERNATIONAL',19.9,1.17,ink,'#faebc3',true);
  f.sign(-10.4,4.43,v-5.70,'ARRIVALS',6.31,.71,ink,'#f2e4bc',true);
  f.sign(9.90,4.43,v-5.70,'DEPARTURES',7.3,.71,ink,'#f2e4bc',true);
  f.floor(0,4.6,33,7.4,'#8a8e8a',.087);
  const stalls=[];
  for(const u of [-14,-10.6,-7.2,7.2,10.6,14]){
    const kind=u===-7.2?'accessible':u>0?'taxi':'visitor',v=4.55;
    for(const side of [-1,1])f.floor(u+side*1.47,v,.09,4.85,'#f2e6c4',.113);
    f.floor(u,v+2.40,3,.10,'#f2e6c4',.113);
    if(kind==='accessible')for(let i=0;i<5;i++)f.floor(u+.65,v-1.45+i*.58,.48,.12,'#b8dde3',.119);
    stalls.push({id:site.id+'-curb-'+stalls.length,...f.at(u,v,site.a+Math.PI),kind,occupied:kind==='taxi'?u===10.6:kind==='visitor'});
  }
  site.parkingBays=stalls;
  const l=apronParcel;f.floor((l.r+l.l)/2,(l.n+l.s)/2,l.r-l.l,l.s-l.n,apron,.065);
  const wings=site.footprints.filter(p=>p.id.startsWith('concourse'));
  for(const [j,room] of wings.entries())for(const side of [-1,1]){
    const u=side*38.2,v=room.cv;
    paintedStand(f,u,v,side);aircraft(f,u,v,0,.85,(j+(side>0?1:0))%2?'#498586':'#b36945');
    f.box(side*31.8,2.08,v-5.57,9.94,2.03,1.91,'#8da4a4');
    f.box(side*31.8,2.85,v-5.57,10,.15,2.05,'#b2bdb6');f.block(side*31.8,v-5.57,9.9,1.92,3.0);
    tug(f,side*33.7,v+5.8);
  }
  serviceOverpass(f,site.sectionsById.get('transfer').cv);
  const bridge=site.footprints.at(-1);
  aircraft(f,-6.2,bridge.cv+bridge.d/2+1.53,-Math.PI/2,1.11,'#ac6c46');
  // The control tower carries a red marker light above the stands.
  const u=-42,t=45;
  f.pipe(u,6,t,1.55,1.38,12.0,'#b6c2bc',10);f.pipe(u,12.53,t,2.05,3.1,1.07,steel,10);
  f.pipe(u,14.04,t,3.1,3.48,2.01,'#658d9c',10);f.pipe(u,15.22,t,3.60,3.46,.35,ink,10);
  f.pipe(u,16.43,t,.065,.04,2.14,steel,6);f.pipe(u,17.56,t,.20,.12,.17,'#ff9978',8,4);
  f.block(u,t,3.14,3.14,16);
}

export function drawTerminalWing(f,lot){
  const section=lot.sections[0],{u,v,w,d}=lot;
  const glass=section.id.startsWith('concourse')||section.id==='boarding';
  const height=section.id==='transfer'?3.75:section.id==='boarding'?3.91:section.id==='checkpoint'?5.17:6.37;
  for(const [side,edge] of [['front',v-d/2],['back',v+d/2]])shellWall(f,side,u,edge,w,height,section.openings,ivory,steel);
  for(const side of [-1,1]){
    const x=u+side*w/2;
    if(!glass){shellWall(f,side<0?'left':'right',v,x,d,height,[],ivory,steel);continue}
    f.box(x,.39,v,.18,.78,d,steel);f.box(x,height-.22,v,.19,.45,d,steel);f.block(x,v,.23,d,height);
    for(let z=-d/2;z<=d/2;z+=3)f.box(x,height*.5,v+z,.21,height,.13,steel);
  }
  f.box(u,height+.12,v,w+.27,.22,d+.24,'#b7c1ba');
  if(section.id.startsWith('concourse'))f.sign(u,height-.7,v-d/2-.15,section.name.toUpperCase(),11.3,.91,ink,'#f0e2bd',true);
}
