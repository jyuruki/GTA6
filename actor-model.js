import {castKey,appendCast,outfitFor} from './studio-actor.js';
import {applyVehicleRagdoll} from './vehicle-ragdoll.js';
import {appearanceVariant,buildHand,sculptHead,tint} from './human-appearance.js';
import {combatChannelCount,combatPoseNames,combatRotations} from './human-combat-motion.js';
import {suitcaseMesh} from './hotel-luggage.js';
// One lightweight rig supplies both renderers. Meshes are built once per outfit,
// pose and detail level; walking, gestures and neck turns are animated at draw time.
const TAU=2*Math.PI, geometry=new Map();
const hues=['#b57c5d','#dba986','#825637','#c39172','#9f6d4b'];
const hairs=['#382a24','#43342c','#292627','#5b4133','#5b5147'];
const armedPoses=new Set(['aim','fire','reload','driveFire','carryArms']);
const actionPoses=new Set(['attend','drive','ride','pull','eject','down','rise','board','unboard','punch','block','hit','restrain','surrender',...armedPoses,...combatPoseNames]);
const fists=new Set(['punch','jab','cross','hook','bodyshot','uppercut','frontkick','stomp','stampLeft','heelDrop','block']);
const poseOf=p=>p.carryParcel&&!p.swimming&&(!p.pose||p.pose==='walk'||p.pose==='idle'||p.pose==='watch')?'carry':p.pose||'idle';
const fearPoses=new Set(['cower','startled','panicRun']);
// Listeners relax their arms unless an insert prop needs the raised hand.
const meshPose=p=>p.cinemaProp&&p.pose==='watch'?'talk':fearPoses.has(p.pose)?'idle':armedPoses.has(p.pose)?'armed':fists.has(p.pose)?'fists':actionPoses.has(p.pose)?'idle':poseOf(p);
const mix=(a,b,f)=>a.map((n,i)=>n+(b[i]-n)*f);
const add=(a,b)=>a.map((n,i)=>n+b[i]);
const unit=a=>{const l=Math.hypot(...a)||1;return a.map(n=>n/l)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function actorKey(p,detail=true){
  return [p.lead||'',castKey(p.lead)?outfitFor(p.outfit).id:'',p.swat?'swat':p.officer?'uniform':p.role||'',p.color||'#ca8074',appearanceVariant(p),p.scale||1,meshPose(p),armedPoses.has(p.pose)?p.weapon||'sidearm':'',p.headDestroyed?'headless':'',detail?1:0].join('/');
}
export function actorGeometry(p,detail=true){
  const key=actorKey(p,detail);
  // Reuse the current cast. Limit retained poses as visits to new districts
  // introduce different outfits and extras.
  const hit=geometry.get(key);
  if(hit){geometry.delete(key);geometry.set(key,hit);return hit}
  const vertices=[],faces=[],lookup=new Map();
  function face(points,color,bone=0){
    const ids=points.map(pt=>{const k=pt.join(',')+':'+bone;
      if(lookup.has(k))return lookup.get(k);
      const i=vertices.length;vertices.push([...pt,bone]);lookup.set(k,i);return i;});
    faces.push({ids,color,bone});
  }
  function loft(rings,color,bone,cap=true){
    if(!detail&&rings.length>4)rings=[rings[0],rings[Math.floor(rings.length*.4)],rings[rings.length-2],rings.at(-1)];

    for(let i=0;i<rings.length-1;i++)for(let j=0;j<rings[i].length;j++){
      const n=(j+1)%rings[i].length;
      face([rings[i][j],rings[i+1][j],rings[i+1][n],rings[i][n]],color,bone);
    }
    if(cap){face(rings[0],color,bone);face(rings.at(-1).slice().reverse(),color,bone)}
  }
  // Elliptical sections taper the jaw, shoulders, pelvis, arms and calves.
  function section(x,y,z,rx,rz,n=detail?14:6){
    return Array.from({length:n},(_,i)=>{const a=TAU*(i+.5)/n;return [x+Math.sin(a)*rx,y,z-Math.cos(a)*rz]});
  }
  function box(x,y,z,w,h,d,c,bone=0){
    const ring=y=>[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]];
    loft([ring(y-h/2),ring(y+h/2)],c,bone);
  }
  function tube(a,b,r1,r2,col,bone,n=detail?6:4){
    const dir=unit(b.map((v,i)=>v-a[i]));
    const side=unit(cross(dir,Math.abs(dir[2])>.91?[1,0,0]:[0,0,1])),up=cross(side,dir);
    const ring=(p,r)=>Array.from({length:n},(_,i)=>{const angle=TAU*i/n;return p.map((v,k)=>v+r*(side[k]*Math.cos(angle)+up[k]*Math.sin(angle)))});
    loft([ring(a,r1),ring(b,r2)],col,bone,detail);
  }
  const seed=parseInt((p.color||'#9c7875').slice(1),16)||0,profile=appearanceVariant(p);
  const skinId=((seed^(seed>>8))+profile*3)%hues.length;
  const concierge=p.role==='concierge';
  const lucia=p.lead==='Lucia',jason=p.lead==='Jason',cop=!!p.officer,worker=p.role==='deckhand'||p.role==='owner';
  const skin=p.role==='performer'?'#965e47':lucia?'#c48d70':jason?'#d3a07e':hues[skinId],hair=lucia?'#392927':jason?'#513c31':hairs[skinId];
  const coat=p.swat?'#485453':cop?'#33495c':lucia?'#b1574c':jason?'#b5b99e':p.color||'#ca8074';
  const pants=p.swat?'#364341':cop?'#2a3547':lucia?'#456474':jason?'#4a5558':worker?'#566252':['#40535c','#63564d','#4a4850'][seed%3];
  const pose=meshPose(p),seated=pose==='sit'||pose==='helm',lean=pose==='line'||pose==='fish';
  const base=seated?-.34:0,depth=lean?-.11:0;
  const shoulderY=1.45+base,shoulderZ=depth,hipY=.88+base;
  const host=p.role==='performer',keeper=p.role==='keeper',gateAgent=p.role==='gateAgent',medic=p.role==='paramedic';
  const slim=lucia||concierge||!cop&&!worker&&!jason&&!host&&seed%4===1;
  const chest=(slim?.204:cop||host?.247:.227)*[1,.96,1.08,.915][profile];
  const hips=(slim?.182:.177)*[.99,1.01,1.08,.99][profile];
  const outfit=cop||worker||concierge||keeper||gateAgent||medic?'uniform':lucia?'tank':jason?'overshirt':['tee','overshirt','jacket','tank'][seed%4];
  const studio=castKey(p.lead);
  const pivots={0:[0,hipY,0],33:[0,hipY+.08,0]},hands={};
  for(const s of [-1,1]){
    const hip=s<0?10:11,shin=s<0?14:15,foot=s<0?34:35;
    const X=s*.105,kz=seated?-.35:-.020,az=seated?-.36:.015,ky=seated?.45:.49;
    pivots[hip]=[X,hipY,0];pivots[shin]=[s*.116,ky,kz];pivots[foot]=[s*.123,.122,az];
    if(studio)continue;
    // The thigh widens below the hip; the calf peaks behind the shin and tapers into the ankle.
    loft([section(X,hipY+.047,.015,.111,.126),section(X,hipY-.082,seated?-.14:.011,.116,.121),
      ...(detail?[section(s*.11,hipY-.19,seated?-.26:.001,.105,.118),
        section(s*.115,ky+.087,kz+.006,.085,.092)]:[]),
      section(s*.116,ky+.035,kz,.084,.086),section(s*.116,ky-.027,kz,.079,.083),
      ...(detail?[section(s*.116,ky-.061,kz,.055,.056)]:[])].reverse(),pants,hip,false);
    loft([section(s*.116,ky+.045,kz,.068,.069),section(s*.116,ky-.008,kz,.081,.085),
      section(s*.12,ky-.109,kz+.028,.081,.091),
      ...(detail?[section(s*.122,.212,az,.059,.063),section(s*.122,.181,az+.007,.067,.067)]:[]),
      section(s*.123,.143,az,.063,.068),section(s*.123,.117,az,.071,.071)].reverse(),pants,shin,false);
    const shoe=lucia?'#e0d5c3':worker?'#785943':jason?'#705746':'#34393e';
    if(!detail){
      loft([section(s*.123,.031,az-.045,.083,.15,5),section(s*.123,.080,az-.051,.084,.15,5),section(s*.123,.147,az+.004,.065,.080,5)],shoe,foot);continue;
    }
    loft([section(s*.123,.031,az-.045,.082,.154,10),section(s*.123,.055,az-.053,.089,.168,10),
      section(s*.123,.069,az-.053,.087,.167,10)],'#444341',foot);
    loft([section(s*.123,.064,az-.048,.087,.160,10),section(s*.123,.090,az-.047,.083,.152,10),section(s*.123,.105,az-.025,.081,.134,10),
      section(s*.123,.154,az+.003,.066,.084,10)],shoe,foot);
    for(let lace=0;lace<3;lace++){
      const y=.11+lace*.010,z=az-.105+lace*.016;
      face([[s*.123-.031,y,z],[s*.123+.033,y,z+.009],[s*.123+.033,y+.003,z+.016],[s*.123-.031,y+.003,z+.007]],tint(shoe,1.32),foot);
    }
    const heel=section(s*.123,.105,az-.003,.078,.108,6);
    face([heel[2],heel[3],[s*.123-.03,.141,az+.077],[s*.123+.03,.141,az+.077]],tint(shoe,.81),foot);
  }
  const headStart=1.518+base,headZ=depth-.024;
  pivots[32]=[0,headStart,headZ+.012];
  pivots[37]=[0,headStart+.143,headZ-.111];
  pivots[38]=[0,headStart+.091,headZ-.018];
  if(!studio){
    loft([section(0,hipY-.107,.022,hips*.88,.119),section(0,hipY+.014,.025,hips*1.03,.153),section(0,hipY+.115,.011,hips*.92,.135)],pants,0);
    // The front and back of the rib cage have different depths. Round the
    // shoulder blades and collarbones, leaving a shallow groove at the spine.
    const trunk=[
      [hipY+.078,.003,hips*1.09,.157,.166],
      ...(detail?[[1.002+base,.006,hips*1.075,.15,.155],[1.031+base,.009,hips*1.022,.137,.149]]:[]),
      [1.082+base,.008,slim?.154:.179,.132,.141],
      [1.23+base,depth*.53-.005,chest*.91,slim?.149:.158,.147],[1.355+base,depth*.76-.003,chest,.164,.151],
      [1.422+base,depth,chest*.99,.138,.136],[1.467+base,depth+.008,chest*.76,.092,.106],
      [1.496+base,depth+.011,.077,.067,.077]
    ];
    const cloth=trunk.map(([y,cz,rx,front,back])=>section(0,y,cz,rx,1,detail?18:6).map(([x,y,z])=>{
      const k=z-cz,side=Math.abs(x)/rx;
      const depth=k*(k<0?front:back)*(1+(side*(1-side))*.29);
      const crease=detail?Math.max(0,1-Math.abs(y-base-1.052)*7)*Math.sin(x*53+y*21)*.006:0;
      return [x,y,cz+depth+crease];
    }));
    loft(cloth,coat,33);
    function fabricPatch(outline,color,back=false,lift=.005){
      // Project seams and pockets onto the polygonal shirt, including its
      // sloped back. A flat rectangle would disappear into the shoulders.
      const dir=back?1:-1;
      function surface(row,x){
        let best=0,found=false;
        for(let i=0;i<row.length;i++){
          const a=row[i],b=row[(i+1)%row.length];
          if(x<Math.min(a[0],b[0])||x>Math.max(a[0],b[0])||Math.abs(b[0]-a[0])<1e-6)continue;
          const z=a[2]+(b[2]-a[2])*(x-a[0])/(b[0]-a[0]);
          if(!found||dir*z>dir*best){best=z;found=true}
        }
        return best;
      }
      const project=([x,h])=>{
        const y=h+base;let hi=1;
        while(hi+1<cloth.length&&y>trunk[hi][0])hi++;
        const low=hi-1,t=Math.max(0,Math.min(1,(y-trunk[low][0])/(trunk[hi][0]-trunk[low][0])));
        return [x,y,surface(cloth[low],x)*(1-t)+surface(cloth[hi],x)*t+lift*dir];
      };
      const pts=outline.map(project);
      // Split broad patches across the curved chest to keep cloth beneath them.
      const [a,b,c]=pts;
      if(((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))*dir<0)pts.reverse();
      if(pts.length>3){
        const center=outline.reduce((m,[x,y])=>[m[0]+x/outline.length,m[1]+y/outline.length],[0,0]);
        const mid=project(center);
        for(let i=0;i<pts.length;i++)face([mid,pts[i],pts[(i+1)%pts.length]],color,33);
      }else face(pts,color,33);
    }
    if(detail){
      const seam=tint(coat,.78),stitch=tint(coat,1.13);
      for(const side of [-1,1]){
        const mirror=points=>points.map(([x,y])=>[x*side,y]);
        if(outfit==='overshirt'||outfit==='jacket'||outfit==='uniform'){
          fabricPatch(mirror([[.044,1.347],[.127,1.345],[.124,1.285],[.085,1.269],[.046,1.286]]),tint(coat,.91));
          fabricPatch(mirror([[.043,1.347],[.128,1.346],[.123,1.327],[.083,1.318],[.046,1.328]]),stitch,false,.009);
          fabricPatch(mirror([[0,1.386],[.165,1.409],[.175,1.399],[0,1.376]]),seam,true);
          fabricPatch(mirror([[.015,1.08],[.041,1.09],[.121,1.122],[.103,1.105]]),tint(coat,.94),true);
        }
        if(outfit==='tank'){
          fabricPatch(mirror([[.079,1.479],[.139,1.450],[.168,1.422],[.148,1.386],[.101,1.411]]),skin,true);
          fabricPatch(mirror([[.102,1.454],[.132,1.430],[.115,1.405],[.086,1.39],[.073,1.417]]),tint(coat,1.09),true);
        }
      }
      if(outfit!=='tank')fabricPatch([[-.066,1.477],[0,1.468],[.066,1.477],[.061,1.462],[0,1.451],[-.061,1.462]],seam,true);
      for(const side of [-1,1]){
        const x=side*.079;
        const pocket=[[x-side*.047,.944+base,.159],[x+side*.045,.942+base,.142],[x+side*.046,.858+base,.154],[x,.839+base,.165],[x-side*.045,.862+base,.169]];
        face(side<0?pocket:pocket.reverse(),tint(pants,.82),0);
        const seam=[[x-side*.043,.934+base,.162],[x+side*.042,.933+base,.145],[x+side*.042,.926+base,.147],[x-side*.043,.928+base,.164]];
        face(side<0?seam:seam.reverse(),tint(pants,1.26),0);
      }
    }
    if(detail){
      loft([section(0,hipY+.05,.01,hips*1.025,.145),section(0,hipY+.087,.009,hips*1.037,.15)],cop?'#2e3535':pants,0,false);
      if(outfit==='jacket'||outfit==='overshirt'){
        const tee=jason?'#8e957d':tint(coat,.78),placket=tint(coat,.81);
        const opening=[[.968,.024],[1.082,.027],[1.23,.029],[1.355,.043],[1.422,.068],[1.467,.076]];
        for(let i=1;i<opening.length;i++){
          const [low,x]=opening[i-1],[high,u]=opening[i];
          fabricPatch([[-x,low],[-u,high],[u,high],[x,low]],tee);
          fabricPatch([[-x-.006,low],[-u-.006,high],[-u,high],[-x,low]],placket);
        }
        for(const side of [-1,1]){
          const lapel=[[.076,1.467],[.124,1.444],[.094,1.382],[.041,1.356],[.063,1.424]].map(([x,y])=>[x*side,y]);
          fabricPatch(lapel,tint(coat,.82),false,.012);
          fabricPatch([[.049,1.37],[.09,1.394],[.123,1.447],[.086,1.463]].map(([x,y])=>[side*x,y]),tint(coat,1.12),false,.015);
        }
      }
      if(cop||keeper)for(const k of [-1,1])box(k*.199,hipY+.044,.001,.058,.114,.089,'#394341');
    }
    loft([section(0,1.441+base,depth+.018,.094,.079),section(0,1.492+base,depth+.009,.061,.062),
      section(0,headStart+.067,headZ+.012,.057,.056)],tint(skin,.89),33);
    if(detail){
      loft([section(0,1.464+base,depth+.006,.103,.096),section(0,1.495+base,depth+.01,.082,.073),
        section(0,1.501+base,depth+.01,.069,.065)],tint(coat,.77),33,false);
    }
    const style=lucia||concierge?'tie':host?'fade':['crop','waves','bob','part','tie'][(skinId+profile)%5];
    const cap=p.swat?null:cop?'#233948':keeper?'#847951':worker?'#52767c':jason?'#696e55':null;
    if(!p.headDestroyed)sculptHead({face,loft,tube,detail,start:headStart,z:headZ,skin,hair,slim,profile,style,cap,
      shades:host,stubble:jason||(!slim&&!lucia&&skinId%3===2)});
    if(p.swat&&!p.headDestroyed){
      loft([section(0,headStart+.142,headZ+.015,.137,.157),section(0,headStart+.226,headZ+.017,.138,.15),
        section(0,headStart+.283,headZ+.027,.106,.113),section(0,headStart+.299,headZ+.025,.047,.051)],'#404d50',32);
      loft([section(0,1.105+base,depth*.35,.193,.163),section(0,1.342+base,depth*.76,.247,.187),
        section(0,1.420+base,depth,.189,.160)],'#273639',33);
      box(0,1.311+base,depth-.172,.156,.044,.018,'#bbcebf',33);
      if(detail)for(const x of [-.116,-.048,.02,.09])box(x,1.161+base,depth-.169,.050,.100,.040,'#49574f',33);
    }
    if(detail){
      const collar=outfit==='tank'?skin:tint(coat,.83);
      if(outfit==='tank'||outfit==='tee'){
        const rim=[[0,1.446],[.033,1.45],[.058,1.464],[.072,1.478]];
        for(const side of [-1,1])for(let i=1;i<rim.length;i++){
          const [x,y]=rim[i-1],[u,h]=rim[i];
          fabricPatch([[x*side,y],[u*side,h],[u*side,h-.008],[x*side,y-.008]],collar,false,.008);
        }
      }
      if(outfit==='tank'){
        for(const k of [-1,1]){
          fabricPatch([[.131,1.456],[.172,1.434],[.180,1.409],[.154,1.420]].map(([x,y])=>[k*x,y]),skin);
        }
      }
      box(0,.96+base,-.137,.051,.038,.018,'#a18d6e');if(cop)box(-.094,1.365+base,depth-.141,.045,.066,.014,'#dcbb72',33);
      if(concierge){
        face([[0,1.35,-.155],[-.09,1.463,-.12],[-.153,1.38,-.131]],'#d5b586');
        face([[0,1.35,-.155],[.153,1.38,-.131],[.09,1.463,-.12]],'#d5b586');
        box(.127,1.312,-.142,.066,.025,.012,'#e2ca8d');
      }
      if(gateAgent){
        tube([-.068,1.46+base,-.116],[.022,1.275+base,-.148],.008,.007,'#b6c4c8',33,4);
        tube([.071,1.46+base,-.118],[.022,1.275+base,-.148],.008,.007,'#b6c4c8',33,4);
        box(.022,1.246+base,-.151,.058,.075,.009,'#e1e4d9',33);
        box(.022,1.258+base,-.157,.035,.018,.007,'#3f7476',33);
      }
      if(medic){
        box(0,1.22+base,depth,.40,.048,.246,'#d5dfaa',33);
        for(const side of [-1,1])box(side*.132,1.34+base,depth-.12,.048,.19,.025,'#d6dfaa',33);
        box(.087,1.33+base,depth-.141,.06,.025,.018,'#f3eee5',33);
      }
      if(worker)for(const s of [-1,1])box(s*.134,1.29+base,depth-.117,.034,.29,.014,'#dfb972');
    }
  }
  for(const s of [-1,1]){
    const bone=s<0?12:13,fore=s<0?16:17,shoulder=[s*chest*.86,shoulderY-.036,shoulderZ+.003];
    const fit=studio==='Ellis'?.025:0;
    let elbow=[s*(.246+fit),shoulderY-.292,shoulderZ+.013],hand=[s*(.235+fit),shoulderY-.534,shoulderZ-.032];
    if(pose==='talk'){
      if(s>0){elbow=[.30,shoulderY-.215,depth-.057];hand=[.23,shoulderY-.17,depth-.284]}
    }else if(pose==='readPass'){
      elbow=[s*.245,shoulderY-.229,-.02];hand=[s*.089,shoulderY-.140,-.259];
    }else if(pose==='dance'){
      elbow=[s*.36,shoulderY-.12,depth-.05];hand=[s*.43,shoulderY+(s>0?.18:-.02),depth-.18];
    }else if(pose==='phone'&&s>0){
      elbow=[.352,shoulderY-.160,depth-.064];hand=[.152,shoulderY+.124,depth-.043];
    }else if(pose==='wave'&&s>0){
      elbow=[.366,shoulderY+.074,depth-.04];hand=[.378,shoulderY+.341,depth-.088];
    }else if(pose==='luggage'&&s>0){
      elbow=[.286,shoulderY-.254,.102];hand=[.332,shoulderY-.532,.166];
    }else if(pose==='handlebags'||pose==='carry'||pose==='helm'||pose==='line'||pose==='fish'){
      elbow=[s*.279,shoulderY-.232,depth-.058];hand=[s*(pose==='fish'?.091:.177),shoulderY-.231,depth-.344];
    }else if(seated){elbow=[s*.246,shoulderY-.259,depth+.016];hand=[s*.161,shoulderY-.365,depth-.245]}
    pivots[bone]=shoulder;pivots[fore]=elbow;hands[s<0?'left':'right']=hand;
    if(!studio){
      const tank=outfit==='tank',sleeveEnd=mix(shoulder,elbow,.58);
      // Separate the deltoid, biceps, forearm taper and palm across the elbow joint.
      const direction=unit(elbow.map((v,i)=>v-shoulder[i])),sideAxis=unit(cross(direction,[0,0,1])),frontAxis=cross(sideAxis,direction);
      function shoulderRing(along,wide,thick){
        const center=shoulder.map((v,i)=>v+direction[i]*along),n=detail?12:5;
        return Array.from({length:n},(_,k)=>{
          const angle=TAU*k/n;
          return center.map((v,i)=>v+wide*sideAxis[i]*Math.cos(angle)+thick*frontAxis[i]*Math.sin(angle));
        });
      }
      const sleeveLength=Math.hypot(...sleeveEnd.map((v,i)=>v-shoulder[i]));
      const capRing=shoulderRing(-.047,.026,.030),deltoid=shoulderRing(.024,slim?.073:.084,.085);
      const hem=shoulderRing(sleeveLength,slim?.062:.075,.070);
      const sleeve=detail?[capRing,shoulderRing(-.021,slim?.057:.066,.065),deltoid,shoulderRing(.075,slim?.074:.087,.086),hem]:[capRing,deltoid,hem];
      loft(sleeve,tank?skin:coat,bone);
      const bare=tank||outfit==='tee'||keeper||worker;
      if(detail){
        const length=sleeveLength/.58;
        if(!tank)loft([shoulderRing(sleeveLength-.015,slim?.065:.079,.075),shoulderRing(sleeveLength+.001,slim?.064:.077,.072)],tint(coat,.87),bone,false);
        // Round the elbow on the upper arm so the forearm can pivot without
        // exposing the flat end of either segment.
        loft([shoulderRing(sleeveLength-.013,slim?.057:.068,.067),
          shoulderRing(sleeveLength+.026,slim?.06:.066,.071),shoulderRing(length-.022,.051,.056),
          shoulderRing(length+.012,.052,.053),shoulderRing(length+.038,.038,.038),
          shoulderRing(length+.05,.019,.019)],bare?skin:coat,bone);
      }else tube(sleeveEnd,mix(shoulder,elbow,1.07),slim?.059:.070,.052,bare?skin:coat,bone);
      if(detail){
        const rolled=outfit==='overshirt'||outfit==='jacket'||cop;
        const axis=unit(hand.map((v,i)=>v-elbow[i])),u=unit(cross(axis,Math.abs(axis[2])>.9?[1,0,0]:[0,0,1])),v=cross(u,axis);
        function forearm(t,r,d){
          const center=mix(elbow,hand,t);
          return Array.from({length:10},(_,k)=>center.map((c,i)=>c+r*Math.cos(k*TAU/10)*u[i]+d*Math.sin(k*TAU/10)*v[i]));
        }
        loft([forearm(-.08,.041,.043),forearm(.05,.051,.056),forearm(.27,.055,.062)],rolled?tint(coat,.86):skin,fore,false);
        loft([forearm(.27,.055,.062),forearm(.52,.049,.054),forearm(.88,.031,.036),forearm(1.025,.029,.034)],skin,fore,false);
        if(rolled){
          // Follow the forearm cross-section so skin cannot break through
          // the rolled cuff when the elbow turns towards the camera.
          loft([forearm(.135,.056,.061),forearm(.16,.061,.067),
            forearm(.287,.061,.067),forearm(.30,.053,.061)],tint(coat,1.12),fore,false);
        }
      }
      else tube(elbow,hand,.060,.035,skin,fore);
      buildHand({hand,elbow,sign:s,closed:pose==='fists'||pose==='armed',skin,bone:fore,detail,loft,tube});
    }
    if(s>0&&pose==='armed'){
      const [x,y,z]=hand,weapon=p.weapon||'sidearm',gun=36;
      // Weapon geometry uses its own frame; both palms follow its grip sockets.
      if(weapon==='launcher'){
        // The tube rests above the trigger hand and extends behind the shoulder.
        tube([x,y+.43,z-.19],[x,y-.48,z-.19],.071,.071,'#59654f',gun,8);
        tube([x,y-.46,z-.19],[x,y-.65,z-.19],.104,.038,'#434948',gun,8);
        tube([x,y-.04,z-.19],[x,y-.14,z-.19],.079,.079,'#bdad77',gun,8);
        tube([x,y+.37,z-.19],[x,y+.46,z-.19],.086,.096,'#343c38',gun,8);
        box(x,y+.005,z-.061,.048,.10,.17,'#343c38',gun);
        box(x-.065,y-.09,z-.25,.026,.055,.065,'#3d4741',gun);
        if(detail)box(x,y+.20,z-.116,.11,.18,.038,'#706b4e',gun);
      }else if(['moreland','carbine','marksman','compact'].includes(weapon)){
        const length={moreland:.53,carbine:.59,marksman:.73,compact:.29}[weapon];
        const accent=weapon==='moreland'?'#975d3b':weapon==='marksman'?'#a08d6a':'#4c605d';
        box(x,y-.11,z-.057,.061,.28,.10,'#3a4144',gun);
        tube([x,y-.19,z-.077],[x,y-length,z-.077],.033,.027,'#4b5353',gun);
        box(x,y+.13,z-.04,.067,.19,.10,accent,gun);
        box(x,y-.18,z+.012,.046,.075,.084,'#343b3d',gun);
        if(weapon==='marksman')tube([x,y-.03,z-.15],[x,y-.22,z-.15],.026,.031,'#455051',gun);
      }else{
        const revolver=weapon==='revolver',long=weapon==='mediator';
        box(x,y-(long?.12:.091),z-.037,.047,long?.23:.166,.052,revolver?'#85817a':'#303b40',gun);
        box(x,y-.050,z-.006,.042,.046,.089,revolver?'#794e36':'#383a38',gun);
        if(revolver)tube([x,y-.055,z-.036],[x,y-.11,z-.036],.048,.048,'#737777',gun);
        if(detail)box(x,y-.139,z-.064,.023,.036,.011,'#748084',gun);
      }
    }
    if(s>0&&pose==='phone'){box(hand[0]-.016,hand[1]+.021,hand[2]-.017,.02,.138,.076,'#242d37',fore)}
    if(s<0&&pose==='fish'){tube(hand,add(hand,[.12,.94,-1.36]),.018,.007,'#75513a',fore);tube(add(hand,[.12,.94,-1.36]),add(hand,[.11,-.17,-1.64]),.004,.004,'#c3cfb9',fore,3)}
  }
  if(pose==='luggage'){
    const caseFaces=suitcaseMesh(seed%2?'#718e8d':'#aa7456',true);
    const co=.9523,si=.3052;
    for(const f of caseFaces)
      face(f.points.map(([x,y,z])=>[x+.332,Math.max(.012,y*co+z*si),.415+z*co-y*si]),f.color);
  }
  if(pose==='readPass'){
    const x=.089,y=shoulderY-.127,z=-.267;
    box(x,y,z,.16,.078,.012,'#f2e7cf',17);
    box(x-.061,y,z-.009,.026,.078,.01,'#b77755',17);
    for(let i=0;i<4;i++)box(x+.034+i*.008,y-.012,z-.013,.004,.032,.006,'#4b5957',17);
  }
  if(pose==='carryCase'){
    box(.24,shoulderY-.69,-.04,.18,.26,.36,'#4b665c',17);
    box(.24,shoulderY-.56,-.04,.07,.04,.18,'#343f3e',17);
    box(.336,shoulderY-.69,-.04,.012,.045,.14,'#e2e8de',17);
    box(.337,shoulderY-.69,-.04,.013,.14,.045,'#e2e8de',17);
  }
  if(pose==='carry'){box(0,shoulderY-.356,depth-.345,.43,.219,.33,'#aa805b');for(const s of [-1,1])box(s*.13,shoulderY-.24,depth-.35,.03,.014,.33,'#e4b877')}
  if(pose==='line')for(let j=0;j<(detail?3:1);j++){
    const points=Array.from({length:9},(_,i)=>[.143+.074*Math.cos(TAU*i/9),shoulderY-.245-.098*(1+Math.sin(TAU*i/9)),depth-.358-j*.012]);
    points.forEach((v,i)=>tube(v,points[(i+1)%points.length],.009,.009,'#d5bb86',0,3));
  }
  // Adult proportions: a compact cranium and anatomical shoe last replace the
  // oversized head and broad flat feet at both detail levels.
  if(studio)appendCast({p,key:studio,detail,pose,base,depth,pivots,hands,vertices,faces});
  else for(const v of vertices){
    if(v[3]===32||v[3]===37||v[3]===38){v[0]*=.85;v[1]=headStart+(v[1]-headStart)*.91;v[2]=headZ+(v[2]-headZ)*.91;}
    if(v[3]===34||v[3]===35){const pivot=pivots[v[3]];v[0]=pivot[0]+(v[0]-pivot[0])*.87;v[2]=pivot[2]+(v[2]-pivot[2])*.88;}
  }
  const soles=vertices.filter(v=>(v[3]===34||v[3]===35)&&v[1]<.032);
  if(p.scale&&p.scale!==1){
    for(const point of [...vertices,...Object.values(pivots)])for(let j=0;j<3;j++)point[j]*=p.scale;
  }
  // Grip sockets are part of the mesh so scaled actors retain their reach.
  const weapon=p.weapon||'sidearm',right=hands.right;pivots[36]=right.slice();
  if(p.scale&&p.scale!==1)for(let i=0;i<3;i++)pivots[36][i]*=p.scale;
  const socket=weapon==='launcher'?[-.025,-.025,-.112]:['moreland','carbine','marksman'].includes(weapon)?[-.015,-.10,-.025]:weapon==='compact'?[-.018,-.055,-.015]:[-.035,.025,.015];
  const support=right.map((v,i)=>v+socket[i]);
  if(p.scale&&p.scale!==1)for(const pt of [...Object.values(hands),support])for(let i=0;i<3;i++)pt[i]*=p.scale;
  const result={vertices,faces,headZ,pivots,soles,key,hands,support};
  if(geometry.size>=128)geometry.delete(geometry.keys().next().value);
  geometry.set(key,result);
  return result;
}
// The software renderer, indoor scenes and WebGL use the same small palette of
// rigid joint transforms. A child receives its parent's movement before the
// complete actor is placed on the street or in a seat.
const order=[0,33,32,10,11,14,15,34,35,12,13,16,17,36,37,38];
const parents=[null,0,33,0,0,10,11,14,15,33,33,12,13,33];
const jointIndex=Object.fromEntries(order.map((bone,i)=>[bone,i]));
export const actorMaterial=bone=>-1-jointIndex[bone];
const motions=new WeakMap();
const clamp=n=>Math.max(0,Math.min(1,n));
function ramp(t,a,b){const u=clamp((t-a)/(b-a));return u*u*(3-2*u)}
function joint(m,bone,parent,p,x,y,z,dx=0,dy=0,dz=0){
  const off=jointIndex[bone]*16,par=jointIndex[parent]*16;
  const cx=Math.cos(x),sx=Math.sin(x),cy=Math.cos(y),sy=Math.sin(y),cz=Math.cos(z),sz=Math.sin(z);
  const a=cz*cy,b=sz*cy,c=sy,d=-cz*sy*sx-sz*cx,e=-sz*sy*sx+cz*cx,f=cy*sx;
  const g=-cz*sy*cx+sz*sx,h=-sz*sy*cx-cz*sx,i=cy*cx;
  const tx=p[0]*(1-a)-p[1]*d-p[2]*g+dx,ty=p[1]*(1-e)-p[0]*b-p[2]*h+dy,tz=p[2]*(1-i)-p[0]*c-p[1]*f+dz;
  if(parent===null){
    m[off]=a;m[off+1]=b;m[off+2]=c;m[off+4]=d;m[off+5]=e;m[off+6]=f;
    m[off+8]=g;m[off+9]=h;m[off+10]=i;m[off+12]=tx;m[off+13]=ty;m[off+14]=tz;
  }else for(let k=0;k<3;k++){
    const l=m[par+k],v=m[par+4+k],w=m[par+8+k];
    m[off+k]=l*a+v*b+w*c;m[off+4+k]=l*d+v*e+w*f;m[off+8+k]=l*g+v*h+w*i;
    m[off+12+k]=l*tx+v*ty+w*tz+m[par+12+k];
  }
  m[off+15]=1;
}
export function actorElevation(p,time){
  if(Number.isFinite(p.y))return p.y;
  return p.swimming?(p.walk?-1.29:-1.49)+.035*Math.sin(time*2.4):0;
}
export function actorMovement(p,time,mesh=actorGeometry(p,false)){
  let state=motions.get(p);
  if(!state){state={matrices:new Float32Array(order.length*16)};motions.set(p,state)}
  let pose=poseOf(p),t=clamp(p.actionT||0);
  if(p.fallen>0&&!actionPoses.has(pose)){
    if(!state.lastFallen||p.fallen>state.lastFallen)state.fallStart=p.fallen;
    const elapsed=state.fallStart-p.fallen;
    pose=p.fallen<.9?'rise':elapsed<.47?'stumble':'down';
    t=pose==='rise'?1-p.fallen/.9:clamp(elapsed/.47);
  }
  state.lastFallen=Math.max(0,p.fallen||0);
  const m=state.matrices,j=mesh.pivots;
  const authored=combatPoseNames.has(pose)&&pose!=='collapse';
  const clip=authored?combatRotations(pose,t,state.clip||(state.clip=new Float32Array(combatChannelCount))):null;
  if(clip){
    for(let i=0;i<13;i++){
      // Mirror the shooting arm and the take-off leg after a crossover.
      const mirror=pose==='layup'&&p.hand===-1,sign=mirror?-1:1;
      const bone=order[i],base=3*(mirror&&i>=3?i+(i%2===1?1:-1):i);
      // Parent indices follow the pelvis, spine, head, legs, arms hierarchy.
      joint(m,bone,parents[i],j[bone],clip[base],sign*clip[base+1],sign*clip[base+2],
        i===0?clip[39]:0,i===0?clip[40]:0,i===0?clip[41]:0);
    }
    joint(m,36,33,j[36],0,0,0);
    plantFeet(mesh,m,.014);
    state.lastFallen=Math.max(0,p.fallen||0);
    return finishImpactPose(p,mesh,state,time);
  }
  // Stable identity offsets keep breathing and glances continuous across map cells.
  const profile=appearanceVariant(p),offset=profile*1.57;
  const stepping=!!p.walk||p.walk===0&&Math.abs(p.speed)>.01;
  const phase=stepping?p.walk:time*2.15+offset,beat=Math.sin(phase);
  const glance=.72*Math.sin(time*.81+offset)+.28*Math.sin(time*1.91+offset);
  const exit=pose==='unboard',ride=pose==='ride',carShot=pose==='driveFire',drive=pose==='drive'||carShot,board=pose==='board',pull=pose==='pull',eject=pose==='eject',rising=pose==='rise',down=pose==='down',collapse=pose==='collapse';
  const fall=collapse?ramp(t,.08,.78):eject?ramp(t,.17,.85):pose==='stumble'?ramp(t,0,1):down?1:rising?1-ramp(t,.13,.94):0;
  const seated=drive||ride?1:exit?1-ramp(t,.13,.92):board?ramp(t,.10,.93):eject?1-ramp(t,.05,.68):0;
  const reach=pull?ramp(t,0,.28)*(1-ramp(t,.70,1)):0;
  const tug=pull?ramp(t,.29,.62)*(1-ramp(t,.62,1)):0;
  const fear=pose==='cower'?t:0,startle=pose==='startled'?t:0,panic=pose==='panicRun';
  const crouch=pose==='attend'?.95*t:fear?.95*fear:rising?Math.sin(Math.PI*t):exit?.53*Math.sin(Math.PI*t):board?Math.sin(Math.PI*t)*.65:0;
  const impact=collapse?Math.sin(Math.PI*ramp(t,.70,1))*.042:eject?Math.sin(Math.PI*ramp(t,.66,1))*.075:0;
  const melee=pose==='punch',guard=pose==='block'||pose==='restrain',hit=pose==='hit';
  const aiming=pose==='aim'||pose==='fire',carrying=pose==='carryArms',reload=pose==='reload';
  const seatTurn=carShot?Math.max(-1.20,Math.min(1.20,p.aimYaw||0)):0;
  const aimPitch=(aiming||carShot)&&Number.isFinite(p.aimPitch)?Math.max(-Math.PI/2,Math.min(Math.PI/2,p.aimPitch)):0;
  const jab=melee?ramp(t,.16,.38)*(1-ramp(t,.40,.89)):0,windup=melee?Math.sin(Math.PI*ramp(t,0,.22)):0;
  const recoil=pose==='fire'||carShot?Math.sin(Math.PI*ramp(t,0,.67)):0;
  const flinch=hit?Math.sin(Math.PI*ramp(t,0,.95)):0;
  const load=reload?Math.sin(Math.PI*t):0,weight=melee||guard||aiming||reload?.085:0;
  const exitStep=exit?Math.sin(Math.PI*t):0,doorSide=p.doorSide||-1;
  const walking=stepping&&(!actionPoses.has(pose)||aiming||carrying||melee||guard||reload)&&pose!=='sit'&&pose!=='helm';
  const swim=p.swimming?1:0,crawl=swim&&stepping?1:0;
  const braced=armedPoses.has(pose)&&pose!=='driveFire';
  const launcher=p.weapon==='launcher',longGun=launcher||['moreland','carbine','marksman','compact'].includes(p.weapon);
  const run=walking&&!swim?clamp(((Math.abs(p.speed)||2)-(p.lead?5.6:1.8))/(p.lead?2.4:1.2)):0;
  const gait=walking&&!swim?(p.gaitBlend??1)*Math.min(1.38,Math.max(.72,Math.abs(p.speed||2)*.42))*(pose==='carry'?.64:aiming||guard?.55:1):0;
  // With a low seat the knees rise and the shins extend towards the
  // pedals. Counter-rotate the ankle to keep the sole on the cabin floor.
  const lowSeat=Number.isFinite(p.y)?seated*clamp((.359-p.y)/.441):0;
  const dance=pose==='dance'?1:0,breath=Math.sin(time*1.83+offset);
  const relaxed=(1-seated)*(1-fall)*(1-crouch)*(1-swim)*(1-reach)*(1-clamp(gait))*(braced||guard||melee||hit||dance||fear||startle?0:1);
  const settle=relaxed*Math.sin(time*.93+offset);
  const sway=gait*(braced?.014:.026)*beat+dance*.105*beat;
  const accent=pose==='talk'?Math.max(0,Math.sin(phase*1.27))**3:0;
  const listening=pose==='watch'?Math.max(0,Math.sin(time*2.6+offset))**4:0;
  const step=dance*Math.sin(phase*1.45);
  const torsoGait=gait*(braced?.18:1);
  const rootPitch=fall*1.49-run*.13-swim*.26-crawl*.70-seated*.025-crouch*.41+.21*startle-reach*.24+tug*.40+.26*flinch-.13*jab-.06*weight+.09*aimPitch;
  joint(m,0,null,j[0],rootPitch,.032*torsoGait*beat+.13*windup-.27*jab,fall*.105+sway+.019*settle+.15*flinch-.13*exitStep*doorSide,
    .019*gait*Math.cos(phase)+.016*settle+.063*step,-.079*step*step-.371*seated-.68*fall-.22*crouch-.045*reach-weight-.017*gait*(1+Math.cos(phase*2))+.003*relaxed*breath+impact,0);
  joint(m,33,0,j[33],.008*breath-.041*accent+.12*seated-.09*run+.09*crawl*Math.cos(phase)-.11*reach+.17*tug+.11*recoil-.14*jab+.20*flinch+.16*aimPitch,.50*seatTurn-.075*torsoGait*beat+.24*crawl*Math.sin(phase)+.105*dance*Math.sin(phase*.65)+.22*tug+.30*windup-.45*jab+.17*exitStep*doorSide,-sway*.55-.034*settle+.09*flinch);
  const gaze=(pose==='watch'?.30:pose==='talk'?.23:.13-.058*seated)*glance;
  joint(m,32,33,j[32],.021*breath-.087*listening+.04*accent+.08*fall-.06*tug+.44*crawl+((pose==='talk'||pose==='line')?.047*Math.sin(time*2.3):0)+.09*recoil-.15*load-.09*flinch+.40*aimPitch,
    .25*seatTurn+gaze*(aiming||melee?.12:1)-.11*tug+.19*jab+exitStep*doorSide*.23+(board?-.25*Math.sin(t*Math.PI):0),.023*glance-.07*fall+.012*settle);
  for(let side=0;side<2;side++){
    const sign=side===0?-1:1,cycle=phase+side*Math.PI;
    const lateral=aiming?Math.sin(p.strideAngle||0):0;
    // Heel strike at pi/2, stance on the falling half-cycle, then toe-off.
    const stride=gait*Math.sin(cycle)*(aiming?Math.cos(p.strideAngle||0):1);
    const lift=Math.max(0,Math.cos(cycle+.28)),swing=gait*lift*lift;
    const contact=gait*Math.max(0,-Math.cos(cycle)),brace=Math.sin(Math.PI*fall);
    const bounce=dance*(.11+.27*Math.max(0,sign*step));
    const thigh=.63*lowSeat+bounce+(.47+.10*run)*stride+.32*swing+.07*contact+.05*gait+swim*(.22+.24*Math.sin(cycle))+1.49*seated+.48*crouch+.37*fall+(down?.027*breath:0)+.67*weight+(melee?(side?.13:-.17)*jab:0)+exitStep*(sign===doorSide?.33:-.20);
    const knee=.60*lowSeat-1.8*bounce-(.76+.43*run)*swing-.14*contact-.10*gait-swim*(.32+.30*Math.max(0,Math.sin(cycle+.5)))-1.63*seated-.99*crouch-fall*(side?.40:.63)-1.13*weight-exitStep*(sign===doorSide?.17:.42);
    joint(m,10+side,0,j[10+side],thigh,0,.42*lateral*gait*Math.sin(cycle)+sign*(.025*gait+fall*(side?.17:.28)+.04*seated+.26*exitStep*(sign===doorSide?1:.4)));
    joint(m,14+side,10+side,j[14+side],knee,0,0);
    joint(m,34+side,14+side,j[34+side],-1.16*lowSeat+.8*bounce-(.39+.09*run)*stride+.31*swing+.07*contact+.05*gait+.12*seated,0,0);
    let upper=-stride*(.46+.24*run),elbow=.035+run*.74+.28*Math.max(0,-stride),spread=.012*sign;
    upper+=.042*gait*Math.cos(cycle)-.094*relaxed+.025*relaxed*Math.sin(time*1.83+offset+side);
    elbow+=.15*relaxed+.08*gait*Math.max(0,-Math.sin(cycle-.38));
    spread+=sign*(.032*relaxed+.021*gait);
    if(swim){
      const recovery=Math.max(0,-Math.sin(cycle));
      upper=crawl?1.19+1.51*Math.cos(cycle+.18*Math.sin(cycle)):.43+.18*Math.cos(cycle);
      elbow=crawl?.17+1.04*recovery+.33*Math.max(0,Math.sin(cycle-.37)):.47+.45*Math.sin(cycle+.41);
      spread=sign*(crawl?.18+.64*recovery:.63+.19*Math.sin(cycle));
    }
    if(pose==='talk'){
      upper+=side?.12*beat+.15*accent:-.06*beat;
      elbow+=side?.16*(1+Math.sin(time*1.95))-.19*accent:.13*accent;
      spread+=side?.18*accent:-.07*accent;
    }
    if(pose==='readPass'){upper+=.09*Math.sin(time*1.2);elbow+=.12+.076*Math.cos(time*1.2);spread+=sign*.018*beat}
    if(pose==='phone'&&side){elbow+=.075*Math.sin(time*1.5);spread+=.028*glance}
    if(pose==='sit'){upper+=.07*Math.sin(time*.92+side);elbow+=.09*Math.sin(time*.83+side*.4)}
    if(pose==='carry'){upper*=.15;elbow=.055+.045*Math.cos(phase*2)}
    if(pose==='wave'&&side){spread+=.23*Math.sin(time*4.8);elbow+=.17*Math.sin(time*4.8-.65);}
    if(dance){upper+=.28*Math.sin(cycle);spread+=sign*.21*Math.sin(phase*1.13);elbow+=.27*(1+Math.cos(cycle*.64));}
    if(pose==='line'||pose==='handlebags'||pose==='fish')elbow+=.13*(1+Math.sin(time*(pose==='fish'?.74:1.47)+side*.65));
    const wheel=Math.max(-1,Math.min(1,p.steer||0));
    upper+=seated*(.90+sign*.19*wheel)+reach*(1.18-sign*.12)-tug*.76+fall*(side?.06:-.08)+.85*brace+crouch*.36;
    elbow+=seated*.62+reach*.18+tug*1.04+fall*(side?.12:.27)+.54*brace+.35*crouch;
    spread+=sign*(reach*.06+fall*(side?.78:.61)+.24*crouch);
    if(ride||exit&&p.passenger){upper-=.64*seated;elbow-=.35*seated}
    if(exit){
      const handle=sign===doorSide?p.doorReach||0:0;
      upper+=exitStep*(sign===doorSide?.68:-.17)+.40*handle;
      spread+=exitStep*sign*(sign===doorSide?.45:.20)+sign*.58*handle;
      elbow-=.32*handle;
    }
    let inward=0;
    if(melee||guard||hit){
      upper+=side?.72:.82;elbow+=side?1.42:1.27;spread+=sign*(.15+.26*flinch);
      if(side){upper+=.92*jab-.46*windup;elbow-=1.31*jab+.12*windup;inward=-.30*jab}
      else{elbow+=.24*jab;upper-=.16*jab}
      if(pose==='restrain'){upper+=.48;elbow-=.9;inward=sign*.22}
    }
    if(carrying){
      // Carrying locks the upper body around the weapon; the legs still stride.
      upper=side?(launcher?.30:longGun?.44:.52):.74;
      elbow=side?(launcher?1.26:longGun?.94:.89):.68;
      inward=side?(launcher?-.10:-.28):.42;spread=sign*.025;
    }
    if(aiming||reload){
      // Separate lower-body locomotion from the stable aim layer. Launchers
      // stay against the shoulder; rifles use a tucked firing elbow.
      upper=(side?(launcher?.43:longGun?.73:1.31):1.08)+.77*aimPitch;
      elbow=side?(launcher?1.13:longGun?.85:.325):.615;
      inward=side?(launcher?-.10:longGun?-.20:-.31):.48;spread=sign*.025;
      upper+=recoil*.15-load*(side?.23:.68);elbow+=recoil*.09+load*(side?.72:1.12);
      spread+=sign*(.024+.13*load);
    }
    if(carShot&&side){upper=1.37+.72*aimPitch+.13*recoil;elbow=.24+.12*recoil;inward=.32*seatTurn-.14;spread=.045}
    if(pose==='receiveCare'){upper+=side?.44:.67;elbow+=side?1.72:1.23;inward=sign*(side?.62:.42);spread+=sign*.08}
    if(pose==='attend'){upper+=.85+.10*Math.sin(time*2);elbow+=.70+.12*Math.cos(time*2.4+side);inward=sign*.26}
    if(fear||startle){
      const flinch=fear||startle;
      upper+=flinch*(fear?1.78:1.24);elbow+=flinch*(fear?1.36:1.58);
      spread+=sign*flinch*(fear?.25:.44);inward+=sign*.34*flinch;
    }
    if(pose==='dribble'){
      const onBall=side===(p.hand===-1?0:1),high=t*t;
      upper=onBall?.21+.35*high:.68-.18*stride;
      elbow=onBall?.12+.89*high:.79;
      spread=sign*(onBall?.17+.045*(1-high):.29);
      inward=onBall?-.05*sign:.19*sign;
    }else if(pose==='defend'){
      upper=.64+.05*stride;spread=sign*1.06;inward=-.12*sign;elbow=.26;
    }
    if(panic){elbow+=.59;spread+=sign*.13;upper-=.26*stride;}
    if(pose==='surrender'){
      const up=ramp(t,0,1);
      // Elbows open to the side and bent forearms rise beside the head.
      spread+=sign*(1.31+.022*breath)*up;upper+=(.33+.026*glance)*up;
      elbow+=1.57*up;inward=sign*.83*up;
    }
    joint(m,12+side,33,j[12+side],upper,inward,spread);
    joint(m,16+side,12+side,j[16+side],elbow,sign*.16*seated,0);
  }
  joint(m,36,33,j[36],0,0,0);
  if((braced||carShot)&&!p.swimming)constrainWeaponRig(mesh,m,p,{load,recoil,aimPitch,carShot,seatTurn,carrying,longGun,launcher});
  // Plant the supporting shoe as the opposite knee lifts, including during
  // a kneel or recovery. The vehicle sets the seated footwell height itself.
  if(dance||(walking&&!swim)||reach>1e-5||fall>1e-5||crouch>1e-5||weight||flinch){
    plantFeet(mesh,m,walking?.024:.014,1-ramp(seated,0,.98));
  }
  return finishImpactPose(p,mesh,state,time);
}
// Solve the support arm against the actual moving weapon socket. Both renderers
// receive these same matrices. No per-frame geometry or extra draw call is needed.
function constrainWeaponRig(mesh,m,p,{load,recoil,aimPitch,carShot,seatTurn,carrying,longGun,launcher}){
  const scale=p.scale||1,rest=mesh.hands.right;
  // One independently aimed weapon frame drives both grip sockets. This keeps
  // the barrel stable and allows each elbow to bend naturally around the grip.
  const x=(launcher?.17:longGun?.10:.075)*scale;
  const y=((launcher?1.225:longGun?1.27:carrying?1.18:1.35)+(longGun?.10:.25)*Math.sin(aimPitch)-load*.055)*scale;
  const z=((launcher?-.18:longGun?-.255:carrying?-.285:-.39)*Math.cos(aimPitch*.8)+recoil*.043)*scale;
  const pitch=(carrying?(launcher?1.57:1.20):Math.PI/2)+aimPitch*.75+recoil*.045-load*.28;
  joint(m,36,33,rest,pitch,carShot?seatTurn*.48:0,launcher?0:-.025,x-rest[0],y-rest[1],z-rest[2]);
  const transform=(point,bone)=>{
    const off=jointIndex[bone]*16;
    return point.map((_,i)=>m[off+i]*point[0]+m[off+4+i]*point[1]+m[off+8+i]*point[2]+m[off+12+i]);
  };
  for(const side of carShot?[1]:[0,1]){
    const sign=side?1:-1,bone=12+side,fore=16+side;
    const shoulder=transform(mesh.pivots[bone],33);
    const socket=transform(side?rest:mesh.support,36);
    const magazine=load&&!side?load:0;
    const goal=socket.map((v,i)=>v+magazine*scale*(i===1?-.12:i===2?.06:-.025));
    const bindShoulder=mesh.pivots[bone],bindElbow=mesh.pivots[fore],bindHand=mesh.hands[side?'right':'left'];
    const length=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
    const upper=length(bindShoulder,bindElbow),lower=length(bindElbow,bindHand);
    const delta=goal.map((v,i)=>v-shoulder[i]),actual=Math.hypot(...delta),axis=unit(delta);
    const distance=Math.min(upper+lower-.001,Math.max(Math.abs(upper-lower)+.001,actual));
    const hand=shoulder.map((v,i)=>v+axis[i]*distance);
    const along=(upper*upper-lower*lower+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,upper*upper-along*along));
    const elbowHint=transform([bindShoulder[0]+sign*.20*scale,bindShoulder[1]-.35*scale,bindShoulder[2]+.04*scale],33);
    const hint=elbowHint.map((v,i)=>v-shoulder[i]),projection=hint.reduce((n,v,i)=>n+v*axis[i],0);
    let bend=unit(hint.map((v,i)=>v-axis[i]*projection));
    if(Math.hypot(...bend)<.01)bend=unit(cross(axis,[0,0,1]));
    const elbow=shoulder.map((v,i)=>v+axis[i]*along+bend[i]*height);
    segmentMatrix(m,bone,bindShoulder,bindElbow,shoulder,elbow);
    segmentMatrix(m,fore,bindElbow,bindHand,elbow,hand);
  }
}
function segmentMatrix(m,bone,a,b,targetA,targetB){
  const from=unit(b.map((v,i)=>v-a[i])),to=unit(targetB.map((v,i)=>v-targetA[i]));
  const v=cross(from,to),c=Math.max(-1,Math.min(1,from.reduce((n,x,i)=>n+x*to[i],0)));
  // These arm directions never oppose exactly, but retain a safe 180° case.
  const k=c>-.99999?1/(1+c):0,off=jointIndex[bone]*16;
  const fallback=c<=-.99999?unit(cross(from,Math.abs(from[0])<.9?[1,0,0]:[0,1,0])):null;
  const rotate=p=>{const q=cross(v,p),r=cross(v,q);return p.map((x,i)=>fallback?-x+2*fallback[i]*p.reduce((n,y,j)=>n+y*fallback[j],0):x+q[i]+r[i]*k);};
  const columns=[[1,0,0],[0,1,0],[0,0,1]].map(rotate),rotated=rotate(a);
  m.fill(0,off,off+16);
  for(let i=0;i<3;i++){for(let j=0;j<3;j++)m[off+j*4+i]=columns[j][i];m[off+12+i]=targetA[i]-rotated[i];}
  m[off+15]=1;
}
function finishImpactPose(p,mesh,state,time){
  const r=p.duel?.rig;
  if(r)applyVehicleRagdoll(state.matrices,mesh,r,p.pose==='rise'?1-ramp(p.actionT,0,.75):1);
  // Blink lids tuck behind the brow between blinks. Speech moves only the
  // lower lip and both joints inherit the final head pose, including falls.
  const offset=appearanceVariant(p)*.87,cycle=(time+offset)%4.37;
  const blink=ramp(cycle,.02,.095)*(1-ramp(cycle,.11,.23));
  const speech=p.pose==='talk'?.044*(1+Math.sin(16*time+.8*Math.sin(time*9))):0;
  const scale=p.scale||1;
  joint(state.matrices,37,32,mesh.pivots[37],0,0,0,0,.019*scale*(1-blink),.026*scale*(1-blink));
  joint(state.matrices,38,32,mesh.pivots[38],-speech,0,0);
  return state;
}
function plantFeet(mesh,m,height,weight=1){
  let floor=Infinity;
  for(const [x,y,z,bone] of mesh.soles){
    const k=jointIndex[bone]*16;
    floor=Math.min(floor,m[k+1]*x+m[k+5]*y+m[k+9]*z+m[k+13]);
  }
  const correction=(height-floor)*weight;
  for(let i=13;i<m.length;i+=16)m[i]+=correction;
}
export function articulatePoint(v,m){
  const j=jointIndex[v[3]]*16,a=m.matrices,x=v[0],y=v[1],z=v[2];
  return [a[j]*x+a[j+4]*y+a[j+8]*z+a[j+12],
    a[j+1]*x+a[j+5]*y+a[j+9]*z+a[j+13],a[j+2]*x+a[j+6]*y+a[j+10]*z+a[j+14]];
}
