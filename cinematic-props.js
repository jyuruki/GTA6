// Hand props share the right forearm bone and the same geometry in both renderers.
import {actorGeometry} from './actor-model.js';

const cache=new WeakMap();
const hand=[.23,1.28,-.284];

function geometry(kind){
  const faces=[];
  function box(x,y,z,w,h,d,color){
    const p=(i,j,k)=>[x+i*w/2,y+j*h/2,z+k*d/2];
    const a=p(-1,-1,-1),b=p(1,-1,-1),c=p(1,1,-1),e=p(-1,1,-1);
    const f=p(-1,-1,1),g=p(1,-1,1),i=p(1,1,1),j=p(-1,1,1);
    for(const points of [[a,e,c,b],[f,g,i,j],[a,f,j,e],[b,c,i,g],[e,j,i,c],[a,b,g,f]])faces.push({points,color});
  }
  // Rings face the lens when the actor holds the object at chest height.
  function rim(x,y,z,outer,inner,color,n=14){
    const point=(r,j)=>[x+r*Math.cos(j*2*Math.PI/n),y+r*Math.sin(j*2*Math.PI/n),z];
    for(let j=0;j<n;j++)faces.push({points:[point(outer,j+1),point(outer,j),point(inner,j),point(inner,j+1)],color});
  }
  if(kind==='key'){
    rim(.014,-.033,-.056,.043,.032,'#d4bf84');
    box(.031,-.119,-.058,.029,.114,.012,'#e5b960');
    box(.050,-.149,-.058,.039,.018,.012,'#e5b960');
    box(-.016,-.112,-.055,.052,.078,.018,'#a25642');
    box(-.016,-.112,-.066,.034,.035,.003,'#efce90');
  }else if(kind==='paper'){
    box(-.062,.045,-.066,.36,.253,.028,'#d0c5b3');
    box(-.062,.046,-.081,.351,.239,.004,'#f1e7d3');
    box(-.062,.127,-.085,.312,.033,.003,'#252a2d');
    box(-.139,.026,-.085,.116,.103,.003,'#647d82');
    box(-.139,.043,-.087,.084,.018,.002,'#c8aa82');
    for(let row=0;row<7;row++)for(const start of [-.022,.055])
      box(start,.083-row*.020,-.086,.061-(row%3)*.006,.006,.003,'#665d54');
  }else if(kind==='tape'){
    box(-.014,.011,-.057,.169,.109,.035,'#423b3e');
    box(-.014,.019,-.076,.151,.073,.004,'#eadbb0');
    box(-.014,.043,-.079,.136,.012,.003,'#a45149');
    for(const x of [-.055,.023])rim(x,.012,-.081,.022,.010,'#46484b',12);
    box(-.014,-.026,-.080,.123,.014,.003,'#9a8e76');
  }else if(kind==='camera'){
    box(-.073,.044,-.071,.26,.151,.093,'#353c40');
    box(-.111,.129,-.068,.095,.031,.068,'#a1a59b');
    box(.025,.14,-.066,.029,.027,.043,'#929b96');
    rim(-.076,.045,-.123,.063,.041,'#96a3a1');
    rim(-.076,.045,-.126,.042,.009,'#3e6370');
  }else if(kind==='recorder'){
    box(-.007,.010,-.056,.091,.169,.044,'#3b474a');
    box(-.007,.045,-.080,.068,.050,.006,'#a4c1a0');
    for(let i=0;i<5;i++)box(-.029+i*.011,.038,-.084,.007,.009+i*.004,.002,'#476659');
    box(.014,-.023,-.081,.022,.021,.005,'#d7715c');
    for(const x of [-.031,.019]){
      box(x,.115,-.054,.029,.049,.030,'#a8b1ad');
      for(let j=0;j<3;j++)box(x,.102+j*.011,-.071,.025,.004,.002,'#566869');
    }
  }
  return faces;
}

const shapes=new Map(['key','paper','tape','camera','recorder'].map(kind=>[kind,geometry(kind)]));
export function cinematicActorGeometry(actor,detail){
  const body=actorGeometry(actor,detail),kind=actor.cinemaProp;
  if(!shapes.has(kind))return body;
  let variants=cache.get(body);
  if(!variants){variants=new Map();cache.set(body,variants)}
  if(!variants.has(kind)){
    const vertices=body.vertices.slice(),faces=body.faces.slice();
    for(const {points,color} of shapes.get(kind)){
      const ids=points.map(([x,y,z])=>{
        vertices.push([x+hand[0],y+hand[1],z+hand[2],17]);
        return vertices.length-1;
      });
      faces.push({ids,color,bone:17});
    }
    variants.set(kind,{...body,vertices,faces});
  }
  return variants.get(kind);
}
