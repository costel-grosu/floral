import {V,add,mul,unit,sub,cubic,basis,frameFromReference,randomSource} from './math.js';

export function expandPhotoMotif(o,out){
  if(o.family==='fern')return false;
  const frame=o.frame||basis(o.axis,o.roll),random=randomSource(o.seed),dir=p=>add(mul(frame.x,p.x),add(mul(frame.y,p.y),mul(frame.z,p.z))),point=p=>add(o.position,mul(dir(p),o.radius)),meta={ornament:o.id,tier:o.tier,detail:o.detail,style:o.style,theme:o.theme};
  const branch=(path,width=.02,parent=-1)=>{const b={...meta,id:out.branches.length,parent,width:width*o.radius,depth:parent<0?0:1,path:path.map(point)};out.branches.push(b);return b;};
  const leaf=(p,axis,len,width,form,parent,tone=0)=>{axis=unit(axis);const normal=unit(sub(V(0,0,1),mul(axis,axis.z)));out.leaves.push({...meta,id:out.leaves.length,branch:parent,base:point(p),direction:unit(dir(axis)),normal:unit(dir(normal)),length:len*o.radius,width,form,tone,lobes:form==='hydrangea'?5+o.detail:0,round:false,veinRole:o.theme==='hydrangea'?'flower2':'leafLight'});};
  const flower=(p,axis,r,kind,tone,parent,extra={})=>{const direction=unit(dir(axis));out.flowers.push({...meta,id:out.flowers.length,branch:parent,position:point(p),axis:direction,frame:frameFromReference(direction,frame.x),radius:r*o.radius,kind,tone,roll:0,variation:o.variation,petals:kind==='floret'?4:kind==='poppy'?8+o.detail*2:6,whorls:kind==='floret'?(o.theme==='hydrangea'?2:1):2,...extra});};
  const cup=o.theme==='flemish'&&o.family==='bells',path=cubic(V(0,-.78,0),V(0,-.48,.02),V(o.style==='nouveau'?.16:.06,-.12,-.05),V(0,cup?.05:.30,0),16),stem=branch(path,.024);
  const broadLeaves=(form='hydrangea')=>{for(let i=0;i<2+(o.detail>1?1:0);i++)for(const side of [-1,1])leaf(path[3+i*3],V(side,.22,side*.08),(form==='hydrangea'?.55:.50)-i*.06,form==='hydrangea'?.36:.34,form,stem.id);};
  const blades=(form='lance')=>{for(let i=0;i<2+Math.floor(o.detail/2);i++)for(const side of [-1,1])leaf(path[2+i*3],V(side*.58,.64,side*.10),form==='strap'?.68:.55,form==='strap'?.16:.15,form,stem.id);};
  if(o.theme==='hydrangea'&&(o.family==='rosette'||o.family==='daisy')){
    const single=o.family==='daisy'||o.tier==='fine',count=single?1:o.tier==='large'?7+o.detail*4:5+o.detail*2;
    for(let i=0;i<count;i++){
      const a=i*2.39996323,ring=i===0?0:(i<count*.55?.36:.48),y=i===0?.55:i<count*.55?.38:.13,p=single?V(0,.25,0):V(Math.cos(a)*ring,y,Math.sin(a)*ring),axis=single?V(0,1,0):unit(V(p.x*.9,.75,p.z*.9)),twig=branch(cubic(path.at(-1),V(p.x*.3,.31,p.z*.3),add(p,mul(axis,-.10)),p,8),.007,stem.id);flower(p,axis,single?.53:o.tier==='large'?.19:.23,'floret',i%3===0?1:0,twig.id);
    }
    broadLeaves();return true;
  }
  if(o.theme==='meadow'&&o.family==='bells'||o.theme==='hydrangea'&&o.family==='bells'){
    const rows=o.tier==='fine'?3:4+o.detail,around=o.tier==='fine'?2:3,spinePath=cubic(path[8],V(.04,.1,-.02),V(.02,.5,0),V(0,.78,0),20),spine=branch(spinePath,.012,stem.id);
    for(let i=0;i<rows;i++){const origin=spinePath[5+Math.round(i/(rows-1)*14)],spread=.23*(1-i/(rows-1)*.75);for(let j=0;j<around;j++){const a=j*Math.PI*2/around+i*.7,p=add(origin,V(Math.cos(a)*spread,0,Math.sin(a)*spread)),twig=branch([origin,p],.005,spine.id);flower(p,unit(V(Math.cos(a),.28,Math.sin(a))),.13*(1-i/(rows-1)*.4),'floret',i%2,twig.id);}}
    blades();return true;
  }
  if(o.theme==='meadow'&&o.family==='rosette'){flower(path.at(-1),V(0,1,0),.68,'butterfly',2,stem.id);blades();return true;}
  if(o.theme==='flemish'&&o.family==='bells'){flower(path.at(-1),V(0,1,0),.62,'tulip',0,stem.id);blades('strap');return true;}
  if(o.theme==='flemish'&&o.family==='rosette'){flower(path.at(-1),V(0,1,0),.69,'poppy',1,stem.id);broadLeaves('poppy');return true;}
  if(o.family==='daisy'){flower(path.at(-1),V(0,1,0),.50,'floret',o.theme==='flemish'?0:random()<.5?0:1,stem.id);if(o.theme==='flemish')broadLeaves('poppy');else blades();return true;}
  if(o.theme==='hydrangea')broadLeaves();else if(o.theme==='flemish')broadLeaves('poppy');else blades();return true;
}
