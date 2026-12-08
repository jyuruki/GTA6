// Portable scenery stands at the side of the marked crew member. Survey both
// ends of the stand and its feet so the board never floats across a waterfront.
export function surveyStage(world,spatial,contact){
  if(!contact?.road)return null;
  const dx=contact.road.x-contact.x,dz=contact.road.z-contact.z,len=Math.hypot(dx,dz);
  if(len<.1)return null;
  const fx=dx/len,fz=dz/len,heightAt=world.heightAt||(()=>0),ground=world.terrain||world.ground;
  for(const back of [.25,1.15,2.25])for(const slide of [3.2,-3.2,4.6,-4.6,6,-6]){
    const x=contact.x+fz*slide-fx*back,z=contact.z-fx*slide-fz*back,base=heightAt(x,z);
    let clear=true;
    for(const side of [-1.65,-.85,0,.85,1.65])for(const depth of [-.42,.42]){
      const px=x+fz*side+fx*depth,pz=z-fx*side+fz*depth;
      if(ground(px,pz)==='water'||spatial.hit({x:px,z:pz},.23)||Math.abs(heightAt(px,pz)-base)>.32)clear=false;
    }
    if(clear)return {x,z,a:Math.atan2(-fx,fz)};
  }
  return null;
}
const models=new Map();
export const isExposureSet=item=>item?.type==='gala-screen'||item?.type==='palace-windows';
export function exposureMesh(type,frame=0){
  const key=type+'/'+frame;if(models.has(key))return models.get(key);
  const faces=[];
  const face=(color,...points)=>faces.push({points,color});
  function box(x,y,z,w,h,d,color){
    const base=[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]],top=base.map(([px,py,pz])=>[px,py+h,pz]);
    for(let i=0;i<4;i++){const j=(i+1)%4;face(color,base[i],top[i],top[j],base[j])}face(color,...top.slice().reverse());
  }
  function print(color,z,...xy){
    const [a,b,c]=xy;
    if((b[0]-a[0])*(c[1]-a[1])<(b[1]-a[1])*(c[0]-a[0]))xy.reverse();
    face(color,...xy.map(([x,y])=>[x,y,z]));
  }
  function disc(x,y,z,r,color){
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,b=(i+1)*Math.PI/6;
      print(color,z,[x,y],[x+r*Math.cos(a),y+r*Math.sin(a)],[x+r*Math.cos(b),y+r*Math.sin(b)]);
    }
  }
  for(const x of [-1.48,1.48]){
    box(x,.07,0,.13,2.23,.11,'#415051');box(x,.06,0,.29,.075,.77,'#555d58');
    for(const z of [-.28,.28])box(x,0,z,.15,.08,.13,'#292e31');
  }
  if(type==='gala-screen'){
    box(0,.55,0,3.26,1.9,.11,'#363b3f');box(0,.67,.062,3.03,1.66,.018,frame?'#cbbd9c':'#dad4bc');
    for(const x of [-1.61,1.61])box(x,.51,.012,.066,1.99,.13,'#906842');
    if(frame){
      const motion=(frame-1)*.048;
      disc(.95+motion,1.98,.078,.16,'#e7ddc2');
      print('#948a73',.081,[-1.50,1.27],[-.73,1.64],[.12,1.27]);print('#aaa28b',.083,[-.32,1.27],[.53,1.73],[1.50,1.27]);
      box(0,.68,.085,2.98,.59,.008,'#788889');
      for(let i=0;i<7;i++)box(-1.26+i*.38+motion*.4,.8+(i%3)*.12,.096,.21,.022,.005,'#bfbc9f');
      const x=-.22+motion;
      print('#534b46',.11,[x-1.03,1.33],[x+1.05,1.33],[x+.73,1.04],[x-.71,1.04]);
      box(x,1.33,.106,1.46,.40,.013,'#e2ceb0');box(x,1.72,.11,1.64,.058,.024,'#514a43');
      for(let i=0;i<4;i++)box(x-.53+i*.35,1.41,.121,.21,.22,.008,'#626568');
      // The crew stands on the deck below the fourth painted window.
      for(let i=0;i<3;i++){
        const px=x-.65+i*.5;disc(px,1.39+motion*.1,.135,.044,'#453f3e');box(px,1.22,.136,.073,.14,.012,'#514646');
      }
    }
  }else{
    box(0,.42,0,3.23,1.51,.16,'#59453b');box(0,1.87,.03,3.36,.17,.24,'#996f48');box(0,2.03,.01,3.09,.14,.20,'#476f6b');
    box(0,2.16,.01,2.68,.073,.18,'#d2ac6e');
    const colors=['#baa552','#aa737d','#6d9ca1','#96a67a'];
    for(let i=0;i<4;i++){
      const px=-1.14+i*.76,lit=i<frame;
      box(px,.54,.096,.685,1.25,.075,'#a5855e');box(px,.61,.139,.555,1.09,.035,lit?colors[i]:'#535a5b');
      if(lit){disc(px+.085,1.52,.164,.088,'#f1da83');print('#477371',.166,[px-.27,.71],[px+.09,1.24],[px+.26,.71]);}
      box(px,1.06,.18,.56,.048,.034,'#bd9a70');box(px,.63,.18,.034,1.01,.032,'#bd9a70');
    }
    box(0,.40,.045,3.34,.12,.24,'#c29862');
  }
  models.set(key,faces);return faces;
}
