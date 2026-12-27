export const V=(x=0,y=0,z=0)=>({x,y,z});
export const add=(a,b)=>V(a.x+b.x,a.y+b.y,a.z+b.z);
export const sub=(a,b)=>V(a.x-b.x,a.y-b.y,a.z-b.z);
export const mul=(a,s)=>V(a.x*s,a.y*s,a.z*s);
export const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
export const cross=(a,b)=>V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
export const length=a=>Math.hypot(a.x,a.y,a.z);
export const unit=a=>mul(a,1/(length(a)||1));
export const distance=(a,b)=>length(sub(a,b));
export function pointSegmentDistance(p,a,b){const ab=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(p,a),ab)/(dot(ab,ab)||1)));return distance(p,add(a,mul(ab,t)));}
export function segmentDistance(a,b,c,d){
  const u=sub(b,a),v=sub(d,c),w=sub(a,c),A=dot(u,u),B=dot(u,v),C=dot(v,v),D=dot(u,w),E=dot(v,w),den=A*C-B*B;let s=den>1e-12?Math.max(0,Math.min(1,(B*E-C*D)/den)):0,t=C>1e-12?(B*s+E)/C:0;
  if(t<0){t=0;s=A>1e-12?Math.max(0,Math.min(1,-D/A)):0;}else if(t>1){t=1;s=A>1e-12?Math.max(0,Math.min(1,(B-D)/A)):0;}
  return distance(add(a,mul(u,s)),add(c,mul(v,t)));
}
export const lerp=(a,b,t)=>add(mul(a,1-t),mul(b,t));
export function randomSource(seed){let state=seed>>>0;return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};}
export function seedFor(seed,salt){let x=(seed^salt)>>>0;x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0;}
export function basis(axis,roll=0){const y=unit(axis),denominator=1+y.z,a=y.z<-.99999?V(1,0,0):unit(V(1-y.x*y.x/denominator,-y.x*y.y/denominator,-y.x)),b=unit(cross(a,y));return {x:add(mul(a,Math.cos(roll)),mul(b,Math.sin(roll))),y,z:add(mul(a,-Math.sin(roll)),mul(b,Math.cos(roll)))};}
// Transport a plant's side direction onto a child axis instead of assigning a
// fresh world-space roll to every leaf/flower. The fallback handles parallel axes.
export function frameFromReference(axis,reference,roll=0){
  const y=unit(axis),projected=sub(reference,mul(y,dot(reference,y))),x=length(projected)>1e-8?unit(projected):basis(y).x,z=unit(cross(x,y));
  return {x:add(mul(x,Math.cos(roll)),mul(z,Math.sin(roll))),y,z:add(mul(x,-Math.sin(roll)),mul(z,Math.cos(roll)))};
}
export function cubic(a,b,c,d,steps=12){const out=[];for(let i=0;i<=steps;i++){const t=i/steps;out.push(lerp(lerp(lerp(a,b,t),lerp(b,c,t),t),lerp(lerp(b,c,t),lerp(c,d,t),t),t));}return out;}
