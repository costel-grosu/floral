// Stateless layout noise. A zero seed is the original deterministic study.
export function variation(seed,key){
  if(!seed)return .5;
  let value=(seed^Math.imul(key,0x9e3779b1))>>>0;
  value=Math.imul(value^(value>>>16),0x21f0aaad);
  value=Math.imul(value^(value>>>15),0x735a2d97);
  return ((value^(value>>>15))>>>0)/4294967296;
}
export function nextRandomSeed(previous=0){
  const seed=(Math.floor(Math.random()*4294967296)>>>0)||1;
  return seed===previous?((seed+1)>>>0)||1:seed;
}
