// Decorative local grammars: ordered fans, whiplash stems and layered flowers.
import {V,add,sub,mul,unit,cross,cubic,basis,frameFromReference,randomSource} from './math.js';
import {roseLeaves,fernLeaves} from './foliage.js';

export function expandNouveauMotif(o,out){
  const {detail:d,variation:v,family}=o,random=randomSource(o.seed),frame=o.frame||basis(o.axis,o.roll),dir=p=>add(mul(frame.x,p.x),add(mul(frame.y,p.y),mul(frame.z,p.z))),point=p=>add(o.position,mul(dir(p),o.radius)),meta={ornament:o.id,tier:o.tier,detail:d,style:'nouveau'};
  const branch=(path,width=.022,parent=-1)=>{const b={...meta,id:out.branches.length,parent,width:width*o.radius,depth:parent<0?0:1,path:path.map(point)};out.branches.push(b);return b;};
  const flower=(p,axis,r,kind,tone,parent)=>{const direction=unit(dir(axis));out.flowers.push({...meta,id:out.flowers.length,branch:parent,position:point(p),axis:direction,frame:frameFromReference(direction,frame.x),radius:r*o.radius,kind,roll:0,variation:v,tone,petals:8+d*2,whorls:kind==='rosette'?2+Math.floor(d/2):1});};
  const leaf=(base,direction,len,width,form,tone,parent)=>{const axis=unit(direction),normal=unit(sub(V(0,0,1),mul(axis,axis.z)));out.leaves.push({...meta,id:out.leaves.length,branch:parent,base:point(base),direction:unit(dir(axis)),normal:unit(dir(normal)),length:len*o.radius,width,tone,form,lobes:form==='fan'?3:form==='serrated'?4+d:form==='pinna'?3+d:2+d,round:false});};
  const sway=(random()-.5)*v*.12;
  if(family==='rosette'||family==='daisy'){
    const center=V(0,.12,0),path=cubic(V(-.25,-.75,-.04),V(.31+sway,-.57,.14),V(-.30,.16,-.10),center,20),stem=branch(path,.024);
    flower(center,V(0,1,0),family==='rosette'?.69:.64,family==='rosette'?'rosette':'iris',family==='rosette'?0:1,stem.id);
    if(family==='rosette')roseLeaves(path,stem,d,branch,leaf);
    else for(let i=0;i<3+d;i++){const spread=(i-(2+d)/2)/((3+d)/2);leaf(path[1+i%2],V(spread*.72,.95,Math.sin(i)*.08),.65,.075+(i%2)*.018,'sword',i%2,stem.id);}
    if(d===3){const p=path[8],end=add(p,V(.31,.14,.12)),twig=branch(cubic(p,add(p,V(.18,-.03,.04)),add(end,V(.10,-.04,0)),end,12),.012,stem.id);flower(end,unit(V(.35,.8,.2)),.16,family==='rosette'?'rosette':'iris',2,twig.id);}
  }else if(family==='bells'){
    const path=cubic(V(-.25,-.76,0),V(-.45,.28,.10),V(.26,.65,-.11),V(.48,.31,0),22),stem=branch(path,.022),count=2+d;
    for(let i=0;i<count;i++){const p=path[Math.round(10+i/(count-1)*11)],side=i%2?1:-1,end=add(p,V(side*.10,-.09,side*.08)),twig=branch(cubic(p,add(p,V(side*.12,.07,0)),add(end,V(side*.04,.12,0)),end,10),.011,stem.id);flower(end,unit(V(side*.12,-1,side*.1)),.22,'bell',i%2?0:2,twig.id);}
    for(let i=0;i<2+(d>1?1:0);i++)leaf(path[4+i*3],V(i%2?1:-1,.28,.12),.39,.35,'heart',i%2,stem.id);
  }else if(family==='fern'){
    const path=cubic(V(-.13,-.80,-.04),V(.30+sway,-.49,.12),V(-.22,.39,-.10),V(.15,.78,.02),24),stem=branch(path,.019);fernLeaves(path,stem,d,o.tier,branch,leaf);
  }else{
    const path=cubic(V(0,-.77,0),V(-.28,-.33,.10),V(.16,.18,-.06),V(0,.60,0),20),stem=branch(path,.024),count=d>1?5:3;
    for(let i=0;i<count;i++){const side=i-(count-1)/2,offset=side/((count-1)/2),p=path[5+i],end=V(offset*.48,.18+(1-Math.abs(offset))*.12,Math.sin(i*Math.PI*.7)*.14),twigPath=cubic(p,add(p,V(offset*.35,-.12,.12)),add(end,V(-offset*.16,-.23,-.08)),end,16),twig=branch(twigPath,.014,stem.id);leaf(end,unit(V(offset*.32,.75,Math.sin(i)*.08)),.35,.43,'fan',i%2,twig.id);if(d>0)leaf(twigPath[8],V(offset||.6,.18,.2),.24,.29,'lance',0,twig.id);}
  }
}
