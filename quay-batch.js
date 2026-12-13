import {visitQuays} from './quay-art.js';
import {placementBatch} from './placement-batch.js';

export function quayBatch(gl,world,mesh){
  const ext=world.quays&&gl.getExtension('ANGLE_instanced_arrays');
  return placementBatch(gl,{...mesh,ext,visit:(...args)=>visitQuays(world,...args)});
}
