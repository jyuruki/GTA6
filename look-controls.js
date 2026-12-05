// All gameplay cameras use the same heading: zero is north and positive turns right.
let reversed=false;
try{reversed=globalThis.localStorage?.getItem('ld-look-horizontal')==='reversed'}catch{}
export function lookReversed(){return reversed}
export function setLookReversed(value){
  reversed=!!value;
  try{globalThis.localStorage?.setItem('ld-look-horizontal',reversed?'reversed':'standard')}catch{}
}
export function horizontalLook(delta,sensitivity){return (reversed?-1:1)*delta*sensitivity}
