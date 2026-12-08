// The lamp operator holds each illustrated card up for two seconds, then
// cycles back around. A missed call costs a lap, not an entire performance.
const dwell=2;
export function restoreCue(step,data){
  if(!step?.cues||!data)return null;
  const {matched,elapsed}=data;
  if(!Number.isInteger(matched)||matched<0||matched>=step.cues.length||!Number.isFinite(elapsed)||elapsed<0)return null;
  return {matched,elapsed:elapsed%(dwell*step.cues.length)};
}
export function readCue(step,board){
  if(!step?.cues||!board)return null;
  const cards=step.cues;
  // The leader lifts the last card first so the opening cue is visible on the next beat.
  const shown=(Math.floor(board.elapsed/dwell)+cards.length-1)%cards.length;
  return {card:cards[shown],wanted:cards[board.matched],index:board.matched+1,count:cards.length};
}
