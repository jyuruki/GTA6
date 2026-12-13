import {groundPlant} from './root-slope.js';
import {firstCut} from './escarpment.js';
import {fitTrailEdges,trailSide} from './trail-width.js';
import {vegetationDetail} from './wilderness-plants.js';
import {wildernessRoutes} from './wilderness-routes.js';
import {trailFixture} from './highland-art.js';

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
// Side, yaw relative to the deck and initial pitch. Each viewer faces a
// surveyed opening between the trees or down the long side of the ridge.
const outlook={
  'kalaga-summit':[-1,-84,-22],'sawtooth-ridge':[0,39,-16],
  'cedar-falls':[-1,-57,-13],'red-bluff':[0,-39,-14],
  'grassriver-walk':[0,-15,-6],'keys-hammock':[0,-9,-6]
};
const cell=64,tile=192,key=(i,j)=>i+j*1024;
function insert(map,i,j,value){
  const id=key(i,j);let list=map.get(id);
  if(!list){list=[];map.set(id,list);}list.push(value);
}
// Store barycentric coefficients for the two triangles actually drawn. At a
// turn an orthogonal projection onto the centerline gives the wrong crossfall.
function face(ax,az,bx,bz,cx,cz,base,delta,second){
  const ux=bx-ax,uz=bz-az,vx=cx-ax,vz=cz-az;
  const det=ux*vz-uz*vx;
  return {ax,az,pu:vz/det,qu:-vx/det,pv:-uz/det,qv:ux/det,base,delta,second};
}
function faceHeight(x,z,f){
  const dx=x-f.ax,dz=z-f.az,u=dx*f.pu+dz*f.qu,v=dx*f.pv+dz*f.qv;
  if(u<-.00001||v<-.00001||u+v>1.00001)return -Infinity;
  return f.base+f.delta*(f.second?u+v:v);
}
function direction(a,b){
  const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)||1;
  return {x:dx/length,z:dz/length};
}
export function buildWildernessTrails({wx,wz,terrain,landHeightAt,alignment=landHeightAt,roadHeight,nearbyRoad,solids,survey=false}){
  const segments=new Map(),tiles=new Map(),props=new Map(),decks=[],deckTiles=new Map(),trails=[];
  function query(x,z,margin=0){
    let best=null,min=Infinity;
    for(const s of segments.get(key(Math.floor(x/cell),Math.floor(z/cell)))||[]){
      const t=clamp(((x-s.a.x)*s.dx+(z-s.a.z)*s.dz)*s.inv,0,1);
      const dist=(x-s.a.x-t*s.dx)**2+(z-s.a.z-t*s.dz)**2;
      if(dist<min&&dist<=(s.width+margin)**2){min=dist;best={s,t,d:Math.sqrt(dist)};}
    }
    return best;
  }
  for(const spec of wildernessRoutes){
    const raw=[];
    for(let i=0;i<spec.line.length;i+=2)raw.push({x:wx(spec.line[i]),z:wz(spec.line[i+1])});
    const roadEdge=nearbyRoad(raw[0].x,raw[0].z);
    const road={...raw[0],a:Math.atan2(roadEdge.x2-roadEdge.x1,roadEdge.z1-roadEdge.z2)};
    const board=spec.biome==='wetland',width=board?1.6:spec.biome==='coastal'?1.44:1.32;
    const points=[];
    for(let i=1;i<raw.length;i++){
      const a=raw[i-1],b=raw[i],dx=b.x-a.x,dz=b.z-a.z;
      const count=Math.ceil(Math.hypot(dx,dz)/4.7);
      for(let n=1;n<=count;n++){
        const x=a.x+dx*n/count,z=a.z+dz*n/count;
        if(!points.length&&nearbyRoad(x,z,.85))continue;
        const previous=points[points.length-1];
        points.push({x,z,s:previous?previous.s+Math.hypot(x-previous.x,z-previous.z):0});
      }
    }
    const end=points[points.length-1];
    for(let i=0;i<points.length;i++){
      const p=points[i],prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)];
      const back=direction(prev===p?p:prev,prev===p?next:p),ahead=direction(p===next?prev:p,next);
      const nx=-back.z-ahead.z,nz=back.x+ahead.x,mag=Math.hypot(nx,nz)||1;
      const ux=nx/mag,uz=nz/mag,extend=width/Math.max(.72,ux*(-ahead.z)+uz*ahead.x);
      p.ox=ux*extend;p.oz=uz*extend;
      const base=alignment(p.x,p.z);
      const edge=Math.max(base,alignment(p.x+p.ox,p.z+p.oz),alignment(p.x-p.ox,p.z-p.oz));
      p.y=board?(.13+.94*clamp(p.s/14,0,1)):Math.max(roadHeight(p.x,p.z),edge)+.14;
    }
    const dir=direction(points[points.length-2],end),right={x:-dir.z,z:dir.x};
    const endAt=(u,v)=>[end.x+u*right.x+v*dir.x,end.z+u*right.z+v*dir.z];
    for(const u of [-3.1,0,3.1])for(const v of [0,2.1,4.2]){
      const [x,z]=endAt(u,v);
      end.y=Math.max(end.y,alignment(x,z)+.23);
    }
    // A retaining shoulder carries the level tread around steep cross slopes.
    // Run a grade envelope over both directions so a rock lip never makes a step.
    const grade=board?.11:.31;
    for(const dir of [1,-1]){
      for(let i=dir===1?1:points.length-2;i>=0&&i<points.length;i+=dir){
        const p=points[i],prev=points[i-dir];
        p.y=Math.max(p.y,prev.y-Math.abs(p.s-prev.s)*grade);
      }
    }
    fitTrailEdges(points);
    const trail={id:spec.id,name:spec.name,biome:spec.biome,sign:spec.sign,color:spec.color,road,points,trailhead:points[0],lookout:end,
      width:width*2,length:end.s,ascent:0,markers:[]};
    trails.push(trail);
    const deck={x:end.x,z:end.z,y:end.y,dir,right,endAt,trail};
    decks.push(deck);insert(deckTiles,Math.floor(end.x/tile),Math.floor(end.z/tile),deck);
    function postSolid(a,b,width,height,baseY){
      const dx=b[0]-a[0],dz=b[1]-a[1];
      solids.push({x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,w:Math.hypot(dx,dz),d:width,a:Math.atan2(dz,dx),h:height,baseY});
    }
    for(const side of [-1,1]){
      postSolid(endAt(side*3,0),endAt(side*3,4.2),.10,1.08,end.y);
      postSolid(endAt(side*1.6,0),endAt(side*3,0),.10,1.08,end.y);
    }
    postSolid(endAt(-3,4.2),endAt(3,4.2),.10,1.08,end.y);
    let nextMark=140;
    function addProp(p,kind,offset){
      const m=Math.hypot(p.ox,p.oz)||1,rx=p.ox/m,rz=p.oz/m;
      let x=p.x+rx*offset,z=p.z+rz*offset;
      if(kind==='lookout')[x,z]=endAt(-1.60,2.82);
      const y=board||kind==='lookout'?p.y:landHeightAt(x,z);
      if(kind==='trailhead'){
        for(const side of [-1,1])solids.push({x:x+rx*side*1.56,z:z+rz*side*1.56,baseY:y,r:.17,h:2.75});
      }else if(kind==='blaze')solids.push({x,z,r:.13,h:1.69,baseY:y});
      else if(board||trail.biome==='coastal')solids.push({x,z,w:1.88,d:.53,a:Math.atan2(rz,rx),h:.97,baseY:y});
      else solids.push({x,z,r:.70,h:1.15,baseY:y});
      const item={x,z,y,dx:rx,dz:rz,kind,s:p.s,trailId:trail.id};
      trail.markers.push(item);
      insert(props,Math.floor(x/tile),Math.floor(z/tile),{item,trail});
    }
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
      const s={a,b,dx,dz,inv:1/(dx*dx+dz*dz),width,trail,board,index:i};
      const l=trailSide(a,-1),r=trailSide(a,1),t=trailSide(b,-1),u=trailSide(b,1);
      const ax=a.x+l*a.ox,az=a.z+l*a.oz,bx=b.x+u*b.ox,bz=b.z+u*b.oz,dy=b.y-a.y;
      s.faces=[
        face(ax,az,a.x,a.z,b.x,b.z,a.y,dy,false),
        face(ax,az,b.x,b.z,b.x+t*b.ox,b.z+t*b.oz,a.y,dy,true),
        face(a.x,a.z,a.x+r*a.ox,a.z+r*a.oz,bx,bz,a.y,dy,false),
        face(a.x,a.z,bx,bz,b.x,b.z,a.y,dy,true)
      ];
      trail.ascent+=Math.max(0,dy);
      if(board)for(const side of [-1,1])postSolid([a.x+side*a.ox,a.z+side*a.oz],[b.x+side*b.ox,b.z+side*b.oz],.085,1.08,Math.min(a.y,b.y));
      const pad=width+48;
      for(let ix=Math.floor((Math.min(a.x,b.x)-pad)/cell);ix<=Math.floor((Math.max(a.x,b.x)+pad)/cell);ix++){
        for(let iz=Math.floor((Math.min(a.z,b.z)-pad)/cell);iz<=Math.floor((Math.max(a.z,b.z)+pad)/cell);iz++)insert(segments,ix,iz,s);
      }
      insert(tiles,Math.floor((a.x+b.x)*.5/tile),Math.floor((a.z+b.z)*.5/tile),s);
      if(b.s>=nextMark&&b.s<end.s-32){addProp(b,'blaze',width+.65);nextMark+=155;}
    }
    addProp(points.find(p=>p.s>10)||points[0],'trailhead',width+2.30);
    addProp(end,'lookout',board?width-.26:width+1.28);
    const [side,turn,pitch]=outlook[trail.id]||[0,0,-8];
    const yaw=Math.atan2(dir.x,-dir.z)+turn*Math.PI/180;
    const [x,z]=endAt(side*2.59,side===0?3.91:1.58);
    const item={x,z,y:end.y,dx:Math.cos(yaw),dz:Math.sin(yaw),kind:'viewer',s:end.s,trailId:trail.id};
    solids.push({x,z,r:.256,h:1.71,baseY:end.y});
    trail.viewer={x:x+.435*item.dz,z:z-.435*item.dx,y:end.y+1.52,yaw,pitch:pitch*Math.PI/180};
    trail.markers.push(item);
    insert(props,Math.floor(x/tile),Math.floor(z/tile),{item,trail});
  }
  function trailVerge(g,s){
    // Open gaps between drifts preserve sight lines into the habitat.
    const {a,b,index,trail}=s,phase=index*2.39996;
    if(index%2||Math.sin(a.x*.009+b.z*.013)<-.62)return;
    const edge=Math.hypot(a.ox,a.oz)||1,nx=a.ox/edge,nz=a.oz/edge,side=index%4?-1:1;
    const wet=trail.biome==='wetland',coastal=trail.biome==='coastal';
    const kinds=wet?['reed','reed','fern']:coastal?['palmetto','grass','flowers']:a.y>475?['heath','grass','heath']:['fern','grass','flowers'];
    for(let i=0;i<3;i++){
      const offset=side*(s.width+1.9+i*1.18+.55*Math.cos(phase+i)),along=Math.sin(phase-i*2.1)*2.2;
      const x=a.x+nx*offset-nz*along,z=a.z+nz*offset+nx*along,kind=kinds[(index+i)%3];
      if(nearbyRoad(x,z,1.2)||query(x,z,1.1)||deckAt(x,z,1.4))continue;
      const water=terrain(x,z)==='water';if(water&&kind!=='reed')continue;
      const p=groundPlant(landHeightAt,{x,z,y:water?-.58:landHeightAt(x,z),kind,a:phase+i,size:(wet?1.42:1.05)+.38*Math.sin(phase+i)});
      if(p)vegetationDetail(g,p,0);
    }
  }
  function draw(g,tx,tz,lod){
    for(const s of tiles.get(key(tx,tz))||[]){
      if(!lod)trailVerge(g,s);
      const {a,b,board,index,trail}=s;
      // The uphill tread belongs to the static Blender mesh. Keep the
      // shorter approach and its junction with the last trail bus stop.
      const cut=survey?Infinity:firstCut(trail.id);
      if(index>cut)continue;
      const pt=(q,side,extra=0)=>[q.x+trailSide(q,side)*q.ox,q.y+extra,q.z+trailSide(q,side)*q.oz];
      const left=pt(a,1),right=pt(a,-1),endL=pt(b,1),endR=pt(b,-1);
      const color=board?(index%3===1?'#a28c69':'#a69070'):trail.biome==='coastal'?'#d4c291':a.y>505?'#c5b89d':'#b29b73';
      const mid=[a.x,a.y,a.z],endMid=[b.x,b.y,b.z];
      g.quad(right,mid,endMid,endR,color,board?0:37);
      g.quad(mid,left,endL,endMid,color,board?0:37);
      for(const side of [-1,1]){
        const p=pt(a,side),q=pt(b,side),lower=p.slice(),other=q.slice();
        if(board){lower[1]-=.18;other[1]-=.18;}
        else{
          lower[0]+=side*a.ox*.65;lower[2]+=side*a.oz*.65;lower[1]=landHeightAt(lower[0],lower[2])-.02;
          other[0]+=side*b.ox*.65;other[2]+=side*b.oz*.65;other[1]=landHeightAt(other[0],other[2])-.02;
        }
        if(side>0)g.quad(p,lower,other,q,board?'#735f4b':'#918366');
        else g.quad(q,other,lower,p,board?'#735f4b':'#918366');
        if(board){
          const l=pt(a,side,1.03),r=pt(b,side,1.03),l1=pt(a,side,.94),r1=pt(b,side,.94);
          g.quad(l,l1,r1,r,'#816e53');
          if(!lod&&index%2===0)g.box(p[0],a.y-.12,p[2],.14,2.32,.14,'#78634f');
        }
      }
      if(board&&!lod){
        for(let t=.15;t<1;t+=.18){
          const q=(side,move)=>[a.x+(b.x-a.x)*(t+move)+side*(a.ox+(b.ox-a.ox)*t),a.y+(b.y-a.y)*(t+move)+.013,a.z+(b.z-a.z)*(t+move)+side*(a.oz+(b.oz-a.oz)*t)];
          g.quad(q(-1,0),q(1,0),q(1,.009),q(-1,.009),'#7c6c56');
        }
      }
    }
    for(const d of deckTiles.get(key(tx,tz))||[]){
      const pt=(side,run,h)=>{const [x,z]=d.endAt(side,run);return [x,d.y+h,z];};
      g.quad(pt(-3.1,0,0),pt(3.1,0,0),pt(3.1,4.28,0),pt(-3.1,4.28,0),'#aa9674');
      const edges=[[[-3,0],[-3,4.2]],[[-3,4.2],[3,4.2]],[[3,4.2],[3,0]],[[-1.6,0],[-3,0]],[[1.6,0],[3,0]]];
      for(const [a,b] of edges){
        const mid=pt(a[0],a[1],.24);
        g.box(...mid,.16,1.68,.16,'#776854');
        g.quad(pt(...a,.95),pt(...b,.95),pt(...b,1.07),pt(...a,1.07),'#86745a');
        g.quad(pt(...a,-.21),pt(...b,-.21),pt(...b,0),pt(...a,0),'#796b55');
      }
      if(!lod)for(let v=.32;v<4.28;v+=.32)g.quad(pt(-3.1,v,.014),pt(3.1,v,.014),pt(3.1,v+.028,.014),pt(-3.1,v+.028,.014),'#897859');
    }
    for(const {item,trail} of props.get(key(tx,tz))||[])trailFixture(g,item,trail,lod);
  }
  function support(x,z){
    const d=deckAt(x,z);let top=d?d.y:-Infinity;
    for(const s of segments.get(key(Math.floor(x/cell),Math.floor(z/cell)))||[]){
      if(Math.abs(x-s.a.x)>8||Math.abs(z-s.a.z)>8)continue;
      for(const f of s.faces)top=Math.max(top,faceHeight(x,z,f));
    }
    return top;
  }
  function deckAt(x,z,margin=0){
    for(const d of decks){
      const dx=x-d.x,dz=z-d.z;
      if(Math.abs(dx)>8+margin||Math.abs(dz)>8+margin)continue;
      const u=dx*d.right.x+dz*d.right.z,v=dx*d.dir.x+dz*d.dir.z;
      if(Math.abs(u)<=3.1+margin&&v>=-margin&&v<=4.28+margin)return d;
    }
    return null;
  }
  function progress(x,z,margin=0){
    const deck=deckAt(x,z);
    if(deck)return {trail:deck.trail,meters:deck.trail.length,y:deck.y,deck:true,distance:Math.hypot(x-deck.x,z-deck.z)};
    const hit=query(x,z,margin);
    if(!hit)return null;
    const {s,t,d}=hit;
    return {trail:s.trail,meters:s.a.s+(s.b.s-s.a.s)*t,y:s.a.y+(s.b.y-s.a.y)*t,distance:d,deck:false};
  }
  return {trails,draw,support,progress,near:(x,z,r=0)=>!!deckAt(x,z,r)||!!query(x,z,r),at:(x,z,r=0)=>deckAt(x,z,r)?.trail||query(x,z,r)?.s.trail||null};
}
