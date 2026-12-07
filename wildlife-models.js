import {regionalSpecies} from './wildlife-species.js';
// Local Z is the animal's nose. Parts share pivoted vertices so that a stride,
// fin stroke or tentacle wave moves the silhouette as well as the body.
const tau=2*Math.PI;
const half=Math.PI/2;
function sculpt(){
  const verts=[],faces=[],joints=[];
  const joint=(origin,move)=>{joints.push({origin,move});return joints.length-1};
  const vertex=(p,b)=>{verts.push({p,b});return verts.length-1};
  function polygon(points,colour,b=-1){faces.push({ids:points.map(p=>vertex(p,b)),colour});}
  function rings(rows,colour,b=-1){
    const bands=rows.map(row=>row.map(p=>vertex(p,b))),n=bands[0].length;
    faces.push({ids:bands[0],colour});
    for(let j=0;j<bands.length-1;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n;
      faces.push({ids:[bands[j][i],bands[j+1][i],bands[j+1][k],bands[j][k]],colour});
    }
    faces.push({ids:bands.at(-1).slice().reverse(),colour});
  }
  function ell(x,y,z,w,h,d,colour,b=-1,n=7){
    const rows=[[-.95,.29],[-.52,.85],[.18,.99],[.76,.61],[.99,.12]].map(([v,r])=>
      Array.from({length:n},(_,i)=>{const a=tau*i/n;return [x+w*Math.cos(a)*r,y+h*Math.sin(a)*r,z+d*v]}));
    rings(rows,colour,b);
  }
  function limb(A,B,r1,r2,col,b=-1,n=5){
    const delta=B.map((v,i)=>v-A[i]),len=Math.hypot(...delta)||1,unit=delta.map(v=>v/len);
    let u=Math.abs(unit[1])>.92?[1,0,0]:[-unit[2],0,unit[0]];
    const ul=Math.hypot(...u);u=u.map(v=>v/ul);
    const v=[unit[1]*u[2]-unit[2]*u[1],unit[2]*u[0]-unit[0]*u[2],unit[0]*u[1]-unit[1]*u[0]];
    rings([[A,r1],[B,r2]].map(([O,r])=>Array.from({length:n},(_,i)=>O.map((p,j)=>p+r*(u[j]*Math.cos(i*tau/n)+v[j]*Math.sin(i*tau/n))))),col,b);
  }
  return {verts,faces,joints,joint,ell,limb,poly:polygon};
}
const eyes=(m,w,y,z,b=-1,size=.055)=>{
  for(const s of [-1,1])m.ell(s*w,y,z,size,size,size*.93,'#211e25',b,5);
};
function foot(m,x,y,z,len,thick,col,hoof,phase){
  const b=m.joint([x,y,z],(t,stride)=>[.29*stride*Math.sin(t*2.25+phase),0,0]);
  const mid=[x,y-len*.48,z+.04],low=[x,y-len+.10,z-.07];
  m.limb([x,y,z],mid,thick,thick*.68,col,b);m.limb(mid,low,thick*.68,thick*.43,col,b);
  m.limb(low,[x,.06,z+.015],thick*.49,thick*.61,hoof,b);
}
function giraffe(m){
  const gold='#e4b360',patch='#98592d',hoof='#4f4130';
  m.ell(0,2.00,0,.49,.62,1.11,gold);
  for(const s of [-1,1])for(const r of [-1,1])foot(m,s*.29,1.93,r*.67,1.92,.15,gold,hoof,(s*r>0?Math.PI:0));
  const b=m.joint([0,2.17,.61],t=>[.065*Math.sin(t*.8),.12*Math.sin(t*.38),0]);
  m.limb([0,2.21,.58],[0,4.24,1.31],.33,.20,gold,b,7);
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){const y=2.44+i*.43,z=.70+i*.145,w=.272-i*.022;
      m.poly([[s*w,y,z-.10],[s*w*.95,y+.19,z-.065],[s*(w+.01),y+.19,z+.11],[s*(w+.02),y+.018,z+.13]],patch,b);}
    for(let i=0;i<6;i++){const z=-.66+(i%3)*.55,y=1.79+Math.floor(i/3)*.42,w=(i%3===1?.48:.41);
      m.poly([[s*w,y,z-.13],[s*w,y+.22,z-.07],[s*w,y+.19,z+.15],[s*w,y,z+.18]],patch);}
    m.limb([s*.11,4.31,1.27],[s*.13,4.63,1.25],.045,.061,patch,b);
    m.poly([[s*.12,4.30,1.23],[s*.51,4.48,1.16],[s*.39,4.21,1.18]],gold,b);
  }
  m.ell(0,4.22,1.52,.22,.21,.40,gold,b);m.ell(0,4.12,1.84,.17,.12,.19,'#ad8054',b);
  eyes(m,.205,4.25,1.51,b);m.limb([0,2.12,-.95],[.08,1.35,-1.16],.047,.035,gold);m.ell(.08,1.31,-1.17,.08,.14,.07,hoof);
}
function elephant(m){
  const grey='#909794',light='#aab1ac';
  m.ell(0,1.64,-.05,.80,.86,1.48,grey,-1,8);
  for(const s of [-1,1])for(const r of [-1,1])foot(m,s*.46,1.56,r*.83,1.54,.29,grey,'#767e7c',(s*r>0?Math.PI:0));
  m.ell(0,1.98,1.02,.64,.64,.62,grey);
  for(const s of [-1,1]){const b=m.joint([s*.37,2.29,1.0],t=>[0,s*.23*Math.sin(t*1.4),0]);
    m.poly([[s*.31,2.40,1.27],[s*.90,2.43,1.05],[s*1.08,2.06,.85],[s*.88,1.61,.91],[s*.61,1.53,1.10],[s*.38,1.84,1.31]],light,b);
    m.limb([s*.31,1.76,1.29],[s*.34,1.46,1.82],.084,.047,'#e5d7b0');
    m.limb([s*.34,1.46,1.82],[s*.32,1.55,2.09],.047,.008,'#f1e6c6');}
  eyes(m,.48,2.13,1.43,-1,.068);
  const b=m.joint([0,2.14,1.38],t=>[.13*Math.sin(t*.8),0,.13*Math.sin(t*1.1)]);
  const pipe=[[0,2.11,1.34],[0,1.74,1.62],[0,1.18,1.69],[.04,.73,1.79],[.14,.68,2.00],[.17,.83,2.10]];
  for(let i=0;i<pipe.length-1;i++)m.limb(pipe[i],pipe[i+1],.26-i*.041,.22-i*.039,grey,b,7);
  m.limb([0,1.85,-1.33],[.11,.81,-1.47],.048,.028,grey);
}
function flamingo(m){
  const pink='#ef9d8a',dark='#453e45';
  m.ell(0,1.12,0,.22,.26,.49,pink);
  for(const s of [-1,1]){
    m.poly([[s*.16,1.28,.17],[s*.24,1.18,-.05],[s*.13,1.09,-.62]],'#cf6f6d');
    const p=m.joint([s*.065,.98,.03],t=>[.085*Math.sin(t*1.8+s),0,0]);
    m.limb([s*.065,1,.06],[s*.075,.50,.03],.026,.022,'#906963',p,4);
    m.limb([s*.075,.50,.03],[s*.09,.07,.10],.021,.018,'#906963',p,4);}
  const b=m.joint([0,1.18,.28],t=>[.18*Math.sin(t*.83),.20*Math.sin(t*.55),0]);
  const n=[[0,1.18,.29],[0,1.51,.62],[0,1.75,.53],[0,1.91,.38],[0,2.02,.49]];
  for(let i=0;i<n.length-1;i++)m.limb(n[i],n[i+1],.078,.068,pink,b);
  m.ell(0,2,.53,.097,.098,.14,pink,b,6);m.limb([0,2.01,.61],[0,1.96,.78],.070,.068,'#f4d6bc',b);m.limb([0,1.96,.78],[0,1.83,.81],.069,.021,dark,b);eyes(m,.086,2.034,.589,b,.025);
}
function zebra(m){
  const ivory='#eae4ca',ink='#383d40';
  m.ell(0,1.13,0,.38,.44,.89,ivory);
  for(const s of [-1,1])for(const r of [-1,1])foot(m,s*.22,1.12,r*.56,1.10,.104,ivory,ink,s*r>0?0:Math.PI);
  const b=m.joint([0,1.40,.50],t=>[.14*Math.sin(t*.72),.14*Math.sin(t),0]);
  m.limb([0,1.30,.48],[0,1.93,.78],.23,.15,ivory,b);
  m.ell(0,1.84,.99,.16,.21,.34,ivory,b);m.ell(0,1.76,1.26,.14,.141,.16,ink,b);
  for(const s of [-1,1]){
    for(let i=0;i<7;i++){const z=-.62+i*.19,w=.25+.11*Math.sin((i+1)*Math.PI/8);
      m.poly([[s*w,1.34,z],[s*(w+.022),1.36,z+.09],[s*(w+.014),1.06,z+.17],[s*w,.925,z+.10]],ink);}
    m.poly([[s*.075,1.97,.79],[s*.16,2.23,.77],[s*.155,2.00,.87]],ivory,b);}
  m.poly([[0,1.42,.35],[0,2.11,.70],[0,1.99,.84]],ink,b);eyes(m,.14,1.92,1.02,b,.035);
}
function shellback(m,sea=false){
  const shell=sea?'#817b53':'#84724a',skin=sea?'#a3a975':'#aa965d';
  m.ell(0,sea?.11:.52,0,.66,.42,.91,shell,-1,8);
  for(let i=0;i<3;i++){const z=(i-1)*.39; m.poly([[-.18,sea?.48:.89,z],[-.09,sea?.51:.92,z-.17],[.13,sea?.51:.92,z-.16],[.20,sea?.48:.89,z+.04],[0,sea?.51:.92,z+.13]],'#a49160');}
  m.limb([0,sea?.14:.50,.64],[0,sea?.24:.61,1.08],.15,.12,skin);m.ell(0,sea?.25:.62,1.12,.17,.15,.22,skin);eyes(m,.138,sea?.30:.70,1.19,-1,.036);
  for(const s of [-1,1])for(const r of [-1,1]){
    const b=m.joint([s*.42,sea?.06:.37,r*.47],t=>[.15*Math.sin(t+r),0,sea?s*.45*Math.sin(t*1.38):0]);
    if(sea){m.poly([[s*.35,.04,r*.32],[s*.76,.005,r*.61],[s*(r>0?1.22:.92),-.12,r*.13],[s*.61,-.06,r*.23]],skin,b);}
    else m.limb([s*.42,.43,r*.47],[s*.64,.055,r*.54],.15,.12,skin,b);}
}
function gator(m){
  const green='#647355',scute='#86906a';
  m.ell(0,.24,-.06,.42,.25,1.02,green);
  m.ell(0,.24,.84,.31,.18,.65,green);m.ell(0,.22,1.48,.23,.105,.42,green);eyes(m,.20,.38,1.04,-1,.05);
  for(let i=0;i<6;i++)for(const s of [-1,1]){const z=-.67+i*.22;m.poly([[s*.19,.43,z-.11],[s*.14,.57,z],[s*.18,.45,z+.10]],scute);}
  const b=m.joint([0,.26,-.72],t=>[0,.20*Math.sin(t*.9),0]);m.limb([0,.23,-.69],[.11,.19,-1.49],.29,.15,green,b);m.limb([.11,.19,-1.49],[.25,.14,-2.12],.15,.025,green,b);
  for(const s of [-1,1])for(const r of [-1,1]){m.limb([s*.25,.28,r*.46],[s*.57,.16,r*.70],.105,.09,green);m.limb([s*.57,.16,r*.70],[s*.68,.06,r*.50],.09,.053,green);}
}
function fish(m,shark=false){
  const back=shark?'#627e89':'#ed9447',belly=shark?'#d1d8ca':'#efbf6d';
  m.ell(0,0,0,shark?.39:.22,shark?.38:.32,shark?1.48:.53,back,-1,8);
  for(const face of m.faces){
    const avgY=face.ids.reduce((sum,i)=>sum+m.verts[i].p[1],0)/face.ids.length;
    if(avgY<-.10)face.colour=belly;
  }
  m.poly([[0,.29,.24],[0,shark?.94:.54,-.29],[0,.20,-.48]],back);
  for(const s of [-1,1]){
    m.poly([[s*(shark?.33:.15),-.05,.39],[s*(shark?1.01:.43),-.19,-.28],[s*(shark?.29:.12),-.105,-.21]],belly);
    if(shark)for(let k=0;k<3;k++){
      const z=.39+k*.11,w=.38-k*.023;
      m.poly([[s*w,.13,z],[s*(w-.012),.15,z+.035],[s*(w+.01),-.09,z+.07],[s*(w+.018),-.12,z+.042]],'#4d6974');
    }
    if(!shark)for(const z of [-.11,.16])m.poly([[s*.168,.21,z-.055],[s*.216,.015,z-.03],[s*.167,-.20,z+.04],[s*.204,-.06,z+.07]],'#f5e4cd');}
  const at=shark?-1.11:-.41,b=m.joint([0,0,at],t=>[0,.38*Math.sin(t*(shark?2.1:3.4)),0]),fin=shark?-.94:-.29;
  m.poly([[0,.12,at],[0,shark?.80:.30,at+fin],[0,.04,at+fin*.67],[0,shark?-.43:-.27,at+fin*.87],[0,-.09,at]],back,b);eyes(m,shark?.26:.17,shark?.09:.06,shark?.94:.28,-1,shark?.058:.039);
}
function ray(m){
  const top='#637889',under='#a1b8b7';
  m.ell(0,.02,.02,.37,.14,.88,top);
  for(const s of [-1,1]){const b=m.joint([s*.17,0,.13],t=>[0,0,s*.36*Math.sin(t*1.39)]);
    m.poly([[s*.12,.12,.82],[s*.76,.02,.51],[s*1.56,-.05,.35],[s*1.29,-.03,-.03],[s*.47,.01,-.51],[s*.13,.08,-.68]],top,b);
    for(let j=0;j<3;j++)m.ell(s*(.52+j*.22),.06,.18+Math.sin(j*2)*.14,.025,.009,.039,under,b,4);}
  m.limb([0,0,-.70],[.095,-.05,-2.12],.069,.01,top);eyes(m,.19,.14,.48,-1,.04);
}
function jelly(m){
  const c='#d69bc0',b=m.joint([0,.04,0],t=>[.05*Math.sin(t),0,.06*Math.cos(t)]);
  m.ell(0,.23,0,.45,.29,.45,c,b,8);
  for(let i=0;i<8;i++){const a=i*tau/8,x=Math.sin(a)*.31,z=Math.cos(a)*.31;
    const leg=m.joint([x,.07,z],t=>[.18*Math.sin(t*1.5+a),0,.21*Math.cos(t*1.5+a)]);
    m.limb([x,.10,z],[x*.90,-.29,z*1.08],.037,.025,'#e3b7cd',leg,4);
    m.limb([x*.90,-.29,z*1.08],[x*.62,-.59-.18*(i%2),z*1.27],.026,.008,'#c19bb8',leg,4);}
}
function octopus(m){
  const terr='#b3664a';m.ell(0,.44,0,.42,.51,.42,terr);eyes(m,.29,.42,.30,-1,.071);
  for(let i=0;i<8;i++){const a=i*tau/8,pt=(r,h,turn)=>[r*Math.cos(a+turn),h,r*Math.sin(a+turn)],b=m.joint(pt(.22,.21,0),t=>[.08*Math.sin(t+i),.16*Math.sin(t*1.2+i),.08*Math.cos(t+i)]);
    m.limb(pt(.19,.22,0),pt(.56,.10,.13),.139,.106,terr,b);
    m.limb(pt(.56,.10,.13),pt(.89,.065,.31),.106,.056,terr,b);
    m.limb(pt(.89,.065,.31),pt(1.06,.19,.49),.055,.016,'#d69b79',b);}
}
const builders={...regionalSpecies(foot,eyes),giraffe,elephant,zebra,flamingo,gator,tortoise:m=>shellback(m),shark:m=>fish(m,true),reef:m=>fish(m),ray,jelly,octopus,turtle:m=>shellback(m,true)};
const meshes=new Map();
const swimmers=new Set(['shark','hammerhead','ray','reef','sardine','turtle','eel','penguin','otter']);
const bound=(n,limit)=>Math.max(-limit,Math.min(limit,n));

