import assert from 'node:assert/strict';
import {faunaRig} from '../../wilderness-fauna-rig.js';

// Check the exported, quantised geometry. Coincident triangles can survive the
// modelling pass if rounding brings two of the original vertices together.
export function inspect(asset,name,channel){
  const rig=faunaRig(asset,channel);
  const seen=new Set();
  for(const {p,b} of rig.verts){
    assert.ok(p.every(Number.isFinite),name);
    assert.ok(b===-1||rig.joints[b],name);
  }
  for(const [a,b,c,col] of rig.tris){
    assert.match(col,/^#[0-9a-f]{6}$/i,name);
    const v=[rig.verts[a].p,rig.verts[b].p,rig.verts[c].p];
    const u=v[1].map((n,i)=>n-v[0][i]),w=v[2].map((n,i)=>n-v[0][i]);
    const area=Math.hypot(u[1]*w[2]-w[1]*u[2],u[2]*w[0]-w[2]*u[0],u[0]*w[1]-w[0]*u[1]);
    assert.ok(area>1e-10,name+' zero area');
    const key=v.map(p=>p.join(',')).sort().join(' ');
    assert.ok(!seen.has(key),name+' duplicate face');
    seen.add(key);
  }
  return rig;
}
