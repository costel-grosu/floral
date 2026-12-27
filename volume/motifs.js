// Pure local motif grammars. Every shape stays inside its ornament's unit sphere.
import {V,add,sub,mul,unit,cross,cubic,basis,frameFromReference,randomSource} from './math.js';
import {expandNouveauMotif} from './nouveau-motifs.js';
import {roseLeaves,fernLeaves} from './foliage.js';
import {expandPhotoMotif} from './photo-models.js';

export function expandMotif(ornament,out){
  if(ornament.theme&&ornament.theme!=='manual'&&expandPhotoMotif(ornament,out))return;
  if(ornament.style==='nouveau'){expandNouveauMotif(ornament,out);return;}
  const {family,detail,variation,radius,position}=ornament,random=randomSource(ornament.seed),frame=ornament.frame||basis(ornament.axis,ornament.roll);
  const direction=p=>add(mul(frame.x,p.x),add(mul(frame.y,p.y),mul(frame.z,p.z))),point=p=>add(position,mul(direction(p),radius));
  const style={ornament:ornament.id,tier:ornament.tier,detail};
  const branch=(path,width=.022,parent=-1)=>{const item={...style,id:out.branches.length,parent,width:width*radius,depth:parent<0?0:1,path:path.map(point)};out.branches.push(item);return item;};
  const flower=(p,axis,r,kind,tone=0,parent=-1)=>{const worldAxis=unit(direction(axis));out.flowers.push({...style,id:out.flowers.length,branch:parent,position:point(p),axis:worldAxis,frame:frameFromReference(worldAxis,frame.x),radius:r*radius,kind,roll:(random()-.5)*variation*.12,variation,tone,petals:kind==='daisy'?8+detail*4:6+detail*2,whorls:kind==='rosette'?1+Math.floor((detail+1)/2):1});};
  const leaf=(base,dir,len,width=.23,tone=0,parent=-1,serrated=false,form=null)=>{
    const axis=unit(dir),normal=unit(sub(V(0,0,1),mul(axis,axis.z)));
    out.leaves.push({...style,id:out.leaves.length,branch:parent,base:point(base),direction:unit(direction(axis)),normal:unit(direction(normal)),length:len*radius,width,tone,form,lobes:form==='serrated'?4+detail:form==='pinna'?3+detail:serrated?detail*2:0,round:family==='spray'});
  };
  const matched=(base,dir,len,width,form,tone,parent)=>leaf(base,dir,len,width,tone,parent,false,form);
  const variationScale=1+(random()*2-1)*variation*.12;
  if(family==='rosette'||family==='daisy'){
    const center=V(0,.12,0),stemPath=cubic(V(0,-.78,0),V(-.12,-.38,.08),V(.08,-.10,0),center,12),stem=branch(stemPath,.026);
    flower(center,V(0,1,0),(family==='rosette'?.70:.66)*variationScale,family,Math.floor(random()*3),stem.id);
    if(family==='rosette')roseLeaves(stemPath,stem,detail,branch,matched);
    else for(let i=0;i<3+detail;i++){const a=i*2.39996323+random()*variation*.3,base=stemPath[2+i];leaf(base,V(Math.cos(a)*.55,.8,Math.sin(a)*.3),.52,.13,i%2,stem.id,false,'lance');}
    if(family==='daisy'&&detail>=2)for(const side of [-1,1]){
      const p=V(side*.40,-.22,.10),stem2=branch(cubic(stemPath[4],V(side*.12,-.3,0),sub(p,V(0,.12,0)),p,8),.013,stem.id);
      flower(p,unit(V(side*.35,.8,.2)),.21,'daisy',1,stem2.id);
    }
  }else if(family==='bells'){
    const path=cubic(V(-.20,-.77,0),V(-.32,.22,.15),V(.06,.68,-.08),V(.43,.48,0),18),stem=branch(path,.022),count=2+detail;
    for(let i=0;i<count;i++){
      const t=.43+i/(count-1)*.50,at=Math.round(t*(path.length-1)),p=path[at],side=i%2?1:-1,end=add(p,V(side*.14,-.07,side*.08));
      const twig=branch(cubic(p,add(p,V(side*.1,.01,0)),sub(end,V(0,-.05,0)),end,6),.012,stem.id);
      flower(end,unit(V(side*.18,-1,side*.12)),.23*(1+(random()-.5)*variation*.25),'bell',i%3,twig.id);
    }
    for(let i=0;i<2+detail;i++){const p=path[3+i*2];leaf(p,V(i%2?1:-1,.25,.3),.37,.34,i%2,stem.id,false,'heart');}
  }else if(family==='fern'){
    const path=cubic(V(-.10,-.82,-.08),V(-.35,-.3,.12),V(.13,.25,.22),V(.19,.79,-.08),20),stem=branch(path,.018);fernLeaves(path,stem,detail,ornament.tier,branch,matched);
  }else if(family==='spray'){
    const stemPath=cubic(V(0,-.72,0),V(-.04,-.35,0),V(.04,.04,.03),V(0,.36,0),12),stem=branch(stemPath,.024),count=3+detail;
    for(let i=0;i<count;i++){
      const a=i*2.39996323+variation*(random()-.5),origin=stemPath[2+i],end=V(Math.cos(a)*.49,.12+i*.07,Math.sin(a)*.49),path=cubic(origin,add(origin,V(Math.cos(a)*.18,.16,Math.sin(a)*.18)),sub(end,V(0,.1,0)),end,10),twig=branch(path,.014,stem.id);
      for(let k=0;k<2+(detail>1?1:0);k++){
        const p=path[3+k*2],side=k%2?-1:1,dir=unit(V(Math.cos(a+side*.65),.50,Math.sin(a+side*.65)));leaf(p,dir,.32,.38,(i+k)%2,twig.id);
      }
      leaf(end,V(Math.cos(a)*.45,.8,Math.sin(a)*.45),.23,.38,i%2,twig.id);
    }
  }
}
