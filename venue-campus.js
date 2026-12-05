import {buildCivicVenue} from './civic-venues.js';
export async function loadCampus(venue){
  if(venue.type==='zoo'||venue.type==='aquarium'){
    const {wildlifeCampus}=await import('./wildlife-campus.js');return wildlifeCampus(venue);
  }
  if(venue.type==='mall'){
    const {mallCampus}=await import('./mall-campus.js');return mallCampus(venue);
  }
  if(venue.type==='hospital'||venue.type==='police'){
    const {careCampus}=await import('./care-campus.js');return careCampus(venue);
  }
  if(venue.type==='grocery'||venue.type==='convenience'){
    const {marketCampus}=await import('./market-campus.js');return marketCampus(venue);
  }
  return {sections:[{id:'entry',name:'Station shop',level:'Street level',build:(g,atlas,v)=>buildCivicVenue(v.type,g,atlas,v)}],links:[]};
}
