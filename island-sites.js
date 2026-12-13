import library from './studio-quays.js';
import {portPoint} from './island-line.js';

const pi=Math.PI;
export const archStation=6.42;
const deckRadius=2.499;
const apron=library.BathingSteps.meta;
// Profile shared with the two rail runs of each Blender ramp. The dry
// end of a pontoon meets a level timber path at nine centimetres.
export function quayHeight(p,u){
  return .66-.57*Math.max(0,Math.min(1,(u-p.length+7)/7));
}
export function buildQuays(line,g,blocks,solids){
  const lights=[],sites=[],groups=[];
  const [pelican,,palm]=line.ports;
  for(const port of line.ports){
    const length=port===palm?33:25;
    port.length=length;
    const inland=port.offshore?length:port.edge.x-port.road.x-15;
    port.inland=inland;
    const q=(u,v=0)=>portPoint(port,u,v);
    const at=(u,v,a=0)=>({...q(u,v),a:port.a+a});
    const block=(u,v,w,d,h,a=0)=>blocks.push({...at(u,v,a),w,d,h});
    const post=(u,v,r,h)=>solids.push({...q(u,v),r,h});
    const light=(u,v,y)=>lights.push({...q(u,v),y});
    function piece(name,u,v,y,a=0){
      const part={name,...at(u,v,a),y};
      sites.push(part);return part;
    }
    function lamp(u,v,y){
      piece('SeaLamp',u,v,y);post(u,v,.164,y+4);light(u,v,y+3.36);
    }
    function seat(u,v,y,a){
      piece('DeckChair',u,v,y,a);
      block(u,v,2.013,.716,y+.993,a);
    }
    function kiosk(u,v,y,a){
      piece('TicketMachine',u,v,y,a);
      block(u,v,.847,.714,y+2.04,a);
    }
    function shelter(u,v,s){
      const angle=s>0?pi:0;
      piece('DuneShelter',u,v,.09,angle);
      for(const side of [-1,1])for(const k of [-1,1])post(u+side*2.84,v+k*1.15,.113,2.8);
      block(u,v+1.25*s,5.82,.165,2.7);
      light(u,v,2.64);
      seat(u-.454,v+.755*s,.09,angle);
      kiosk(u+1.58,v+.664*s,.09,angle);
    }
    const start=sites.length;
    piece('QuayHead',0,0,.66);
    piece('QuayBay',6,0,.66);piece('QuayBay',12,0,.66);
    if(length===33)piece('QuayLong',18,0,.66);
    piece('QuaySlope',length-7,0,.66);
    const plate=piece('PierBridge',0,0,.66);
    plate.slide=port;
    piece('QuayClock',archStation,0,.66);
    light(archStation,0,3.261);
    for(const s of [-1,1]){
      block(length*.5,2.349*s,length-.13,.129,1.89);
      block(.153,s*1.524,.225,1.662,1.92);
      block(archStation,s*2.169,.656,.48,4.5);
    }
    for(const [u,s] of [[3.96,-1],[16.61,1]]){
      piece('RingStation',u,s*2.139,.66,s>0?pi:0);
      block(u,s*2.139,1.06,.275,1.943);
    }
    seat(11.48,1.91,.66,pi);seat(15.12,1.91,.66,pi);
    kiosk(8.654,-1.9,.66,0);
    lamp(9.611,-2.121,.66);lamp(17.55,-2.12,.66);
    if(length===33){seat(22.25,-1.91,.66,0);lamp(24.637,2.121,.66)}
    if(!port.offshore){
      // Nineteen complete spans plus a short threshold. Only the broad
      // support plane is registered for feet. Board seams are visual.
      for(let k=0;k<19;k++){
        const u=length+6+12*k;
        piece('TimberWalk',u,0,.09);
        if(k%2===0){
          const side=(k%4===0?-1:1);
          lamp(u,-side*2.81,.045);
          if(k>0&&k<18)seat(u,side*2.916,.04,side>0?pi:0);
        }
      }
      const start=length+228,corner=(u,v)=>{const p=q(u,v);return [p.x,.09,p.z]};
      const end=[corner(start,-2.445),corner(start,2.445),corner(inland,2.445),corner(inland,-2.445)];
      g.quad(...end,'#c48c64');
      shelter(inland-26,-4.33,-1);
      shelter(length+9.65,4.33,1);
      port.shelter=q(inland-26,-4.33);
    }
    if(port===palm){
      piece('BathingSteps',length,0,.09);
      const [x,z]=apron.rail;
      for(const s of [-1,1]){
        block(length-.576,s*z,2.239,.089,1.13);
        block(length+x,s*(apron.width+.576),.089,2.239,1.13);
      }
    }
    if(port===pelican){
      const hall=inland+15+27.3;
      piece('IslandHall',hall,16,0,pi);
      for(const s of [-1,1]){
        post(hall-10.513,16+8.113*s,.19,4.835);
        seat(hall-7.91,16+7.4*s,.105,pi/2);
        lamp(hall-8.53,16+11.51*s,.102);
      }
      light(hall-7.45,16,4.715);
    }
    groups.push({port,first:start,end:sites.length,
      x0:Math.min(port.edge.x,q(inland).x)-(port===pelican?54:9),
      x1:Math.max(port.edge.x,q(inland).x)+9});
  }

  const x0=Math.min(...groups.map(g=>g.x0)),x1=Math.max(...groups.map(g=>g.x1));
  const z0=Math.min(...line.ports.map(p=>p.edge.z))-35,z1=Math.max(...line.ports.map(p=>p.edge.z))+35;
  function support(x,z){
    if(x<x0||x>x1||z<z0||z>z1)return 0;
    for(const p of line.ports){
      if(Math.abs(z-p.edge.z)>deckRadius)continue;
      const u=(x-p.edge.x)*p.dx;
      if(u>=-1e-7&&u<=p.inland+1e-7)return quayHeight(p,u);
    }
    return 0;
  }
  // The two wings share the deck's origin, 33 metres inland from
  // the ferry. Measure signed distance from their mitred top edges.
  const hinge=palm.edge.x+palm.dx*palm.length;
  const tidal=apron.run*(.71/apron.rise-.5);
  function treadDistance(x,z){
    const u=(x-hinge)*palm.dx;
    if(u>apron.length||u< -4.3)return Infinity;
    const v=Math.abs(z-palm.edge.z);
    if(v<=deckRadius||v>apron.width+4.3)return Infinity;
    return Math.max(v-apron.width,-u);
  }
  function steps(x,z){
    const d=treadDistance(x,z);
    if(d<=tidal)return .09-apron.rise*Math.max(0,.5+d/apron.run);
  }
  // The long sides have continuous rails. The open gate at the end
  // of a floating pontoon is the only approach from the water there.
  function bank(x,z,reach){
    if(x+reach<x0||x-reach>x1||z+reach<z0||z-reach>z1)return;
    for(const p of line.ports){
      const side=Math.max(0,Math.abs(z-p.edge.z)-.675);
      if(side>=reach)continue;
      const span=Math.hypot(side,x-p.edge.x);
      if(span<reach)return {span,y:quayHeight(p,0)};
    }
  }
  function shore(x,z){
    return treadDistance(x,z)-tidal;
  }
  function reserved(x,z,r=0){
    if(x+r<palm.road.x+12||x-r>palm.edge.x+3)return false;
    return Math.abs(z-palm.edge.z)<r+7.1;
  }
  return {sites,groups,lights,support,bank,steps,shore,reserved,x0,x1,z0,z1};
}
