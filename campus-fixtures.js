// An orthogonal local frame keeps the visible door openings, furniture and their collision
// rectangles coincident for storefronts facing any of the four sides of a court.
const brass='#b89a68', ivory='#f2e4c8', wood='#9b7657', steel='#899699', glass='#8eabad';
const tones={
  books:'#47685e',music:'#5b586d',apparel:'#976b76',maker:'#956f51',sport:'#476d80',cafe:'#745448',food:'#985f4a',
  market:'#58776a',bakery:'#ac7650',garden:'#426f59',wares:'#597d79',arcade:'#504873',art:'#6e676c',photo:'#526574',
  cinema:'#634e60',produce:'#5c7951',clinic:'#598d8a',imaging:'#607e96',pharmacy:'#658e74',rehab:'#63868b',lounge:'#8c7c75',
  class:'#647b83',desk:'#697f79',archive:'#6c735e',home:'#a17d65',report:'#4b687c',property:'#8c7958',forum:'#627287'
};
const services={
  books:['Buy a paperback','book','The staff pick comes with a bookmark printed for this branch.'],
  apparel:['Buy a shirt','apparel','The attendant folds a shirt from the local collection.'],
  snack:['Buy a snack','snack','There is a fresh delivery on the counter.'],cafe:['Order a coffee','coffee','The barista fills a cup at the espresso machine.'],
  food:['Order a meal','meal','The kitchen sends a freshly plated meal across the pass.'],bakery:['Buy a pastry','snack','Today’s pastries are cooling behind the bread counter.'],
  market:['Buy groceries','groceries','The cashier fills a grocery bag.'],produce:['Buy fresh produce','groceries','Fresh produce is packed by the market team.'],
  wares:['Buy a keepsake','shopping','The shopkeeper wraps a small keepsake in tissue paper.'],arcade:['Play Tide Runner','arcade','The start lamp on the Tide Runner cabinet begins to blink.'],
  clinic:['Check in for treatment','treatment','The nurse checks the next appointment.'],report:['File an incident report','report','The officer opens the public incident register.']
};
const details={
  music:['Browse the listening shelves','Labeled sleeves divide the listening catalogue by style. A turntable is set out beside the listening desk.'],
  maker:['Inspect the workbench','A demonstration is laid out in stages from raw material to the finished piece. The tools are arranged along the wall rack.'],
  sport:['Browse the equipment','The racks carry equipment in graded sizes. A floor display shows the fittings up close.'],
  garden:['Inspect the plants','Labels identify the shade-loving plants and mark which specimens grow locally.'],
  art:['View the exhibition','The wall labels pair each piece with a material sample and a note from its maker.'],
  photo:['Inspect the display','Lit panels and an optical bench let visitors study the image series at close range.'],
  cinema:['Check the programme','The foyer board lists today’s short programmes. A projector throws its light across the rows of seats.'],
  imaging:['Visit the imaging display','A ring scanner and backlit image panels introduce the equipment used by the department.'],
  pharmacy:['Speak to the pharmacist','The pharmacist explains the collection counter and points visitors back to patient reception for appointments.'],
  rehab:['Visit the exercise studio','Practice rails, mat stations and mobility equipment share the supervised studio.'],
  lounge:['Visit the lounge','Reading lamps, upholstered seats and a quiet table fill the waiting area.'],
  class:['Check the classroom schedule','The posted timetable lists drop-in sessions and community workshops. The teaching materials are already laid out.'],
  desk:['Ask at the information desk','A staff member explains the public counter hours and where to find the forms for this department.'],
  archive:['Browse the public archive','The drawer index and reading copies are available at the consultation desk.'],
  home:['Explore the demonstration room','The demonstration apartment has several counter heights and an accessible work surface.'],
  property:['Ask about lost property','The clerk checks the register and explains the appointment process for collecting an item.'],
  forum:['Visit the public gallery','The gallery faces the speaker’s desk. Session times are displayed by the door.']
};

