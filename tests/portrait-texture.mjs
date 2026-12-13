import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {actorGeometry,actorMaterial} from '../actor-model.js';
import {cinematicActorGeometry} from '../cinematic-props.js';
import inserts from '../studio-supper.js';
import {outfits,fitPatterns} from '../clothes.js';
import {loadShoreTeam,team} from '../shore-team.js';
import {companyCast} from '../company-cast.js';
import {residentStyle} from '../resident-style.js';
import residents from '../studio-residents.js';
import {ensembleURL,portraitURL,dressSpace,portraitAtlas} from '../portrait-texture.js';

test('both lead portraits, hair and garments share a versioned 1024-square WebP',()=>{
  const file=readFileSync(new URL(portraitURL));
  const key=createHash('sha256').update(file).digest('hex').slice(0,12);
  assert.ok(portraitURL.endsWith('/art/portraits-'+key+'.webp'));
  assert.equal(file.toString('ascii',0,4),'RIFF');
  assert.equal(file.readUInt32LE(4)+8,file.length);
  assert.equal(file.toString('ascii',8,16),'WEBPVP8 ');
  assert.deepEqual([26,28].map(i=>file.readUInt16LE(i)&0x3fff),[1024,1024]);
  assert.ok(file.length<150000);
});

test('all 28 faces fit the ensemble map and keep their own colour through changes of pose and scale',async()=>{
  assert.ok(await loadShoreTeam());
  const bytes=readFileSync(new URL(ensembleURL));
  const hash=createHash('sha256').update(bytes).digest('hex').slice(0,12);
  assert.ok(ensembleURL.endsWith('/art/ensemble-'+hash+'.webp'));
  assert.equal(bytes.toString('ascii',8,16),'WEBPVP8 ');
  assert.deepEqual([26,28].map(i=>bytes.readUInt16LE(i)&0x3fff),[1024,1024]);
  assert.ok(bytes.length<172000);
  const cells=new Map();
  const local=Object.keys(residents).filter(k=>residents[k].meta?.name===k);
  for(const subject of [
    ...local.map(portrait=>({portrait})),
    ...Object.keys(team).map(shoreKit=>({shoreKit})),
    ...Object.keys(companyCast).map(company=>({company}))
  ]){
    const style=residentStyle(subject);
    const hair=['Coils','Puff','Twists','Braids','Fade'].includes(style.cut);
    const raw=actorGeometry(subject,true,false);
    const index=Math.floor(raw.panel);
    assert.equal(raw.panel,index+(hair?.5:0));
    assert.ok(index>=3&&index<=30);
    if(cells.has(index))assert.equal(cells.get(index),style.face);
    cells.set(index,style.face);
    assert.equal(actorGeometry(subject,'mid',false).panel,raw.panel);
    assert.equal(actorGeometry(subject,false,false).panel,0);
    const base=raw.vertices.filter(v=>v[3]===47);
    assert.ok(base.length>30);
    for(const pose of ['talk','ride','phone']){
      const person={...subject,pose,scale:pose==='ride'?.82:1.142};
      const mesh=actorGeometry(person,true,false);
      const [id,scale,y,z]=dressSpace(person,mesh);
      assert.equal(id,raw.panel);
      const posed=mesh.vertices.filter(v=>v[3]===47);
      for(let i=0;i<base.length;i+=5){
        const [u,v,w]=posed[i],pt=base[i];
        assert.ok(Math.abs(u*scale-pt[0])<3e-7&&Math.abs(v*scale-y-pt[1]+style.build[0])<3e-7&&
          Math.abs(w*scale-z-pt[2])<3e-7,style.face+' '+pose);
      }
    }
  }
  assert.equal(cells.size,28);
  assert.equal(new Set(cells.values()).size,28);
});

test('texture coordinates stay in the same face space across changes of clothes, scale, seat and leaning pose',async()=>{
  await fitPatterns();
  const close=(a,b)=>assert.ok(Math.abs(a-b)<2e-7,`${a} != ${b}`);
  assert.equal(dressSpace({lead:'other'},{pivots:{32:[0,0,0]}}),undefined);
  assert.equal(dressSpace({lead:'Lucia'},{}),undefined);
  for(const [i,lead] of ['Lucia','Jason'].entries()){
    const rest=actorGeometry({lead},true);
    const face=m=>m.vertices.filter(v=>[32,37,38,47,48,49].includes(v[3]));
    const base=face(rest);
    const poses=['idle','walk','sit','helm','fish','line','ride','phone','talk','kitchen'];
    for(let j=0;j<Math.max(poses.length,outfits.length);j++){
      const p={lead,scale:[.82,1,1.125][j%3],pose:poses[j%poses.length],outfit:outfits[j%outfits.length].id};
      const mesh=actorGeometry(p,true,false);
      const [index,scale,y,z]=dressSpace(p,mesh);
      assert.equal(index,i+1);
      const pts=face(mesh);
      for(let k=0;k<base.length;k+=11){
        const [u,v,w]=pts[k],expected=base[k];
        close(u*scale,expected[0]);close(v*scale-y,expected[1]);close(w*scale-z,expected[2]);
      }
    }
  }
});

