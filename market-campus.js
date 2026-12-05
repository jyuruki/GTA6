import {makeCampus} from './campus-floor.js';

const titles={grocery:'Neighborhood market',convenience:'Corner shop',gas:'Station shop'};
export function marketCampus(venue){
  return makeCampus(venue,titles[venue.type]);
}