// Separate the shoal's route from each animal's own stroke. Root orientation
// follows the tangent, including when the keeper draws the group to the glass.
export function exhibitAnimalMotion(kind,site,t){
  const phase=site.phase||0,school=site.schoolPhase!==undefined,course=school?site.schoolPhase:phase;
  const rate=(site.speed||.16)*(school?1:.96+.10*Math.sin(phase+1.4));
  const pulse=.16*Math.sin(t*.62+course),u=t*rate+course+pulse;
  const du=rate+.0992*Math.cos(t*.62+course),rx=site.rx||0,rz=site.rz||0;
  const x=site.x+rx*Math.sin(u),z=site.z+rz*Math.cos(u);
  const vx=rx*Math.cos(u)*du+(site.cueVX||0),vz=-rz*Math.sin(u)*du+(site.cueVZ||0);
  const speed=Math.hypot(vx,vz),swimming=(site.bob||0)>0&&swimmers.has(kind);
  const depthRate=kind==='penguin'?.63:.41,depth=t*depthRate+phase;
  const y=(site.y||0)+(site.bob||0)*Math.sin(depth);
  const base=site.yaw??half;
  let yaw=rx&&rz?Math.atan2(vx,vz):base+.08*Math.sin(u);
  if(!rx&&!rz&&Number.isFinite(site.cueYaw)){
    const difference=site.cueYaw-yaw;
    yaw+=Math.atan2(Math.sin(difference),Math.cos(difference))*(site.attention||0);
  }
  const turn=rx&&rz?rx*rz*du/(rx*rx*Math.cos(u)**2+rz*rz*Math.sin(u)**2):0;
  const pitch=swimming?bound(-Math.atan2((site.bob||0)*depthRate*Math.cos(depth),Math.max(.20,speed)),.27)+(kind==='penguin'?1.02:0):0;
  const bank=swimming?bound(turn*.41,.34)+.043*Math.sin(t*.83+phase):0;
  const stride=Math.max(.06,Math.min(1.15,speed/(.60*(site.scale||1))));
  const beat=t*(.91+.12*Math.sin(phase*1.71))+phase+.17*Math.sin(t*.75+phase);
  return {x,y,z,yaw,pitch,bank,stride,beat};
}

