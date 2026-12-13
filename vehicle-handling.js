import {carSpec} from './motor-catalog.js';
// Top speed in m/s, engine acceleration in m/s² and low-speed turn response.
export const handling = {
  sport:[43,9.6,1.88], coupe:[37,8.6,1.82], sedan:[32,7.2,1.70],
  suv:[30,7.5,1.47], van:[28,6.2,1.45], police:[39,8.8,1.79], taxi:[33,7.4,1.76], boat:[20,3.9,1.5]
};

export function roadStats(v){
  return carSpec(v)?.handling||handling[v.style]||handling.sedan;
}
export function pavedTopSpeed(v){
  return roadStats(v)[0]*(1-.27*(v.damaged||0));
}
export function wheelbase(style){
  return style==='van'?3.02:style==='suv'?2.87:2.58;
}
