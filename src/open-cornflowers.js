import {cubic} from './curves.js';

// The V5 and V6 drawings share six stems and a dark violet center. Each
// floret is a single narrow tube that flares into a five- or three-point lip.
const fringed={
  trumpet:[-5,14, -5,80,-7,98,-35,117, -56,132,-73,135,-84,163,
  -69,154,-55,157,-42,148, -50,168,-41,179,-46,199,
  -32,190,-19,179,-13,163, -16,187,-1,205,-4,224,
  11,205,20,190,17,163, 25,180,40,186,45,202,
  51,183,43,165,42,149, 53,157,69,154,83,166,
  68,141,49,139,28,119, 8,100,6,78,5,14],
  crest:[0,93, -3,134,-22,159,0,211, 26,161,7,130,0,93],
  fan:[10,104, 22,135,45,144,42,191, 26,161,22,171,10,104],
  wing:[39,133, 52,142,64,142,72,156, 58,148,50,152,39,133],
  angles:[0,56,121,180,242,300],
  rib:[17,125, 21,143,35,149,37,173],
  vein:[0,116, -6,142,-6,164,1,194, 0,163,11,152,0,116]
};
const simple={
  trumpet:[-4,14, -4,82,-4,102,-32,122, -56,139,-72,139,-86,175,
  -59,154,-43,177,-23,151, -30,185,-4,199,-2,224,
  18,201,30,179,21,151, 40,171,61,153,83,172,
  68,141,49,139,28,119, 8,100,6,78,4,14],
  crest:[0,101, -5,140,-35,158,1,213, 38,156,3,138,0,101],
  fan:[10,107, 24,136,59,135,76,165, 49,149,34,182,10,107],
  angles:[0,58,122,180,237,301],
  rib:[27,134, 44,149,55,147,67,156],
  vein:[0,122, -5,153,-11,159,1,198, -2,168,18,148,0,122]
};
const throat=[-3,26, -3,96,-11,110,-32,130, -8,114,-5,96,0,88,
  5,96,10,114,32,130, 9,110,4,96,3,26];
const lengths=[1,.94,1.015,1,.965,.91];

export function drawOpenCornflower(add,detail,{face,shadow,light,ink},bell,version){
  const detailed=version==='V5';
  const {trumpet,crest,fan,wing,angles,rib,vein}=detailed?fringed:simple;
  // Match each existing stem tip and leave space for the arching leaves.
  const [length,breadth,offset]=bell?[.89,.71,.06]:detailed?[.74,.79,.15]:[.74,.82,.14];
  const unit=1/235,violet='#9055ed';
  const fit=(x,y)=>({x:length*x+offset,y:breadth*y,z:0});
  const mark=(angle,layer,fill,path,stroke=null,width=1.8,side=1,len=1)=>{
    const c=Math.cos(angle-.085)*unit,s=Math.sin(angle-.085)*unit;
    const point=i=>{
      const y=path[i+1],x=side*path[i]+(layer<3 ? .00135*(y-145)*(y-45):0);
      return fit(c*y*len-s*x,s*y*len+c*x);
    };
    const points=[point(0)];
    for(let i=2;i<path.length;i+=6)points.push(...cubic(points.at(-1),point(i),point(i+2),point(i+4),10).slice(1));
    add(points,fill,stroke,width*unit,layer,!!fill);
  };
  const disc=(layer,r,fill,stroke=null)=>{
    const points=Array.from({length:49},(_,i)=>fit(r*unit*Math.cos(i*Math.PI/24),r*unit*Math.sin(i*Math.PI/24)));
    add(points,fill,stroke,1.8*unit,layer,true);
  };
  for(let i=0;i<6;i++){
    const a=angles[i]*Math.PI/180,len=lengths[i];
    mark(a,0,face,trumpet,shadow,2.1,1,len);
    mark(a,1,light,crest,null,0,1,len);
    mark(a,2,shadow,throat,null,0,1,len);
    for(const side of [-1,1]){
      mark(a,1,light,fan,null,0,side,len);
      if(wing)mark(a,1,light,wing,null,0,side,len);
      if(detail>=2)mark(a,1,null,rib,face,1.8,side,len);
      if(detail>=3)mark(a,1,null,[5,95, 10,114,20,127,33,141],light,1.25,side,len);
    }
    mark(a,2,face,vein,null,0,1,len);
  }
  // Slim violet styles project through the spaces between the tubes.
  const reaches=[.95,1.1,.89,1.02,.92,1.08];
  for(let i=0;i<6;i++){
    const a=(i+.5)*Math.PI/3,reach=reaches[i],s=i%3===0?-1:1;
    if(detailed){
      mark(a,3,ink,[0,8, -15,39,10,63,-12,85, -21,93,-10,101,-5,89,
        17,55,3,39,0,8],shadow,1.8,s,reach);
      mark(a,4,violet,[0,13, -12,29,-11,43,0,56, 10,48,13,31,0,13],ink,1.6,s,reach);
      mark(a,5,null,[-2,39, 8,60,4,70,-9,88],violet,2.6,s,reach);
      if(detail>=2){
        mark(a,5,null,[0,28, -4,50,-31,57,-17,70, -11,76,-16,79,-18,77],shadow,3,s,reach);
        mark(a,5,null,[-13,90, -14,93,-11,93,-10,92],light,2.4,s,reach);
        mark(a,5,null,[-2,27, -6,38,-3,42,0,47],light,3.1,s,reach);
      }
    }else{
      mark(a,3,ink,[0,8, -9,32,5,56,-8,76, -10,82,-4,85,-1,79,
        10,62,7,32,0,8],shadow,1.8,s,reach);
      mark(a,4,violet,[0,13, -7,26,-6,39,0,49, 8,43,9,28,0,13],ink,1.6,s,reach);
      mark(a,5,null,[0,39, 3,60,1,68,-5,77],violet,2.6,s,reach);
      if(detail>=2){
        mark(a,5,null,[0,28, -10,47,-25,55,-14,64],shadow,2.7,s,reach);
        mark(a,5,null,[-2,27, -3,31,-3,34,0,38],light,2.6,s,reach);
      }
    }
  }
  disc(6,detailed?27:23,ink,shadow);
  const base=detailed?[0,6,-13,17,-9,33,0,42, 12,25,10,12,0,6]:[0,5,-11,14,-7,26,0,33, 7,26,11,14,0,5];
  const tip=detailed?[0,9,-4,18,-3,26,0,30, 5,22,6,18,0,9]:[0,9,-4,18,-2,23,0,27, 4,21,5,16,0,9];
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    mark(a,7,shadow,base,ink,2);
    mark(a,8,violet,tip);
  }
  disc(9,detailed?10:8,ink);
  if(detailed)disc(10,4,light);
}
