import {frame} from './campus-fixtures.js';

const stone='#d6d8c8',rail='#9eb2a8',blue='#5a7f83',brass='#b29a71',civic='#566f7a';
const hospitalRooms=[
  ['Rapid Assessment','Observation Day Room','Patient Handover','Overnight Visitors'],
  ['Imaging Intake','Imaging Day Room','Scan Preparation','Patient Recovery'],
  ['Family Consultation','Family Day Room','Child Life Studio','Parents’ Lounge'],
  ['Consultation North','Consultation South','Clinic Day Room','Patient Waiting'],
  ['Gait Assessment','Rest & Recovery','Therapy Suite','Movement Studio'],
  ['Consult Intake','Specialist Day Room','Vision Consultation','Hearing Consultation'],
  ['Visitor Information','Friends’ Lounge','Family Visiting','Visitor Sunroom'],
  ['Teaching Clinic','Student Seminar','Skills Demonstration','Teaching Day Room'],
  ['Outreach Intake','Family Support','Community Consultation','Nursing Day Room'],
  ['Archive Reading','Volunteer Lounge','Oral History','Heritage Seminar'],
  ['Terrace Consultation','Quiet Day Room','Recreation Studio','Garden Lounge'],
  ['Wellbeing Intake','Relaxation Room','Activity Consultation','Visitors’ Day Room']
];
const policeRooms=[
  ['Case Enquiries','Public Appointments','Visitor Gallery','Public Information Hall'],
  ['Records Index','Copies & Collection','Records Reading Gallery','Records Orientation Hall'],
  ['Liaison Window','Neighborhood Services','Association Gallery','Neighborhood Assembly'],
  ['Traffic Enquiries','Report Copies','Safety Gallery','Road Safety Forum'],
  ['Claims Window','Collection Desk','Waiting Gallery','Property Briefing Room'],
  ['Appeals Intake','Hearing Documents','Observers’ Gallery','Public Hearing Chamber'],
  ['Outreach Desk','Partner Services','Community Gallery','Outreach Meeting Hall'],
  ['Public Course Desk','Schedule Window','Learners’ Gallery','Public Lecture Room'],
  ['Visitor Intake','Support Appointments','Family Gallery','Visitor Support Forum'],
  ['Collection Index','Archive Orders','History Gallery','District History Theatre'],
  ['Community Bookings','Public Notices','Meeting Gallery','Assembly Chamber'],
  ['Press Registration','Public Briefing Desk','Press Seating','Civic Briefing Hall']
];