export function campusMaterials(atlas){
  const cache=new Map();
  return (title,sub,bg,mode='sign')=>{
    const key=[mode,title,sub,bg].join('|');
    if(cache.has(key))return cache.get(key);
    const tex=atlas(448,128,(c,w,h)=>{
      c.fillStyle=bg;c.fillRect(0,0,w,h);c.strokeStyle=ivory;c.fillStyle=ivory;
      if(mode==='window'){
        // A deep display window in front of the real, enterable room. The lit silhouettes
        // stay readable on a phone even when the smaller interior props are culled.
        const grad=c.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#344a4e');grad.addColorStop(.70,bg);grad.addColorStop(1,'#baa480');
        c.fillStyle=grad;c.fillRect(0,0,w,h);c.fillStyle='#ddc9a5';c.fillRect(0,100,w,4);
        for(let i=0;i<6;i++){
          const x=24+i*71,j=(i*3+title.length)%5;
          c.fillStyle=i%2?'#a99075':'#cfb892';c.fillRect(x,88-j*2,41,10+j*2);
          c.fillStyle=['#c9b08b','#9eaea1','#c89079','#b4c1ae','#c4ae8f'][j];
          if(title==='apparel'||title==='sport'){
            c.beginPath();c.arc(x+20,36,5,0,Math.PI*2);c.fill();c.beginPath();c.moveTo(x+16,43);c.lineTo(x+26,43);c.lineTo(x+35,53);c.lineTo(x+30,58);c.lineTo(x+26,53);c.lineTo(x+30,77);c.lineTo(x+13,77);c.lineTo(x+16,54);c.lineTo(x+10,59);c.lineTo(x+6,53);c.closePath();c.fill();c.fillRect(x+20,77,2,10);
          }else if(['clinic','imaging','rehab','photo','art','forum','desk','report','class'].includes(title)){
            c.fillRect(x+3,37,34,35);c.fillStyle='#506666';c.fillRect(x+6,40,28,26);c.strokeStyle='#d4dbc4';c.lineWidth=2;c.beginPath();c.moveTo(x+9,57);c.lineTo(x+14,55);c.lineTo(x+18,60);c.lineTo(x+21,46);c.lineTo(x+25,57);c.lineTo(x+32,55);c.stroke();c.fillStyle='#c5b398';c.fillRect(x+18,72,4,15);
          }else if(title==='garden'||title==='produce'){
            for(let j=0;j<4;j++){c.fillStyle=j%2?'#98ad7f':'#7b9876';c.beginPath();c.ellipse(x+12+j*5,62-j*2,5,13,j*.4-.6,0,Math.PI*2);c.fill();}
            c.fillStyle='#c39577';c.fillRect(x+11,71,22,16);
          }else{
            for(let j=0;j<5;j++){const ht=20+((i*7+j*3)%17);c.fillRect(x+j*7,83-ht,5,ht);c.fillStyle=j%2?'#c8ab84':'#8fa69f';}
          }
        }
        c.strokeStyle='#f0e2c6';c.lineWidth=1;c.globalAlpha=.4;for(const q of [53,149,275,365]){c.beginPath();c.moveTo(q,4);c.lineTo(q-28,50);c.stroke();}
        c.globalAlpha=1;c.fillStyle='#ecdbb0';for(let j=0;j<9;j++)c.fillRect(14+j*51,4,11,2);
      }else if(mode==='stock'){
        for(let r=0;r<3;r++){
          for(let i=0;i<20;i++){
            const x=i*22+4,y=10+r*40,sz=(i*17+r*3)%10;
            c.fillStyle=['#b77d61','#bdaf79','#7e9ea1','#d6c6a2','#997989','#8b9b75'][(i+r*3)%6];
            if(title==='greenery'){
              c.beginPath();c.ellipse(x+8,y+12,7,10,-.5,0,Math.PI*2);c.fill();c.fillStyle='#a57a5d';c.fillRect(x+4,y+20,10,7);
            }else if(title==='archive'){
              c.fillStyle=r%2?'#8e9181':'#939785';c.fillRect(x,y,18,27);c.fillStyle=ivory;c.fillRect(x+4,y+6,10,3);c.fillStyle='#555950';c.fillRect(x+8,y+15,4,2);
            }else{
              c.fillRect(x,y+sz,16,28-sz);c.fillStyle=ivory;c.fillRect(x+3,y+sz+6,10,title==='books'?2:6);
            }
          }
          c.fillStyle='#b19c7c';c.fillRect(0,36+r*40,w,4);
        }
      }else if(mode==='art'){
        c.fillStyle='#b9a787';c.fillRect(0,h*.61,w,h*.39);c.fillStyle='#d6aa76';c.beginPath();c.arc(w*.7,h*.33,h*.14,0,Math.PI*2);c.fill();
        for(let i=0;i<13;i++){const x=i*w/12,y=h*(.40+.17*Math.sin(i*1.7+title.length));c.fillStyle=i%2?'#74908b':'#799b95';c.fillRect(x,y,w*.073,h*.62-y);}
        c.fillStyle='#63898a';c.fillRect(0,h*.66,w,h*.34);c.fillStyle='#d1c5a4';for(let i=0;i<12;i++)c.fillRect(i*39%w,h*.71+i*2,16+i*3,1);
      }else{
        c.lineWidth=2;c.strokeRect(5,5,w-10,h-10);c.textAlign='center';c.textBaseline='middle';
        let sz=sub?40:45;c.font='600 '+sz+'px Georgia';while(sz>18&&c.measureText(title).width>w-34)c.font='600 '+--sz+'px Georgia';
        c.fillText(title,w/2,sub?49:64,w-22);
        if(sub){c.font='600 17px system-ui';c.fillText(sub,w/2,93,w-24);}
      }
    });
    cache.set(key,tex);return tex;
  };
}
export function frame(g,texture,origin,dx=1,dz=0){
  const point=(u,v)=>({x:origin.x+dx*u+dz*v,z:origin.z+dz*u-dx*v});
  function box(u,y,v,w,h,d,col,opt){
    const p=point(u,v);g.box(p.x,y,p.z,dx?w:d,h,dx?d:w,col,opt);
  }
  function block(u,v,w,d){const p=point(u,v);g.block(p.x,p.z,dx?w:d,dx?d:w);}
  function solid(u,v,w,d,h,c){box(u,h*.5,v,w,h,d,c);block(u,v,w,d);}
  function floor(u,v,w,d,y,c,opt){const p=point(u,v);g.floor(p.x,p.z,dx?w:d,dx?d:w,y,c,opt);}
  function tube(u,y,v,r,h,c,n=9){const p=point(u,v);g.tube(p.x,y,p.z,r,h,c,n);}
  function mark(u,y,v,w,h,tex){
    // The texture is split into four strips for perspective-correct drawing near doorways.
    for(let j=0;j<4;j++){
      const a=j/4,b=(j+1)/4,left=point(u+(a-.5)*w,v),right=point(u+(b-.5)*w,v);
      g.face([[left.x,y+h*.5,left.z],[right.x,y+h*.5,right.z],[right.x,y-h*.5,right.z],[left.x,y-h*.5,left.z]],'#ffffff',
        {tex,uv:[[a,0],[b,0],[b,1],[a,1]],emit:true,order:-.08});
    }
  }
  function sign(u,y,v,w,h,title,sub,bg,mode){mark(u,y,v,w,h,texture(title,sub,bg,mode));}
  return {g,texture,point,box,solid,block,tube,floor,mark,sign};
}
function bench(f,u,v,w=3,tone='#81928b'){
  f.solid(u,v,w,.75,.44,tone);f.box(u,.70,v+.29,w,.49,.12,tone);
  f.box(u,.19,v-.38,w-.26,.10,.06,brass);
}
function plant(f,u,v,h=1.9){const p=f.point(u,v);f.g.plant(p.x,p.z,h);}
function shelf(f,u,v,w,style){
  f.solid(u,v,w,.85,1.85,wood);f.sign(u,.94,v-.435,w-.13,1.69,style,'','#5b554c','stock');
  f.box(u,1.89,v,w+.08,.095,.96,brass);
}
function bed(f,u,v){
  f.solid(u,v,1.25,2.22,.49,'#7d999a');f.box(u,.61,v,1.22,.23,2.17,'#e8e3d7');
  f.box(u,.77,v+.68,.85,.11,.51,ivory);f.box(u,.745,v-.30,1.20,.04,1.16,'#91b1a9');
  f.box(u-.84,1.07,v+.72,.07,1.99,.07,steel);f.box(u-.82,1.83,v+.72,.23,.39,.09,'#bad4c8');
}
function garments(f,u,v,tone){
  for(const s of [-1,1]){f.box(u+s*1.2,.96,v,.08,1.87,.09,brass);f.box(u+s*1.2,.12,v,.26,.14,.61,steel);}
  f.box(u,1.86,v,2.5,.07,.09,steel);f.block(u,v,2.5,.63);
  for(let i=0;i<6;i++){const x=u-.97+i*.38;f.box(x,1.33,v,.28,.69,.22,[tone,'#768b87','#b29a7f'][i%3]);f.box(x,1.58,v,.36,.16,.19,ivory);}
}
function cabinet(f,u,v,tone){
  f.solid(u,v,1.23,.93,1.64,tone);f.box(u,1.29,v-.48,.91,.60,.08,'#384853');
  f.box(u,1.30,v-.53,.72,.41,.03,'#86b8ae',{emit:true});f.box(u,.87,v-.56,1.13,.13,.27,brass);
  f.tube(u-.29,.94,v-.58,.065,.12,'#b37871',7);
}
function optic(f,u,v,kind){
  if(kind==='imaging'){
    f.solid(u,v,2.1,.95,.45,'#9bada6');
    // An open-sided scanner gantry has a visible bore, table and operator screen.
    for(const s of [-1,1])f.box(u+s*.76,1.1,v,.35,1.37,.85,'#a6bab5');
    f.box(u,1.82,v,1.83,.30,.87,'#b6c7bd');f.box(u,.70,v-.91,.93,.16,2.15,ivory);f.block(u,v-.87,1.0,2.01);
  }else{
    f.solid(u,v,2.52,.99,.86,wood);for(const s of [-1,1]){f.box(u+s*.50,1.07,v,.54,.34,.36,'#465259');f.tube(u+s*.50,1.24,v,.17,.11,steel,8);}
  }
}
function furniture(f,kind,w,D,tone){
  const mid=D*.54,left=-w*.48+.6,right=-left;
  switch(kind){
    case 'apparel':case 'sport':
      for(const x of [-2.3,2.3])garments(f,x,mid,tone);garments(f,left+1.1,D+.9,'#b8a17c');break;
    case 'books':case 'music':case 'pharmacy':case 'market':case 'archive':case 'property':
      shelf(f,0,mid,6.7,['archive','property'].includes(kind)?'archive':kind);shelf(f,left+3.3,D+1.3,5.5,kind);shelf(f,right-2.8,D+1.3,4.3,kind);break;
    case 'maker':case 'home':case 'rehab':
      f.solid(0,mid,5.5,1.55,.84,wood);
      if(kind==='rehab'){
        for(const s of [-1,1]){f.box(0,1.34,mid+s*.48,4.8,.095,.09,brass);for(const t of [-1,1])f.box(t*2.1,1.10,mid+s*.48,.075,.51,.075,steel);}
      }else for(let i=0;i<5;i++)f.tube(-1.8+i*.83,.86,mid,.18+(i%2)*.09,.31+(i%3)*.13,['#a87561','#6e938e',brass][i%3],8);
      shelf(f,right-2.7,D+1.3,4.3,'tools');break;
    case 'imaging':case 'photo':optic(f,0,mid,kind);f.sign(left+3.1,2.12,D+2.65,4.0,1.45,kind,'',tone,'art');break;
    case 'clinic':
      bed(f,-2.2,mid);bed(f,2.2,mid);f.box(-1.10,2.5,mid,1.37,.07,2.65,steel);
      f.box(-1.10,1.80,mid,.09,1.43,2.63,'#a4c3b6');f.block(-1.10,mid,.1,2.63);break;
    case 'class':case 'forum':case 'cinema':
      for(const v of [mid-1.1,mid+1.3])for(const u of [-2.2,2.2])bench(f,u,v,2.8,tone);
      f.box(0,2.63,D+2.68,5.7,2.22,.15,'#474e51');f.sign(0,2.64,D+2.58,5.32,1.91,kind,'',tone,'art');break;
    case 'cafe':case 'food':case 'bakery':case 'produce':
      f.solid(0,mid,5.9,1.45,.92,wood);f.box(0,.98,mid,6.05,.10,1.56,ivory);
      if(kind==='cafe'){
        f.box(0,1.28,mid,1.86,.46,.63,steel);for(const x of [-.63,0,.63]){f.box(x,1.05,mid-.28,.18,.31,.21,'#484f50');f.tube(x,1.05,mid-.53,.11,.18,ivory,8);}
      }else for(let i=0;i<10;i++){const u=(i%5-2)*.85,v=mid-.23+Math.floor(i/5)*.47;f.tube(u,1.05,v,.23,.20,[brass,'#a36d52','#84955b'][i%3],7);}
      shelf(f,right-2.8,D+1.3,4.2,'pantry');break;
    case 'arcade':for(const x of [-2.3,0,2.3])cabinet(f,x,mid,tone);break;
    case 'garden':
      f.solid(0,mid,6.6,2.35,.42,'#9a825e');for(const x of [-2.4,-.8,.8,2.4])plant(f,x,mid,2.1+Math.abs(x)*.3);shelf(f,right-2.9,D+1.3,4.3,'greenery');break;
    case 'lounge':bench(f,-1.9,mid,2.7,tone);bench(f,2.1,mid-.7,2.7,tone);f.tube(0,.02,mid+.7,.56,.48,wood,10);plant(f,left+1,D+.8);break;
    case 'art':case 'wares':
      for(const x of [-2.5,0,2.5]){f.solid(x,mid,1.41,1.38,.84,wood);f.tube(x,.85,mid,.35,.54+Math.abs(x)*.16,tone,6);}
      f.sign(0,2.53,D+2.65,5.62,1.63,tone,'',tone,'art');break;
    default:
      bench(f,-2,mid,2.7,tone);bench(f,2,mid,2.7,tone);shelf(f,left+3.2,D+1.25,5,'archive');
  }
}
export function publicSuite(k,f,spec,index,w,D,group){
  const [name,kind]=spec.split(':'),tone=tones[kind]||'#6a8079';
  const front=7.0,door=w*.31,opening=3.8,side=(w/2-door)-opening/2,central=2*door-opening,back=D+3.1;
  const innerColor=group==='mall'?'#dbc9ad':group==='hospital'?'#d9ded1':'#d4cbb8';
  f.floor(0,(front+back)*.5,w,back-front,.022,group==='mall'?'#cebea4':'#bfcbc1',{order:109});
  for(const s of [-1,1]){
    f.solid(s*w*.5,(front+back)*.5,.20,back-front,4.43,innerColor);
    f.solid(s*(w*.5-side*.5),front,side,.30,2.95,tone);
    f.box(s*door,3.37,front,opening+.13,.18,.47,brass);
  }
  f.solid(0,front,central,.29,.52,tone);f.box(0,1.66,front,central,2.26,.15,glass);f.block(0,front,central,.16);
  f.sign(0,1.66,front-.089,central-.14,2.14,kind,'',tone,'window');
  // A projecting blade can be read while walking parallel to the strip.
  const p=f.point(-w*.43,front-.91),aft=f.point(-w*.43,front-1.91);
  const blade=frame(f.g,()=>null,p,aft.x-p.x,aft.z-p.z);
  f.box(-w*.43,3.60,front-.85,.13,.87,1.62,tone);
  blade.mark(0,3.62,.083,1.52,.78,f.texture(name,'',tone));
  blade.mark(0,3.62,-.083,1.52,.78,f.texture(name,'',tone));
  for(const u of [-central*.49,0,central*.49])f.box(u,1.72,front,.10,2.42,.32,brass);
  f.box(0,3.54,front,w,.72,.54,tone);f.sign(0,3.52,front-.285,Math.min(14,w*.68),.68,name,'',tone);
  f.solid(0,back,w,.26,4.44,innerColor);
  for(const x of [-w*.34,w*.34]){f.box(x,4.73,(front+back)*.5,w*.25,.11,.56,'#fbebc8',{emit:true});}
  f.floor(0,(front+back)*.5,w+.31,back-front+1.0,4.85,'#d5c9b4',{shell:true});
  furniture(f,kind,w,D,tone);
  f.solid(0,D+1.38,4.12,.85,.94,tone);f.box(0,1.00,D+1.38,4.28,.10,.95,ivory);
  f.box(1.07,1.27,D+1.28,.53,.36,.14,'#4c5b59');
  const point=f.point(0,D),focus=f.point(0,D+1.60),detail=services[kind]||details[kind]||details.desk;
  const action=services[kind]?detail[1]:null;
  // A public archive, hospital library or natural-history display does not sell its reference copies.
  const publicLibrary=kind==='books'&&group!=='mall',publicCounter=kind==='wares'&&group==='police';
  const label=publicLibrary?'Browse the reading collection':publicCounter?'Inspect the collection':detail[0];
  const message=publicLibrary?'Catalogued reference copies and local editions line the shelves. Pull up a chair at the reading desk.':publicCounter?'A catalog card identifies each item in the public display.':services[kind]?detail[2]:detail[1];
  k.node(point.x,point.z,label,message,publicLibrary||publicCounter?null:action,name,{...focus,y:1.39});
  if(index%3===0){
    const staff=f.point(-.45,D+2.06);k.actor(staff.x,staff.z,group==='police'?'#53697a':tone,'talk',Math.atan2(point.x-staff.x,staff.z-point.z),null,group==='police'?'officer':'local');
  }
  return {name,door,D,point};
}
