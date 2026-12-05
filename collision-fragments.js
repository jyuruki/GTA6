// Reuse the same small pieces in the GPU and software renderers. Their origin
// and outward impulse come from the resolved bumper, door, or pole contact.
export const fragments={
  trim:{color:'#3b4043',points:[[-.17,.025,-.045],[.14,.012,-.060],[.19,.055,.055],[-.08,.031,.064]]},
  glass:{color:'#a4c8cb',points:[[-.088,.012,-.058],[.061,.025,-.077],[.10,.015,.032],[-.036,.048,.084]]},
  tail:{color:'#bc4246',points:[[-.090,.018,-.04],[.063,.030,-.066],[.09,.053,.058],[-.056,.024,.044]]},
  paint:{color:null,points:[[-.12,.024,-.05],[.092,.025,-.066],[.137,.032,.042],[-.088,.063,.073]]}
};
export function scatterFragments(fx,car,speed,point,nx,nz,groundY) {
  if(!point||speed<10||fx.length>38||['boat','seaplane','plane'].includes(car.style))return;
  const rear=nx*Math.sin(car.a)-nz*Math.cos(car.a)>.5;
  const count=Math.min(8,2+Math.floor((speed-10)/3.5));
  for(let i=0;i<count;i++){
    const kind=i%3===0?'trim':i%3===1?'paint':rear?'tail':'glass';
    const spread=(Math.random()-.5)*Math.min(8,speed*.31),kick=.6+Math.random()*1.65;
    fx.push({type:'fragment',kind,color:kind==='paint'?car.color||'#94475a':fragments[kind].color,
      x:point.x+nx*.05,z:point.z+nz*.05,y:groundY+.57+Math.random()*.14,
      vx:nx*kick-nz*spread,vz:nz*kick+nx*spread,vy:1.1+Math.random()*2.8,
      yaw:Math.random()*6.28,spin:(Math.random()-.5)*13,life:3+Math.random()*1.4});
  }
}
export function stepFragment(p,dt,heightAt) {
  p.x+=p.vx*dt;p.z+=p.vz*dt;p.vy-=9.81*dt;p.y+=p.vy*dt;p.yaw+=p.spin*dt;
  const ground=(heightAt?.(p.x,p.z)||0)+.07;
  if(p.y<=ground){
    p.y=ground;p.vy=p.vy < -1.5 ? -p.vy*.28 : 0;
    const drag=Math.exp(-dt*8);p.vx*=drag;p.vz*=drag;p.spin*=drag;
  }
}
