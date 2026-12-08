import {buildKeyLentoWaterfront} from './key-lento-waterfront.js';
// Shore infrastructure is aligned to a real water edge instead of the nearest
// street centre. Boats use simple welded hulls with wheelhouses or outboards.
export function buildHarbors(g,{places,terrain,nearbyRoad,landHeightAt,blocks,solids}){
  const docks=[],pierPaths=[],areas=new Map(),cell=128;
  let keyLento=null;
  function index(d) {
    for(let ix=Math.floor((Math.min(d.x,d.x+d.fx*d.len)-d.w)/cell);ix<=Math.floor((Math.max(d.x,d.x+d.fx*d.len)+d.w)/cell);ix++)
      for(let iz=Math.floor((Math.min(d.z,d.z+d.fz*d.len)-d.w)/cell);iz<=Math.floor((Math.max(d.z,d.z+d.fz*d.len)+d.w)/cell);iz++){
        const key=ix+','+iz;if(!areas.has(key))areas.set(key,[]);areas.get(key).push(d);
      }
  }
  function onPierPath(x,z,radius=0){
    for(const path of pierPaths){
      const dx=x-path.x,dz=z-path.z;
      const along=Math.max(0,Math.min(path.length,dx*path.ux+dz*path.uz));
      if((dx-path.ux*along)**2+(dz-path.uz*along)**2<(radius+1.45)**2)return true;
    }
    return false;
  }
  function support(x,z){
    for(const d of areas.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[]){
      const dx=x-d.x,dz=z-d.z,u=dx*d.rx+dz*d.rz,v=dx*d.fx+dz*d.fz;
      if(Math.abs(u)<=d.w/2&&v>=0&&v<=d.len)return d.y*(d.flat?1:Math.min(1,v/6));
    }
    return 0;
  }
  function boat(x,z,a,length,width,cargo){
    const si=Math.sin(a),co=Math.cos(a),p=(u,y,v)=>[x+co*u-si*v,y,z+si*u+co*v];
    const box=(u,y,v,w,h,d,col,m=0)=>g.box(...p(u,y,v),w,h,d,col,a,m);
    const top=[p(0,.70,-length*.54),p(width*.46,.61,-length*.29),p(width*.5,.58,length*.39),p(width*.36,.59,length*.5),p(-width*.36,.59,length*.5),p(-width*.5,.58,length*.39),p(-width*.46,.61,-length*.29)];
    const low=top.map(q=>[x+(q[0]-x)*.70,-.75,z+(q[2]-z)*.84]);
    for(let i=0;i<top.length;i++){
      const n=(i+1)%top.length;g.quad(top[i],top[n],low[n],low[i],cargo?'#415867':'#e5ddc4');
      g.tri(p(0,.57,0),top[n],top[i],'#ada393');
    }
    box(0,cargo?1.83:1.36,length*.19,width*.62,cargo?2.5:1.52,length*.25,cargo?'#e1dcc3':'#dfcbb0');
    box(0,cargo?2.45:1.79,length*.19,width*.635,.53,length*.255,'#547383',2);
    box(0,cargo?3.20:2.17,length*.19,width*.73,.15,length*.29,'#839b94');
    if(cargo){
      for(let i=0;i<3;i++)box(0,1.32,-length*(.04+i*.12),width*.64,1.4,length*.10,i%2?'#976e59':'#7b9286');
      box(0,4.45,length*.26,.17,2.7,.17,'#929f94');
    }else box(0,.37,length*.50,.59,.84,.36,'#4d595b');
    blocks.push({x,z,a,w:width*.9,d:length*.85,h:cargo?4:2,baseY:-.62});
  }
  for(const [id,industrial] of [['gellhornquay',true],['draper',true],['keyquay',false],['marina',false],['waningwater',false],['marshlanding',false],['gellhorn',true],['eastbasin',false],['juniperpier',false]]){
    const p=places.find(v=>v.id===id);if(!p)continue;
    let best=null;
    for(let i=0;i<48;i++){
      const a=p.a+Math.PI*2*i/48,fx=Math.sin(a),fz=-Math.cos(a);
      for(let r=9;r<=350;r+=8){
        const x=p.x+fx*r,z=p.z+fz*r;
        if(terrain(x,z)!=='water'||terrain(x+10*fx,z+10*fz)!=='water')continue;
        const sx=x-fx*10,sz=z-fz*10;
        if(terrain(sx,sz)==='water'||nearbyRoad(sx,sz,4)||landHeightAt(sx,sz)>.7)continue;
        const score=r+(1-Math.cos(a-p.a))*34;
        if(!best||score<best.score)best={score,x:sx,z:sz,fx,fz};break;
      }
    }
    if(!best)continue;
    const {x,z,fx,fz}=best,rx=-fz,rz=fx,len=industrial?44:27,w=industrial?8:3.7,y=industrial?.81:.60;
    const d={x,z,fx,fz,rx,rz,len,w,y,id};docks.push(d);
    index(d);
    if(id==='eastbasin'||id==='juniperpier'){
      const dx=x-p.x,dz=z-p.z,length=Math.hypot(dx,dz),ux=dx/length,uz=dz/length;
      pierPaths.push({x:p.x,z:p.z,length,ux,uz});
      const shoulder=(end,side)=>{
        const xx=(end?x:p.x)-uz*side*1.45,zz=(end?z:p.z)+ux*side*1.45;
        return [xx,landHeightAt(xx,zz)+.006,zz];
      };
      g.quad(shoulder(false,-1),shoulder(false,1),shoulder(true,1),shoulder(true,-1),'#b6aa85');
    }
    const point=(u,h,v)=>[x+rx*u+fx*v,h,z+rz*u+fz*v],q=(u,v)=>point(u,y*Math.min(1,v/6),v);
    for(let v=0;v<len;v+=2.6){
      const t=Math.min(len,v+2.6),col=industrial?'#a5aba2':Math.floor(v/2.6)%2?'#a68f71':'#b59c78';
      g.quad(q(-w/2,v),q(w/2,v),q(w/2,t),q(-w/2,t),col);
    }
    for(const s of [-1,1]){
      g.quad(point(s*w/2,-.42,0),q(s*w/2,0),q(s*w/2,6),point(s*w/2,-.42,6),'#776c5b');
      g.quad(point(s*w/2,-.42,6),q(s*w/2,6),q(s*w/2,len),point(s*w/2,-.42,len),'#776c5b');
      for(let v=5;v<len;v+=7.8){
        if(id==='keyquay'&&s<0&&Math.abs(v-20.8)<2)continue;
        const [xx,yy,zz]=point(s*w*.50,.13,v);
        g.cyl(xx,yy,zz,.24,.20,2.5,'#827862',5);solids.push({x:xx,z:zz,r:.23,h:1.4,baseY:0});
      }
    }
    const a=Math.atan2(-fx,fz);
    if(industrial){
      const start=len*.53,width=25,end=len+8;
      const head=point(0,0,start);
      index({...d,x:head[0],z:head[2],w:width,len:end-start,flat:true});
      const box=(u,h,v,sx,sy,sz,col,mat=0)=>g.box(...point(u,h,v),sx,sy,sz,col,a,mat);
      box(0,y-.46,(end+start)/2,width,.91,end-start,'#a6a79b');
      // A working dock apron supports the gantry's rail bogies and the freight.
      for(const side of [-1,1]){
        box(side*10,y+.06,(end+start)*.5,.21,.14,end-start,'#58636a');
        for(const v of [start+5,end-5]){
          const [xx,,zz]=point(side*10,0,v);
          g.cyl(xx,-.42,zz,.54,.6,2.2,'#788883',7);
          box(side*10,y+6.75,v,.83,13.5,.90,'#b1694e');
          solids.push({x:xx,z:zz,r:.60,baseY:y,h:13.5});
        }
        box(side*10,y+13.5,(start+end)/2,1.1,1.6,end-start-8,'#c1825c');
      }
      const v=end-6;
      box(2,y+15.3,v,30,2.0,1.6,'#b66f53');
      box(-9.3,y+13.7,v-1.2,2.65,2.5,2.2,'#c4a27a');
      box(-9.3,y+14.28,v-2.34,2.4,.75,.13,'#527382',2);
      box(5,y+10.9,v,.16,7.8,.16,'#5b6462');box(5,y+6.84,v,3.3,.37,1.0,'#6a7975');
      for(let i=0;i<4;i++){
        const u=-6.3+(i%2)*2.65,t=start+4+Math.floor(i/2)*7;
        box(u,y+1.35,t,2.49,2.7,6.15,i%3?'#9b6a53':'#788f7d');
        const [xx,,zz]=point(u,0,t);blocks.push({x:xx,z:zz,a,w:2.49,d:6.15,h:2.7,baseY:y});
      }
    }
    if(id==='keyquay'){
      keyLento=buildKeyLentoWaterfront(g,d,{blocks,solids,index});
      continue;
    }
    for(const side of (industrial?[1]:[-1,1])){
      const beam=industrial?6:2.6,length=industrial?26:9,v=industrial?28:18;
      const at=point(side*((industrial?25:w)/2+beam*.54+.4),0,v);
      if([-.44,0,.44].every(k=>terrain(at[0]+fx*k*length,at[2]+fz*k*length)==='water'))boat(at[0],at[2],a,length,beam,industrial);
    }
  }
  return {docks,support,keyLento,onPierPath};
}
