// Mission and map tests exercise the next interaction once both car doors close.
export function finishVehicleTransition(game){
  for(let i=0;i<180&&game.boarding;i++)game.update(.1);
  if(game.boarding)throw Error('Vehicle interaction did not finish');
}
