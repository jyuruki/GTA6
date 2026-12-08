import {marketCampus} from './market-campus.js';
export async function loadCampus(venue){
  if(venue.type==='gunshop'){
    const {gunShopCampus}=await import('./gun-shop.js');return gunShopCampus(venue);
  }
  if(venue.type==='zoo'||venue.type==='aquarium'){
    const {wildlifeCampus}=await import('./wildlife-campus.js');return wildlifeCampus(venue);
  }
  if(venue.type==='airport'){
    const {airportCampus}=await import('./airport-campus.js');return airportCampus();
  }
  if(venue.type==='mall'){
    const {mallCampus}=await import('./mall-campus.js');return mallCampus(venue);
  }
  if(venue.type==='hospital'||venue.type==='police'){
    const {careCampus}=await import('./care-campus.js');return careCampus(venue);
  }
  return marketCampus(venue);
}
