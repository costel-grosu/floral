import {cubic} from '../src/curves.js';
import {plantFoliage,finishLeaf} from '../src/foliage.js';

const P=(x,y)=>({x,y,z:0}),TAU=Math.PI*2;
const at=(c,a,r)=>P(c.x+Math.cos(a)*r,c.y+Math.sin(a)*r);
const ring=(c,r,n=28)=>Array.from({length:n+1},(_,i)=>at(c,i/n*TAU,r));
const rectangle=(x,y,w,h)=>[P(x,y),P(x+w,y),P(x+w,y+h),P(x,y+h),P(x,y)];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const transform=(points,base,a,scale=1)=>points.map(p=>P(base.x+scale*(p.x*Math.cos(a)-p.y*Math.sin(a)),base.y+scale*(p.x*Math.sin(a)+p.y*Math.cos(a))));
const tangent=(path,i)=>{const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];return Math.atan2(b.y-a.y,b.x-a.x);};
const smooth=t=>t*t*(3-2*t);

// Continuous rounded margin coordinates: long shoots can cross corners, and
// growth is never restarted with the same template on each of the four edges.
const R=38,H=534,V=770,ARC=Math.PI*R/2;
export const MARGIN_LENGTH=2*(H+V)+4*ARC;
function margin(s,offset=0){
  s=((s%MARGIN_LENGTH)+MARGIN_LENGTH)%MARGIN_LENGTH;
  const lengths=[H,ARC,V,ARC,H,ARC,V,ARC];let segment=0;
  while(s>lengths[segment]&&segment<7)s-=lengths[segment++];
  let x,y,a;
  if(segment===0){x=113+s;y=77;a=0;}
  if(segment===1){const t=-Math.PI/2+s/R;x=647+R*Math.cos(t);y=115+R*Math.sin(t);a=t+Math.PI/2;}
  if(segment===2){x=685;y=115+s;a=Math.PI/2;}
  if(segment===3){const t=s/R;x=647+R*Math.cos(t);y=885+R*Math.sin(t);a=t+Math.PI/2;}
  if(segment===4){x=647-s;y=923;a=Math.PI;}
  if(segment===5){const t=Math.PI/2+s/R;x=113+R*Math.cos(t);y=885+R*Math.sin(t);a=t+Math.PI/2;}
  if(segment===6){x=75;y=885-s;a=-Math.PI/2;}
  if(segment===7){const t=Math.PI+s/R;x=113+R*Math.cos(t);y=115+R*Math.sin(t);a=t+Math.PI/2;}
  return {point:P(x-Math.sin(a)*offset,y+Math.cos(a)*offset),angle:a};
}

