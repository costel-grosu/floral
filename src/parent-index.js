// Incremental attachment-point grid. Rank candidates exactly as the full scan,
// stopping only when every unvisited cell has a worse possible score.
export class ParentIndex{
  constructor(points,cell=8){this.points=points;this.cell=cell;this.columns=new Map();this.count=0;this.minX=this.minY=Infinity;this.maxX=this.maxY=-Infinity;}
  update(){
    for(;this.count<this.points.length;this.count++){
      const point=this.points[this.count],x=Math.floor(point.x/this.cell),y=Math.floor(point.y/this.cell);
      let column=this.columns.get(x);if(!column)this.columns.set(x,column=new Map());
      let bucket=column.get(y);if(!bucket)column.set(y,bucket=[]);bucket.push({point,order:this.count});
      this.minX=Math.min(this.minX,x);this.maxX=Math.max(this.maxX,x);this.minY=Math.min(this.minY,y);this.maxY=Math.max(this.maxY,y);
    }
  }
  best(target,score,allowed,limit=18){
    this.update();if(!this.count)return [];
    const best=[],c=this.cell,cx=Math.floor(target.x/c),cy=Math.floor(target.y/c);
    const visit=(x,y)=>{
      for(const entry of this.columns.get(x)?.get(y)||[]){
        const {point,order}=entry;if(!allowed[point.event+1])continue;
        if(best.length===limit){const radius=best.at(-1).score/(point.terminal?.78:1)+1e-8,dx=point.x-target.x,dy=point.y-target.y;if(dx*dx+dy*dy>radius*radius)continue;}
        const value=score(point);let at=best.length;
        while(at&&(value<best[at-1].score||(value===best[at-1].score&&order<best[at-1].order)))at--;
        if(at<limit){best.splice(at,0,{point,score:value,order});if(best.length>limit)best.pop();}
      }
    };
    const end=Math.max(Math.abs(cx-this.minX),Math.abs(cx-this.maxX),Math.abs(cy-this.minY),Math.abs(cy-this.maxY));
    for(let ring=0;ring<=end;ring++){
      if(!ring)visit(cx,cy);else{
        for(let x=cx-ring;x<=cx+ring;x++){visit(x,cy-ring);visit(x,cy+ring);}
        for(let y=cy-ring+1;y<cy+ring;y++){visit(cx-ring,y);visit(cx+ring,y);}
      }
      const outside=Math.min(target.x-(cx-ring)*c,(cx+ring+1)*c-target.x,target.y-(cy-ring)*c,(cy+ring+1)*c-target.y);
      // The scoring rule is distance * alignment penalty * tip preference.
      // Alignment is >= 1 and the smallest tip multiplier is .78.
      if(best.length===limit&&outside*.78>best.at(-1).score+1e-8)break;
    }
    return best.map(entry=>entry.point);
  }
}
