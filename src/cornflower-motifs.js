import {cubic} from './curves.js';
import {drawOpenCornflower} from './open-cornflowers.js';

// Coordinates run from the throat of one floret out to its split lip.
// Adjacent trumpets alternate behind and in front of one another.
const trumpet=[-6,32, -11,96,-45,111,-65,169,
  -54,160,-41,153,-31,151, -39,165,-31,183,-38,202,
  -22,192,-15,181,-9,171, -3,189,4,202,-2,222,
  16,206,21,185,20,169, 23,176,35,181,41,197,
  46,178,38,165,36,151, 44,159,57,158,68,170,
  51,122,17,121,6,32, 1,29,-1,29,-6,32];


export function drawCornflower(add,detail,paints,bell,version){
  if(version==='V5'||version==='V6')return drawOpenCornflower(add,detail,paints,bell,version);
  // Align a trumpet with the stem tip at each of the two attachment depths.
  const nine=version==='V2b',turn=nine ? .295 : -.074,c=Math.cos(turn),s=Math.sin(turn);
  const [length,breadth,offset]=bell?[.95,.73,.038]:[.74,.77,nine ? .132 : .098];
  drawFieldCornflower((points,fill,stroke,width,layer,closed)=>{
    const aligned=points.map(({x,y})=>({x:length*(c*x-s*y)+offset,y:breadth*(s*x+c*y),z:0}));
    add(aligned,fill,stroke,width*.78,layer,closed);
  },detail,paints,nine);
}

export function drawFieldCornflower(add,detail,{face,shadow,light,ink,accent},nine=true){
  const unit=1/238,violet=accent??(nine?'#9461ee':'#9252eb');
  const lengths=nine?[1,.94,.98,.92,1,.95,1.012,.93,.96]:[1,.93,.97,.90,1,.95,1.015,.92,.99,.94];
  const turns=nine?[4,43.5,85,123,167,203.5,244.5,284,323.5]:[4,41,75,113,147,180,216,253,292,328];
  function floret(angle,length=1,breadth=1,bend=null){
    const c=Math.cos(angle)*unit,s=Math.sin(angle)*unit;
    const point=(x,y)=>{
      const waist=!nine||bend===null?1:Math.max(.85,Math.min(1,(y+8)/133));
      const r=y*length,t=x*breadth*waist+(bend??0)*(y/220)**2;
      return {x:c*r-s*t,y:s*r+c*t,z:0};
    };
    return (layer,color,path,border=null,width=1.5)=>{
      let a=point(path[0],path[1]);
      const points=[a];
      for(let i=2;i<path.length;i+=6){
        const b=point(path[i],path[i+1]),d=point(path[i+2],path[i+3]),end=point(path[i+4],path[i+5]);
        points.push(...cubic(a,b,d,end,7).slice(1));a=end;
      }
      add(points,color,border,width*unit,layer,!!color);
    };
  }
  const disc=(layer,r,fill,stroke=null)=>{
    const points=Array.from({length:61},(_,i)=>({x:r*unit*Math.cos(i*Math.PI/30),y:r*unit*Math.sin(i*Math.PI/30),z:0}));
    add(points,fill,stroke,1.6*unit,layer,true);
  };
  for(let i=0;i<turns.length;i++){
    const level=i%2?0:3,sign=i%3===1?-1:1;
    const width=nine?(i%2 ? .83 : .87):(i%2 ? .76 : .85);
    const mark=floret(turns[i]*Math.PI/180,lengths[i],sign*width,Math.sin(i*2.7)*(nine?11:15));
    mark(level,face,trumpet,shadow,nine?1.1:1.7);
    // Broad pale tips, with the saturated blue returning between the folds.
    mark(level+1,light,[-6,79, -19,122,-42,124,-60,163, -37,141,-18,151,-6,79]);
    mark(level+1,light,[-11,102, -15,139,-35,148,-35,196, -11,173,-8,138,-11,102]);
    mark(level+1,light,[-3,91, -8,158,4,182,1,215, 27,174,8,157,-3,91]);
    mark(level+1,light,[8,90, 12,147,31,158,40,189, 46,151,20,138,8,90]);
    mark(level+1,light,[22,114, 39,153,51,149,nine?60:63,nine?160:164, 52,137,37,134,22,114]);
    mark(level+1,shadow,nine?[-3,37, -3,58,-12,84,-20,101, -5,81,-2,67,0,49, 3,67,6,79,18,98, 11,76,6,64,3,37]:
      [-5,37, -8,69,-23,102,-31,116, -10,92,-7,79,1,51, 7,77,14,97,26,111, 21,96,10,75,5,37]);
    if(detail>=2){
      mark(level+1,null,[-2,58, 0,137,12,164,6,191],face,1.7);
      mark(level+1,null,[-7,96, -14,145,-25,159,-28,180],face,1.5);
      mark(level+1,null,[1,64, 5,96,7,111,14,130],light,1.45);
      mark(level+1,null,[-3,84, -9,122,-6,143,-11,159],light,1.2);
      if(detail>=3){
        mark(level+1,null,[10,98, 18,133,33,157,37,174],face,1.2);
        mark(level+1,null,[-9,100, -23,134,-32,136,-45,149],face,1.25);
      }
    }
  }

  // The smaller central florets have slender tubes and recurved styles.
  const styles=nine?12:16,buds=nine?9:11;
  disc(6,nine?50:65,shadow);
  for(let i=0;i<styles;i++){
    const level=i%2?7:10;
    const mark=floret((i+.28)*2*Math.PI/styles,(nine ? .93:.99)+.15*Math.sin(i*2.4),(i%3?-1:1)*(nine ? .87:1.27));
    mark(level,ink,[-3,20, -8,42,-8,70,3,86, 8,92,12,89,10,84,
      3,78,6,52,5,43, 4,34,2,27,-3,20],shadow,1.2);
    mark(level+1,shadow,[-1,27, -7,51,-4,63,4,79, -1,60,8,47,-1,27]);
    mark(level+1,null,[-1,31, 2,51,-2,71,7,85],i%3?violet:light,2.4);
    mark(level+1,null,[7,85, 10,99,18,98,16,92],shadow,2.5);
    if(detail>=2){
      mark(level+1,null,[4,79, 5,83,8,85,8,87],light,2.6);
      mark(level+1,null,[-4,53, -11,69,-6,77,-14,81],violet,2.1);
    }
  }
  disc(13,nine?26:31,ink,shadow);
  for(let i=0;i<buds;i++){
    const mark=floret((i+.3)*2*Math.PI/buds,(nine ? .80:.92)+.09*Math.sin(i*4),nine ? .84:1);
    mark(14,shadow,[0,8, -9,22,-9,44,0,50, 9,41,7,20,0,8],ink,1.8);
    mark(15,violet,[0,16, -2,27,-8,39,0,46, 1,38,3,30,0,16]);
    mark(15,null,[-2,36, -4,39,-1,43,0,44],light,2.7);
  }
  disc(16,nine?13:14,ink);
  for(let i=0;i<6;i++)floret(i*Math.PI/3)(17,i%2?violet:face,nine?[0,5,-3,7,-3,11,0,12,3,11,3,7,0,5]:[0,5,-4,7,-4,13,0,14,4,12,4,7,0,5]);
}