export function organicBorder(settings,palette,textSafe){
  const parts=[],attachments=[],branches=[],ornaments=[],reserved=[],counts={large:0,medium:0,fine:0};
  let state=(settings.seed^0x6d2b79f5)>>>0,order=0;
  const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  const between=(a,b)=>a+(b-a)*random(),pick=items=>items[Math.floor(random()*items.length)];
  const wild=settings.chaos/100,overlap=settings.overlap/100,density=settings.density/100;
  const airy=settings.treatment==='airy',solid=settings.treatment==='illuminated',weight=airy?.65:1;
  const outline=settings.palette==='night'?palette.initial:palette.ink;
  const fitsBox=(x,y,x1,y1)=>x>=29&&y>=29&&x1<=731&&y1<=971&&!(x<textSafe.x+textSafe.width&&x1>textSafe.x&&y<textSafe.y+textSafe.height&&y1>textSafe.y);
  const fits=(points,pad=0)=>{
    let x=Infinity,y=Infinity,x1=-Infinity,y1=-Infinity;
    for(const p of points){x=Math.min(x,p.x-pad);y=Math.min(y,p.y-pad);x1=Math.max(x1,p.x+pad);y1=Math.max(y1,p.y+pad);}
    return fitsBox(x,y,x1,y1);
  };
  const add=(points,fill=null,stroke=null,width=.6,layer=2,meta={})=>{
    if(!fits(points,stroke?width/2:0))return false;
    parts.push({points,fill,stroke,width,closed:!!fill,layer,order:order++,...meta});return true;
  };
  const stroke=(points,color,width,layer=2,meta={})=>{
    // Break only the SVG paint path at an exclusion-box boundary. Consecutive
    // pieces share their endpoint; the underlying branch stays one connected path.
    let segment=[],x=Infinity,y=Infinity,x1=-Infinity,y1=-Infinity;const pad=width/2;
    const flush=()=>{if(segment.length>1)add(segment,null,color,width,layer,meta);};
    const extend=p=>{x=Math.min(x,p.x-pad);y=Math.min(y,p.y-pad);x1=Math.max(x1,p.x+pad);y1=Math.max(y1,p.y+pad);};
    for(const p of points){
      if(segment.length&&(!fitsBox(Math.min(x,p.x-pad),Math.min(y,p.y-pad),Math.max(x1,p.x+pad),Math.max(y1,p.y+pad))||segment.length>110)){
        const previous=segment.at(-1);flush();segment=fits([previous,p],pad)?[previous,p]:[p];x=y=Infinity;x1=y1=-Infinity;segment.forEach(extend);
      }else{segment.push(p);extend(p);}
    }
    flush();
  };
  const reserve=(center,radius,kind)=>{
    if(!fits(ring(center,radius+1),.6)||reserved.some(other=>distance(center,other.center)<(radius+other.radius)*(1-overlap*.43)))return false;
    reserved.push({center,radius,kind});return true;
  };
  const ribbon=(points,color,width,layer=2,meta={})=>{
    stroke(points,outline,width+1.4,layer,meta);stroke(points,color,width,layer);
    if(settings.detail>1)stroke(points,palette.goldLight,.7,layer);
  };
  const bead=(center,radius=1.5,color=palette.gold,layer=4,kind='bead')=>{
    if(add(ring(center,radius,12),color,outline,.35,layer,{kind,tier:'fine'}))counts.fine++;
  };
  const trace=(startS,startOffset,length,direction,width,parent=null,parentIndex=0,structure='shoot')=>{
    const controls=[{u:0,o:startOffset}];let u=0;
    while(u<length){u=Math.min(length,u+between(65,150)*(1-wild*.35));controls.push({u,o:between(-1,1)*(5+wild*15)});}
    let ci=0;const path=[],coords=[],n=Math.max(8,Math.ceil(length/4));
    for(let i=0;i<=n;i++){
      const u=i/n*length;while(ci<controls.length-2&&u>controls[ci+1].u)ci++;
      const first=controls[ci],second=controls[ci+1],t=smooth((u-first.u)/(second.u-first.u||1)),o=first.o+(second.o-first.o)*t,s=startS+u*direction;
      path.push(margin(s,o).point);coords.push({s,o});
    }
    if(parent)path[0]=parent.path[parentIndex];
    const branch={id:branches.length,parent:parent?.id??null,parentIndex,path,coords,width,direction,structure};branches.push(branch);
    stroke(path,outline,width+.7,2,{kind:'guide',structure,branchId:branch.id});stroke(path,settings.style==='birds'?palette.leaf:palette.gold,width,2);
    return branch;
  };
  const sideShoot=(parent,index,length,width,structure='fork')=>{
    const c=parent.coords[index];return trace(c.s,c.o,length,random()<.83?parent.direction:-parent.direction,width,parent,index,structure);
  };
  const tendril=(branch,index,radius)=>{
    const root=branch.path[index],a=tangent(branch.path,index),side=random()<.5?-1:1,center=at(root,a+side*Math.PI/2,radius),start=a-side*Math.PI/2,turns=between(.85,1.4);
    const points=Array.from({length:60},(_,i)=>{const t=i/59,angle=start+side*t*TAU*turns;return at(center,angle,radius*(1-.82*t));});
    points[0]=root;
    if(fits(points,1.1)){ribbon(points,palette.gold,.8+weight*.6,2,{kind:'guide',structure:'tendril',branchId:branch.id});counts.medium++;}
  };

  const roseFoliage=(branch,index,size)=>{
    const base=branch.path[index],a=tangent(branch.path,index)+(random()<.5?-1:1)*between(.4,.95),compound=random()<.42;
    const model=compound?'rose':'buddleia',tone=random(),bend=between(-.14,.14);
    for(const scale of [1,.8,.62]){
      const foliage=plantFoliage(model,base,a,size*scale,bend,tone,false),all=foliage.leaves.flatMap(l=>l.outline);
      if(!fits(all,.5))continue;
      if(foliage.path.length)stroke(foliage.path,palette.leaf,1,1,{kind:'guide',structure:'leaf-rachis',branchId:branch.id});
      for(const leaf of foliage.leaves){
        finishLeaf(leaf);
        add(leaf.outline,tone>.48?palette.leaf:palette.leafLight,outline,.45,1,{kind:'leaf',tier:'medium',base:leaf.base,leafType:model});counts.medium++;attachments.push({base:leaf.base,kind:'leaf'});
        stroke(leaf.vein,palette.goldLight,.65,1);
        if(settings.detail>1)for(const vein of leaf.venation.filter((v,i)=>i%(settings.detail===3?2:4)===0&&v.level<settings.detail))stroke(vein.points,palette.leafLight,.35,1);
      }
      return;
    }
  };
  const blossom=(center,radius,variant,tier='large',phase=0)=>{
    if(!reserve(center,radius,'flower'))return false;
    const petals=variant==='daisy'?11:variant==='rose'?7:5,layer=5;
    for(let i=0;i<petals;i++){
      const a=i/petals*TAU+phase,wide=variant==='daisy'?.20:variant==='rose'?.48:.45;
      const local=[...cubic(P(.04,0),P(.25,-wide),P(.76,-wide),P(.96,0),12),...cubic(P(.96,0),P(.76,wide),P(.25,wide),P(.04,0),12).slice(1)];
      add(transform(local,center,a,radius),i%3===0?palette.petalLight:palette.petal,outline,.55,layer,{...(i===0?{kind:'flower',variant,tier,center,radius}:{})});
      if(settings.detail>1)stroke(transform(cubic(P(.20,0),P(.42,-.07),P(.69,-.04),P(.82,0),9),center,a,radius),palette.goldLight,.6,layer);
    }
    if(variant==='rose')for(let i=0;i<5;i++){
      const a=i/5*TAU+phase+.3,points=cubic(at(center,a,radius*.14),at(center,a-.9,radius*.50),at(center,a+.6,radius*.62),at(center,a+1.2,radius*.20),18);
      add(points,palette.petalLight,palette.red,.6,layer+.1);
    }
    add(ring(center,radius*(variant==='daisy'?.30:.20),20),palette.gold,outline,.55,layer+.2);
    if(settings.detail>1)for(let i=0;i<5;i++)bead(at(center,i/5*TAU,radius*.12),.55,palette.goldLight,layer+.3);
    counts[tier]++;ornaments.push({kind:'flower',variant,center,radius,tier});return true;
  };
  const bud=(branch,index,size=4)=>{
    const base=branch.path[index],a=tangent(branch.path,index)+between(-1.3,1.3),end=at(base,a,between(6,12)),tip=at(end,a,size*1.7);
    const outlinePoints=[...cubic(end,at(end,a-.8,size),at(tip,a-2.2,size*.65),tip,10),...cubic(tip,at(tip,a+2.2,size*.65),at(end,a+.8,size),end,10).slice(1)];
    if(!fits(outlinePoints,.5))return;
    stroke([base,end],palette.leaf,.6,3,{kind:'guide',structure:'bud-stem',branchId:branch.id});
    add(outlinePoints,palette.red,outline,.45,4,{kind:'bud',tier:'fine'});stroke([end,tip],palette.goldLight,.5,4);counts.fine++;
  };
  const ivyLeaf=(branch,index,length,side=null)=>{
    const base=branch.path[index],a=tangent(branch.path,index)+(side??(random()<.5?-1:1))*between(.55,1.15),shade=random();
    const local=[P(.13,0),P(-.05,-.20),P(.22,-.43),P(.38,-.24),P(.48,-.57),P(.65,-.26),P(1,0),P(.65,.26),P(.48,.57),P(.38,.24),P(.22,.43),P(-.05,.20),P(.13,0)];
    for(const scale of [1,.82,.65]){
      const softened=[];
      for(let i=0;i<local.length-1;i++){
        const previous=local[(i+local.length-2)%(local.length-1)],p=local[i],next=local[(i+1)%(local.length-1)],round=.13;
        const from=P(p.x+(previous.x-p.x)*round,p.y+(previous.y-p.y)*round),to=P(p.x+(next.x-p.x)*round,p.y+(next.y-p.y)*round);
        for(let j=0;j<=4;j++){const t=j/4;softened.push(P((1-t)**2*from.x+2*t*(1-t)*p.x+t*t*to.x,(1-t)**2*from.y+2*t*(1-t)*p.y+t*t*to.y));}
      }
      const size=length*scale,points=transform(softened,base,a,size),tip=transform([P(.96,0)],base,a,size)[0];
      if(!fits(points,.65))continue;
      stroke(transform([P(0,0),P(.14,0)],base,a,size),palette.leaf,1.1,3,{kind:'guide',structure:'petiole',branchId:branch.id});
      add(points,shade<.5?palette.leaf:palette.leafLight,outline,.7,shade<.4?1:3,{kind:'leaf',tier:'medium',base,leafType:'lobed-ivy'});counts.medium++;attachments.push({kind:'leaf',base});
      const inkLayer=shade<.4?1:3;
      stroke([base,tip],palette.goldLight,.85,inkLayer);
      if(settings.detail>1)for(const end of [P(.22,-.36),P(.48,-.49),P(.48,.49),P(.22,.36)])stroke(transform([P(.16,0),end],base,a,size),palette.goldLight,.5,inkLayer);
      return;
    }
  };
  const berries=(branch,index)=>{
    const base=branch.path[index],a=tangent(branch.path,index)+between(-1,1),center=at(base,a,between(6,11)),r=between(2,3.2);
    for(let i=0;i<5;i++){
      const p=at(center,i/5*TAU,r*1.5);stroke([base,p],palette.leaf,.55,3,{kind:'guide',structure:'berry-stalk',branchId:branch.id});
      bead(p,r,palette.petal,4,'berry');if(settings.detail>1)bead(P(p.x-r*.28,p.y-r*.3),r*.25,palette.petalLight,4.1);
    }
  };
  const bird=(branch,index)=>{
    const base=branch.path[index],mirror=base.x>380?-1:1,size=between(.9,1.13),place=points=>points.map(p=>P(base.x+p.x*mirror*size,base.y+p.y*size));
    const body=[...cubic(P(-12,-13),P(-18,-31),P(10,-36),P(15,-24),16),...cubic(P(15,-24),P(20,-8),P(-4,-2),P(-12,-13),16).slice(1)],tail=[P(-11,-15),P(-31,-22),P(-23,-13),P(-30,-9),P(-8,-9)],head=ring(P(13,-32),6.5,24),beak=[P(18,-34),P(26,-30),P(18,-28)];
    if(!fits(place([...body,...tail,...head,...beak]),1)||!reserve(P(base.x,base.y-18*size),22*size,'bird'))return false;
    add(place(tail),palette.petal,outline,.8,6);
    add(place(body),palette.petalLight,outline,.8,6,{kind:'bird',tier:'large',base,branchId:branch.id});counts.large++;
    add(place(head),palette.petalLight,outline,.7,6);add(place(beak),palette.gold,outline,.45,6);add(place(ring(P(15,-33),1.25,12)),outline,null,0,6);
    const wing=[...cubic(P(-10,-19),P(-5,-33),P(5,-29),P(10,-16),16),...cubic(P(10,-16),P(1,-11),P(-5,-10),P(-10,-19),16).slice(1)];
    add(place(wing),palette.petal,outline,.7,6);
    for(let i=0;i<(settings.detail===1?2:4);i++)stroke(place(cubic(P(-8,-20+i*2),P(-3,-25+i*2),P(2,-24+i),P(6,-19+i),10)),palette.goldLight,.75,6);
    for(const x of [-3,4])stroke(place([P(x,-7),P(x-1,0),P(x+3,0)]),outline,.9,6);
    ornaments.push({kind:'bird',center:base,branchId:branch.id});return true;
  };

  if(solid){
    for(const box of [[42,42,676,70],[648,112,70,776],[42,888,676,70],[42,112,70,776]])add(rectangle(...box),palette.initial,palette.gold,.8,0,{kind:'ground'});
  }

  if(settings.style==='braid'){
    // Different-sized loop intervals create slack and tight passages. Actual
    // crossings, not evenly stamped medallions, determine the over/under bridges.
    const start=between(0,MARGIN_LENGTH),intervals=[];let total=0;
    while(total<MARGIN_LENGTH){const length=220*(1+between(-.58,.72)*wild);intervals.push(length);total+=length;}
    const ratio=MARGIN_LENGTH/total,boundaries=[0];for(const length of intervals)boundaries.push(boundaries.at(-1)+length*ratio);
    const amplitudes=intervals.map(()=>between(13,23)*(0.65+overlap*.35)),width=(airy?2.3:4.7)+overlap*2.2,paths=[[],[]],coords=[],crossings=[];
    const n=Math.ceil(MARGIN_LENGTH/3);let interval=0;
    for(let i=0;i<=n;i++){
      const u=i/n*MARGIN_LENGTH;while(interval<intervals.length-1&&u>boundaries[interval+1])interval++;
      const t=(u-boundaries[interval])/(boundaries[interval+1]-boundaries[interval]),wave=Math.sin(t*TAU)*amplitudes[interval],drift=Math.sin(u/MARGIN_LENGTH*TAU*3+.4)*4*wild;
      for(const side of [-1,1])paths[side===-1?0:1].push(margin(start+u,drift+side*wave).point);
      coords.push({s:start+u,o:drift+wave});
    }
    ribbon(paths[0],palette.petal,width,2,{kind:'guide',structure:'loose-ribbon'});ribbon(paths[1],palette.gold,width*.78,2,{kind:'guide',structure:'loose-ribbon'});
    boundaries.slice(0,-1).forEach((begin,i)=>{for(const t of [0,.5])crossings.push(Math.round((begin+(boundaries[i+1]-begin)*t)/MARGIN_LENGTH*n));});
    crossings.forEach((index,i)=>ribbon(paths[i%2].slice(Math.max(0,index-4),Math.min(n+1,index+5)),i%2?palette.gold:palette.petal,i%2?width*.78:width,3,{kind:'overpass'}));
    const thread=Array.from({length:n+1},(_,i)=>margin(start+i/n*MARGIN_LENGTH,Math.sin(i/n*TAU*(intervals.length*.63)+.5)*(19+wild*5)).point);
    stroke(thread,palette.goldLight,.8,1,{kind:'guide',structure:'fine-thread'});
    const islands=4+Math.round(density*4),shift=between(0,MARGIN_LENGTH);
    for(let i=0;i<islands;i++){
      const s=shift+i/islands*MARGIN_LENGTH+between(-1,1)*110*wild,frame=margin(s),rx=between(20,33)*(0.75+overlap*.25),ry=between(11,20),variant=pick(['eight','trefoil','loop']);
      const points=transform(Array.from({length:121},(_,j)=>{const t=j/120*TAU;return variant==='loop'?P(rx*Math.cos(t),ry*Math.sin(t)*(.7+.3*Math.cos(t))):variant==='trefoil'?P(rx*(Math.sin(t)+.15*Math.sin(2*t)),ry*(.70*Math.sin(3*t)+.18*Math.sin(t))):P(rx*Math.sin(t),ry*Math.sin(2*t));}),frame.point,frame.angle);
      ribbon(points,i%2?palette.red:palette.petal,width*.65,4,{kind:'knot',variant,tier:'large',center:frame.point});counts.large++;
      if(variant!=='loop')ribbon(transform([P(-4,-4*ry/rx),P(0,0),P(4,4*ry/rx)],frame.point,frame.angle),palette.gold,width*.8,4.1,{kind:'overpass'});
      ornaments.push({kind:'knot',variant,center:frame.point,arc:s,radius:rx});
    }
    for(let i=0;i<Math.round(20+density*48);i++){
      const index=Math.floor(random()*n),path=paths[i%2],p=path[index],a=tangent(path,index),size=between(2,4.5)*(0.8+overlap*.2);
      add(transform([P(-size,0),P(0,-size*.7),P(size,0),P(0,size*.7),P(-size,0)],p,a),palette.goldLight,outline,.45,4,{kind:'lozenge',tier:'medium'});counts.medium++;
      if(settings.detail>1||i%3===0)for(const side of [-1,1])bead(at(p,a+side*Math.PI/2,between(6,10)),.85,palette.goldLight,4);
    }
  }else{
    const ivy=settings.style==='birds',root=between(MARGIN_LENGTH*.48,MARGIN_LENGTH*.76),offset=between(-7,7);
    const trunks=[trace(root,offset,MARGIN_LENGTH*between(.56,.64),1,ivy?3.5:2.4,null,0,ivy?'woody-stem':'flowering-vine'),trace(root,offset,MARGIN_LENGTH*between(.51,.61),-1,ivy?2.8:1.9,null,0,ivy?'woody-stem':'flowering-vine')];
    for(let i=0;i<2+Math.round(density*2);i++){const parent=pick(trunks),index=Math.floor(between(.1,.8)*parent.path.length);trunks.push(sideShoot(parent,index,between(180,420),ivy?1.8:1.2,ivy?'woody-fork':'vine-fork'));}
    const patches=Array.from({length:6},(_,i)=>({parent:trunks[i%2],fraction:(Math.floor(i/2)+.5+between(-.46,.46)*wild)/3,spread:between(.06,.16)}));
    const forks=[],budget=Math.round((22+density*42)*weight);
    for(let i=0;i<budget;i++){
      const patch=pick(patches),parent=random()<.22?pick(trunks):patch.parent,t=Math.max(.04,Math.min(.94,patch.fraction+(random()-random())*patch.spread*(.35+wild*1.4))),index=Math.floor(t*(parent.path.length-1));
      const child=sideShoot(parent,index,between(38,150)*(0.8+wild*.4),ivy?1.05:.75,ivy?'ivy-shoot':'flower-shoot');forks.push(child);
    }
    if(ivy){
      const birdCandidates=[...trunks,...forks].flatMap(branch=>[.22,.55,.83].map(t=>({branch,index:Math.floor(t*(branch.path.length-1))})));
      // Seeded shuffle avoids aligning the birds at the same heights or sides.
      for(let i=birdCandidates.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[birdCandidates[i],birdCandidates[j]]=[birdCandidates[j],birdCandidates[i]];}
      let birds=0;for(const candidate of birdCandidates){if(bird(candidate.branch,candidate.index))birds++;if(birds>=3+Math.round(density*3))break;}
      for(const branch of [...trunks,...forks]){
        let index=Math.floor(between(2,6));while(index<branch.path.length-2){ivyLeaf(branch,index,between(23,43)*(0.72+overlap*.42));index+=Math.max(4,Math.round(between(6,13)*(1.2-density*.5)/weight));}
        if(random()<.54)berries(branch,branch.path.length-2);
        if(random()<.28)tendril(branch,branch.path.length-1,between(7,14));
      }
    }else{
      // Reserve differently sized flower heads before adding the foliage.
      for(const [i,branch] of forks.entries()){
        const center=branch.path.at(-1),large=i%3===0,radius=(large?between(16,25):between(7,13))*(0.85+overlap*.2),variant=pick(['rose','daisy','five-petal']);
        if(!blossom(center,radius,variant,large?'large':'medium',between(0,TAU)))bud(branch,branch.path.length-2,between(2.5,4.5));
      }
      for(const branch of [...trunks,...forks]){
        let index=Math.floor(between(3,10));while(index<branch.path.length-2){roseFoliage(branch,index,between(25,45)*(0.7+overlap*.5));index+=Math.max(10,Math.round(between(18,34)*(1.2-density*.35)/weight));}
        if(random()<.45)tendril(branch,branch.path.length-1,between(6,13));
        if(random()<.8)bud(branch,Math.floor(between(.3,.85)*(branch.path.length-1)),between(2,3.5));
      }
    }
  }
  parts.sort((a,b)=>a.layer-b.layer||a.order-b.order);
  return {parts,attachments,counts,branches,ornaments,growth:'organic'};
}
