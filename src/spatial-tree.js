// Dimension-independent adaptive scalar-field inspection. Four children in 2D,
// eight in 3D. The current demo samples the planar reference distance field.
export function buildAdaptiveCells({min,max,sample,maxDepth=6,tolerance=.9}) {
  const dimension=min.length,leaves=[];let samples=0;
  function visit(lo,hi,depth) {
    const center=lo.map((v,i)=>(v+hi[i])/2),halfDiagonal=Math.hypot(...lo.map((v,i)=>(hi[i]-v)/2));
    const value=sample(center);samples++;
    // A distance field is 1-Lipschitz: a center farther from obstacles than
    // the half diagonal certifies an empty cell (subject to field accuracy).
    if(depth>=maxDepth||halfDiagonal<tolerance||value>halfDiagonal*1.15){leaves.push({min:lo,max:hi,center,value,depth});return;}
    const cornerValues=Array.from({length:1<<dimension},(_,mask)=>sample(lo.map((v,i)=>mask&(1<<i)?hi[i]:v)));samples+=cornerValues.length;
    if(value===0&&cornerValues.every(v=>v===0)&&depth>=3){leaves.push({min:lo,max:hi,center,value,depth});return;}
    for(let mask=0;mask<(1<<dimension);mask++)visit(lo.map((v,i)=>mask&(1<<i)?center[i]:v),hi.map((v,i)=>mask&(1<<i)?v:center[i]),depth+1);
  }
  visit(min,max,0);return {dimension,leaves,samples};
}
