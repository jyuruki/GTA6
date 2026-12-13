"""Compare each animated Blender vertex to the browser's packed wind data."""
from pathlib import Path
import json
import subprocess

import bpy
import numpy as np

ROOT=Path(__file__).resolve().parents[2]
RUNTIME="""
import {groveSpecies,plantMesh,plantStride} from './grove-models.js';
const weights={};
for(const name of groveSpecies)for(let level=0;level<3;level++){
  const mesh=plantMesh(name,level);
  if(!mesh)continue;
  const points=weights[name+level]={};
  for(let k=0;k<mesh.vertices.length;k+=plantStride){
    const v=new Float32Array(mesh.vertices.buffer,k,3);
    const point=Array.from(v,x=>Math.round(x*1000)).join();
    points[point]=mesh.vertices[k+15];
  }
}
process.stdout.write(JSON.stringify(weights));
"""


def read_positions(points):
    values=np.empty(len(points)*3,np.float32)
    points.foreach_get('co',values)
    return values.reshape(-1,3)


def check():
    scene=bpy.context.scene
    weights=json.loads(subprocess.check_output(
        ['node','--input-type=module','-e',RUNTIME],cwd=ROOT))
    bodies=[]
    for obj in scene.objects:
        if obj.type!='MESH' or 'library' not in obj:
            continue
        group=obj['library']+str(obj['joint'])
        table=weights.pop(group)
        obj.hide_viewport=False
        vertices=read_positions(obj.data.vertices)
        # Blender XYZ corresponds to X, -Z, Y in the world frame.
        points=np.rint(vertices[:,[0,2,1]]*[1000,1000,-1000]).astype(int)
        influence=np.array([table[','.join(map(str,p))] for p in points])/127
        if influence.max():
            assert len(obj.data.shape_keys.key_blocks)==5
        else:
            assert not obj.data.shape_keys
        root=np.array(obj.location)
        gust=.31*root[0]-.44*root[1]+.49*points[:,1]/1000
        flutter=(1.6*points[:,0]+.44*points[:,2])/1000
        bodies.append((obj,vertices,influence,gust,flutter))
    assert not weights and scene.render.fps==30 and scene.frame_end==300
    count=0
    anchor=peak=error=0.
    for frame in range(1,301):
        scene.frame_set(frame)
        deps=bpy.context.evaluated_depsgraph_get()
        t=1.34*(frame-1)/scene.render.fps
        for obj,base,w,gust,flutter in bodies:
            mesh=obj.evaluated_get(deps).data
            actual=read_positions(mesh.vertices)-base
            lift=w*np.sin(flutter+t*2.12)
            side=w*np.sin(gust+t)+.28*lift
            wanted=np.stack([.071*side,-.036*side,.029*lift],axis=1)
            speed=np.linalg.norm(actual,axis=1)
            anchor=max(anchor,float(np.max(speed[w==0],initial=0)))
            peak=max(peak,float(speed.max()))
            error=max(error,float(np.linalg.norm(actual-wanted,axis=1).max()))
            count+=len(base)
    print(f'{len(bodies)} meshes, {count:,} vertex samples, maximum drift {error*1000:.3f} mm, '
          f'anchor movement {anchor*1000:.3f} mm, peak bend {peak*1000:.2f} mm')
    assert error<.0007 and anchor<1.e-6 and peak>.09


if __name__=='__main__':
    check()
