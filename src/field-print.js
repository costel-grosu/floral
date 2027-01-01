// Flat, cut-paper silhouettes for the narrow book margin. One unit is the
// motif radius. The same paths feed the editor, SVG export and print checks.
import {cubic} from './curves.js';
const p=(x,y)=>({x,y,z:0});
const turn=2*Math.PI;
function curve(x,y,...handles){
  const points=[p(x,y)];
  for(let i=0;i<handles.length;i+=6){
    const [a,b,c,d,e,f]=handles.slice(i,i+6);
    points.push(...cubic(points.at(-1),p(a,b),p(c,d),p(e,f),8).slice(1));
  }
  return points;
}
const circle=(x,y,r)=>Array.from({length:25},(_,i)=>p(x+r*Math.cos(i*turn/24),y+r*Math.sin(i*turn/24)));
const charcoal='#242840',cream='#fff0c1';

function poppy(add,detail){
  const petal=curve(.05,-.025, .14,-.48,.65,-.76,.86,-.44, .99,-.28,.86,-.19,.96,-.07,
    1.02,.04,.89,.12,.87,.23, .86,.47,.61,.66,.42,.49, .23,.36,.19,.16,.05,-.025);
  const fold=curve(.11,0, .30,-.34,.53,-.42,.78,-.42, .47,-.27,.39,-.06,.11,0);
  for(let i=0;i<4;i++){
    const a=turn*i/4+.21;
    add(petal,i%2?'#d9442b':'#eb502f',null,0,0,true,a);
    if(detail>1)add(fold,'#ad2f24',null,0,1,true,a);
    add(curve(.09,.01, .12,-.18,.26,-.21,.38,-.16, .29,-.03,.39,.01,.34,.15, .20,.14,.12,.11,.09,.01),charcoal,null,0,2,true,a);
    if(detail>2)add(curve(.39,.21, .53,.24,.68,.33,.79,.24),null,cream,.018,2,false,a);
  }
  add(circle(0,0,.255),charcoal,null,0,3);
  for(let i=0;i<10;i++)add(circle(.218,0,.029),cream,null,0,4,true,i*turn/10);
  add(circle(0,0,.128),'#eebb58',null,0,4);
}

function blue(add,pale,detail){
  const trumpet=[p(.12,-.04),p(.58,-.095),p(.78,-.23),p(.76,-.10),p(.98,-.10),
    p(.87,-.015),p(1.02,.09),p(.82,.11),p(.82,.23),p(.56,.07),p(.12,.05)];
  for(let i=0;i<9;i++){
    const a=i*turn/9;
    add(trumpet,pale?'#488bc9':'#2657aa',null,0,0,true,a);
    if(detail>1)add([p(.19,0),p(.79,-.025),p(.60,.05)],'#97bedf',null,0,1,true,a);
  }
  add(circle(0,0,.26),'#343764',null,0,2);
  if(detail>1)for(let i=0;i<9;i++)add(circle(.242,0,.034),cream,null,0,3,true,(i+.5)*turn/9);
  add(circle(0,0,.095),cream,null,0,3);
}

// Two alternating rows clasp a fine, bowed rachis. The pointed husks
// extend into awns that fan out at the base and converge towards the tip.
function wheat(add,motif,detail){
  const [ink,shade,light]=[
    ['#86522b','#ac682a','#de9841'],
    ['#7c662c','#b69247','#edd386'],
    ['#956421','#cf8c25','#eab343']
  ][motif.grainTone];
  const bow=motif.grainBend;
  const mid=x=>bow*(x+.95)**2;
  const along=(x,y)=>p(x,mid(x)+y);
  const axis=Array.from({length:21},(_,i)=>along(-.95+i*.084,0));
  add(axis,null,ink,.028,0,false);
  const husk=curve(0,0,.05,.134,.18,.104,.344,.184,.284,.063,.149,-.008,0,0);
  for(let i=0;i<13;i++){
    const x=-.94+i*.116,side=i%2?-1:1;
    const k=(.89+.14*Math.sin(Math.PI*i/12))*(1-.39*(i/12)**5);
    const top=x+.344*k,y=side*.184*k;
    const end=top+.24+.16*(1-i/12);
    add([along(top-.08*k,y*.72),along(top,y),along(end,y+side*(.117-.058*i/12))],null,ink,.015,0,false);
    add(husk.map(q=>along(x+q.x*k,side*(.007+q.y*k))),side>0?shade:light,ink,.012,1);
    if(detail>1)add([along(x+.018,side*.012),along(x+.16*k,side*.095*k),along(x+.25*k,side*.122*k)],side>0?light:shade,null,0,2);
    if(detail>2)add([along(x+.074,side*.036),along(x+.21*k,side*.083*k)],null,cream,.008,3,false);
  }
  add([along(.43,0),along(.61,.055),along(.91,0),along(.61,-.055)],light,ink,.011,2);
  add([along(.66,0),along(1.09,0)],null,ink,.012,2,false);
}
export function drawFieldPrint(motif,add,detail){
  if(motif.variant==='field-poppy')poppy(add,detail);
  else if(motif.variant==='wheat-ear')wheat(add,motif,detail);
  else blue(add,motif.variant==='pale-cornflower',detail);
}
