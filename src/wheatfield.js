import {cubic} from './curves.js';
import {fieldDefaults,rankFieldSites,fieldParents} from './field-growth.js';
import {cornflowerBlues} from './lily-motifs.js';
import {drawFieldCornflower} from './cornflower-motifs.js';

const P=(x,y)=>({x,y,z:0});
const pink=['#ff72a7','#b52866','#ffcddd'];
export const wheatfieldStyle={
  background:'#fbf2da',leaf:'#446957',stem:'#305949',edge:'#1d4037',vein:'#d4bd73',
  poppy:'#607042',cornflower:'#25594e',
  frame:'#af863d',straw:'#cc8e20',stubble:'#ac883f',accent:'#ffcf38',ink:'#282545',
  petal:cornflowerBlues.field[0],secondaryPetal:'#f43523'
};
export const fieldVariants=['wheat-ear','field-poppy','poppy-bud','field-cornflower','pale-cornflower'];
export const meadowGreens={Spruce:'#184637',Laurel:'#225340',Ivy:'#2c624b'};
const grounds={Ivory:wheatfieldStyle.background,...meadowGreens,Pine:'#0b342d',Forest:'#1c3322',Juniper:'#082827'};
function fieldPalette(ground,flowers=null){
  if(!grounds[ground]||ground==='Ivory')return flowers;
  const colors={...(flowers?.colors||wheatfieldStyle),background:grounds[ground],stem:'#93b485',
    leaf:'#71996c',edge:'#8cac80',vein:'#dfc979',cornflower:'#89b69c',poppy:'#b6c579',frame:'#cea85b'};
  if(meadowGreens[ground])Object.assign(colors,{stem:'#a5c390',leaf:'#87ad7b',edge:'#adc38b',vein:'#dfcf89',
    cornflower:'#a5cda9',poppy:'#c9d381',frame:'#e8c67d',stubble:'#bb9140',straw:'#dc9e26'});
  return {...flowers,version:1,pattern:'wheatfield',ground,name:flowers?ground+' · '+flowers.name:ground,colors};
}
export const wheatfieldStudy={
  name:'Wheatfield',reference:'Art Nouveau · original study',
  description:'Poppies rise on long, unbroken stems. Cornflowers fork near the top into uneven sprays. Wheat fills the remaining gaps.',
  stages:['framework','poppies','cornflowers','wheat','foliage'],filigree:false,
  fieldDefaults,rankCandidates:rankFieldSites,growthParents:fieldParents,grounds,fieldPalette,
  preset:{kind:'arch',aspect:.88,canvasSize:2,randomSeed:5},
  meadow:{randomSeed:7,fieldSettings:{...fieldDefaults,branching:'sweep',wheat:12,foliage:16}},
  harvest:{randomSeed:7,fieldSettings:{...fieldDefaults,branching:'sweep',wheat:38,foliage:16},ground:'Spruce'},
  palettes:['V2','V2b'].map(version=>({
    version:1,pattern:'wheatfield',name:'Blue & pink · '+version,pinkCornflower:version,
    colors:{...wheatfieldStyle,secondaryPetal:pink[0]}
  }))
};

export function drawFieldFlower(variant,add,detail,pinkVersion,distant){
  if(variant==='wheat-ear')return drawWheat(add,detail,distant);
  if(variant==='poppy-bud')return drawBud(add,detail);
  if(variant==='field-poppy'&&!pinkVersion)return drawPoppy(add,detail);
  const rose=variant==='field-poppy',nine=rose?pinkVersion==='V2b':variant==='pale-cornflower';
  const [face,shadow,light]=rose?pink:nine?cornflowerBlues.pale:cornflowerBlues.field;
  drawFieldCornflower(add,detail,{face,shadow,light,ink:wheatfieldStyle.ink,accent:rose?'#de56aa':undefined},nine);
}