const pt=(x,z)=>({x,z});
function gapWall(f,start,end,v,center,width,tone,height=3.33){
  const left=center-width/2-start,right=end-center-width/2;
  if(left>.05)f.solid(start+left/2,v,left,.20,height,tone);
  if(right>.05)f.solid(end-right/2,v,right,.20,height,tone);
  f.box(center,height-.08,v,width,.16,.27,'#a4b1a6');
  for(const s of [-1,1])f.box(center+s*width*.5,1.42,v,.10,2.81,.28,rail);
}
function visit(k,p,focus,title,text,action){
  k.node(p.x,p.z,action==='report'?'File a public report':action==='treatment'?'Check in at '+title:'Visit '+title,text,action||null,title,{...focus,y:1.48});
  return {...p,name:title};
}
function seat(f,u,v,w,tone){
  f.solid(u,v,w,.77,.44,tone);f.box(u,.68,v+.26,w,.50,.16,tone);
}
function ceiling(f,length,depth,y,tone){
  const cols=Math.ceil(length/5.8),rows=Math.ceil(depth/5.8);
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)
    f.floor(-length/2+(i+.5)*length/cols,(j+.5)*depth/rows,length/cols+.028,depth/rows+.028,y,tone,{shell:true});
  for(const u of [-length*.28,length*.28]){
    f.box(u,y-.06,depth*.53,.39,.07,depth*.50,'#b2b4a7');f.box(u,y-.112,depth*.53,.26,.025,depth*.48,'#f8f1d9',{emit:true});
  }
}
function examBay(f,mode){
  if(mode===0){
    f.solid(0,12.2,1.13,2.1,.54,'#9bada7');f.box(0,.65,12.2,1.1,.17,2.03,'#e6e3cc');
    f.box(0,.78,12.85,.88,.10,.46,'#f2ecdc');f.box(0,.75,11.98,1.11,.07,1.15,'#94b9af');
    f.box(1.05,1.02,12.8,.09,1.97,.09,rail);f.box(1.05,1.76,12.8,.30,.37,.13,'#c4d6ca');
    f.solid(-2.7,13.5,1.25,.75,.87,blue);f.box(-2.7,1.26,13.6,.72,.54,.12,'#405b5e');
    f.sign(-2.7,1.26,13.53,.62,.44,'Patient','MONITOR',blue);
    f.box(0,1.34,17.81,5.4,.44,.19,'#aabbb5');f.box(0,1.34,17.70,4.95,.083,.055,blue);
    for(const x of [-1.62,-1.31,1.18,1.51]){f.box(x,1.39,17.64,.16,.14,.045,'#e6debd');f.box(x,1.39,17.607,.06,.054,.018,'#788d89');}
    f.sign(2.37,2.33,17.85,1.20,.68,'Patient bay','CALL DESK',blue);
    f.solid(3.32,15.42,.77,.76,.78,'#b0afa0');f.box(3.32,.84,15.42,.87,.11,.86,'#cdc7ae');
    for(const y of [.23,.48,.69])f.box(3.32,y,15.02,.36,.055,.04,rail);
  }else if(mode===1){
    seat(f,-3.3,10.4,3.3,'#91aaa1');seat(f,2.5,12.2,3.3,'#a99885');
    f.tube(.2,0,10.9,.62,.56,'#9b8668',9);const p=f.point(5,14.3);f.g.plant(p.x,p.z,2.25);
  }else{
    f.solid(0,12.3,3.84,1.18,.80,'#a1957a');f.box(0,.87,12.3,3.94,.09,1.27,'#ded1b8');
    for(const d of [-1,1])seat(f,d*1.15,13.42,.85,'#889997');f.box(.2,.96,12.20,.53,.07,.39,'#e1d6b7');
    f.box(0,2.3,17.08,5.35,1.62,.12,'#a4b5a6');f.sign(0,2.3,16.99,4.96,1.37,'Community care','',blue,'art');
  }
}
function hospital(k,tex,def,index,w,h){
  const north=-h+11,south=-7.8,split=north+(south-north)*(.45+(index%3)*.05);
  const zN=(north+split)*.5,zS=(split+south)*.5,inner=7.4,depth=18.0,pass=13.15;
  const names=hospitalRooms[index],west=[],east=[],paths=[];
  for(const s of [-1,1]){
    const namesHere=s<0?[names[0],names[1]]:[names[3],names[2]];
    for(let row=0;row<2;row++){
      const z=row?zS:zN,length=row?south-split:split-north,half=length*.5,side=frame(k.g,tex,pt(s*inner,z),0,s);
      const tone=row?'#7c9993':'#658e91',title=namesHere[row];
      side.floor(0,depth*.50,length-.18,depth,.029,row?'#bdcbbf':'#c7d0c1',{order:121});
      gapWall(side,-half,half,0,0,3.36,tone,3.16);
      ceiling(side,length,depth,3.23,'#e3e4d7');
      side.solid(0,depth,length,.19,3.24,stone);
      side.box(0,3.06,0,4.65,.57,.33,tone);side.sign(0,3.09,-.19,4.46,.46,title,'',tone);
      for(const off of [-half*.61,half*.61])side.box(off,1.24,-.16,half*.56,.095,.12,rail);
      // Shared side walls have communicating doors on the internal patient route.
      const p0=side.point(-half,0),p1=side.point(half,0);
      for(const bound of [p0,p1]){
        if(row&&Math.abs(bound.z-split)<.02)continue;
        const divider=frame(k.g,tex,bound,s,0);
        const shared=Math.abs(bound.z-split)<.02;
        if(shared)gapWall(divider,0,depth,0,pass-inner,3.10,stone,3.25);
        else divider.solid(depth*.5,0,depth,.19,3.25,stone);
      }
      const mode=index<6?(row+(s>0?1:0)+index)%3:row===1?1:2;
      examBay(side,mode);
      const p=side.point(0,pass-inner),focus=side.point(0,11.8),label=visit(k,p,focus,title,
        mode===0?'The patient bay is prepared with a bed, monitoring equipment and a chair for a visitor.':
        mode===1?'An accessible lounge connects the day rooms. Rest chairs face the quiet end of the corridor.':
        'Consultation tables and room boards are set out for patient conversations and public sessions.',
        mode===0&&row===0&&index===0?'treatment':null);
      (s<0?west:east).push(label);
      const central=pt(s*4,z),door=pt(s*inner,z);
      paths.push([central,door,label]);
      if(row===0)side.box(0,3.65,depth*.46,.33,.14,depth*.76,'#ede9d2',{emit:true});
    }
    const stops=s<0?west:east;paths.push([stops[0],stops[1]]);
    // The outer route reaches the same public branch from a parallel patient connector.
    const outer=pt(s*(w-2),-4.1),tee=pt(s*4,-4.1);paths.push([outer,tee]);
  }
  // Continuous guard rails and a signed overhead bridge give the clinical spine a recognizable section.
  k.g.box(0,3.85,split,15.25,.36,2.43,'#98aaa0');k.g.box(0,3.61,split,11.71,.08,.27,'#fcf1d9',{emit:true});
  k.g.floor(0,(north+south)*.5,13.85,south-north,.025,'#cbd6c9',{order:123});
  for(const x of [-2.23,2.22])k.g.floor(x,(north+south)*.5,.12,south-north,.037,x<0?'#689b95':'#bb9b72',{order:93});
  return {west,east:east.reverse(),paths};
}
function publicCounter(f,u,title,i){
  f.solid(u,9.65,7.1,1.05,1.0,civic);f.box(u,1.07,9.65,7.21,.11,1.17,'#c4b896');
  for(const s of [-1,1])f.box(u+s*2.28,1.80,9.58,1.69,1.42,.13,'#a4b8b4');
  f.box(u,2.55,9.60,7.1,.15,.27,'#7b8986');
  f.box(u-1.22,1.34,9.74,.60,.42,.12,'#455457');f.box(u+.39,1.11,9.38,.91,.055,.46,'#d6c9ad');
  f.box(u,2.27,15.3,4.95,1.20,.13,civic);f.sign(u,2.27,15.22,4.76,1.02,title,'PUBLIC WINDOW 0'+(i+1),civic);
}
function police(k,tex,def,index,w,h){
  const north=-h+11,south=-7.8,length=south-north,mid=(north+south)/2,near=north+length*.24,far=north+length*.76;
  const names=policeRooms[index],west=[],east=[],paths=[];
  // The street's west side is an open waiting arcade. Service counters and their glazed
  // partitions separate the public queue from the closed staff workroom behind.
  const clerk=frame(k.g,tex,pt(-6,mid),0,-1);
  clerk.floor(0,9.2,length,19,.031,'#c8c0a9',{order:118});
  clerk.solid(0,18.5,length,.24,3.7,'#b7b69f');
  for(const s of [-1,1])clerk.solid(s*length*.5,13.8,.21,9.53,3.65,'#abb0a0');
  clerk.box(0,3.83,10.5,length,.20,16.6,'#d3c9b2');
  for(const [i,z] of [near,far].entries()){
    const u=mid-z;publicCounter(clerk,u,names[i],i);
    const p=pt(-13,z),focus=pt(-15.68,z);
    west.push(visit(k,p,focus,names[i],i?'Numbered windows separate the public collection queue from the staff filing area.':'The public-services clerk checks the appointment board and directs visitors to the correct window.',index===0&&!i?'report':null));
    paths.push([pt(-4,z),p]);
    for(const j of [-1,1]){clerk.solid(u+j*2.22,16,1.33,.71,1.85,'#839084');clerk.sign(u+j*2.22,.96,15.63,1.18,1.62,'archive','','#797d6e','stock');}
    if(i===0){
      const staff=clerk.point(u,10.82);k.actor(staff.x,staff.z,'#51677b','talk',-Math.PI*.5,null,'officer');
    }
  }
  paths.push(west);
  // Opposite the windows is a single public hall. Both outer doors open into the rear aisle;
  // three seating banks face a raised dais or a presentation screen at the east end.
  const entrance=8.2,depth=index%3===0?27:23,room=frame(k.g,tex,pt(entrance,mid),0,1);
  const half=length*.5,opening=3.62,c1=near-mid,c2=far-mid;
  const walls=[[-half,c1-opening*.5],[c1+opening*.5,c2-opening*.5],[c2+opening*.5,half]];
  for(const [a,b] of walls)room.solid((a+b)*.5,0,b-a,.21,3.43,'#b8b7a4');
  room.solid(0,depth,length,.22,4.9,'#b5b2a1');room.floor(0,depth*.5,length,depth,.029,'#bfb5a2',{order:121});
  for(const s of [-1,1])room.solid(s*half,depth*.5,.23,depth,4.85,'#c5c1ad');
  ceiling(room,length,depth,4.84,'#ded8c8');
  for(let j=0;j<5;j++){const u=(j-2)*length*.17;room.box(u,4.57,depth*.5,.25,.38,depth,'#a29275');}
  for(const [i,z] of [near,far].entries()){
    const u=z-mid,title=names[i?2:3];room.box(u,3.36,0,6.2,.74,.34,civic);room.sign(u,3.37,-.18,6.00,.62,title,'',civic);
    const p=pt(13,z),focus=pt(entrance+depth-1.45,mid);east.push(visit(k,p,focus,title,
      i?'The visitors’ aisle leads to the public seating, with an accessible place at each end of the row.':
      'A speaker’s lectern, long public desk and presentation board face the seating gallery.'));
    paths.push([pt(4,z),p]);
  }
  for(const u of [-length*.25,0,length*.25])for(const v of [8.7,12.3,15.9]){
    const size=length*.175;
    room.box(u,.30,v,size-.29,.14,.34,'#7d7d69');room.block(u,v,size,.81);
    const places=Math.max(3,Math.floor(size/.86));
    for(let j=0;j<places;j++){
      const x=u+(j-(places-1)*.5)*size/places,sw=size/places-.09;
      room.box(x,.48,v,sw,.15,.70,'#788b86');room.box(x,.80,v-.28,sw,.54,.14,'#687f7f');
      room.box(x-.5*sw,.64,v-.06,.058,.105,.46,'#a3987b');
    }
    for(const q of [-1,1])room.box(u+q*size*.35,.17,v,.11,.30,.41,'#72766b');
  }
  room.solid(0,depth-3.2,length*.66,4.42,.31,'#9e8969');
  room.box(0,.79,depth-3.28,length*.43,.95,.84,'#8a7860');
  room.box(0,1.33,depth-3.28,length*.45,.13,.98,brass);
  // The screen texture carries its own dark border. Nearby backing faces would
  // intersect the perspective strips at oblique angles in the software renderer.
  room.sign(0,2.91,depth-.37,9.70,2.81,names[3],def.name,civic);
  for(const q of [-1,0,1]){
    const u=q*length*.135;room.box(u,1.56,depth-3.25,.67,.36,.10,'#48565a');
    room.box(u+.57,1.42,depth-3.48,.52,.04,.32,'#d8ceaf');
    room.box(u-.40,1.51,depth-3.62,.035,.30,.035,brass);room.box(u-.38,1.69,depth-3.62,.11,.07,.075,'#465255');
  }
  room.box(0,1.05,depth-5.31,1.04,1.32,.46,'#9f8a68');
  paths.push(east);
  return {west,east:east.reverse(),paths};
}
export function buildCarePlan(k,tex,venue,def,index,w,h){
  return venue.type==='hospital'?hospital(k,tex,def,index,w,h):police(k,tex,def,index,w,h);
}