test('paper, keys and other story inserts follow the forearm without taking its sleeve texture',()=>{
  for(const cinemaProp of Object.keys(inserts).filter(key=>inserts[key].parts[0][0]===17)){
    const p={lead:'Lucia',pose:'talk',cinemaProp};
    const base=actorGeometry(p,true),withProp=cinematicActorGeometry(p,true);
    const added=withProp.faces.slice(base.faces.length);
    assert.ok(added.length>0);
    for(const f of added){
      const tag=actorMaterial(f.bone,f.finish);
      assert.ok(tag<=-64&&tag> -96);
      assert.equal(-tag-64,-actorMaterial(17)-1);
    }
  }
});

function fixture({size=1024,throwOn,createError=false,aniso=true,url}={}){
  const calls=[],tex={},image={naturalWidth:1024,naturalHeight:1024};
  let created=0;
  const gl={
    createTexture:()=>tex,
    getParameter:key=>key==='MAX_TEXTURE_SIZE'?size:8,
    ...Object.fromEntries('TEXTURE_2D TEXTURE_MIN_FILTER LINEAR LINEAR_MIPMAP_LINEAR TEXTURE4 MAX_TEXTURE_SIZE'.split(' ').map(s=>[s,s]))
  };
  for(const method of 'activeTexture bindTexture texParameteri texParameterf texImage2D generateMipmap uniform1i deleteTexture'.split(' '))
    gl[method]=(...a)=>{
      calls.push([method,...a]);
      if(method===throwOn&&a.at(-1)===image)throw Error('upload failed');
    };
  const atlas=portraitAtlas(gl,aniso&&{TEXTURE_MAX_ANISOTROPY_EXT:'aniso'},()=>{
    created++;
    if(createError)throw Error('unsupported');
    return image;
  },url);
  const actions=key=>calls.filter(c=>c[0]===key);
  const bind=()=>atlas.bind({uPaint:'colour'});
  return {atlas,actions,bind,tex,image,calls,created};
}

test('texture decode never mutates the active pass and upload generates the mip chain only once',async()=>{
  const {atlas,actions,bind,tex,image,calls}=fixture();
  assert.equal(image.src,portraitURL);
  assert.deepEqual([...actions('texImage2D')[0].at(-1)],[128,128,128,255]);
  assert.equal(actions('texParameterf')[0].at(-1),2);
  bind();
  const initial=calls.length;
  image.onload();
  assert.equal(await atlas.ready,true);
  assert.equal(atlas.loaded,false);
  assert.equal(calls.length,initial);
  for(let i=0;i<10;i++)bind();
  assert.equal(atlas.loaded,true);
  assert.equal(actions('texImage2D').length,2);
  assert.equal(actions('texImage2D')[1].at(-1),image);
  assert.equal(actions('generateMipmap').length,1);
  assert.equal(actions('texParameteri').at(-1).at(-1),'LINEAR_MIPMAP_LINEAR');
  assert.deepEqual(actions('activeTexture').at(-1),['activeTexture','TEXTURE4']);
  assert.deepEqual(actions('uniform1i').at(-1),['uniform1i','colour',4]);
  atlas.dispose();atlas.dispose();
  assert.equal(atlas.loaded,false);
  assert.deepEqual(actions('deleteTexture'),[['deleteTexture',tex]]);
});

test('switching between a principal and an islander restores the right texture unit after a late decode',async()=>{
  const lead=fixture(),cast=fixture({url:ensembleURL});
  assert.equal(cast.image.src,ensembleURL);
  cast.image.onload();lead.image.onload();
  assert.ok(await lead.atlas.ready&&await cast.atlas.ready);
  cast.bind();lead.bind();cast.bind();
  assert.equal(cast.actions('generateMipmap').length,1);
  lead.atlas.dispose();
  assert.ok(cast.atlas.loaded);
  cast.atlas.dispose();
});

test('missing, truncated, unsupported or cancelled portraits keep the base palette and cannot upload late',async()=>{
  for(const mode of ['cancel','dimension','error','unavailable','size','dispose']){
    const {atlas,actions,bind,image,calls,created}=fixture({createError:mode==='unavailable',size:mode==='size'?512:1024,aniso:false});
    if(mode==='cancel'){
      const late=image.onload;
      atlas.dispose();
      const n=calls.length;
      late();bind();assert.equal(calls.length,n);
    }else if(mode==='dimension'){
      image.naturalHeight=512;
      image.onload();
    }else if(mode==='error')image.onerror();
    else if(mode==='size')assert.equal(created,0);
    else if(mode==='dispose'){
      image.onload();atlas.dispose();
    }
    assert.equal(await atlas.ready,mode==='dispose');
    bind();bind();atlas.dispose();
    assert.equal(atlas.loaded,false);
    assert.equal(actions('texImage2D').length,1);
    assert.equal(actions('generateMipmap').length,0);
    assert.equal(actions('texParameterf').length,0);
    assert.equal(actions('deleteTexture').length,1);
  }
  const {atlas,actions,bind,image}=fixture({throwOn:'texImage2D'});
  image.onload();
  assert.equal(await atlas.ready,true);
  bind();bind();
  assert.equal(actions('texImage2D').length,2);
  assert.equal(atlas.loaded,false);
  assert.equal(actions('generateMipmap').length,0);
  atlas.dispose();
});