// Each run of three points supplies two handles and the next endpoint.
function curve([x,y,...rest],steps=9){
  const points=[P(x,y)];
  for(let i=0;i<rest.length;i+=6)points.push(...cubic(points.at(-1),P(rest[i],rest[i+1]),P(rest[i+2],rest[i+3]),P(rest[i+4],rest[i+5]),steps).slice(1));
  return points;
}

function drawWheat(add,detail,distant){
  const [husk,sun,light,ochre,alternate]=distant?['#92642b','#d4a449','#ffda7c','#b98439','#e1b758']:
    ['#ac6b16',wheatfieldStyle.accent,'#fff2a1','#e99c16','#ffda44'];
  const mid=x=>-.056*(x+.95)**2;
  const axis=Array.from({length:45},(_,i)=>{const x=-.95+1.53*i/44;return P(x,mid(x));});
  add(axis,null,husk,.034,0,false);
  add(axis,null,sun,.020,1,false);
  // The pointed end of each alternating spikelet runs into a long fine awn.
  for(let i=0;i<15;i++){
    const side=i%2?-1:1,base=-.94+i*.099;
    const size=.96+.09*Math.sin(i*.27)-.28*(i/14)**3;
    const reach=side*(.91-.33*(i/14)**3),layer=2+2*(i%4);
    const mark=(coords,fill,stroke,width,level=layer)=>{
      const points=curve(coords).map(({x,y})=>P(base+x*size,mid(base+x*size)+reach*y));
      add(points,fill,stroke,width,level,!!fill);
    };
    mark([.20,.135, .37,.24,.63,.24,.79,.29],null,husk,.007,1);
    mark([0,0, .13,-.025,.23,.055,.304,.197, .15,.172,.028,.16,0,0],i%2?sun:alternate,husk,.009);
    mark([.014,.012, .064,.13,.16,.152,.277,.184, .137,.11,.105,.093,.014,.012],ochre,null,0,layer+1);
    mark([.053,.021, .13,.024,.20,.068,.25,.135, .18,.089,.129,.072,.053,.021],light,null,0,layer+1);
    if(detail>=2)mark([.035,.037, .103,.118,.185,.092,.29,.189],null,husk,.004,layer+1);
  }
  add(curve([.38,mid(.38), .57,-.16,.68,-.14,.86,-.18, .67,-.255,.50,-.24,.38,mid(.38)]),sun,husk,.009,10);
  add(curve([.43,-.128, .56,-.18,.74,-.191,.96,-.201]),null,husk,.006,11,false);
}

function drawBud(add,detail){
  const {edge,leaf,vein,secondaryPetal}=wheatfieldStyle;
  add(curve([-.82,0, -.54,-.48,.21,-.5,.87,-.035, .28,.51,-.61,.39,-.82,0]),leaf,edge,.03);
  add(curve([-.72,.008, -.24,-.26,.37,-.31,.84,-.032, .51,.028,-.08,-.03,-.72,.008]),'#93a062',null,0,1);
  add(curve([-.75,.008, -.24,-.18,.11,-.24,.91,-.028, .17,-.076,.05,-.09,-.75,.008]),secondaryPetal,edge,.012,2);
  for(const side of [-1,1]){
    add(curve([-.75,0, -.37,side*.33,.30,side*.35,.8,-.028]),null,vein,.014,3,false);
    if(detail>=2)for(let i=0;i<10;i++){
      const x=-.58+i*.12,y=side*(.34-.50*(x-.01)**2)-.026;
      add([P(x,y),P(x+.056,y+.098*side)],null,edge,.011,3,false);
    }
  }
}

