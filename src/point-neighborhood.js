// Exact circular rejection queries over a sparse grid. Bucket lookup only
// removes distant points; the final squared-distance predicate is unchanged.
export function pointNeighborhood(points,cell=6){
  if(!points.length)return {within:()=>false};
  if(points.length<24)return {within(point,radius){const r2=radius*radius;for(const other of points){const dx=point.x-other.x,dy=point.y-other.y;if(dx*dx+dy*dy<r2)return true;}return false;}};
  const columns=new Map();
  for(const point of points){
    const x=Math.floor(point.x/cell),y=Math.floor(point.y/cell);let column=columns.get(x);
    if(!column)columns.set(x,column=new Map());let bucket=column.get(y);if(!bucket)column.set(y,bucket=[]);bucket.push(point);
  }
  return {within(point,radius){
    const r2=radius*radius;
    for(let x=Math.floor((point.x-radius)/cell),endX=Math.floor((point.x+radius)/cell);x<=endX;x++){
      const column=columns.get(x);if(!column)continue;
      for(let y=Math.floor((point.y-radius)/cell),endY=Math.floor((point.y+radius)/cell);y<=endY;y++)for(const other of column.get(y)||[]){
        const dx=point.x-other.x,dy=point.y-other.y;if(dx*dx+dy*dy<r2)return true;
      }
    }
    return false;
  }};
}
