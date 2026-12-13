import {actorElevation,actorGeometry,actorMovement,articulatePoint} from './actor-model.js';
import {doorDepth} from './room-street.js';
import {legacyPlacement} from './legacy-sites.js';
import {campusPlacement} from './world-campus.js';

// Nearby open doors show the same entrance hall seen after crossing the sill.
// The room camera is obtained by an inverse rigid transform of the street camera.
export function createEntrancePreview(world,worldCanvas,isApartmentLocked=()=>false){
  const canvas=document.createElement('canvas');
  canvas.className='street-preview';canvas.hidden=true;canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  worldCanvas.after(canvas);
  const entrances=[];
  for(const venue of world.venues||[]){
    const placement=campusPlacement(venue,'entry');
    if(placement)entrances.push({venue,placement,door:venue.threshold,entry:{...venue.entryLocal,width:venue.portalWidth,height:2.85}});
  }
  for(const kind of ['club','apartment','hotel','marina']){
    const placement=legacyPlacement(world,kind);
    if(placement)entrances.push({kind,placement,entry:placement.entryLocal,door:placement.threshold});
  }
  let selected=null,wasLocked=false,paint=null,drawAt=-Infinity;
  async function load(site,day,locked){
    const {buildLegacyScene,geometry,atlas,renderer}=await import('./interior.js');
    if(selected!==site||locked!==wasLocked)return;
    let scene;
    if(locked){
      // The painted door sits just inside the same physical sill as the unlocked apartment.
      scene=geometry(false);
      const {x,z,width,height}=site.entry,front=z-.04;
      scene.box(x,height/2,front-.05,width,height,.09,'#485856');
      for(const h of [.64,1.67])scene.box(x,h,front,width*.75,.84,.04,'#697b70');
      scene.box(x+width*.32,1.01,front+.035,.16,.04,.055,'#cba16d');
      scene.box(x,1.75,front+.025,.18,.09,.02,'#ba9f77');
    }else if(site.venue){
      const {loadCampus}=await import('./venue-campus.js'),campus=await loadCampus(site.venue);
      if(selected!==site||locked!==wasLocked)return;
      const hall=campus.sections.find(s=>s.id==='entry');
      scene=hall.build(geometry(false,false,true),atlas,site.venue);scene.venueScene=true;scene.viewDistance??=50;
    }else scene=buildLegacyScene(site.kind,{day});
    paint=renderer(canvas,scene,{preview:true});drawAt=-Infinity;
  }
  const hide=()=>{canvas.hidden=true};
  function draw(frame){
    const cam=frame.cam,dx=cam.tx-cam.x,dz=cam.tz-cam.z,flat=Math.hypot(dx,dz);
    if(flat<.01){hide();return}
    const a=Math.atan2(dx,-dz),pitch=Math.atan2(cam.ty-cam.y,flat),sn=Math.sin(a),cs=Math.cos(a);
    let site=null,best=25;
    for(const s of entrances){
      const x=s.door.x-cam.x,z=s.door.z-cam.z,r=Math.hypot(x,z),depth=doorDepth(s.door,cam),ahead=x*sn-z*cs;
      if(r>=best||depth>-.14||-depth<r*.25||ahead<.15||Math.abs(cs*x+sn*z)>ahead*1.75+s.entry.width)continue;
      if(Math.hypot(frame.player.x-s.door.x,frame.player.z-s.door.z)>22)continue;
      site=s;best=r;
    }
    if(!site){hide();return}
    const locked=site.kind==='apartment'&&isApartmentLocked();
    if(selected!==site||wasLocked!==locked){selected=site;wasLocked=locked;paint=null;hide();load(site,frame.day,locked).catch(e=>console.warn('Entrance view unavailable',e));}
    if(!paint)return;
    // A tall parked vehicle directly across the sight line already covers the vestibule.
    const dxD=site.door.x-cam.x,dzD=site.door.z-cam.z,len=dxD*dxD+dzD*dzD;
    for(const car of frame.cars||[]){
      const u=((car.x-cam.x)*dxD+(car.z-cam.z)*dzD)/len;
      if(u<.04||u>1||Math.hypot(car.x-cam.x-u*dxD,car.z-cam.z-u*dzD)>1.15)continue;
      if((car.y||0)+2>(cam.y+(site.door.y+1.45-cam.y)*u)){hide();return}
    }
    const time=performance.now();if(!canvas.hidden&&time-drawAt<32)return;
    const p=site.placement.toLocal({x:cam.x,y:cam.y,z:cam.z,a});p.pitch=pitch;p.walking=false;p.step=0;
    canvas.hidden=false;
    if(!paint(p,frame.time||0,false,{eye:p.y,fov:cam.fov||65,door:site.entry})){hide();return}
    drawAt=time;
    // Use the outdoor actor rig to expose the visible street pixels where a
    // pedestrian crosses in front. This also keeps the third-person player in view.
    const ctx=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight;
    const f=h/(2*Math.tan((cam.fov||65)*Math.PI/360)),cp=Math.cos(pitch),sp=Math.sin(pitch);
    ctx.save();ctx.globalCompositeOperation='destination-out';ctx.fillStyle='#000';
    for(const person of frame.people||[]){
      const u=((person.x-cam.x)*dxD+(person.z-cam.z)*dzD)/len;
      if(u<=0||u>=1.02||Math.hypot(person.x-cam.x-u*dxD,person.z-cam.z-u*dzD)>site.entry.width*.5+.7)continue;
      const y=(person.swimming?0:world.heightAt?.(person.x,person.z)||0)+actorElevation(person,frame.time||0);
      const ac=Math.cos(person.a||0),as=Math.sin(person.a||0),mesh=actorGeometry(person,true),motion=actorMovement(person,frame.time||0);
      const vertices=mesh.vertices.map(v=>{
        const [x,by,z]=articulatePoint(v,motion,mesh.headZ),wx=person.x+ac*x-as*z-cam.x,wz=person.z+as*x+ac*z-cam.z;
        const wy=y+by-cam.y,forward=sn*wx-cs*wz,depth=forward*cp+wy*sp;
        return depth>.12?[w/2+f*(cs*wx+sn*wz)/depth,h/2-f*(wy*cp-forward*sp)/depth]:null;
      });
      for(const {ids} of mesh.faces){
        if(ids.some(i=>!vertices[i]))continue;
        ctx.beginPath();ctx.moveTo(...vertices[ids[0]]);
        for(let j=1;j<ids.length;j++)ctx.lineTo(...vertices[ids[j]]);
        ctx.closePath();ctx.fill();
      }
    }
    ctx.restore();
  }
  return {draw,hide};
}
