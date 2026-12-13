import {blendBody} from './actor-skin.js';

const tau=Math.PI*2;
const mix=(x,y,q)=>x+(y-x)*q;
const sat=x=>Math.max(0,Math.min(1,x));
const sin=Math.sin,cos=Math.cos;
// Directions in the swimmer's frame. Each row describes one sixteenth
// of a full cycle from entry to catch, push, release and recovery. The
// two vectors run shoulder to elbow and elbow to wrist respectively.
// X points out on the working side, +Y toward air and -Z ahead.
const crawl=[
  [.088,.045,-.99,  -.095,-.06,-.99],
  [.155,.062,-.98,  -.081,-.154,-.97],
  [.305,.034,-.96,  -.154,-.372,-.91],
  [.475,-.076,-.88, -.178,-.733,-.64],
  [.621,-.287,-.74, -.265,-.914,-.312],
  [.676,-.547,-.44, -.365,-.927,.033],
  [.695,-.736,.014, -.419,-.814,.374],
  [.536,-.609,.587, -.289,-.632,.728],
  [.358,-.217,.907, -.134,-.381,.918],
  [.413,.388,.849,  .264,-.33,.91],
  [.549,.714,.443,  .572,-.455,.682],
  [.553,.821,.118,  .794,-.514,-.206],
  [.51,.719,-.496,  .326,-.422,-.849],
  [.459,.53,-.711,  -.194,-.319,-.93],
  [.312,.349,-.884, -.256,-.154,-.933],
  [.174,.173,-.969, -.141,-.091,-.986]
];

function spline(t,k){
  const u=(t/tau+1)*16,i=Math.floor(u),f=u-i;
  const a=crawl[(i-1)&15][k],b=crawl[i&15][k],c=crawl[(i+1)&15][k],d=crawl[(i+2)&15][k];
  return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)));
}

// The measured bone lengths come from the fitted costume. Advancing
// along a unit direction keeps both joint centres coincident through
// the outstretched catch, even for the broadest shoulder pattern.
function extend(m,idx,a,b,origin,direction,segment){
  const scale=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])/Math.hypot(...direction);
  const tip=[origin[0]+scale*direction[0],origin[1]+scale*direction[1],origin[2]+scale*direction[2]];
  segment(m,idx,a,b,origin,tip);
  return tip;
}

export function swimPose(p,mesh,state,time,joint,segment,point){
  const water=p.swim,afloat=water?.afloat??1;
  if(!afloat)return;
  const drive=water?.drive??(p.walk?1:0),power=water?.power||0;
  const stroke=water?.stroke??(p.walk||0),scull=water?.scull??time*3.82;
  const j=mesh.pivots,out=state.matrices;
  const m=afloat<1?(state.waterMatrices??=new Float32Array(out.length)):out;
  const roll=cos(stroke-.842),look=sat((roll-.26)*1.44);
  const inhale=look*look*(3-2*look)*drive;
  const pitch=mix(-.225-.054*sin(scull*2),-1.326-.034*cos(2*stroke),drive);
  const tilt=mix(.087*cos(scull),.163*roll,drive);
  joint(m,0,null,j[0],pitch,.043*sin(stroke)*drive,tilt);
  joint(m,33,0,j[33],.05+.031*cos(stroke*2)*drive,
    mix(.127*sin(scull),.334*roll,drive),.038*drive*sin(stroke));
  joint(m,32,33,j[32],mix(.169+.043*sin(scull),.922+.095*cos(2*stroke),drive)+.115*inhale,
    mix(-.087*sin(scull),-.37*roll,drive)+.809*inhale,-.174*inhale);
  for(let i=0;i<2;i++){
    const sign=i?1:-1,t=stroke+i*Math.PI,kick=3*t+.721,egg=scull+Math.PI*i;
    const thigh=mix(.672+.264*sin(egg),-.056+(.293+.033*power)*cos(kick),drive);
    const shin=mix(-1.12-.435*cos(egg),-.211-.168*sin(kick-.51),drive);
    const foot=mix(-.27+.194*sin(egg),-.797+.098*cos(kick-.86),drive);
    joint(m,10+i,0,j[10+i],thigh,sign*.069*(1-drive),
      sign*mix(.427+.206*cos(egg),.023+.026*cos(kick),drive));
    joint(m,14+i,10+i,j[14+i],shin,0,sign*.121*sin(egg)*(1-drive));
    joint(m,34+i,14+i,j[34+i],foot,sign*.116*(1-drive),-sign*.056);
    // Treading hands sweep outward and back toward the ribs. During
    // a glide the elbow lifts first while the wrist hangs below it.
    const sweep=scull+.074*sign;
    const rest=[.773+.163*cos(sweep),-.389+.153*sin(2*sweep),-.421-.338*sin(sweep),
                 .424+.61*cos(sweep),.137+.196*sin(2*sweep+.53),-.612+.43*cos(sweep)];
    const axes=rest.map((v,k)=>mix(v,spline(t,k),drive));
    // The push and inward scull can point in opposite directions.
    // Carry the wrists down and around the hips through that turn.
    const turning=4*drive*(1-drive);
    axes[3]+=.151*turning;
    axes[4]-=.527*turning;
    axes[0]*=sign;axes[3]*=sign;
    const upper=12+i,fore=16+i;
    const shoulder=point([...j[upper],33],{matrices:m});
    const elbow=extend(m,upper,j[upper],j[fore],shoulder,axes.slice(0,3),segment);
    extend(m,fore,j[fore],j[39+i],elbow,axes.slice(3),segment);
  }
  if(m!==out){
    blendBody(out,m,j,afloat);
    out.set(m.subarray(0,13*16));
  }
  joint(out,36,33,j[36],0,0,0);
  state.planted=false;
}
