// Passed to a browser by road-stability.py. The camera follows a red coupe
// past the Palm Court Hotel. The centre of the windshield stays put in
// screen space, while the street and its reflection are free to move.
async ([canvas,count,mode])=>{
  const rolling=mode==='rolling',wheels=mode==='wheels';
  let control=false,measurements=0,draws=0,triangles=0;
  const {buildStateWorld}=await import('/state-world.js');
  const c=document.createElement('canvas');
  c.style.cssText='width:610px;height:343px';
  document.body.replaceChildren(c);
  document.body.style.margin=0;
  const gl=canvas?null:c.getContext('webgl',{alpha:false,antialias:true,preserveDrawingBuffer:true});
  const create=canvas?(await import('/software.js')).createSoftwareRenderer:(await import('/render.js')).createRenderer;
  const real=performance.now.bind(performance);
  let tick=0,bytes=0,updates=0;
  performance.now=()=>tick;
  if(gl){
    if(wheels){
      // The control changes exactly one value. Keep the row selecting
      // the rim pattern and suppress only its sub-frame exposure.
      const slots=new WeakSet(),lookup=gl.getUniformLocation.bind(gl),set=gl.uniform4f.bind(gl);
      gl.getUniformLocation=(p,k)=>{
        const location=lookup(p,k);
        if(k==='uAxle'&&location)slots.add(location);
        return location;
      };
      gl.uniform4f=(slot,x,y,z,w)=>{
        if(slots.has(slot)){
          measurements++;
          if(control&&w>=0)w=Math.floor(w);
        }
        return set(slot,x,y,z,w);
      };
      for(const key of ['drawArrays','drawElements']){
        const draw=gl[key].bind(gl);
        gl[key]=(...p)=>{
          draws++;
          if(p[0]===gl.TRIANGLES)triangles+=p[key==='drawArrays'?2:1]/3;
          return draw(...p);
        };
      }
    }
    const upload=gl.bufferData.bind(gl),update=gl.texSubImage2D.bind(gl);
    gl.bufferData=(t,s,u)=>{
      if(t===gl.ARRAY_BUFFER&&u===gl.STATIC_DRAW)bytes=Math.max(bytes,s.byteLength??s);
      return upload(t,s,u);
    };
    gl.texSubImage2D=(...args)=>{
      if(args[4]===512&&args[5]===128)updates++;
      return update(...args);
    };
  }
  const start=real(),renderer=create(c,buildStateWorld),world=renderer.world;
  await renderer.portraitReady;
  await renderer.landscapeReady;
  const build=real()-start;
  const ctx=canvas?c.getContext('2d'):null,results=[];
  function read(){
    if(canvas)return ctx.getImageData(0,0,c.width,c.height).data;
    const data=new Uint8Array(c.width*c.height*4);
    gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,data);
    if(gl.getError())throw Error('Vehicle readback failed');
    return data;
  }
  let car={...world.spawn,speed:0,style:'sport',model:'Paloma GT',color:'#bd3b36',occupied:true};
  const {getSoftwareVehicleGeometry}=await import('/render.js');
  const mesh=getSoftwareVehicleGeometry(car.style,car.color,null,null,car.model);
  // The test follows a straight, level street with closed doors. Project
  // the delivery mesh independently of either renderer. The same mask
  // applies for the whole run. Ignore silhouettes and the moving wheels.
  function panels(lens,w,h){
    const [a,b,d,e,f,g,fov]=lens;
    const unit=p=>{const l=Math.hypot(...p);return p.map(t=>t/l)};
    const forward=unit([e-a,f-b,g-d]);
    const right=unit([-forward[2],0,forward[0]]);
    const up=[-right[2]*forward[1],right[2]*forward[0]-right[0]*forward[2],right[0]*forward[1]];
    const scale=h/(2*Math.tan(Math.max(32,fov)*Math.PI/360));
    function project(i){
      const x=mesh[i]-a,y=mesh[i+1]+.012-b,z=mesh[i+2]-d;
      const dot=v=>x*v[0]+y*v[1]+z*v[2];
      const q=1/dot(forward);
      return [w*.5+scale*dot(right)*q,h*.5+(canvas?-1:1)*scale*dot(up)*q,q];
    }
    const closest=new Float32Array(w*h),owner=new Uint8Array(w*h);
    for(let i=0;i<mesh.length;i+=30){
      const [x,y,z]=project(i),[p,q,r]=project(i+10),[u,v,l]=project(i+20);
      const ax=p-x,ay=q-y,bx=u-x,by=v-y,det=ax*by-ay*bx;
      if(Math.abs(det)<1e-6)continue;
      const start=Math.max(0,Math.floor(Math.min(x,p,u))),stop=Math.min(w,Math.ceil(Math.max(x,p,u)));
      const top=Math.max(0,Math.floor(Math.min(y,q,v))),bottom=Math.min(h,Math.ceil(Math.max(y,q,v)));
      const mat=mesh[i+9];
      const slot=mat===1||mat===34?1:mat===38||mat===39?2:0;
      for(let j=top;j<bottom;j++)for(let k=start;k<stop;k++){
        const dx=k+.5-x,dy=j+.5-y;
        const alpha=(dx*by-dy*bx)/det,beta=(dy*ax-dx*ay)/det;
        if(alpha<0||beta<0||alpha+beta>1)continue;
        const depth=z+(r-z)*alpha+(l-z)*beta,index=j*w+k;
        if(depth>closest[index]){closest[index]=depth;owner[index]=slot}
      }
    }
    const inner=new Uint8Array(w*h);
    for(let i=w+1;i<w*(h-1)-1;i++)if(owner[i]&&owner[i]===owner[i-1]&&owner[i]===owner[i+1]&&
      owner[i]===owner[i-w]&&owner[i]===owner[i+w])inner[i]=owner[i];
    return inner;
  }
  const co=Math.cos(car.a),si=Math.sin(car.a);
  const point=(s,t)=>({x:car.x+co*s-si*t,z:car.z+si*s+co*t});
  const orbit=[4.63,1.143,-5.47,-.05,.71,.23,35];
  const chase=[.2,3.846,8.245,0,.826,-4.17,64];
  const rim=[2.23,.414,-1.362,.984,.414,-1.362,40];
  const bench=[
    ...[0,2,8,14,24,37].map(speed=>[speed?'rim'+speed:'parked',rim,0,.556,speed]),
    ['angle',[-1.817,.419,-2.513,-.944,.428,-1.342,39],0,.556,22],
    ['rear',[-3.52,.62,3.84,-.78,.45,1.,41],0,.556,30]
  ];
  const street=[
    ['hood',[1.243,2.78,-4.77,0,.923,-1.05,31],.179,.556],
    ['profile',orbit,.179,.556],
    ['door',[4.8,1.59,.07,0,.941,-.12,29],.179,.556],
    ['chase',chase,.783,.556],
    ['traffic',chase,.783,.556],
    ['parked',orbit,0,.556],
    ['rain',orbit,.126,.643],
    ['dusk',orbit,.126,.753]
  ];
  const runs=wheels&&!canvas?[true,false]:[false];
  for(const raw of runs)for(const [id,lens,step,day,speed] of wheels?bench:street){
    control=raw;
    // Start every exposure from exactly the same spindle phase.
    if(wheels)car={...car,speed};
    const follow=lens===chase,traffic=[car];
    if(id==='traffic')for(let i=0;i<8;i++){
      const color=['#67528A','#cf974b','#184B4c','#d6d7cb'][i%4];
      traffic.push({...car,occupied:false,color});
    }
    function draw(i){
      const seconds=rolling&&step?i*.033:0;
      const time=11+seconds+(wheels&&speed?i/30:0);
      car.x=world.spawn.x+si*i*step;
      car.z=world.spawn.z-co*i*step;
      if(!wheels)car.speed=rolling?step/.033:0;
      for(let k=1;k<traffic.length;k++)
        Object.assign(traffic[k],point(k%2?3.7:-3.3,-.7-5.4*(k-1)-k*.063*i));
      const [a,b,d,e,f,g,fov]=lens;
      const eye=point(a,d),target=point(e,g),y=world.heightAt(car.x,car.z);
      const cam={...eye,y:y+b,tx:target.x,ty:y+f,tz:target.z,fov};
      const weather=id==='rain'?{wetness:1,rain:.77,cloud:.87}:null;
      tick+=33;
      renderer.draw({cam,day:day+seconds/1060,time,simTime:time,cars:traffic,people:[],
        weather,reducedMotion:true,forceRender:true});
    }
    for(let k=0;k<6;k++){draw(0);read()}
    const parked=read();
    draw(0);
    const repeat=read();
    const stable=parked.every((v,k)=>v===repeat[k]);
    let first,second,reversals=0,total=0,white=0,matched=0,min=255,max=0,ms=0;
    const w=c.width,h=c.height;
    const mask=wheels?null:panels(lens,w,h),flips=[0,0,0],samples=[0,0,0];
    const left=Math.floor(w*(wheels?.25:follow?.36:.23)),right=w-left;
    const low=Math.floor(h*(wheels?.17:follow?(canvas?.52:.14):.29)),high=wheels?h-low:low+Math.floor(h*(follow?.34:.42));
    draws=triangles=updates=measurements=0;
    let changes=0;
    for(let i=0;i<count;i++){
      const t=real();
      draw(i);
      const pixels=read();
      ms+=real()-t;
      if(c.width!==w||c.height!==h)throw Error('Viewport changed');
      if(i>1)for(let y=low;y<high;y++)for(let k=(y*w+left)*4+1;k<(y*w+right)*4;k+=4){
        if(lens===rim&&(((k>>2)%w-w*.5)**2+(y-h*.5)**2)>(h*.31)**2)continue;
        const a=first[k],b=second[k],c=pixels[k];
        if(Math.abs(c-b)>60)changes++;
        total+=Math.abs(a+c-2*b);
        const slot=mask?mask[k>>2]:0;
        samples[slot]++;
        if(Math.abs(a-c)<=3&&Math.abs(a-b)>10){reversals++;flips[slot]++}
        min=Math.min(min,c);
        max=Math.max(max,c);
        if(c>85)white++;
        matched++;
      }
      first=second;
      second=pixels;
    }
    if(wheels&&gl&&!measurements)throw Error('Missing wheel draw in '+id);
    results.push({id,matched,reversals,stable,min,max,total,white,ms:ms/count,updates,flips,samples,
      control,changes,draws:draws/count,triangles:triangles/count});
  }
  renderer.dispose();
  return {results,bytes,build};
}
