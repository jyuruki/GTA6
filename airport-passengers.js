// Passenger services use per-character progress while the same terminal remains open to both leads.
export const windowSeats=['2A','2C','5A','5C','8A','8C'];
const steps=['new','ticket','baggage','screened','at-gate','boarded'];
export function restorePassengers(source={}){
  const passengers={};
  for(const name of ['Jason','Lucia']){
    const saved=source?.[name];
    passengers[name]={seat:windowSeats.includes(saved?.seat)?saved.seat:'5A',step:steps.includes(saved?.step)?saved.step:'new',bag:['search','found','returned'].includes(saved?.bag)?saved.bag:'none'};
  }
  return passengers;
}
export function useTerminalService(action,passenger,game,save){
  function advance(step,message){passenger.step=step;save();return message}
  if(action==='airport-checkin'){
    if(passenger.step==='new'||passenger.step==='boarded')return advance('ticket','Boarding pass printed. Coast Air LC 482 · Mile Zero · Gate B8. Drop your bag or head to passenger screening.');
    return 'LC 482 · Gate B8. Your boarding pass is already issued.';
  }
  if(action==='airport-bag'){
    if(passenger.step==='new')return 'Check in at a kiosk or ticket counter first.';
    if(passenger.step==='ticket')return advance('baggage','Bag tagged for LC 482. Follow the signs to passenger screening.');
    return 'The bag drop for your pass is complete.';
  }
  if(action==='airport-screen'){
    if(passenger.step==='new')return 'Collect your boarding pass in the ticketing hall.';
    if(passenger.step==='ticket'||passenger.step==='baggage')return advance('screened','Pass accepted. Continue through Concourse A and the transfer tunnel to gate B8.');
    return 'Passenger screening complete. LC 482 boards at B8.';
  }
  if(action.startsWith('airport-gate-')){
    const gate=action.slice('airport-gate-'.length);
    if(passenger.step==='new')return 'Gate '+gate+' · Check in at the ticket counter for a boarding pass.';
    if(gate!=='B8')return 'Gate '+gate+' serves another flight. Your boarding pass lists B8.';
    if(passenger.step==='ticket'||passenger.step==='baggage')return 'Present your pass at passenger screening before boarding.';
    if(passenger.step==='screened')return advance('at-gate','LC 482 boarding scan accepted. The jet bridge is through the doorway at the end of this concourse.');
    return passenger.step==='boarded'?'LC 482 · Your boarding scan is complete.':'Boarding scan accepted. Continue to the aircraft door.';
  }
  if(action==='airport-board'){
    if(passenger.step==='boarded')return 'Your boarding pass has already been scanned.';
    if(passenger.step!=='at-gate')return 'Show your boarding pass to the agent at gate B8.';
    return advance('boarded','LC 482 · Boarding complete. Seat '+passenger.seat+' is on your pass.');
  }
  if(action==='airport-lost'){
    if(passenger.bag==='none'){passenger.bag='search';save();return 'A passenger left a red case on belt 01. Match the claim tag and return it to this desk.'}
    if(passenger.bag==='found'){passenger.bag='returned';game.cash+=18;save();return 'The claim tags match. The case is back with its owner. You received $18.'}
    return passenger.bag==='returned'?'The owner has collected the red case.':'Check belt 01 for the red case.';
  }
  if(action==='airport-findbag'){
    if(passenger.bag==='search'){passenger.bag='found';save();return 'Claim tag matched. Take the red case to the baggage service desk.'}
    return passenger.bag==='found'?'Return the case to baggage service.':'Belt 01 serves domestic arrivals. Ask the baggage service desk about unclaimed cases.';
  }
  return '';
}