export function keeperApproach(elapsed,index,duration){
  const t=elapsed-index*.085;
  if(t<0||t>=duration||!Number.isFinite(t))return {amount:0,velocity:0};
  const ending=t>duration-3.25,rate=ending?-1/3.25:1/(2+index*.045);
  const k=Math.min(1,ending?(duration-t)/3.25:t*rate);
  return {amount:k*k*(3-2*k),velocity:6*k*(1-k)*rate};
}
export function placeAnimal(g,kind,site){
  if(!meshes.has(kind)){const m=sculpt();builders[kind](m);meshes.set(kind,m);}
  const m=meshes.get(kind),points=m.verts.map(()=>[0,0,0]),records=[],scale=site.scale||1;
  function update(t,eye){
    if(eye&&Math.hypot(eye.x-site.x,eye.z-site.z)>43)return;
    const {x,y,z,yaw,pitch,bank,stride,beat}=exhibitAnimalMotion(kind,site,t);
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cb=Math.cos(bank),sb=Math.sin(bank),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const tr=m.joints.map(j=>{const q=j.move(beat,stride);return [Math.cos(q[0]),Math.sin(q[0]),Math.cos(q[1]),Math.sin(q[1]),Math.cos(q[2]),Math.sin(q[2])];});
    for(let i=0;i<points.length;i++){
      const {p,b}=m.verts[i];let [px,py,pz]=p;
      if(b>=0){const [ox,oy,oz]=m.joints[b].origin,[cx,sx,cy,sy,cz,sz]=tr[b];
        const a=px-ox,d=py-oy,c=pz-oz,dy=d*cx-c*sx,dz=d*sx+c*cx,xx=a*cy+dz*sy;
        px=ox+xx*cz-dy*sz;py=oy+xx*sz+dy*cz;pz=oz+dz*cy-a*sy;}
      const xx=px*cb-py*sb,up=px*sb+py*cb,yy=up*cp-pz*sp,zz=up*sp+pz*cp;
      const q=points[i];q[0]=x+(cy*xx+sy*zz)*scale;q[1]=y+yy*scale;q[2]=z+(cy*zz-sy*xx)*scale;
    }
    for(const f of records){const v=f.ctr;v.fill(0);for(const p of f.pts){v[0]+=p[0];v[1]+=p[1];v[2]+=p[2];}const n=f.pts.length;v[0]/=n;v[1]/=n;v[2]/=n;}
  }
  update(0);for(const f of m.faces){g.face(f.ids.map(i=>points[i]),f.colour);records.push(g.faces.at(-1));}
  return update;
}
