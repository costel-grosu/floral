// Placement footprints are independent of rendered petals, foliage and strokes.
// Zero tightness retains the original geometry and collision behavior exactly.
const P=(x,y)=>({x,y,z:0});
export const packingAmount=value=>Math.max(0,Math.min(1,(Number(value)||0)/100));
export function flowerPackingScale(motif,tightness=0){
  if(motif.visitor||motif.variant?.startsWith('swallowtail'))return 1;
  return 1-packingAmount(tightness)*(motif.scaleTier==='large'?.44:.60);
}
export const packedStemWidth=(width,tightness=0)=>width*(1-.65*packingAmount(tightness));

export function leafSpine(motif){
  const {base,tip,angle=0,leafMorphology:m}=motif;
  if(!base||!tip)return [motif.center];
  if(!m&&motif.vein?.length>1)return motif.vein;
  if(!m||motif.plantModel==='ginkgo')return [base,tip];
  const x=Math.cos(angle),y=Math.sin(angle);
  return Array.from({length:17},(_,i)=>{const t=i/16,b=m.bend*(3*t*(1-t)+.15*t**3);return P(base.x+m.length*(x*t-y*b),base.y+m.length*(y*t+x*b));});
}
export function scaleFromSpine(p,spine,scale){
  let best=spine[0],distance=Infinity;
  for(let i=1;i<spine.length;i++){
    const a=spine[i-1],b=spine[i],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
    const q=P(a.x+t*dx,a.y+t*dy),d=(p.x-q.x)**2+(p.y-q.y)**2;
    if(d<distance){distance=d;best=q;}
  }
  return P(best.x+(p.x-best.x)*scale,best.y+(p.y-best.y)*scale);
}

const proxies=new WeakMap();
export function packingProxy(motif,tightness=0){
  const amount=packingAmount(tightness);if(!amount)return motif;
  let cached=proxies.get(motif);if(cached?.amount===amount)return cached.proxy;
  let proxy;
  if(motif.outline){
    // Contract the blade across its midrib; retain the true base, tip and curve.
    const spine=leafSpine(motif),outline=motif.outline.map(p=>scaleFromSpine(p,spine,1-.78*amount));
    proxy={...motif,outline,radius:Math.max(...outline.map(p=>Math.hypot(p.x-motif.center.x,p.y-motif.center.y)))};
  }else proxy={...motif,radius:motif.radius*flowerPackingScale(motif,tightness)};
  proxies.set(motif,{amount,proxy});return proxy;
}
