// Shared, arc-length taper for the WebGL drawing, relief tubes and SVG export.
export function stemWidths(path,width,tipWidth=width*.045) {
  const lengths=[0];
  for(let i=1;i<path.length;i++)lengths.push(lengths[i-1]+Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y));
  const total=lengths.at(-1)||1;
  return lengths.map(s=>tipWidth+(width-tipWidth)*Math.pow(1-s/total,.85));
}
export function strokeOutline(path,width,tipWidth) {
  const widths=stemWidths(path,width,tipWidth),left=[],right=[];
  for(let i=0;i<path.length;i++){
    const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)],length=Math.hypot(b.x-a.x,b.y-a.y)||1;
    const nx=-(b.y-a.y)/length*widths[i]*.5,ny=(b.x-a.x)/length*widths[i]*.5;
    left.push({x:path[i].x+nx,y:path[i].y+ny});right.push({x:path[i].x-nx,y:path[i].y-ny});
  }
  return [...left,...right.reverse(),left[0]];
}
