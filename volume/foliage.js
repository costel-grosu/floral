import {V,add,mul,unit,cross,cubic} from './math.js';

export function roseLeaves(path,stem,detail,branch,leaf){
  for(let i=0;i<2+Math.floor(detail/2);i++){
    const side=i%2?1:-1,origin=path[3+i],axis=unit(V(side,.28,(i%3-1)*.18)),across=unit(cross(axis,V(0,0,1))),tip=add(origin,mul(axis,.34)),petiolePath=cubic(origin,add(origin,mul(axis,.13)),add(tip,V(0,-.035,.035)),tip,10),petiole=branch(petiolePath,.009,stem.id);
    for(const sign of [-1,1])leaf(petiolePath[4],unit(add(mul(axis,.48),mul(across,sign*.76))),.23,.25,'serrated',i%2,petiole.id);
    if(detail>1)for(const sign of [-1,1])leaf(petiolePath[7],unit(add(mul(axis,.62),mul(across,sign*.68))),.19,.25,'serrated',i%2,petiole.id);
    leaf(tip,axis,.25,.25,'serrated',i%2,petiole.id);
  }
}
export function fernLeaves(path,stem,detail,tier,branch,leaf){
  const pairs=4+detail*2;
  for(let i=0;i<pairs;i++){
    const fraction=.19+i/(pairs-1)*.65,p=path[Math.round(fraction*(path.length-1))],len=(.25+.20*Math.sin(fraction*Math.PI))*(1-i/pairs*.20);
    for(const side of [-1,1]){
      const axis=unit(V(side,.25+i/pairs*.30,side*.08));
      if(detail<2||tier==='fine'){leaf(p,axis,len,.16,'pinna',i%3===0?1:0,stem.id);continue;}
      const tip=add(p,mul(axis,len*.84)),pinPath=cubic(p,add(p,mul(axis,len*.3)),add(tip,V(0,-.015,.02)),tip,10),pinna=branch(pinPath,.006,stem.id),across=unit(cross(axis,V(0,0,1)));
      for(const at of [4,7])for(const sign of [-1,1])leaf(pinPath[at],unit(add(mul(axis,.6),mul(across,sign*.72))),len*.33,.16,'pinna',i%3===0?1:0,pinna.id);
      leaf(tip,axis,len*.24,.16,'pinna',i%3===0?1:0,pinna.id);
    }
  }
}