function drawPoppy(add,detail){
  const red=wheatfieldStyle.secondaryPetal,ink='#2e202e',wine='#94182a',warm='#ff7241',fold='#cc1825';
  // The four crimped petals have unequal lengths, a rolled edge and a
  // black basal blotch. Front petals overlap and hide the lower folds.
  const edge=[-.025,0, .048,-.59,.36,-.79,.55,-.666,
    .59,-.615,.68,-.65,.705,-.532, .78,-.44,.94,-.46,.888,-.275,
    .865,-.17,.996,-.164,.95,-.036, .893,.09,1,.144,.92,.238,
    .88,.29,.878,.416,.776,.431, .69,.458,.73,.604,.573,.574,
    .43,.542,.38,.727,.242,.55, .082,.38,.054,.21,-.025,0];
  for(const [i,[angle,length,width,paint]] of [[.17,1,.97,red],[3.32,.93,1.0,fold],
    [1.71,.97,.95,'#ff4328'],[4.66,.91,1.03,red]].entries()){
    const layer=i*4;
    const mark=(coords,fill,stroke,size,z=1)=>{
      const shape=curve(coords).map(({x,y})=>P(x*length,y*width+(i%2?-.048:.058)*x*x));
      add(shape,fill,stroke,size,layer+(fill===warm?2:z),!!fill,angle);
    };
    mark(edge,paint,wine,.011,0);
    mark([0,0, .08,-.45,.31,-.77,.55,-.65, .25,-.58,.26,-.37,.13,-.24,
      .27,-.32,.47,-.56,.66,-.56, .38,-.47,.31,-.24,.16,-.18,
      .34,-.24,.55,-.29,.79,-.4, .44,-.17,.18,-.13,0,0],i===1?wine:fold,null,0);
    mark([.92,.057, .866,.185,.963,.182,.883,.255, .83,.30,.87,.388,.738,.415,
      .634,.435,.693,.575,.554,.544, .404,.52,.412,.631,.263,.535,
      .43,.54,.353,.474,.565,.491, .641,.49,.617,.38,.707,.358,
      .846,.316,.799,.189,.92,.057],warm,null,0);
    mark([.083,.017, .295,.18,.475,.196,.797,.353, .38,.238,.15,.168,.083,.017],warm,null,0);
    mark([.212,-.069, .478,-.17,.692,-.136,.915,-.036, .751,-.05,.53,-.147,.212,-.069],warm,null,0);
    mark([.33,-.27, .61,-.35,.76,-.494,.868,-.308, .735,-.407,.634,-.306,.33,-.27],warm,null,0);
    if(detail>=2){
      for(let j=0;j<13;j++){
        const k=(j-6)/6,a=k*.97,r=.64+.17*Math.sin(j*3.86+i);
        const x=Math.cos(a)*r,y=Math.sin(a)*r;
        mark([.146,.10*k, .30,.22*k+.045,x*.84,y*.9-.02,x,y],null,j%3?fold:warm,.005,2);
      }
    }
    mark([.01,0, .05,-.15,.184,-.251,.34,-.226, .32,-.16,.383,-.16,.325,-.096,
      .293,-.049,.407,-.01,.31,.06, .235,.115,.294,.191,.176,.21, .044,.201,.01,.144,.01,0],ink,null,0,3);
  }
  const disk=(x,y,r)=>Array.from({length:33},(_,i)=>P(x+r*Math.cos(i*Math.PI/16),y+r*Math.sin(i*Math.PI/16)));
  add(disk(0,0,.224),ink,null,0,16);
  const n=detail>=2?32:22;
  for(let i=0;i<n;i++){
    const a=2*Math.PI*i/n,r=.242+.038*Math.sin(i*2.7),v=Math.sin(i*5)*.004;
    add(curve([.105,0, .18,v-.04,.20,v+.021,r,v]),null,i%4?'#efd48b':'#d4764c',.008,17,false,a);
    add(disk(r,v,.015),i%3?'#f7cd77':'#e49367',ink,.006,18,true,a);
  }
  add(disk(0,0,.136),'#96a05a','#fbdb77',.011,19);
  for(let i=0;i<10;i++)add(curve([.025,0, .046,-.016,.095,-.014,.13,0, .09,.014,.046,.017,.025,0]),'#48402c',null,0,20,true,i*Math.PI/5);
  add(disk(0,0,.036),'#f4cb69',ink,.008,21);
}
