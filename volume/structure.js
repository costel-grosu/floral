import {V,add,sub,mul,unit,distance,lerp,cubic,randomSource,seedFor} from './math.js';

export function makeOpenings(settings){const r=settings.size*settings.opening/100;if(settings.space==='central')return [{x:0,z:0,radius:r}];if(settings.space==='twin')return [-1,1].map(side=>({x:side*settings.size*.34,z:0,radius:r*.72}));return [];}
export function openingClearance(p,openings){return Math.min(Infinity,...openings.map(o=>Math.hypot(p.x-o.x,p.z-o.z)-o.radius));}
export function segmentClear(a,b,openings,width=0){for(const o of openings){const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((o.x-a.x)*dx+(o.z-a.z)*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(a.x+dx*t-o.x,a.z+dz*t-o.z)<o.radius+width)return false;}return true;}
export function pathClear(path,contains,openings,width){return path.every(p=>contains(p,width))&&path.every((p,i)=>!i||segmentClear(path[i-1],p,openings,width));}
const smooth=path=>{const out=[path[0]];for(let i=1;i<path.length;i++)out.push(lerp(path[i-1],path[i],.25),lerp(path[i-1],path[i],.75));out.push(path.at(-1));return out;};

// Small, bounded, sparse lattice search only for the spanning framework.
export function routeGuide(a,b,width,contains,openings,size){
  if(segmentClear(a,b,openings,width+.2))return [a,lerp(a,b,.25),lerp(a,b,.5),lerp(a,b,.75),b];
  const step=Math.max(2.5,size/11),key=p=>`${p[0]},${p[1]},${p[2]}`,world=p=>V(p[0]*step,p[1]*step,p[2]*step),valid=p=>contains(p,width+.35)&&openingClearance(p,openings)>width+.35;
  const snap=p=>{const base=[Math.round(p.x/step),Math.round(p.y/step),Math.round(p.z/step)],candidates=[];for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){const cell=[base[0]+x,base[1]+y,base[2]+z],q=world(cell);if(valid(q)&&segmentClear(p,q,openings,width+.2))candidates.push({cell,d:distance(p,q)});}candidates.sort((x,y)=>x.d-y.d);return candidates[0]?.cell;};
  const start=snap(a),end=snap(b);if(!start||!end)return null;const target=key(end),nodes=new Map(),heap=[];
  const push=n=>{heap.push(n);let i=heap.length-1;while(i){const p=(i-1)>>1;if(heap[p].f<=n.f)break;heap[i]=heap[p];i=p;}heap[i]=n;};
  const pop=()=>{const first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1].f<heap[c].f)c++;if(heap[c].f>=last.f)break;heap[i]=heap[c];i=c;}heap[i]=last;}return first;};
  const first={cell:start,g:0,f:distance(world(start),world(end)),parent:null};nodes.set(key(start),first);push(first);let visits=0;
  while(heap.length&&visits++<1800){const node=pop();if(node.done)continue;node.done=true;if(key(node.cell)===target){const path=[b];for(let n=node;n;n=n.parent)path.push(world(n.cell));path.push(a);path.reverse();let result=path;for(let i=0;i<2;i++){const candidate=smooth(result);if(pathClear(candidate,contains,openings,width+.15))result=candidate;}return result;}
    for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){const cell=node.cell.slice();cell[axis]+=sign;const id=key(cell),p=world(cell);if(!valid(p)||!segmentClear(world(node.cell),p,openings,width+.2))continue;const g=node.g+step,old=nodes.get(id);if(old&&old.g<=g)continue;const next={cell,g,f:g+distance(p,world(end)),parent:node};nodes.set(id,next);push(next);}
  }
  return null;
}
export function buildFramework(settings,boundary,openings,contains){
  const h=boundary.half,random=randomSource(seedFor(settings.seed,0x67912b3)),width=settings.size*.025,branches=[];let trunk;
  if(settings.space==='central'&&settings.theme==='manual'){
    const radius=openings[0].radius+settings.size*.105,phase=random()*.55-.8;trunk=Array.from({length:65},(_,i)=>{const t=i/64,a=phase+t*Math.PI*1.6;return V(Math.cos(a)*radius,h.y*(-.75+t*1.5),Math.sin(a)*radius);});
  }else{const z=openings.length?openings[0].radius+settings.size*.13:0,lean=settings.theme==='meadow'?.32:.16;trunk=cubic(V(-h.x*lean,-h.y*.78,z),V(h.x*.28,-h.y*.25,z+h.z*.10),V(-h.x*.25,h.y*.28,z-h.z*.08),V(h.x*(settings.theme==='flemish'?-.10:.16),h.y*(settings.theme==='flemish'?.55:.78),z),64);}
  if(!pathClear(trunk,contains,openings,width+.15)){
    // Keep an already-valid authored curve unchanged. Wide openings in a small
    // ellipsoid leave less room near its poles; fit only horizontal lean and
    // vertical reach, preserving the depth that clears the reserved columns.
    const authored=trunk;trunk=null;
    for(const scale of [.96,.90,.82,.72,.60]){
      const candidate=authored.map(p=>V(p.x*scale,p.y*scale,p.z));
      if(pathClear(candidate,contains,openings,width+.15)){trunk=candidate;break;}
    }
    if(!trunk)return [];
  }
  branches.push({id:0,parent:-1,ornament:-1,tier:'framework',role:'framework',depth:0,width,tipRatio:.38,path:trunk});
  const count=settings.theme==='meadow'?6:settings.theme==='flemish'?7:8,flemish=[[-.62,.61,.12],[.62,.32,.30],[-.65,.04,-.30],[.57,-.38,-.20],[-.48,-.5,.40],[.18,.62,-.45],[-.12,.10,.65]];
  for(let i=0;i<count;i++){
    const at=7+i*6,origin=trunk[at],a=settings.theme==='hydrangea'?(i%2?1:-1)*1.12+Math.floor(i/2)*1.28:settings.space==='central'&&settings.theme==='manual'?Math.atan2(origin.z,origin.x)+(i%2?.42:-.42):i*2.39996323+.35,y=origin.y+h.y*(settings.theme==='meadow'?.30:i%2?.14:-.04),rad=(settings.theme==='meadow'?.60:.76)*Math.sqrt(Math.max(.2,1-(y/h.y)**2)),end=settings.theme==='flemish'?V(flemish[i][0]*h.x,flemish[i][1]*h.y,flemish[i][2]*h.z):V(Math.cos(a)*h.x*rad,y,Math.sin(a)*h.z*rad),w=width*.56;
    let path=cubic(origin,add(lerp(origin,end,.3),V(0,h.y*(settings.theme==='flemish'?.24:.09),0)),add(lerp(origin,end,.7),V(0,-h.y*.04,0)),end,24);
    if(!pathClear(path,contains,openings,w+.2))path=routeGuide(origin,end,w,contains,openings,settings.size);if(!path||!pathClear(path,contains,openings,w+.15))continue;
    branches.push({id:branches.length,parent:0,ornament:-1,tier:'framework',role:'framework',depth:1,width:w,tipRatio:.26,path});
  }
  return branches;
}
export function nearestSupport(point,sources){let best=null;for(const b of sources)for(let i=1;i<b.path.length;i++){const d=distance(point,b.path[i]);if(!best||d<best.distance)best={branch:b,index:i,point:b.path[i],distance:d};}return best;}
export function attachmentPath(source,end,axis,contains,openings,width){
  const a=source.point,len=distance(a,end),tangent=unit(sub(source.branch.path[Math.min(source.index+1,source.branch.path.length-1)],source.branch.path[Math.max(0,source.index-1)])),toward=unit(sub(end,a));
  let c1=add(a,mul(unit(add(mul(tangent,.42),toward)),len*.32)),c2=sub(end,mul(axis,len*.18));
  if(!contains(c1,width))c1=lerp(a,end,.33);if(!contains(c2,width))c2=lerp(a,end,.7);
  const path=cubic(a,c1,c2,end,Math.max(8,Math.ceil(len/.9)));return pathClear(path,contains,openings,width+.12)?path:null;
}
